---
title: Geohashing and quadtrees
summary: >-
  Finding things near a point without scanning every row: how geohashes
  turn latitude and longitude into sortable strings, their edge problem,
  how quadtrees adapt to dense and sparse areas, a runnable geohash
  encoder in four languages, and which to use when.
status: published
updated: '2026-12-07'
level: intermediate
---
## The query that scanned every driver

A ride app's first version found nearby drivers with:

```sql
SELECT * FROM drivers
WHERE lat BETWEEN 12.96 AND 12.98 AND lon BETWEEN 77.58 AND 77.60;
```

It worked with 500 drivers in testing. In Bengaluru at 6 p.m., with 80,000 drivers sending a location every four seconds, it was hopeless. An index on `lat` narrows rows to a thin band across the whole world at that latitude, an index on `lon` to a thin band at that longitude, and the database must intersect two huge sets. Ordinary indexes sort one dimension, and location has two.

Spatial indexes fix that by turning "near in two dimensions" into something a one-dimensional index can handle.

## Geohashing

A **geohash** encodes a latitude and longitude as a short string. It works by repeatedly halving the world:

1. Split longitude −180…180 in half. East half? Write `1`, else `0`. Keep that half.
2. Do the same for latitude −90…90.
3. Alternate longitude and latitude bits, narrowing the box each time.
4. Every 5 bits become one base-32 character.

![Diagram: the world is split into 32 cells, each labelled with one character; the cell t is split again into 32 smaller cells such as td, and td into tdr, so each extra character picks a smaller box inside the previous one; MG Road and a point 100 metres away share the prefix tdr1v9, Koramangala shares only tdr1, and Delhi only t](/diagrams/system-design/geohash-cells.svg)

Each character narrows the box by a factor of 32:

| Length | Cell size, roughly |
|---|---|
| 4 | 39 km × 20 km |
| 5 | 4.9 km × 4.9 km |
| 6 | 1.2 km × 0.6 km |
| 7 | 153 m × 153 m |
| 8 | 38 m × 19 m |

The key property: **points that share a longer prefix are in the same smaller box.** Store each driver's geohash in an ordinary indexed column, and "drivers near me" becomes a prefix query: `WHERE geohash LIKE 'tdr1v9%'`. Redis's `GEOADD`/`GEOSEARCH`, Elasticsearch, MongoDB and DynamoDB geo libraries are built on this idea.

### The edge problem

Two points a metre apart can sit on either side of a cell boundary and share no prefix at all. So never search only the user's own cell: search it **and its eight neighbours**, then compute real distances to the candidates and sort. Pick a precision whose cell is at least as big as your search radius.

### A geohash encoder

Each version encodes three Bengaluru points and Delhi, and checks the prefixes they share, plus a reference value from the geohash specification.

```go
package main

import (
	"fmt"
	"strings"
)

const base32 = "0123456789bcdefghjkmnpqrstuvwxyz"

func Encode(lat, lon float64, precision int) string {
	latR := [2]float64{-90, 90}
	lonR := [2]float64{-180, 180}
	var out strings.Builder
	bits, ch, even := 0, 0, true
	for out.Len() < precision {
		r, v := &latR, lat
		if even {
			r, v = &lonR, lon
		}
		mid := (r[0] + r[1]) / 2
		if v >= mid {
			ch = ch<<1 | 1
			r[0] = mid
		} else {
			ch <<= 1
			r[1] = mid
		}
		even = !even
		if bits++; bits == 5 {
			out.WriteByte(base32[ch])
			bits, ch = 0, 0
		}
	}
	return out.String()
}

func sharedPrefix(a, b string) int {
	n := 0
	for n < len(a) && n < len(b) && a[n] == b[n] {
		n++
	}
	return n
}

func main() {
	if got := Encode(57.64911, 10.40744, 11); got != "u4pruydqqvj" {
		panic(got)
	}
	mgRoad := Encode(12.9716, 77.5946, 8)
	near := Encode(12.9725, 77.5950, 8) // about 100 m away
	koramangala := Encode(12.9352, 77.6245, 8)
	delhi := Encode(28.6139, 77.2090, 8)
	if mgRoad != "tdr1v9qt" {
		panic(mgRoad)
	}
	if sharedPrefix(mgRoad, near) != 6 || sharedPrefix(mgRoad, koramangala) != 4 || sharedPrefix(mgRoad, delhi) != 1 {
		panic(fmt.Sprint(near, koramangala, delhi))
	}
	fmt.Println("ok")
}
```

```java
public class Main {
    static final String BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

    static String encode(double lat, double lon, int precision) {
        double[] latR = {-90, 90}, lonR = {-180, 180};
        StringBuilder out = new StringBuilder();
        int bits = 0, ch = 0;
        boolean even = true;
        while (out.length() < precision) {
            double[] r = even ? lonR : latR;
            double v = even ? lon : lat;
            double mid = (r[0] + r[1]) / 2;
            if (v >= mid) { ch = ch << 1 | 1; r[0] = mid; } else { ch <<= 1; r[1] = mid; }
            even = !even;
            if (++bits == 5) { out.append(BASE32.charAt(ch)); bits = 0; ch = 0; }
        }
        return out.toString();
    }

    static int sharedPrefix(String a, String b) {
        int n = 0;
        while (n < a.length() && n < b.length() && a.charAt(n) == b.charAt(n)) n++;
        return n;
    }

    static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    public static void main(String[] args) {
        check(encode(57.64911, 10.40744, 11).equals("u4pruydqqvj"), "reference");
        String mgRoad = encode(12.9716, 77.5946, 8);
        check(mgRoad.equals("tdr1v9qt"), mgRoad);
        check(sharedPrefix(mgRoad, encode(12.9725, 77.5950, 8)) == 6, "100 m");
        check(sharedPrefix(mgRoad, encode(12.9352, 77.6245, 8)) == 4, "Koramangala");
        check(sharedPrefix(mgRoad, encode(28.6139, 77.2090, 8)) == 1, "Delhi");
        System.out.println("ok");
    }
}
```

```python
BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


def encode(lat: float, lon: float, precision: int) -> str:
    lat_r, lon_r = [-90.0, 90.0], [-180.0, 180.0]
    out: list[str] = []
    bits = ch = 0
    even = True
    while len(out) < precision:
        r, v = (lon_r, lon) if even else (lat_r, lat)
        mid = (r[0] + r[1]) / 2
        if v >= mid:
            ch, r[0] = ch << 1 | 1, mid
        else:
            ch, r[1] = ch << 1, mid
        even = not even
        bits += 1
        if bits == 5:
            out.append(BASE32[ch])
            bits = ch = 0
    return "".join(out)


def shared_prefix(a: str, b: str) -> int:
    n = 0
    while n < min(len(a), len(b)) and a[n] == b[n]:
        n += 1
    return n


assert encode(57.64911, 10.40744, 11) == "u4pruydqqvj"
mg_road = encode(12.9716, 77.5946, 8)
assert mg_road == "tdr1v9qt", mg_road
assert shared_prefix(mg_road, encode(12.9725, 77.5950, 8)) == 6  # about 100 m away
assert shared_prefix(mg_road, encode(12.9352, 77.6245, 8)) == 4  # Koramangala
assert shared_prefix(mg_road, encode(28.6139, 77.2090, 8)) == 1  # Delhi
print("ok")
```

```javascript
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

function encode(lat, lon, precision) {
  const latR = [-90, 90], lonR = [-180, 180];
  let out = '', bits = 0, ch = 0, even = true;
  while (out.length < precision) {
    const [r, v] = even ? [lonR, lon] : [latR, lat];
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch <<= 1; r[1] = mid; }
    even = !even;
    if (++bits === 5) { out += BASE32[ch]; bits = 0; ch = 0; }
  }
  return out;
}

const sharedPrefix = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
const check = (ok, what) => { if (!ok) throw new Error(what); };

check(encode(57.64911, 10.40744, 11) === 'u4pruydqqvj', 'reference');
const mgRoad = encode(12.9716, 77.5946, 8);
check(mgRoad === 'tdr1v9qt', mgRoad);
check(sharedPrefix(mgRoad, encode(12.9725, 77.5950, 8)) === 6, '100 m');
check(sharedPrefix(mgRoad, encode(12.9352, 77.6245, 8)) === 4, 'Koramangala');
check(sharedPrefix(mgRoad, encode(28.6139, 77.2090, 8)) === 1, 'Delhi');
console.log('ok');
```

## Quadtrees

A geohash grid is the same everywhere: a 1 km cell in central Mumbai may hold 3,000 drivers, and one in the Thar desert none. A **quadtree** adapts. Start with one box for the whole map. When a box holds more than a threshold of points (say 100), split it into four quadrants, and repeat. Dense areas end up with many small boxes, sparse areas with a few big ones.

![Diagram of a quadtree: the root box covering the city splits into four quadrants; the busy north-east quadrant holding 400 drivers splits again into four, one of which splits once more, while the quiet south-west quadrant with 12 drivers stays a single leaf](/diagrams/system-design/quadtree.svg)

To find nearby points, walk down from the root into the boxes that overlap your search circle, collect their points, and check distances. Each box holds a bounded number of points, so a search touches only a few leaves.

Quadtrees usually live **in memory** on dedicated location servers, rebuilt or updated as points move. They're the 2D cousin of octrees (3D) and k-d trees. Google's S2 library and Uber's H3 (hexagons) are production-grade descendants that also deal with the earth being round.

## Which to use

| | Geohash | Quadtree |
|---|---|---|
| Lives in | Any database with an ordinary index; Redis | Usually memory on location servers |
| Cell sizes | Fixed per precision | Adapts to density |
| Updates | Recompute one string | Move a point between leaves; occasional splits and merges |
| Range queries | Prefix scan of the cell and eight neighbours | Tree walk |
| Easiest when | You want it in an existing store | Density varies hugely, and you query constantly |

For a ride-hailing design, a common answer is driver locations in Redis keyed by geohash (or H3 cell), with neighbour-cell search; see the [ride-hailing case study](/learn/system-design/ride-hailing).

## Questions interviewers ask

1. **Why doesn't a normal index work for "find nearby"?** It sorts one dimension, while nearness needs both latitude and longitude.
2. **What does a shared geohash prefix tell you?** That both points are inside the same cell of that size.
3. **What's the geohash edge problem and its fix?** Nearby points across a boundary share no prefix; search the eight neighbouring cells too.
4. **Why use a quadtree instead of a fixed grid?** It splits only crowded areas, so each cell holds a bounded number of points regardless of density.
5. **How would you store moving driver locations?** In memory, such as Redis geo sets or an in-memory quadtree, updated every few seconds, with history streamed elsewhere.
