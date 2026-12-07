---
title: The standard library
summary: >-
  The packages you'll use every day before reaching for anything else:
  strings, strconv, time, io, os, encoding/json and the new json/v2,
  log/slog, slices and maps, and the new uuid package in Go 1.27.
status: published
updated: '2026-12-06'
level: intermediate
---

# The standard library

Invoices dated 6 December print as 12 June. Tests passed, because every test used 1 January:

```go
t.Format("2006-02-01") // meant year-month-day, wrote year-day-month
```

Go's `time` package doesn't use `YYYY-MM-DD` patterns. It formats by example, using one fixed reference moment: `Mon Jan 2 15:04:05 MST 2006`, which reads 1 2 3 4 5 6 7 in American order (month 1, day 2, hour 3 PM, …). `2006-01-02` means year-month-day; swap the `01` and `02` and you swap month and day. `go vet` catches this exact mistake: `2006-02-01 should be 2006-01-02`. Rules like this are worth learning, because Go's standard library is large, stable and good enough that most services need few dependencies beyond it.

## Text: strings, strconv, bytes

| Package | Reach for |
|---|---|
| `strings` | `Contains`, `HasPrefix`, `Split`, `Fields`, `Join`, `TrimSpace`, `ReplaceAll`, `EqualFold` (case-insensitive equal). `Cut(s, "=")` splits around the first separator; `CutLast` (Go 1.27) around the last. `SplitSeq` and `Lines` (1.24) are iterators that don't build a slice. |
| `strings.Builder` | Building a string from many pieces. `+` in a loop copies the whole string every time. |
| `strconv` | `Atoi`, `Itoa`, `ParseInt`, `ParseFloat`, `ParseBool`, `Quote`. Faster and stricter than `fmt.Sscanf`. |
| `bytes` | The same functions for `[]byte`. `bytes.Buffer` is a growable buffer that's both an `io.Reader` and an `io.Writer`. |
| `unicode/utf8` | Counting and decoding runes. |

```go
key, value, ok := strings.Cut("env=production", "=") // "env" "production" true

var sb strings.Builder
for i := range 3 {
	sb.WriteString(strconv.Itoa(i))
	sb.WriteByte(';')
}
sb.String() // "0;1;2;"
```

## fmt

The verbs you'll actually use: `%v` (default), `%+v` (with field names), `%#v` (Go syntax), `%T` (type), `%q` (quoted), `%x` (hex), `%w` (wrap an error). `Sprintf` returns a string; `Fprintf` writes to any `io.Writer`. `go vet` checks that verbs match their arguments.

## Collections: slices, maps, cmp

`slices` and `maps` (Go 1.21) are generic helpers that replaced most hand-written loops, and the older `sort` package. `cmp.Compare` returns −1, 0 or +1 for sorting, and `cmp.Or` returns its first non-zero argument, which makes defaults and multi-key sorts short:

```go
port := cmp.Or(os.Getenv("PORT"), "8080")

slices.SortFunc(users, func(a, b User) int {
	return cmp.Or(cmp.Compare(a.Team, b.Team), cmp.Compare(a.Name, b.Name))
})
```

The [slices lesson](/learn/go/slices-internals) and [maps lesson](/learn/go/maps-internals) cover them in detail.

## time

`time.Now()`, `time.Since(start)`, and `time.Duration`, which is an `int64` count of nanoseconds that prints as `1.5s`. Two habits save bugs:

- Compare instants with `t.Equal(u)`, not `==`. A `time.Time` also carries a location and a monotonic clock reading, which `==` compares too.
- Use `time.Since` and `time.Until` for elapsed time. They use the monotonic clock, so they're immune to the wall clock jumping.

The layout constants `time.RFC3339`, `time.DateOnly` (`2006-01-02`) and `time.DateTime` save you writing layouts by hand.

## I/O: io, os, bufio, path/filepath

`io.Reader` and `io.Writer` are the backbone of Go's I/O. Files, network connections, buffers, compressors and HTTP bodies all implement them, so they compose:

```go
f, err := os.Open("access.log.gz")
if err != nil {
	return err
}
defer f.Close()

zr, err := gzip.NewReader(f)
if err != nil {
	return err
}
sc := bufio.NewScanner(zr) // line by line, without loading the whole file
for sc.Scan() {
	handle(sc.Text())
}
return sc.Err()
```

| Package | Reach for |
|---|---|
| `io` | `Copy`, `ReadAll`, `LimitReader` (cap untrusted input), `MultiWriter`, `TeeReader`, `Pipe`. |
| `os` | `ReadFile`, `WriteFile`, `Open`, `Create`, `Getenv`, `Args`, `Exit`. `os.Root` (1.24) confines file access to one directory, blocking `../` escapes. |
| `bufio` | `Scanner` for lines or words; buffered `Reader` and `Writer`. Always `Flush` a `Writer`. |
| `path/filepath` | OS paths: `Join`, `Base`, `Ext`, `Abs`, `WalkDir`. Use `path` only for URLs and other slash-only paths. |

![Flowchart: os.Open returns a file, gzip.NewReader wraps it to decompress, and bufio.NewScanner wraps that to hand back one line at a time, so a large gzipped log is read without loading the whole file](/diagrams/go/standard-library.svg)

## Encoding

`encoding/json` turns structs into JSON and back through struct tags. Only exported fields are encoded, and `Unmarshal` needs a pointer:

```go
type Order struct {
	ID        int       `json:"id"`
	Note      string    `json:"note,omitempty"`
	ShippedAt time.Time `json:"shipped_at,omitzero"` // Go 1.24
	secret    string    // never encoded
}
```

Go 1.27 adds **`encoding/json/v2`**, a major revision with safer defaults: it rejects invalid UTF-8 and duplicate object keys, which the old package silently accepted. `encoding/json/jsontext` handles the low-level syntax. The existing `encoding/json` keeps its behaviour but now runs on the v2 engine, so decoding got faster without any code change.

Also in the box: `encoding/csv` (remember `Flush`), `encoding/xml`, `encoding/base64` (`RawURLEncoding` is the one JWTs use), `encoding/hex`.

## Logging: log/slog

`log/slog` (Go 1.21) is the standard for services: structured key–value logs, as text or JSON, with levels:

```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
logger.Info("order placed", "id", o.ID, "customer", o.Customer)
// {"time":"...","level":"INFO","msg":"order placed","id":7,"customer":"asha"}
```

The plain `log` package is fine for small tools. Note that `log.Fatal` calls `os.Exit`, so deferred functions don't run.

## Random numbers and IDs

`math/rand/v2` is automatically seeded and has generic helpers: `rand.IntN(10)`, `rand.N(5 * time.Second)` for a random duration. It's predictable, so never use it for passwords, tokens or keys; that's what `crypto/rand` is for.

Go 1.27 adds a standard **`uuid`** package, so you no longer need a dependency for IDs: `uuid.NewV4()` for random IDs, `uuid.NewV7()` for time-ordered ones that index well in databases, and `uuid.Parse` to read one.

## Everything else

`context` for cancellation (the [context lesson](/learn/go/context-package)), `net/http` for servers and clients, `testing` for tests and benchmarks, `crypto/...` for cryptography, `flag` for command-line flags, `reflect` when nothing else will do. Before adding a dependency, check [pkg.go.dev/std](https://pkg.go.dev/std): it's often already there.

## Questions interviewers ask

- **How do Go time layouts work?** By example, using the reference time `Mon Jan 2 15:04:05 MST 2006`. `2006-01-02` means year-month-day.
- **Why compare times with `Equal` instead of `==`?** `==` also compares the location and monotonic reading, so the same instant can compare unequal.
- **How do you build a long string efficiently?** `strings.Builder`, not `+` in a loop.
- **Why are `io.Reader` and `io.Writer` so important?** Almost every source and sink implements them, so readers and writers can be chained: a file into a gzip reader into a scanner.
- **What changed in Go 1.27's JSON support?** `encoding/json/v2` with stricter defaults, and the old package reimplemented on top of it, which made it faster.
- **Which random package do you use for a session token?** `crypto/rand`. `math/rand/v2` is predictable.
- **Does `log.Fatal` run deferred calls?** No. It calls `os.Exit`, which ends the program immediately.
