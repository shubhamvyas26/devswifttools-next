# Go course ↔ "Go: From Fundamentals to Internals" (owner's book, Claude-written, current to Go 1.27)

Source PDF: ~/Books/Go/Go-From-Fundamentals-to-Internals (1).pdf. Text: `pdftotext -layout` → scratchpad/book.txt.
Owner: "take all the chapters you can but dont change our approach" — follow the book's part/section order,
write every lesson in the approved voice (pointers lesson): opens with the bug, plain prose, tables, verified
snippets, version tags, ends with "Questions interviewers ask". Book facts/examples may be reused freely.

Module = book part. = published. Existing slugs keep their URLs.

1 fundamentals: introduction-to-go, project-structure, variables-and-constants, data-types, operators,
  control-structures, functions, arrays-slices-maps, pointers, structs, interfaces (1.11), error-handling
2 intermediate: advanced-functions, slices-internals, maps-internals, interfaces-internals, structs-internals,
  packages-and-modules, generics, standard-library
3 advanced: reflection, unsafe, memory-management, compiler-internals, runtime-internals
4 concurrency: go-concurrency, go-scheduler, goroutine-communication, channel-internals, sync-package,
  concurrency-patterns, goroutine-leaks, context-package
5 memory: garbage-collector, allocator-internals, stack-internals
6 backend: networking-fundamentals, networking-internals, http-apis, grpc-protobuf, database-programming,
  database-packages, messaging
7 performance: benchmarking, profiling-optimization, optimization, performance-troubleshooting
8 testing: testing-strategies (8.1 unit), advanced-testing, static-analysis
9 security: crypto-package (move back from security/), security-packages, application-security
10 architecture: design-principles, design-patterns, backend-architecture, distributed-systems
11 production: build-and-deployment, observability (replaces metrics-instrumentation + distributed-tracing;
  redirect both), production-operations
12–13 going-further: runtime-tour (Part 12), ecosystem (Part 13). Part 14 = reading list → resources.yaml.

Status 2026-12-06: all 63 lessons written in the approved voice and published (Parts 1–14; Part 14 became overlooked-topics).
