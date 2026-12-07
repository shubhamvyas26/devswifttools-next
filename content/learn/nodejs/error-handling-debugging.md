---
title: Errors and debugging
summary: >-
  Handling failure in Node services: operational errors versus bugs,
  error classes with codes and cause, where to catch, what to do on
  uncaughtException, graceful shutdown, and the debugging toolkit:
  the inspector, CPU profiles, heap snapshots and diagnostic reports.
status: published
updated: '2026-12-06'
level: intermediate
---

# Errors and debugging

At 3 a.m. the alert fires and the log says:

```text
Error: failed to load config
    at loadConfig (config.js:14:11)
```

Failed how? The code that produced it looks careful:

```js
try {
  config = JSON.parse(await readFile(path, "utf8"));
} catch (e) {
  throw new Error("failed to load config");
}
```

The original error, a missing file, a permission problem or a syntax error at a specific position, was caught and thrown away. Since ES2022, `Error` takes a `cause`, and Node prints the whole chain:

```js
} catch (e) {
  throw new Error(`load config ${path}`, { cause: e });
}
// Error: load config /etc/app.json
//   [cause]: SyntaxError: Expected property name or '}' in JSON at position 1
```

Good error handling in Node is mostly about keeping information like this, and about deciding which failures you can recover from and which mean the process should stop.

## Two kinds of errors

![Diagram: operational errors such as a timeout, a missing file or bad input are expected and handled with a retry, a 4xx response or a fallback; programmer errors such as reading a property of undefined are bugs, so the process logs, exits and is restarted](/diagrams/nodejs/error-handling-debugging.svg)

| Operational errors | Programmer errors (bugs) |
|---|---|
| Expected failures of a correct program | The program itself is wrong |
| A file is missing, a request times out, input is invalid, the database is down | `undefined is not a function`, a wrong argument type, a broken invariant |
| Handle them: retry, fall back, return a 4xx or 503 | Don't try to continue: log, fix the code |

The distinction decides what you do. An operational error is part of normal control flow. A bug means state may be corrupt, and the safest response is to crash and restart.

## Error classes with codes

Give errors a stable, machine-readable `code`, as Node's own errors do (`ENOENT`, `ERR_INVALID_ARG_TYPE`):

```js
class AppError extends Error {
  constructor(message, { code, status = 500, cause } = {}) {
    super(message, { cause });
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

throw new AppError("order not found", { code: "ORDER_NOT_FOUND", status: 404 });
```

Check `err.code`, never `err.message`, which you'll want to reword. `Error.isError(value)` (ES2026) reliably detects errors, even across realms. The [JavaScript errors lesson](/learn/javascript/error-handling) covers the language side.

## Where to catch

Catch where you can **do something**: retry, use a default, translate to an HTTP response. Elsewhere, let errors propagate, adding context with `cause` when it helps. In a web service, the usual shape is:

- **Low levels** throw specific errors (or let library errors through).
- **One error handler at the edge** maps them to responses: `AppError` with a status → that status and a safe message; anything else → 500 with a generic message. Log the full error with its stack and the request ID here, once.
- **Never send stack traces or raw database messages to clients**; they help attackers more than users.

Express 5 forwards rejected promises from async handlers to the error middleware automatically; Express 4 needed a wrapper ([Express](/learn/nodejs/express-framework)).

## When the process should die

```js
process.on("uncaughtException", (err, origin) => {
  logger.fatal({ err, origin }, "uncaught exception");
  process.exitCode = 1;
  shutdown(); // stop accepting work, then exit
});
```

After an uncaught exception or unhandled rejection, the process is in an unknown state. Log it, stop gracefully, and let the supervisor (systemd, Kubernetes, PM2) start a fresh process. Run several instances so one restart doesn't cause an outage.

**Graceful shutdown** on `SIGTERM`, which is how orchestrators stop containers:

1. Stop accepting new connections (`server.close()`), and fail the readiness check.
2. Let in-flight requests finish, with a deadline.
3. Close database pools and flush logs.
4. Exit. If the deadline passes, exit anyway.

## Debugging

| Tool | Use |
|---|---|
| `node --inspect app.js` | Attach Chrome DevTools (`chrome://inspect`) or VS Code: breakpoints, stepping, live console |
| `node --inspect-brk` | The same, paused on the first line |
| `debugger;` statement | A breakpoint in code, active when an inspector is attached |
| `node --cpu-prof` | Writes a `.cpuprofile` on exit; open it in DevTools to see where time goes |
| `node --heapsnapshot-near-heap-limit=2` | Captures heap snapshots before an out-of-memory crash |
| `v8.writeHeapSnapshot()` | A snapshot on demand, for comparing in DevTools |
| `node --report-on-fatalerror`, `--report-on-signal` | A JSON diagnostic report: stacks, heap, libuv handles, environment |
| `NODE_DEBUG=http,net` | Verbose logs from core modules |

For production, prefer signals you can turn on without restarting: a diagnostic report on `SIGUSR2`, or an inspector opened on demand with `inspector.open()` on a port that's only reachable privately. Never expose the inspector publicly: it allows running arbitrary code.

For memory leaks, the technique is the same as in browsers: compare heap snapshots and read retainer paths ([memory management](/learn/javascript/memory-management)). For slowness, a CPU profile first, then [event-loop metrics](/learn/nodejs/event-loop-internals).

## Questions interviewers ask

- **Operational errors versus programmer errors?** Operational errors are expected failures to handle; programmer errors are bugs, after which the process should restart.
- **How do you keep the original error when rethrowing?** `new Error(message, { cause: err })`.
- **Why check `err.code` instead of `err.message`?** Codes are stable; messages change.
- **What should happen after an `uncaughtException`?** Log, shut down gracefully, and let a supervisor restart the process.
- **How does graceful shutdown work?** On SIGTERM, stop accepting work, finish in-flight requests within a deadline, close resources, exit.
- **How do you debug a Node process?** `--inspect` with DevTools or VS Code; `--cpu-prof` and heap snapshots for performance and memory.
- **Why shouldn't you return stack traces to clients?** They reveal internals that help attackers.
