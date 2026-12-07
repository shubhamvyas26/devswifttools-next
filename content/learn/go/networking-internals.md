---
title: Networking in Go, under the hood
summary: >-
  The net package's Conn, Listener and Dialer, deadlines and why they're
  absolute, the pure-Go DNS resolver, and the network poller that lets one
  goroutine per connection scale to hundreds of thousands of connections.
status: published
updated: '2026-12-06'
level: advanced
---

# Networking in Go, under the hood

A chat server sets a 30-second deadline on each new connection to drop idle clients. Users complain that they're disconnected mid-conversation, always about 30 seconds after joining, however much they type:

```go
func handle(c net.Conn) {
	defer c.Close()
	c.SetDeadline(time.Now().Add(30 * time.Second))
	for {
		msg, err := readMsg(c)
		if err != nil {
			return // fires at 30 s, busy or not
		}
		broadcast(msg)
	}
}
```

A deadline in Go is an absolute point in time, not a timeout per call. Set once, it expires 30 seconds after the connection opened, whatever happened since. For an idle timeout, push it forward before every read. This lesson covers the `net` package's model and the runtime machinery under it, which is what lets you write plain blocking code like this for every connection.

## The net package

| Type | What it is |
|---|---|
| `net.Conn` | A stream connection: `Read`, `Write`, `Close`, `LocalAddr`, `RemoteAddr`, and three deadline setters. `*net.TCPConn`, `*tls.Conn` and `net.Pipe` all implement it. |
| `net.Listener` | Accepts incoming connections: `Accept`, `Close`, `Addr`. |
| `net.Dialer` | Configurable outbound connections: timeout, keep-alive, local address. Tries IPv6 and IPv4 in parallel ("happy eyeballs"). |
| `net.PacketConn` | Datagrams: `net.ListenPacket("udp", ":53")`, with `ReadFrom` and `WriteTo`, one datagram per call. |

The classic server is a loop that accepts and hands each connection to its own goroutine:

```go
ln, err := net.Listen("tcp", ":9000")
if err != nil {
	log.Fatal(err)
}
for {
	conn, err := ln.Accept()
	if err != nil {
		log.Println(err)
		continue
	}
	go handle(conn)
}
```

And outbound connections go through a `Dialer` with a context, so the caller's deadline and cancellation apply:

```go
d := net.Dialer{Timeout: 3 * time.Second, KeepAlive: 30 * time.Second}
conn, err := d.DialContext(ctx, "tcp", "example.com:443")
```

## Deadlines

`SetDeadline`, `SetReadDeadline` and `SetWriteDeadline` take an absolute `time.Time`. When it passes, any blocked or future I/O on that connection fails with an error for which `errors.Is(err, os.ErrDeadlineExceeded)` is true. Pass the zero `time.Time` to clear it.

For an idle timeout, extend the deadline before each operation:

```go
for {
	c.SetReadDeadline(time.Now().Add(30 * time.Second))
	msg, err := readMsg(c)
	if err != nil {
		return
	}
	broadcast(msg)
}
```

Deadlines are implemented as runtime timers that wake the waiting goroutine with an error, so they cost almost nothing to set and reset.

## The network poller

`conn.Read(buf)` looks like it blocks. If Go really blocked an OS thread per connection, 100,000 connections would need 100,000 threads, each with a megabyte or more of stack. Instead:

1. Every socket is put in **non-blocking** mode. A read with no data waiting returns `EAGAIN` immediately rather than waiting.
2. On `EAGAIN`, the runtime registers the socket with the operating system's event mechanism and **parks the goroutine**. The thread goes off to run other goroutines.
3. When the OS reports the socket readable, the scheduler marks the goroutine runnable, and its `Read` tries again and returns data.

![Sequence diagram: a goroutine calls Read on a non-blocking socket with no data, gets EAGAIN, so the runtime registers the socket with epoll and parks the goroutine while its thread runs other goroutines; when the kernel reports the socket readable, the scheduler makes the goroutine runnable and its Read retries and returns the data](/diagrams/go/networking-internals.svg)

The event mechanism differs per platform, behind one interface:

| OS | Mechanism |
|---|---|
| Linux | `epoll`, edge-triggered |
| macOS, BSDs | `kqueue` |
| Windows | I/O completion ports, completion-based rather than readiness-based |

The scheduler checks the poller whenever it looks for work. The result is the best of both models: one goroutine per connection, a few kilobytes each, with plain sequential code, and an event loop underneath doing what a hand-written C server would. That's why the [scheduler lesson](/learn/go/go-scheduler) says network I/O costs no threads, while blocking file I/O and system calls do.

## DNS

Go has two resolvers and picks one automatically:

| Resolver | How it works |
|---|---|
| Pure Go | Reads `/etc/resolv.conf` and `/etc/hosts` and speaks DNS itself. A lookup is just a parked goroutine. |
| cgo | Calls the C library's `getaddrinfo`, which ties up a thread for the lookup but honours every system setting, such as LDAP or mDNS configuration. |

Force one with `GODEBUG=netdns=go` or `netdns=cgo`; add `+1` (`netdns=go+1`) to log which was chosen. Go's resolver has no cache of its own. Every new connection resolves again, which is one more reason connection pooling matters, and why high-rate clients sometimes add a small caching resolver.

## TCP options

`*net.TCPConn` adds TCP-specific settings. `SetNoDelay(true)` is the default in Go: it turns off Nagle's algorithm, so small writes go out at once instead of waiting to be batched, which is what request/response protocols want. TCP keep-alive probes are on by default for dialed and accepted connections, every 15 seconds; `net.KeepAliveConfig` (Go 1.23) tunes the idle time, interval and count.

## How net/http fits on top

`net/http` is built from these pieces. The server's `ListenAndServe` is the accept loop above, plus a goroutine per connection, request parsing, keep-alive handling and timeouts. The client's `http.Transport` keeps a pool of idle connections per host, dials with a `net.Dialer`, and runs TLS through `crypto/tls`. The [HTTP APIs lesson](/learn/go/http-apis) covers both from the outside, including the settings worth changing.

## Questions interviewers ask

- **How does Go handle 100,000 connections without 100,000 threads?** Sockets are non-blocking; a goroutine that would block is parked and its socket registered with epoll, kqueue or IOCP; it's woken when the socket is ready.
- **Is a `net.Conn` deadline a per-call timeout?** No. It's an absolute time; reset it before each operation for an idle timeout.
- **What error do you get when a deadline passes?** One that satisfies `errors.Is(err, os.ErrDeadlineExceeded)`.
- **What's the difference between Go's two DNS resolvers?** The pure-Go one parks a goroutine; the cgo one uses the C library and ties up a thread, but follows all system settings.
- **Does Go cache DNS results?** No, not in the standard resolver.
- **Is Nagle's algorithm on for Go TCP connections?** No. Go sets `TCP_NODELAY` by default.
- **What does "edge-triggered" mean for epoll?** It reports changes in readiness, not the state itself, so the reader must drain until `EAGAIN`.
