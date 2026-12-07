---
title: Geohashing and quadtrees
summary: >-
  Finding things near a point without scanning every row: how geohashes
  turn latitude and longitude into sortable strings, their edge problem,
  how quadtrees adapt to dense and sparse areas, a runnable geohash
  encoder in four languages, and which to use when.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: intermediate
---
## Two dimensions, one index

Try finding the drivers near a point with an ordinary query:

```sql
SELECT * FROM drivers
WHERE lat BETWEEN 12.96 AND 12.98 AND lon BETWEEN 77.58 AND 77.60;
```

An index on `lat` narrows the rows to a thin band right round the world at that latitude. An index on `lon` narrows them to a thin band from pole to pole. The database has to intersect two huge sets to find the few rows in the small square where they cross. Ordinary [indexes](/learn/system-design/indexes) sort one dimension, and location has two.

Redis solves this in its geo commands by turning two numbers into one. Its documentation explains: "The way the sorted set is populated is using a technique called Geohash. Latitude and Longitude bits are interleaved to form a unique 52-bit integer" ([Redis docs](https://redis.io/docs/latest/commands/geoadd/)). Once a location is one sortable value, an ordinary sorted index can find nearby points. That's the idea behind geohashing, and quadtrees solve the same problem differently.

## Geohashing

Geohashing is a geocoding method that encodes a latitude and longitude as a short string of letters and digits. It was created by Gustavo Niemeyer in 2008, who launched it with the [geohash.org](http://geohash.org/) service. <!-- UNSOURCED: Niemeyer as creator, 2008; his announcement post at blog.labix.org returned HTTP 500 on 7 December 2026 -->

For example, San Francisco, at `37.7564, -122.4016`, is `9q8yy9mf` as an 8-character geohash (checked with the encoder below).

### How it works

A geohash is a hierarchical spatial index written in a base-32 alphabet. The first character picks one of 32 cells covering the world. Each of those cells is split into 32 smaller cells, picked by the second character, and so on. Underneath, it repeatedly halves the world:

1. Split longitude −180…180 in half. If the point is in the east half, write `1`, otherwise `0`, and keep that half.
2. Do the same for latitude −90…90.
3. Alternate longitude and latitude bits, narrowing the box each time.
4. Every 5 bits become one base-32 character.

![Diagram: the world is split into 32 cells, each labelled with one character; the cell t is split again into 32 smaller cells such as td, and td into tdr, so each extra character picks a smaller box inside the previous one; MG Road and a point 100 metres away share the prefix tdr1v9, Koramangala shares only tdr1, and Delhi only t](/diagrams/prep/geohashing-and-quadtrees/geohash-cells.svg)

The key property: **points that share a longer prefix are in the same smaller cell.** `9q8yy9mf` and `9q8yy9vx` share the prefix `9q8yy9`, so both are inside the same cell about 1.2 km × 0.6 km. The longer the string, the more precise the location. Store each point's geohash in an ordinary indexed column, and "near me" becomes a prefix query: `WHERE geohash LIKE 'tdr1v9%'`. (The converse doesn't hold: nearby points don't always share a prefix, as the next section explains.)

Geohashes also give a degree of privacy: by storing or sharing a short geohash, you reveal only that someone is somewhere inside a cell, not their exact position.

Cell sizes at the equator, computed from the number of longitude and latitude bits at each length (cells get narrower away from the equator):

| Length | Cell width | Cell height |
|---|---|---|
| 1 | 5,009 km | 4,976 km |
| 2 | 1,252 km | 622 km |
| 3 | 156.5 km | 155.5 km |
| 4 | 39.1 km | 19.4 km |
| 5 | 4.89 km | 4.86 km |
| 6 | 1.22 km | 0.61 km |
| 7 | 153 m | 152 m |
| 8 | 38.2 m | 19.0 m |
| 9 | 4.78 m | 4.75 m |
| 10 | 1.19 m | 0.59 m |
| 11 | 149 mm | 148 mm |
| 12 | 37.3 mm | 18.5 mm |

A correction: a widely copied version of this table gives length 2 as 1,250 km × 1,250 km. Even lengths have one more longitude bit than latitude bits, so their cells are about twice as wide as they are tall: 1,252 km × 622 km.

### Use cases

- A simple way to store a location in a database, in one indexed column.
- Easy to share, for example in a URL, and easier to remember than two coordinates.
- Finding nearby points with simple string comparisons on an ordinary index.

### Examples

Geohashing is supported by many databases and libraries: [Redis](https://redis.io/docs/latest/commands/geoadd/) geo commands, [MySQL](https://dev.mysql.com/doc/refman/8.4/en/spatial-geohash-functions.html) spatial geohash functions, and geo libraries for [Amazon DynamoDB](https://aws.amazon.com/dynamodb/) and [Google Cloud Firestore](https://cloud.google.com/firestore).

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

A quadtree is a tree in which every internal node has exactly four children. It's used to divide a two-dimensional space by splitting it into four quadrants, then splitting each quadrant again, as needed. Each leaf holds the points, or other spatial information, in its region. Quadtrees are the two-dimensional relatives of binary trees (one dimension) and octrees (three).

A geohash grid is the same everywhere: a 1 km cell in central Mumbai may hold 3,000 drivers, and one in the Thar desert none. A quadtree adapts. Start with one box for the whole map. When a box holds more than a threshold of points, say 100, split it into four, and repeat. Dense areas end up with many small boxes, sparse areas with a few big ones, and you save work by splitting only where the threshold is crossed.

![Diagram of a quadtree: the root box covering the city splits into four quadrants; the busy north-east quadrant holding 400 drivers splits again into four, one of which splits once more, while the quiet south-west quadrant with 12 drivers stays a single leaf](/diagrams/prep/geohashing-and-quadtrees/quadtree.svg)

To find nearby points, walk down from the root into the boxes that overlap your search area, collect their points, and check the real distances. Each box holds a bounded number of points, so a search touches only a few leaves.

### Types of quadtree

Quadtrees are classified by what they store: areas, points, lines or curves. Common types:

- Point quadtrees
- Point-region (PR) quadtrees
- Polygonal map (PM) quadtrees
- Compressed quadtrees
- Edge quadtrees

### Why we need them

Latitude and longitude alone let you compute the distance between two points, but finding everything near a point then means computing the distance to every point you have. Quadtrees let you search a two-dimensional range efficiently, whether the points are latitude and longitude or (x, y) coordinates, by ruling out whole regions at once.

Quadtrees usually live in memory, on dedicated location servers, updated as points move. Google's S2 library and Uber's H3 (hexagons) are production-grade descendants that also account for the earth being round.

### Use cases

- Image representation, processing and compression.
- Spatial indexing and range queries.
- Location-based services, such as maps and ride-hailing.
- Mesh generation and computer graphics.
- Storing sparse data.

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

## Sources

- Redis, [GEOADD](https://redis.io/docs/latest/commands/geoadd/)
- MySQL, [spatial geohash functions](https://dev.mysql.com/doc/refman/8.4/en/spatial-geohash-functions.html)
- Cell sizes: computed from the geohash bit layout (longitude gets the extra bit at odd positions), 111.32 km per degree of longitude at the equator and 110.57 km per degree of latitude
