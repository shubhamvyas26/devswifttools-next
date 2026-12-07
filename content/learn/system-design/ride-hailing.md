---
title: Design a ride-hailing service
summary: >-
  An Uber- or Ola-style service: millions of driver location updates,
  finding nearby drivers fast with geohash cells, matching a rider to
  one driver without double-booking, trip state, and surge pricing,
  with geohash code in four languages.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: advanced
---
## The problem

Uber built and open-sourced its own way of dividing the map. H3 "is a geospatial indexing system that partitions the world into hexagonal cells" ([H3 documentation](https://h3geo.org/docs/)). A company whose core question is "which drivers are near this rider, right now?" found that the shape of its map cells mattered enough to design new ones. Every ride request is a nearby search over constantly moving points, and everything else in this design is built around answering it quickly.

Ride hailing combines a **write-heavy stream** of locations, a **spatial query** ("who's near me?"), and a **matching** step that must give each driver to exactly one rider.

## Requirements

### Functional

1. Drivers share their location while online.
2. A rider requests a ride; the system finds nearby available drivers and offers the ride to one at a time until someone accepts.
3. Rider and driver see each other's position during the trip.
4. Fares are calculated at the end; prices rise when demand outstrips supply (surge).

### Non-functional

- 1 million drivers online at peak, each sending a location every 4 seconds.
- Match within seconds; nearby search under 100 ms.
- A driver is never assigned two rides at once.
- Location data can be slightly stale (seconds); trips and payments must be exact.

### Out of scope

Routing and ETA computation (assume a maps service), payments (see the [payment system](/learn/system-design/payment-system)), and driver onboarding.

## Estimates

| Quantity | Working | Result |
|---|---|---|
| Location updates | 10⁶ / 4 s | **250,000 writes/s** |
| Ride requests | 20 million rides/day / 10⁵ | **~200/s**, peak ~1,000/s |
| Latest-location state | 10⁶ × ~100 B | **~100 MB**: fits in memory easily |
| Location history | 250,000/s × 100 B × 10⁵ s | **~2.5 TB/day**, kept for trips and analytics |

The current location of every driver is small enough to keep **in memory**; what's hard is the write rate and the spatial query, not the size.

## Finding nearby drivers: geohash

A **geohash** turns a latitude and longitude into a short string by repeatedly halving the world: each bit says "left or right half" for longitude, then "bottom or top half" for latitude, alternating. Every five bits become one base-32 character. Two useful properties:

- Each string names a **rectangular cell**; more characters mean a smaller cell. Six characters give cells of about 1.2 km × 0.6 km.
- Points in the same cell share the same geohash prefix.

So drivers are indexed in a map from **6-character cell → drivers in that cell**. To find drivers near a rider, look in the rider's cell **and the eight cells around it** (a rider near a cell's edge has nearby drivers in the next cell), then compute exact distances only for those few candidates.

The code below encodes geohashes (checked against a known value), indexes drivers by cell, and finds drivers within a radius, nearest first.


```go
package main

import (
	"fmt"
	"math"
	"sort"
)

const base32 = "0123456789bcdefghjkmnpqrstuvwxyz"

// Geohash halves longitude and latitude ranges alternately, 5 bits per character.
func Geohash(lat, lon float64, precision int) string {
	latR, lonR := [2]float64{-90, 90}, [2]float64{-180, 180}
	out := make([]byte, 0, precision)
	bit, ch, even := 0, 0, true
	for len(out) < precision {
		r, v := &latR, lat
		if even {
			r, v = &lonR, lon
		}
		mid := (r[0] + r[1]) / 2
		ch <<= 1
		if v >= mid {
			ch |= 1
			r[0] = mid
		} else {
			r[1] = mid
		}
		even = !even
		if bit++; bit == 5 {
			out = append(out, base32[ch])
			bit, ch = 0, 0
		}
	}
	return string(out)
}

// Kilometres between two points on a sphere (haversine).
func distanceKm(lat1, lon1, lat2, lon2 float64) float64 {
	rad := math.Pi / 180
	dLat, dLon := (lat2-lat1)*rad, (lon2-lon1)*rad
	a := math.Pow(math.Sin(dLat/2), 2) + math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Pow(math.Sin(dLon/2), 2)
	return 6371 * 2 * math.Asin(math.Sqrt(a))
}

const precision = 6

var cellLat, cellLon = 180 / math.Pow(2, 15), 360 / math.Pow(2, 15) // 30 bits: 15 each

type Driver struct {
	ID       string
	Lat, Lon float64
}

type Index struct {
	cells map[string]map[string]Driver
	cell  map[string]string // driver -> current cell
}

func NewIndex() *Index { return &Index{map[string]map[string]Driver{}, map[string]string{}} }

// Update moves a driver to the cell for its new position.
func (ix *Index) Update(d Driver) {
	c := Geohash(d.Lat, d.Lon, precision)
	if old, ok := ix.cell[d.ID]; ok && old != c {
		delete(ix.cells[old], d.ID)
	}
	if ix.cells[c] == nil {
		ix.cells[c] = map[string]Driver{}
	}
	ix.cells[c][d.ID], ix.cell[d.ID] = d, c
}

// Nearby looks in the rider's cell and the 8 around it, then filters by real distance.
func (ix *Index) Nearby(lat, lon, radiusKm float64) []string {
	seen := map[string]bool{}
	type hit struct {
		id string
		km float64
	}
	var hits []hit
	for _, dy := range []float64{-1, 0, 1} {
		for _, dx := range []float64{-1, 0, 1} {
			c := Geohash(lat+dy*cellLat, lon+dx*cellLon, precision)
			if seen[c] {
				continue
			}
			seen[c] = true
			for _, d := range ix.cells[c] {
				if km := distanceKm(lat, lon, d.Lat, d.Lon); km <= radiusKm {
					hits = append(hits, hit{d.ID, km})
				}
			}
		}
	}
	sort.Slice(hits, func(i, j int) bool { return hits[i].km < hits[j].km })
	ids := make([]string, len(hits))
	for i, h := range hits {
		ids[i] = h.id
	}
	return ids
}

// --- tests ---
func main() {
	if g := Geohash(57.64911, 10.40744, 11); g != "u4pruydqqvj" {
		panic(g)
	}
	ix := NewIndex()
	ix.Update(Driver{"near", 12.9726, 77.5946})      // ~110 m north of the rider
	ix.Update(Driver{"next-cell", 12.9716, 77.6036}) // ~1 km east, a different cell
	ix.Update(Driver{"far", 13.0500, 77.6000})       // ~9 km away
	if Geohash(12.9716, 77.6036, 6) == Geohash(12.9716, 77.5946, 6) {
		panic("test setup: next-cell should be in another cell")
	}
	got := ix.Nearby(12.9716, 77.5946, 2)
	if fmt.Sprint(got) != "[near next-cell]" {
		panic(fmt.Sprint(got))
	}
	ix.Update(Driver{"near", 13.0510, 77.6000}) // drives away
	if got := ix.Nearby(12.9716, 77.5946, 2); fmt.Sprint(got) != "[next-cell]" {
		panic(fmt.Sprint(got))
	}
	fmt.Println("ok")
}
```

```javascript
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

// Halves longitude and latitude ranges alternately, 5 bits per character.
function geohash(lat, lon, precision) {
  const latR = [-90, 90], lonR = [-180, 180];
  let out = '', bit = 0, ch = 0, even = true;
  while (out.length < precision) {
    const [r, v] = even ? [lonR, lon] : [latR, lat];
    const mid = (r[0] + r[1]) / 2;
    ch <<= 1;
    if (v >= mid) {
      ch |= 1;
      r[0] = mid;
    } else r[1] = mid;
    even = !even;
    if (++bit === 5) {
      out += BASE32[ch];
      bit = ch = 0;
    }
  }
  return out;
}

// Kilometres between two points on a sphere (haversine).
function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

const PRECISION = 6;
const CELL_LAT = 180 / 2 ** 15, CELL_LON = 360 / 2 ** 15; // 30 bits: 15 each

class DriverIndex {
  #cells = new Map(); // cell -> Map(driverId -> driver)
  #cellOf = new Map(); // driverId -> cell

  update(d) {
    const c = geohash(d.lat, d.lon, PRECISION);
    const old = this.#cellOf.get(d.id);
    if (old && old !== c) this.#cells.get(old).delete(d.id);
    if (!this.#cells.has(c)) this.#cells.set(c, new Map());
    this.#cells.get(c).set(d.id, d);
    this.#cellOf.set(d.id, c);
  }

  // Looks in the rider's cell and the 8 around it, then filters by real distance.
  nearby(lat, lon, radiusKm) {
    const cells = new Set();
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) cells.add(geohash(lat + dy * CELL_LAT, lon + dx * CELL_LON, PRECISION));
    const hits = [];
    for (const c of cells) {
      for (const d of this.#cells.get(c)?.values() ?? []) {
        const km = distanceKm(lat, lon, d.lat, d.lon);
        if (km <= radiusKm) hits.push({ id: d.id, km });
      }
    }
    return hits.sort((a, b) => a.km - b.km).map((h) => h.id);
  }
}

// --- tests ---
if (geohash(57.64911, 10.40744, 11) !== 'u4pruydqqvj') throw new Error('geohash');
const ix = new DriverIndex();
ix.update({ id: 'near', lat: 12.9726, lon: 77.5946 }); // ~110 m north of the rider
ix.update({ id: 'next-cell', lat: 12.9716, lon: 77.6036 }); // ~1 km east, a different cell
ix.update({ id: 'far', lat: 13.05, lon: 77.6 }); // ~9 km away
if (geohash(12.9716, 77.6036, 6) === geohash(12.9716, 77.5946, 6)) throw new Error('test setup');
if (ix.nearby(12.9716, 77.5946, 2).join() !== 'near,next-cell') throw new Error('nearby');
ix.update({ id: 'near', lat: 13.051, lon: 77.6 }); // drives away
if (ix.nearby(12.9716, 77.5946, 2).join() !== 'next-cell') throw new Error('moved');
console.log('ok');
```

```python
import math

BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def geohash(lat, lon, precision):
    """Halves longitude and latitude ranges alternately, 5 bits per character."""
    lat_r, lon_r = [-90.0, 90.0], [-180.0, 180.0]
    out, bit, ch, even = [], 0, 0, True
    while len(out) < precision:
        r, v = (lon_r, lon) if even else (lat_r, lat)
        mid = (r[0] + r[1]) / 2
        ch <<= 1
        if v >= mid:
            ch |= 1
            r[0] = mid
        else:
            r[1] = mid
        even = not even
        bit += 1
        if bit == 5:
            out.append(BASE32[ch])
            bit = ch = 0
    return "".join(out)


def distance_km(lat1, lon1, lat2, lon2):
    """Kilometres between two points on a sphere (haversine)."""
    rad = math.pi / 180
    d_lat, d_lon = (lat2 - lat1) * rad, (lon2 - lon1) * rad
    a = math.sin(d_lat / 2) ** 2 + math.cos(lat1 * rad) * math.cos(lat2 * rad) * math.sin(d_lon / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))


PRECISION = 6
CELL_LAT, CELL_LON = 180 / 2 ** 15, 360 / 2 ** 15  # 30 bits: 15 each


class DriverIndex:
    def __init__(self):
        self._cells = {}    # cell -> {driver_id: (lat, lon)}
        self._cell_of = {}  # driver_id -> cell

    def update(self, driver_id, lat, lon):
        c = geohash(lat, lon, PRECISION)
        old = self._cell_of.get(driver_id)
        if old and old != c:
            del self._cells[old][driver_id]
        self._cells.setdefault(c, {})[driver_id] = (lat, lon)
        self._cell_of[driver_id] = c

    def nearby(self, lat, lon, radius_km):
        """Looks in the rider's cell and the 8 around it, then filters by real distance."""
        cells = {geohash(lat + dy * CELL_LAT, lon + dx * CELL_LON, PRECISION)
                 for dy in (-1, 0, 1) for dx in (-1, 0, 1)}
        hits = []
        for c in cells:
            for driver_id, (dlat, dlon) in self._cells.get(c, {}).items():
                km = distance_km(lat, lon, dlat, dlon)
                if km <= radius_km:
                    hits.append((km, driver_id))
        return [driver_id for _, driver_id in sorted(hits)]

# --- tests ---
assert geohash(57.64911, 10.40744, 11) == "u4pruydqqvj"
ix = DriverIndex()
ix.update("near", 12.9726, 77.5946)       # ~110 m north of the rider
ix.update("next-cell", 12.9716, 77.6036)  # ~1 km east, a different cell
ix.update("far", 13.05, 77.6)             # ~9 km away
assert geohash(12.9716, 77.6036, 6) != geohash(12.9716, 77.5946, 6)
assert ix.nearby(12.9716, 77.5946, 2) == ["near", "next-cell"]
ix.update("near", 13.051, 77.6)           # drives away
assert ix.nearby(12.9716, 77.5946, 2) == ["next-cell"]
print("ok")
```

```java
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

class Geo {
    static final String BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

    /** Halves longitude and latitude ranges alternately, 5 bits per character. */
    static String geohash(double lat, double lon, int precision) {
        double[] latR = {-90, 90}, lonR = {-180, 180};
        StringBuilder out = new StringBuilder();
        int bit = 0, ch = 0;
        boolean even = true;
        while (out.length() < precision) {
            double[] r = even ? lonR : latR;
            double v = even ? lon : lat, mid = (r[0] + r[1]) / 2;
            ch <<= 1;
            if (v >= mid) {
                ch |= 1;
                r[0] = mid;
            } else {
                r[1] = mid;
            }
            even = !even;
            if (++bit == 5) {
                out.append(BASE32.charAt(ch));
                bit = 0;
                ch = 0;
            }
        }
        return out.toString();
    }

    /** Kilometres between two points on a sphere (haversine). */
    static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
        double rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
        double a = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.pow(Math.sin(dLon / 2), 2);
        return 6371 * 2 * Math.asin(Math.sqrt(a));
    }
}

class DriverIndex {
    static final int PRECISION = 6;
    static final double CELL_LAT = 180 / Math.pow(2, 15), CELL_LON = 360 / Math.pow(2, 15); // 30 bits: 15 each
    private final Map<String, Map<String, double[]>> cells = new HashMap<>();
    private final Map<String, String> cellOf = new HashMap<>();

    void update(String id, double lat, double lon) {
        String c = Geo.geohash(lat, lon, PRECISION);
        String old = cellOf.put(id, c);
        if (old != null && !old.equals(c)) cells.get(old).remove(id);
        cells.computeIfAbsent(c, k -> new HashMap<>()).put(id, new double[] {lat, lon});
    }

    /** Looks in the rider's cell and the 8 around it, then filters by real distance. */
    List<String> nearby(double lat, double lon, double radiusKm) {
        Set<String> look = new LinkedHashSet<>();
        for (int dy = -1; dy <= 1; dy++)
            for (int dx = -1; dx <= 1; dx++) look.add(Geo.geohash(lat + dy * CELL_LAT, lon + dx * CELL_LON, PRECISION));
        record Hit(String id, double km) {}
        List<Hit> hits = new ArrayList<>();
        for (String c : look) {
            cells.getOrDefault(c, Map.of()).forEach((id, p) -> {
                double km = Geo.distanceKm(lat, lon, p[0], p[1]);
                if (km <= radiusKm) hits.add(new Hit(id, km));
            });
        }
        hits.sort(Comparator.comparingDouble(Hit::km));
        return hits.stream().map(Hit::id).toList();
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        if (!Geo.geohash(57.64911, 10.40744, 11).equals("u4pruydqqvj")) throw new RuntimeException("geohash");
        DriverIndex ix = new DriverIndex();
        ix.update("near", 12.9726, 77.5946);      // ~110 m north of the rider
        ix.update("next-cell", 12.9716, 77.6036); // ~1 km east, a different cell
        ix.update("far", 13.05, 77.6);            // ~9 km away
        if (Geo.geohash(12.9716, 77.6036, 6).equals(Geo.geohash(12.9716, 77.5946, 6))) throw new RuntimeException("setup");
        if (!ix.nearby(12.9716, 77.5946, 2).equals(List.of("near", "next-cell"))) throw new RuntimeException("nearby");
        ix.update("near", 13.051, 77.6); // drives away
        if (!ix.nearby(12.9716, 77.5946, 2).equals(List.of("next-cell"))) throw new RuntimeException("moved");
        System.out.println("ok");
    }
}
```

### How the lookup works

`update` computes the driver's cell and moves the driver there if it changed, so each driver is in exactly one cell. `nearby` computes the rider's cell and the eight around it by stepping one cell's height and width in each direction, gathers the drivers in those cells, and keeps only those within the radius by real (haversine) distance. The test's "next-cell" driver is about 1 km east, in a different cell from the rider, and is still found; the driver 9 km away is never even looked at. When "near" drives away, `update` moves it to its new cell and it drops out of the results.

With six-character cells, nine cells cover roughly 3.6 km × 1.8 km; for larger radii, use shorter geohashes (bigger cells) or more rings of neighbours. **Quadtrees** (split a cell into four when it holds too many drivers) and Uber's **H3** hexagonal grid are alternatives that adapt better to uneven density; the idea, "look up a few cells, then check exact distance", is the same.

## API

```text
driver → PUT  /drivers/me/location   {lat, lon, heading, ts}   every ~4 s (or over a persistent connection)
rider  → POST /rides                 {pickup, dropoff}          → 201 {ride_id, status: "matching"}
driver ← offer {ride_id, pickup, expires_in: 10s}
driver → POST /rides/{id}/accept                                → 200 | 409 (already taken / expired)
both   ← trip updates over WebSocket: driver location, status, ETA
```

### Rate the trip

```text
rateTrip(customerID, tripID, rating, feedback?) → boolean
```

Lets the customer rate a completed trip, with optional written feedback.

## High-level design

![Flowchart: driver apps send locations to the location service, which updates an in-memory geo index and a history stream; a rider's request goes to the ride service and matching service, which queries nearby drivers and offers the ride; the driver accepts with a conditional update in the trips database, and a WebSocket gateway pushes live updates to both apps](/diagrams/prep/ride-hailing/ride-hailing.svg)

## Deep dives

### Handling 250,000 location updates a second

Don't write each update to a database row. The location service keeps the **latest** position in memory: an in-process index like the one above, or Redis `GEOADD`, sharded by city or by geohash prefix so each shard holds one region. Updates are also appended to a stream (Kafka) for trip replay and analytics, written to storage in batches. Losing the in-memory index costs nothing lasting: within four seconds every online driver has sent a fresh position.

### Matching without double-booking

The matching service takes the nearest few available drivers, ranks them by ETA (from the maps service) and other factors, and offers the ride to the best one, with a 10-second timeout, then the next. Two things must never happen: one driver assigned to two rides, or one ride given to two drivers.

Driver state lives in the trips database (or a strongly consistent store), and assignment is a **conditional update**: `UPDATE drivers SET status='on_trip', ride_id=? WHERE id=? AND status='available'`, together with `UPDATE rides SET driver_id=? WHERE id=? AND driver_id IS NULL`, in one transaction. If either row was already taken, the accept fails with `409` and the driver is told the ride is gone. This is the same check-and-act rule as in [thread-safe designs](/learn/lld/thread-safe-designs) and [movie ticket booking](/learn/lld/movie-ticket-booking), done by the database.

### Trip state

A ride moves through states: requested → matching → driver assigned → driver arrived → in progress → completed (or cancelled). Each transition is a conditional update from the expected previous state, so retries and races can't skip or repeat a step; this is a [state machine](/learn/lld/state-pattern) persisted in the database. The fare is computed at the end from the recorded route.

### Surge pricing

Split the city into zones (geohash cells at 5 characters work). Every minute, a stream job counts open requests and available drivers per zone and sets a multiplier when demand exceeds supply. The rider sees and accepts the price **before** requesting, and the quoted price is stored with the ride so it can't change mid-trip.

### Live tracking

During a trip, the driver's updates go to both apps through the WebSocket gateway (see the [chat system](/learn/system-design/chat-system) for how gateways route to the right connection). Clients smooth the movement between updates.

## More of the detailed design

### Notifications

Ride offers, driver arrival and trip updates go out as push notifications: a message broker such as Kafka feeds a notification service, which sends through Firebase Cloud Messaging or the Apple Push Notification service.

### Data partitioning

Shard by region, for example by city or by groups of geohash or H3 cells, so each shard holds the drivers, riders and trips of one area; or use the general schemes in [sharding](/learn/system-design/sharding).

### Caching

Cache the latest positions of drivers and riders in memory, in Redis or Memcached, since they're read constantly and change every few seconds. Least-recently-used eviction fits; on a miss, read from the database and fill the cache.

### Metrics and analytics

Capture events from every service and process them with an engine such as Apache Spark, for pricing, supply planning and fraud detection.

## Bottlenecks and trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Latest locations in memory | 250,000 updates/s without a database | rebuilt from fresh updates after a failure |
| Geohash cells | nearby search touches a few cells | uneven density; dense cities need smaller cells or quadtrees/H3 |
| Offer to one driver at a time | no two drivers race for the same ride | matching takes longer if drivers decline |
| Conditional updates for assignment | no double-booking | contention on popular drivers is handled by retrying with the next one |

## Questions interviewers ask

- **How do you find nearby drivers quickly?** Index drivers by geohash cell; search the rider's cell and its neighbours, then filter by exact distance.
- **Why check neighbouring cells?** A rider near a cell's edge can be closest to drivers just across it.
- **How do you handle hundreds of thousands of location updates a second?** Keep only the latest position in memory, sharded by region, and stream the history to storage in batches.
- **How do you stop a driver being assigned twice?** Assign with a conditional update that succeeds only if the driver is still available.
- **How does surge pricing work?** Compare demand and supply per zone every minute and quote the multiplier before the rider confirms.
- **Geohash, quadtree or H3?** Geohash is simplest; quadtrees adapt to density; H3's hexagons have uniform neighbour distances.

## Sources

- H3, [introduction](https://h3geo.org/docs/)
