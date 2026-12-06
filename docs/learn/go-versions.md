# Go 1.22–1.27: what lessons must reflect

Source: official release notes go.dev/doc/go1.22 … go1.27 (read 2026-12-06; Go 1.27 released 2026-08-19).
Lessons name the version that added a feature ("since Go 1.26").

- **Pointers:** `new(expr)` takes an expression, e.g. `new("Alice")`, `new(yearsSince(born))` (1.26).
- **Errors:** `errors.AsType[E](err)` generic `As` (1.26); vet printf flags `%w` with a pointer to a value-receiver error (1.27).
- **Generics:** generic type aliases (1.24); self-referential constraints `type Adder[A Adder[A]] interface` (1.26); methods may declare their own type parameters, interface methods may not (1.27); inference wherever a generic func is assigned/converted to a func type (1.27); struct literal keys may be any field selector, including promoted fields (1.27).
- **Reflection:** `reflect.TypeFor[T]()` (1.22); `Value.Seq/Seq2` (1.23); `reflect.TypeAssert` (1.25); iterator methods `Type.Fields/Methods/Ins/Outs`, `Value.Fields/Methods` (1.26).
- **Iterators:** range over int (1.22); range over func + `iter`, `slices.All/Values/Collect/Sorted/Chunk`, `maps.Keys/Values/All` (1.23); `strings/bytes.Lines/SplitSeq/FieldsSeq` (1.24).
- **Loop variables:** per-iteration variables (1.22).
- **Timers:** unreferenced Timers/Tickers collected; timer channels unbuffered (1.23); `asynctimerchan` removed (1.27).
- **sync:** `sync.Map.Clear`, atomic `And/Or` (1.23); faster `sync.Map` (1.24); `sync.WaitGroup.Go` (1.25) and vet `waitgroup` check.
- **context:** `T.Context`/`B.Context` (1.24); `signal.NotifyContext` cancels with the signal as cause (1.26).
- **Testing:** `B.Loop` (1.24; no longer blocks inlining 1.26); `T.Chdir` (1.24); `testing/synctest` experimental 1.24 → GA 1.25 (`synctest.Test`, `synctest.Wait`), `synctest.Sleep` + `httptest.NewTestServer` (1.27); `T.Attr`, `T.Output` (1.25); `T.ArtifactDir` (1.26); `go test` runs vet `stdversion` (1.27).
- **Scheduler:** container-aware `GOMAXPROCS` on Linux cgroup CPU limits, updated periodically (1.25), `runtime.SetDefaultGOMAXPROCS` (1.25); `/sched/goroutines` etc. metrics (1.26).
- **Memory:** `unique` (1.23); `weak`, `runtime.AddCleanup` (prefer over `SetFinalizer`), Swiss-table maps (1.24); more slices on the stack (1.25, 1.26); size-specialized allocation for objects under 80 bytes, up to 30% cheaper (1.27).
- **GC:** Green Tea GC experimental 1.25, default 1.26.
- **Profiling/tracing:** new execution tracer (1.22); pprof stacks 128 frames (1.23); `trace.FlightRecorder` (1.25); goroutine leak profile experiment 1.26 → GA 1.27 (`/debug/pprof/goroutineleak`); tracebacks show pprof labels (1.27).
- **JSON:** `omitzero` (1.24); `encoding/json/v2` + `jsontext` experiment 1.25 → shipped 1.27, and `encoding/json` is now backed by v2 (opt out `GOEXPERIMENT=nojsonv2`).
- **Tools:** `tool` directives in go.mod (1.24); `go fix` modernizers and `//go:fix inline` (1.26), more in 1.27.
- **New packages:** `math/rand/v2` (1.22); `unique`, `iter`, `structs` (1.23); `weak`, `os.Root`, `crypto/mlkem` (1.24); `crypto/hpke` (1.26); `uuid`, `crypto/mldsa`, `encoding/json/v2` (1.27).
