---
title: Design principles in Go
summary: >-
  SOLID, DRY, KISS and YAGNI as they actually look in Go code: packages by
  what they provide, dependency inversion with consumer-side interfaces,
  constructor injection, composition instead of inheritance, and keeping
  coupling low enough that import cycles never happen.
status: published
updated: '2026-12-06'
level: intermediate
---

# Design principles in Go

A project starts with a `utils` package for shared helpers. Over a year it gains string helpers, a date formatter, money rounding, and eventually a function that formats an `order.Order`. The day someone uses a `utils` helper inside the `order` package, the build stops:

```text
package shop/order
	imports shop/utils from o.go
	imports shop/order from u.go: import cycle not allowed
```

Go refuses import cycles outright, so a package with no clear purpose eventually collides with everything. The real problem was the design: `utils` described *where* code lived, not *what it provided*. Go makes many design mistakes into compile errors, which is good, but you still need the principles to avoid them. This lesson goes through the classic ones as they look in Go.

## The principles in Go terms

| Principle | In Go |
|---|---|
| **KISS** | Plain functions and structs first. Clear beats clever. |
| **YAGNI** | No interface until there's a second implementation or a test needs one; no option nobody asked for. |
| **DRY** | Each piece of *knowledge* has one home. But "a little copying is better than a little dependency": two similar snippets aren't always the same knowledge. |
| **Separation of concerns** | Handlers parse and respond; services hold business rules; repositories talk to storage. |
| **Composition over inheritance** | Go has no inheritance. Build types from embedded structs and small interfaces. |
| **Encapsulation** | Unexported fields, `internal/` packages, constructors that enforce invariants. |
| **Abstraction** | Interfaces such as `io.Reader` say *what*, not *how*. A wrong abstraction costs more than none. |

## Cohesion and coupling

**Cohesion** is how strongly the things in one package belong together; **coupling** is how much packages depend on each other's details. You want high cohesion and low coupling.

In Go, cohesion starts with the package name. Name packages for what they provide: `order`, `billing`, `postgres`, `auth`. Not `utils`, `common`, `models` or `helpers`, which attract unrelated code and end up imported by everything. Callers read the package name every time (`order.New`, `billing.Charge`), so a good name also makes code read well.

Coupling stays low when packages depend on small interfaces rather than concrete types, there are no shared mutable globals, and the import graph has a direction.

## Dependency inversion

High-level policy (business rules) shouldn't depend on low-level detail (Postgres, HTTP, Kafka). Both should depend on an abstraction, and in Go **the abstraction belongs to the consumer**:

```go
// package order: the business logic declares what it needs
type Repository interface {
	Save(ctx context.Context, o Order) error
	ByID(ctx context.Context, id string) (Order, error)
}

type Service struct {
	repo  Repository
	clock func() time.Time
}

func NewService(repo Repository, clock func() time.Time) *Service {
	return &Service{repo: repo, clock: clock}
}
```

```go
// package postgres: the detail implements it, importing order
type OrderRepo struct{ db *sql.DB }

func (r *OrderRepo) Save(ctx context.Context, o order.Order) error { /* ... */ }
```

The import arrow now points *toward* the business logic: `postgres` imports `order`, never the other way round. You can swap storage, test `order` with an in-memory fake, and the cycle in the opening can't happen. See [interfaces](/learn/go/interfaces) for why consumer-side interfaces work so naturally in Go.

![Diagram: package order declares the Repository interface its Service needs; package postgres imports order and implements that interface with OrderRepo; main imports both and wires an OrderRepo into the Service, so the business logic never imports the database package](/diagrams/go/design-principles.svg)

## Dependency injection

Give a component its collaborators instead of letting it create them or reach for globals. In Go that's just constructor parameters, wired by hand in `main`:

```go
func main() {
	db := mustOpenDB()
	repo := &postgres.OrderRepo{DB: db}
	mailer := smtp.NewMailer(cfg.SMTP)
	svc := order.NewService(repo, time.Now)
	api := httpapi.New(svc, mailer)
	log.Fatal(http.ListenAndServe(":8080", api))
}
```

Reading `main` tells you exactly how the program fits together. Dependency injection frameworks (`wire`, `fx`) only pay off for very large graphs. Inject the clock and randomness too, so tests are deterministic.

## SOLID in Go

| Letter | Principle | In Go |
|---|---|---|
| S | Single responsibility: one reason to change | Small packages and types with one job. |
| O | Open/closed: extend without modifying | Accept interfaces and function values; add an implementation instead of a `switch` case. |
| L | Liskov substitution: implementations are interchangeable | Every implementation honours the interface's documented contract, such as `io.Reader`'s rules about `n` and `err`. |
| I | Interface segregation: no one depends on methods they don't use | Tiny interfaces: `io.Reader`, `io.Writer`, one-method consumer interfaces. |
| D | Dependency inversion | Consumer-declared interfaces, as above. |

Go's small interfaces and implicit satisfaction make the I and D almost automatic, as long as you don't define big interfaces next to their only implementation.

## Immutability

Data that can't change after creation can't be corrupted by concurrent access. Go has no immutable structs, so it's a convention: unexported fields without setters, returning copies (`slices.Clone`, `maps.Clone`) instead of internal slices and maps, passing small values instead of pointers, and swapping whole snapshots with `atomic.Pointer` instead of mutating shared state.

## Functional style, in moderation

Go has first-class functions and closures, and they're everywhere: middleware, functional options, `slices.SortFunc`, iterators. Use them where they make code clearer. Go isn't a functional language, though: a chain of `Map`/`Filter`/`Reduce` helpers is usually less readable than a `for` loop.

## Questions interviewers ask

- **Why are packages named `utils` or `common` a problem?** They have no single purpose, so they collect unrelated code, get imported everywhere, and cause import cycles.
- **How does dependency inversion look in Go?** The business package declares the interface it needs; infrastructure packages implement it and import the business package.
- **How do you do dependency injection in Go?** Constructor parameters, wired by hand in `main`.
- **How does Go handle "composition over inheritance"?** There is no inheritance; types combine embedded structs and small interfaces.
- **When should you introduce an interface?** When there's a second implementation or a test needs a substitute, and define it where it's used.
- **Is DRY always right?** No. A little copying is better than coupling two places that only look alike.
- **How do you make shared data safe without locks?** Treat it as immutable and swap whole snapshots, for example with `atomic.Pointer`.
