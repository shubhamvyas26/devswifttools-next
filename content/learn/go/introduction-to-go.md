---
title: Introduction to Go
summary: >-
  Why Go is small on purpose, what the go command does for you, the handful
  of environment variables worth knowing, and how Go's compatibility promise
  keeps old code building on new releases.
status: published
updated: '2026-12-06'
level: beginner
---

# Introduction to Go

Your first Go program is three lines longer than "hello world": you imported `os` to try something, declared a variable, then changed your mind. It refuses to build:

```text
./main.go:5:2: "os" imported and not used
./main.go:9:2: declared and not used: name
```

Most languages would warn and carry on. Go stops. That one error tells you a lot about the language: it would rather be strict and boring than leave clutter for the next reader. Once you see why Go makes choices like this, the rest of it gets much easier to predict.

## Why Go exists

Robert Griesemer, Rob Pike and Ken Thompson started Go at Google in 2007, while waiting for a huge C++ program to compile. It went open source in November 2009 and reached 1.0 in March 2012. The question behind it was simple: computers are fast, so why are our tools slow and complicated?

Go's answer is a deliberately small language:

| Principle | What it means when you write code |
|---|---|
| Simplicity | About 25 keywords. No classes, no inheritance, no exceptions, no implicit type conversions. |
| Readability over cleverness | `gofmt` lays out every Go program the same way, so nobody argues about style. |
| Composition over inheritance | You build big types by embedding small ones and by satisfying small interfaces. |
| Explicit over implicit | Errors are values you look at. Unused imports and variables don't compile. |
| Concurrency built in | Goroutines and channels are part of the language, not a library. |
| Fast builds, one binary | The compiler is quick and produces a single executable with nothing extra to install. |

You will sometimes miss a feature another language has. In return, any Go code you open, written by anyone, looks familiar.

## How Go compares

| Compared with | What's different about Go |
|---|---|
| C | Garbage collection, bounds-checked slices, no pointer arithmetic, built-in strings, maps and goroutines. You give up manual memory control. |
| C++ | Far smaller: no inheritance, no operator overloading, no template metaprogramming. Builds take seconds, not minutes. |
| Java | Compiles to a native binary: no JVM to install or warm up, low memory use, fast start. Java has the bigger class library. |
| Python | Statically typed and compiled, typically many times faster for CPU work, and uses every core. Python is quicker for a throwaway script and owns data science. |
| Rust | Rust has no garbage collector and proves memory safety at compile time, at the cost of a steep learning curve. Go gives up a little raw speed to be much easier to learn. |

That's why Go is so common for network services, command-line tools and infrastructure (Docker, Kubernetes and Terraform are all written in it): it's fast enough, it builds in seconds, and it deploys as one file.

## The go command

Install Go from [go.dev/dl](https://go.dev/dl) or your package manager, then check it:

```bash
go version   # go version go1.27.3 linux/amd64
```

You only ever type `go`; it drives the compiler, linker and everything else. The subcommands you'll use daily:

| Command | What it does |
|---|---|
| `go run .` | Compile and run in one step. |
| `go build` | Produce an executable in the current directory. |
| `go install` | Build and copy the binary to `$GOBIN`. |
| `go test` | Run tests, benchmarks and fuzz tests. |
| `go fmt` | Rewrite code into the standard layout. |
| `go vet` | Report code that compiles but is probably wrong. |
| `go fix` | Rewrite code to newer idioms. Rebuilt around "modernizers" in Go 1.26. |
| `go mod` | Manage dependencies: `init`, `tidy`, `download`, `why`. |
| `go doc` | Documentation in the terminal. `go doc -http` opens a browser (1.25); `go doc pkg@v1.2.3` reads a specific version (1.27). |
| `go tool` | Lower-level tools: `pprof`, `trace`, `objdump`. |

`go build` compiles one package at a time, caches every package that hasn't changed, and links them with the runtime into a single binary. There's no virtual machine and no interpreter. A second build of an unchanged project is almost instant because of that cache.

Cross-compiling is two environment variables. This builds a Linux ARM binary from a Mac:

```bash
GOOS=linux GOARCH=arm64 go build -o app .
```

![Flowchart: the single go command drives everything: go run compiles and runs, go build produces an executable, go install puts a binary in GOBIN, go test runs tests, and go mod tidy manages module requirements](/diagrams/go/introduction-to-go.svg)

## Environment variables worth knowing

Before 2019 all Go code had to live inside one directory, `GOPATH`. Today each project is a module that can live anywhere. `GOPATH` survives only as the place where downloaded modules are cached and installed tools go. `go env` shows every setting; `go env -w NAME=value` sets one permanently.

| Variable | What it controls |
|---|---|
| `GOPATH` | Module cache and installed binaries. Default `~/go`. |
| `GOOS`, `GOARCH` | Target operating system and CPU when cross-compiling. |
| `GOPROXY` | Where modules are downloaded from. Default `https://proxy.golang.org,direct`. |
| `GOPRIVATE` | Module paths that must skip the public proxy, such as your company's repos. |
| `CGO_ENABLED` | `0` forces a pure-Go build with no C toolchain needed. |
| `GOTOOLCHAIN` | Which Go version to use. `auto` downloads a newer toolchain if `go.mod` asks for it. |
| `GOMAXPROCS`, `GOGC`, `GOMEMLIMIT` | Runtime tuning, covered in the concurrency and memory modules. |
| `GODEBUG` | Switches that keep old library behaviour for compatibility. |

## Releases and the compatibility promise

Go ships a release every six months, in February and August. A version like `1.27.3` is language version 1.27, patch 3. Each release gets security fixes until two newer ones are out, so at any time two versions are supported.

The Go 1 compatibility promise says a program written for Go 1.0 should still build and run with every later Go 1.x. When behaviour has to change, it's tied to the `go` line in your `go.mod` (for language changes, such as the loop variable fix in 1.22) or to a `GODEBUG` setting (for library changes), so a module keeps its old behaviour until it opts in. That's a big reason companies trust Go for services they'll run for a decade.

## Your first real program

```go
package main // "main" means: build an executable

import (
	"fmt"
	"runtime"
)

func main() {
	fmt.Println("Hello, Go!")
	fmt.Println("Built for:", runtime.GOOS, runtime.GOARCH)
	fmt.Println("CPUs:", runtime.NumCPU())
}
```

Save it as `main.go`, run `go mod init hello` once, then `go run .`. Every Go file starts by naming its package; `package main` with a `func main` is what makes a program rather than a library.

To try something without setting anything up, use the [Go Playground](https://go.dev/play). Documentation for the standard library and every public module is on [pkg.go.dev](https://pkg.go.dev).

## Questions interviewers ask

- **Why does Go reject unused imports and variables?** They're usually mistakes or leftovers, and keeping code free of them keeps it readable and builds fast.
- **What does Go have instead of classes and inheritance?** Structs with methods, embedding for composition, and interfaces satisfied implicitly.
- **What does `go build` produce?** One statically linked executable that includes the runtime. Nothing else needs installing.
- **How do you build for another platform?** Set `GOOS` and `GOARCH`, for example `GOOS=linux GOARCH=arm64 go build`.
- **What is `GOPATH` used for today?** The module cache and installed binaries. Code can live anywhere since modules arrived.
- **What is the Go 1 compatibility promise?** Code written for any Go 1.x keeps building and running on later 1.x releases; behaviour changes are gated by the `go` line or `GODEBUG`.
- **How often does Go release?** Every six months, February and August, with the two newest releases supported.
