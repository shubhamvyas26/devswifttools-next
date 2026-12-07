---
title: Building HTTP APIs
summary: >-
  net/http for real services: routing with method patterns, handlers that
  validate and answer with the right status, middleware, server and client
  timeouts, connection pooling, CSRF protection, graceful shutdown,
  pagination and idempotency.
status: published
updated: '2026-12-06'
level: intermediate
---

# Building HTTP APIs

An upstream payment provider has an outage. It accepts connections but never answers. Within ten minutes your service has 40,000 goroutines, uses 3 GB of memory, and stops responding to its own health checks:

```go
resp, err := http.Get(providerURL + "/charges/" + id)
```

`http.Get` uses `http.DefaultClient`, which has **no timeout**. Every request to the stuck provider waits forever, holding a goroutine and a connection. Go's `net/http` is good enough for production out of the box, except for a handful of defaults like this one. This lesson covers building an API with it, and the settings to change.

## Routing

Since Go 1.22 the standard `ServeMux` matches methods and path wildcards, which covers what most services used a third-party router for:

```go
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", getUser)
mux.HandleFunc("POST /users", createUser)
mux.HandleFunc("GET /files/{path...}", serveFile) // {path...} matches the rest

func getUser(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	// ...
}
```

A request to a known path with the wrong method gets `405 Method Not Allowed` with an `Allow` header, automatically. When two patterns overlap, the more specific one wins. Routers like `chi` still add conveniences such as route groups, but they're no longer required.

## A handler that does it properly

```go
type CreateUserReq struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

func (s *Server) createUser(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // refuse bodies over 1 MB
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()

	var req CreateUserReq
	if err := dec.Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, errorBody("invalid JSON"))
		return
	}
	if req.Name == "" || !strings.Contains(req.Email, "@") {
		writeJSON(w, http.StatusUnprocessableEntity, errorBody("name and a valid email are required"))
		return
	}

	u, err := s.store.CreateUser(r.Context(), req)
	if err != nil {
		slog.ErrorContext(r.Context(), "create user", "err", err)
		writeJSON(w, http.StatusInternalServerError, errorBody("internal error"))
		return
	}
	w.Header().Set("Location", "/users/"+u.ID)
	writeJSON(w, http.StatusCreated, u)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}
```

The points that matter:

- **Cap the body.** Without `MaxBytesReader`, a client can send gigabytes.
- **Validate everything** from the client, and answer with a status that tells it what went wrong.
- **Pass `r.Context()` down.** It's cancelled when the client disconnects, so the database query stops too.
- **Log the real error, send a generic one.** A driver's error message helps an attacker more than the user.
- **Order matters when writing:** set headers, then `WriteHeader(status)`, then the body. The first `Write` sends `200` implicitly, and headers set after that are ignored.

### Status codes worth using precisely

| Code | Meaning |
|---|---|
| 200, 201, 204 | OK; created (with a `Location` header); success with no body |
| 400 | The request is malformed |
| 401 / 403 | Not authenticated / authenticated but not allowed |
| 404, 409 | Not found; conflicts with the current state |
| 422 | Well-formed but fails validation |
| 429 | Too many requests (send `Retry-After`) |
| 500, 502, 503, 504 | Our bug; bad upstream; temporarily unavailable; upstream timed out |

## Middleware

Cross-cutting behaviour wraps the handler, like layers of an onion: a request passes inward through each layer and the response back out.

```go
func logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		slog.InfoContext(r.Context(), "request",
			"method", r.Method, "path", r.URL.Path, "took", time.Since(start))
	})
}

handler := recoverer(logging(auth(mux)))
```

![Flowchart: a request passes inward through the recoverer, logging and auth middleware to the router and handler, and the response passes back out through the same layers in reverse](/diagrams/go/http-apis.svg)

Typical layers: panic recovery, logging, tracing, authentication, rate limiting, compression, CORS. Since Go 1.25, `http.CrossOriginProtection` provides CSRF defence for browser-facing endpoints by checking the `Sec-Fetch-Site` and `Origin` headers, with no tokens to manage.

## Server timeouts

The zero-value `http.Server` has no timeouts either. Set them:

```go
srv := &http.Server{
	Addr:              ":8080",
	Handler:           handler,
	ReadHeaderTimeout: 5 * time.Second,   // slow-header (Slowloris) attacks
	ReadTimeout:       15 * time.Second,
	WriteTimeout:      30 * time.Second,
	IdleTimeout:       120 * time.Second, // keep-alive connections
}
```

For handlers that legitimately run long, such as streaming or big exports, use `http.NewResponseController(w)` to extend that one request's deadlines rather than raising them for everyone. Its `Flush` method also sends partial output, for server-sent events and token streams.

## Graceful shutdown

On deploy, stop accepting new connections and let in-flight requests finish:

```go
ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
defer stop()

go func() {
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}()

<-ctx.Done()
shutdownCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
defer cancel()
srv.Shutdown(shutdownCtx) // waits for active requests, up to 20 s
```

## The client

Build one client, configure it, and reuse it everywhere:

```go
var client = &http.Client{
	Timeout: 10 * time.Second, // the whole exchange, including reading the body
	Transport: &http.Transport{
		MaxIdleConns:          100,
		MaxIdleConnsPerHost:   20, // the default is 2
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   5 * time.Second,
		ResponseHeaderTimeout: 5 * time.Second,
	},
}

req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)
resp, err := client.Do(req)
if err != nil {
	return err
}
defer resp.Body.Close()
```

Three rules keep the connection pool healthy:

- **Reuse the client.** A new `Transport` per request means a new connection per request.
- **Close every body**, and read it to the end, so the connection goes back to the pool.
- **Raise `MaxIdleConnsPerHost`** for services that call one host heavily. With the default of 2, a burst of 50 concurrent requests opens 48 connections that are closed again as soon as they finish, piling up in `TIME_WAIT`.

A non-2xx status isn't an error from `client.Do`: check `resp.StatusCode` yourself.

## API design habits

- **Pagination**: offset (`?limit=20&offset=40`) is simple but slow on deep pages and skips or repeats rows when data changes. Cursor pagination (`?after=<last id>`) is fast and stable; prefer it for large sets.
- **Idempotency**: for `POST`s that clients may retry, accept an `Idempotency-Key` header, store the result under it, and replay the stored result on a retry. That's how payment APIs avoid double charges.
- **Versioning**: `/v1/` in the path is the simplest. Within a version, add fields freely, but never remove one or change what it means.
- **Authentication and authorization**: work out who the caller is (session cookie, API key, or a JWT, which is signed, not encrypted), then check on every request what they may do.
- **Documentation**: an OpenAPI spec in the repository, next to the code.

## Questions interviewers ask

- **What's wrong with `http.Get` in a service?** The default client has no timeout, so a stuck upstream hangs goroutines forever.
- **Why must you close the response body?** Otherwise the connection can't return to the pool, and you leak connections and memory.
- **Which server timeouts should you set?** At least `ReadHeaderTimeout`; usually also read, write and idle timeouts.
- **How do you route by method and path parameter with the standard library?** Patterns like `"GET /users/{id}"` and `r.PathValue("id")`, since Go 1.22.
- **What happens if you set a header after writing the body?** It's ignored: headers go out with the first write.
- **How do you shut a server down gracefully?** Catch the signal, then `srv.Shutdown(ctx)`, which stops accepting and waits for active requests.
- **How do you make a POST safe to retry?** An idempotency key whose stored result is replayed on retry.
- **Offset or cursor pagination?** Cursor for large or changing data; offset only for small, stable sets.
