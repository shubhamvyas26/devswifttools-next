---
title: Sockets and ports
summary: >-
  What a port really is, how one server port serves thousands of clients,
  the calls a server makes, and the limits you hit in production: backlogs,
  file descriptors and ephemeral ports.
status: published
updated: '2026-12-11'
level: intermediate
---

# Sockets and ports

You start your server in Docker and it logs "listening on port 3000". From your laptop, `curl localhost:3000` gets "connection refused". Inside the container, the same `curl` works.

The server is listening on `127.0.0.1:3000`, which is the container's own loopback interface. Connections from outside the container arrive on a different interface, and nothing is listening there. Change the bind address to `0.0.0.0` (all interfaces) and it works. That one detail, which address a socket is bound to, explains a whole family of "works locally, refused remotely" bugs.

## Ports and the five-tuple

An IP address gets a packet to a machine. A **port**, a number from 0 to 65535, gets it to a program on that machine. Servers listen on well-known ports (22 for SSH, 443 for HTTPS, 5432 for Postgres), and on Linux, ports below 1024 need extra privileges to bind.

A **socket** is the operating system's handle for one end of a conversation. Your program gets a file descriptor, then reads and writes it like a file. The key fact is how the OS tells connections apart:

![Flowchart: one listening socket on 0.0.0.0:443 feeds an accept queue of completed handshakes; accept() hands out connection 1 from 198.51.100.7:51000, connection 2 from 198.51.100.7:51001 and connection 3 from 203.0.113.4:40022, all to port 443. A connection is identified by protocol, source IP, source port, destination IP and destination port](/diagrams/net-sockets/tuple.svg)

Every TCP connection is identified by its **five-tuple**: protocol, source IP, source port, destination IP, destination port. All your clients connect to the same `:443`, but each comes from a different address or source port, so the tuples differ. That's how one port serves a million connections. The client's source port is an **ephemeral port** the OS picks for it, by default from 32768 to 60999 on Linux.

## The calls a server makes

![State diagram: socket() creates a socket; bind(:443) gives it an address; listen(backlog) makes it a listening socket; accept() returns a new socket for each connection while the listening socket keeps listening; the connection socket is read, written and finally closed](/diagrams/net-sockets/lifecycle.svg)

1. `socket()` creates the endpoint.
2. `bind()` attaches it to an address and port. Bind to `0.0.0.0` (or `[::]` for IPv6 and IPv4) to accept connections on every interface. Bind to `127.0.0.1` to accept only local ones, which is the safe default for admin ports and local databases.
3. `listen(backlog)` marks it as a server socket. The kernel completes handshakes on its own and queues finished connections.
4. `accept()` takes the next connection off that queue and returns a **new** socket for it. The listening socket keeps listening.

A client just calls `socket()` and `connect()`, and the OS picks the source port. Every web framework and HTTP client does these calls for you, but the errors they produce come straight from this list.

## Limits you hit in production

### The accept queue

If your server is slow to call `accept()`, finished connections pile up in the queue. When it's full, new ones are dropped and clients see timeouts. The queue's size is the smaller of your `backlog` argument and `net.core.somaxconn` (4096 by default on current Linux kernels).

### File descriptors

Every socket is a file descriptor, and processes have a limit, often 1,024 by default. A busy server hits "too many open files" long before it runs out of CPU. Raise `ulimit -n` (or `LimitNOFILE` in systemd) for servers.

### Ephemeral ports

A client talking to one destination can have at most one connection per source port: around 28,000 with the default range. Add TIME_WAIT, which holds each closed port for 60 seconds, and a client that opens a new connection per request runs out at a few hundred requests per second. The error is `EADDRNOTAVAIL`, "cannot assign requested address". The real fix is connection reuse. Widening the port range only buys time.

### "Address already in use"

Restart a server quickly and `bind()` may fail because old connections on that port are in TIME_WAIT. Servers set `SO_REUSEADDR` to allow it. `SO_REUSEPORT` goes further and lets several processes bind the same port, with the kernel spreading connections between them, which is how many servers scale across CPU cores.

## Seeing what's open

- `ss -tlnp` lists listening TCP sockets and the process behind each one (`lsof -iTCP -sTCP:LISTEN` on macOS).
- `ss -tan state time-wait | wc -l` counts TIME_WAIT sockets.
- `nc -vz host 5432` checks whether a port is reachable at all.

Read the error carefully, too. **Connection refused** means a machine answered but nothing listens on that port. A **timeout** usually means a firewall or security group dropped the packet, or the host is unreachable.

## Questions interviewers ask

- **What is a socket?** An OS handle for one end of a network conversation, used through a file descriptor.
- **How can one port serve many clients?** Connections are identified by the full five-tuple, and each client has a different source address or port.
- **What does bind to 0.0.0.0 versus 127.0.0.1 mean?** All interfaces versus loopback only. The second is unreachable from other machines and from outside a container.
- **Connection refused versus timeout?** Refused means the host replied that nothing is listening. A timeout means no reply, usually a firewall drop.
- **What is the listen backlog?** The queue of completed handshakes waiting for `accept()`. When it's full, new connections are dropped.
- **Why might a client run out of ports?** Opening a new connection per request with TIME_WAIT holding each closed port. Pool your connections.
