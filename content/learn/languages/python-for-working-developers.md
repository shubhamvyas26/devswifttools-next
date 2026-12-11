---
title: Python for working developers
summary: >-
  The Python you need beyond the basics: managing projects with uv, type
  hints that pay off, choosing between asyncio, threads and processes, what
  free-threading changes, and the classic traps.
status: published
updated: '2026-12-11'
level: intermediate
---

# Python for working developers

A script works on your laptop and fails on the server with `ModuleNotFoundError`. You install the package, and now a different library breaks, because the server already had another version of one of its dependencies installed globally for some other tool.

Python's biggest everyday problem was never the language. It was environments and dependencies. That's now largely solved: give every project its own environment and a lockfile, and let one tool manage both.

## Projects, environments and uv

![Flowchart: pyproject.toml lists dependencies and tool settings; uv resolves, installs and runs them with uv sync and uv run; it writes uv.lock with exact versions, which is committed; it creates a .venv with this project's own packages; and it installs Python 3.13 or 3.14 if it is missing](/diagrams/lang-python/env.svg)

- **`pyproject.toml`** is the standard place for a project's metadata, dependencies and tool settings (Ruff, pytest, mypy).
- A **virtual environment** (`.venv`) holds one project's packages, separate from the system Python and from other projects.
- **uv**, written in Rust, has become the default tool for most new projects: `uv init`, `uv add httpx`, `uv run pytest`. It installs Python itself, creates the environment, writes a lockfile and is many times faster than pip. Poetry and pip with `requirements.txt` still work, and you'll meet them in older code.
- **Ruff** replaces Flake8, isort and Black as one fast linter and formatter.

Commit the lockfile, never install packages into the system Python, and the bug above can't happen.

## Type hints that pay off

Python ignores type hints at run time, but checkers like **mypy** and **Pyright** (and the newer Rust-based ones, ty and Pyrefly) use them to catch bugs before you run anything:

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Order:
    id: int
    total: float
    note: str | None = None

def apply_discount(order: Order, pct: float) -> Order:
    return Order(order.id, order.total * (1 - pct / 100), order.note)
```

Use hints on function signatures and data classes, run the checker in CI, and use **Pydantic** to validate data coming from outside (APIs, config, JSON), since hints alone check nothing at run time. Python 3.14 evaluates annotations lazily (PEP 649), which removes the old need for quoted forward references.

## Concurrency, and what free-threading changes

![Flowchart: what is the code waiting on? For network calls, asyncio handles thousands of calls on one thread; for blocking I/O, threads, which also run in parallel on free-threaded 3.14; for CPU work, processes on the standard build; better still, do the heavy loop outside Python in NumPy, Polars or C extensions](/diagrams/lang-python/gil.svg)

For years, the **global interpreter lock** (GIL) meant only one thread ran Python code at a time. Threads still helped with waiting on I/O, but not with CPU-heavy work. That's changing:

- Python 3.13 shipped an experimental **free-threaded** build without the GIL, and 3.14 made it officially supported (`python3.14t`). Threads can now use all cores for pure Python code. It's an opt-in build for now, and extension libraries need to support it.
- For network-heavy code, **asyncio** handles thousands of concurrent requests on one thread. Use async libraries throughout (`httpx`, `asyncpg`), and never call blocking functions inside `async def`.
- For CPU-heavy work on the standard build, use `multiprocessing` or `ProcessPoolExecutor`, or better, push the loop into NumPy, Polars or a compiled extension, which release the GIL and run in C or Rust.

## Traps that bite

- **Mutable default arguments**: `def add(item, items=[])` shares one list across every call. Use `items=None` and create the list inside.
- **Late binding in closures**: `[lambda: i for i in range(3)]` all return 2, because they look up `i` when called. Bind it with `lambda i=i: i`.
- **`is` versus `==`**: `is` checks identity. Use it only for `None`.
- **Floats for money**: `0.1 + 0.2 != 0.3`. Use `decimal.Decimal` or integer cents.
- **Catching everything**: a bare `except:` also catches `KeyboardInterrupt` and hides bugs. Catch specific exceptions.

## Questions interviewers ask

- **What is the GIL?** A lock in CPython that lets one thread run Python bytecode at a time. Free-threaded builds since 3.13 remove it.
- **asyncio versus threads versus processes?** asyncio for many concurrent network waits, threads for blocking I/O, processes (or native libraries) for CPU-bound work on the standard build.
- **What does a virtual environment do?** It gives a project its own isolated set of packages.
- **Do type hints affect run time?** No. Checkers use them before running. Pydantic and similar tools validate at run time.
- **Why is a mutable default argument a bug?** Defaults are created once, when the function is defined, and shared across calls.
- **List versus tuple?** Lists are mutable. Tuples are immutable, hashable when their contents are, and can be dictionary keys.
