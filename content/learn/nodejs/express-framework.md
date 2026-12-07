---
title: Express
summary: >-
  Express 5 in practice: routing and the new path syntax, middleware
  order, async handlers and error middleware, body parsing limits,
  structuring an app with routers, security middleware, testing with
  supertest, and when Fastify or Hono is the better choice.
status: published
updated: '2026-12-06'
level: beginner
---

# Express

An Express 4 app has an async handler:

```js
app.get("/orders/:id", async (req, res) => {
  const order = await db.findOrder(req.params.id); // throws: database down
  res.json(order);
});
```

When the database goes down, the request **hangs** until the client gives up. Express 4 didn't know about promises: the handler's rejected promise went nowhere, the error middleware never ran, and no response was sent. Teams wrapped every handler in an `asyncHandler()` helper to work around it.

**Express 5** (stable since 2024) forwards rejected promises to the error middleware. The same handler, when it throws an error with `status: 503`, now produces a 503 response through your error handler. If you maintain Express 4 code, upgrading removes a whole class of hung requests.

## The shape of an app

```js
import express from "express";

const app = express();
app.use(express.json({ limit: "100kb" })); // parse JSON bodies; 413 if larger

app.get("/users/:id", async (req, res) => {
  const user = await users.find(req.params.id);
  if (!user) return res.status(404).json({ error: "not found" });
  res.json(user);
});

app.use((err, req, res, next) => {          // error middleware: 4 parameters
  req.log?.error(err);
  res.status(err.status ?? 500).json({ error: err.status ? err.message : "internal error" });
});

app.listen(3000);
```

Unknown routes get Express's default 404; add your own `app.use((req, res) => ...)` after all routes to customise it.

## Middleware and order

Middleware are functions `(req, res, next)` that run **in the order they're registered**. Each either ends the response or calls `next()`; calling `next(err)` skips to the error middleware.

![Flowchart: an Express request passes through logging, security headers, the body parser and auth middleware to the route handler; any next(err) or thrown error skips ahead to the error handler at the end](/diagrams/nodejs/express-framework.svg)

Order is behaviour: auth registered after a route doesn't protect it; a body parser registered after a route means `req.body` is undefined there.

## Routers

Split an app by resource:

```js
// routes/orders.js
export const orders = express.Router();
orders.get("/", listOrders);
orders.post("/", requireAuth, createOrder);

// app.js
app.use("/orders", orders);
```

Keep handlers thin: parse and validate input, call a service function, send the result. Business logic in services is easier to test and reuse ([design patterns](/learn/javascript/design-patterns)).

## Express 5 changes worth knowing

| Change | Effect |
|---|---|
| Async errors forwarded | No more wrappers for async handlers |
| Path syntax (path-to-regexp 8) | Wildcards need a name: `/files/*path`, not `/files/*` (which now throws "Missing parameter name"); optional segments use braces: `/:file{.:ext}` |
| `req.body` | `undefined` when no body parser ran, rather than `{}` |
| `req.query` | A read-only getter; the default parser is simpler |
| Removed methods | `res.send(status)`, `req.param()` and other long-deprecated APIs |
| Node version | Node 18 or later |

## Security basics

- `helmet()` sets sensible security headers.
- `cors({ origin: ["https://app.example.com"] })` with explicit origins, never `*` with credentials.
- Body size limits on every parser.
- Rate limiting on login and other sensitive endpoints.
- `app.disable("x-powered-by")` (helmet does this).
- `app.set("trust proxy", 1)` behind exactly one proxy, so `req.ip` is the client's, not the proxy's.

More in [security best practices](/learn/nodejs/security-best-practices).

## Testing

Test the app over HTTP without opening a port, using `supertest`:

```js
import request from "supertest";

test("GET /users/:id returns 404 for unknown users", async () => {
  await request(app).get("/users/nope").expect(404);
});
```

Export `app` separately from the file that calls `listen`, so tests can import it ([integration testing](/learn/nodejs/integration-testing)).

## Express, Fastify or Hono?

| Framework | Strengths |
|---|---|
| **Express** | Ubiquitous, huge middleware ecosystem, simple; slower, less built in |
| **Fastify** | Fast, schema-based validation and serialisation, structured logging (pino), plugins with encapsulation |
| **Hono** | Tiny, web-standard `Request`/`Response`, runs on Node, Deno, Bun, Cloudflare Workers |
| **NestJS** | Opinionated architecture (modules, dependency injection) on top of Express or Fastify, for large teams |

Express is a fine default and what you'll meet most often. Choose Fastify for performance-sensitive APIs that benefit from schemas, and Hono for code that must run on edge runtimes too.

## Questions interviewers ask

- **What is middleware in Express?** A function `(req, res, next)` that can handle the request, change it, or pass it on with `next()`.
- **Why does middleware order matter?** Middleware runs in registration order; auth or parsers registered after a route don't apply to it.
- **How does Express 5 handle errors in async handlers?** Rejected promises are forwarded to the error middleware automatically.
- **How is error middleware different?** It has four parameters, `(err, req, res, next)`.
- **What changed in Express 5's route syntax?** Wildcards must be named (`*splat`) and optional parts use braces.
- **How do you test Express routes?** With supertest against the exported app, without listening on a port.
- **Why choose Fastify over Express?** Better performance, built-in schema validation and logging.
