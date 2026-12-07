---
title: The OSI model
summary: >-
  The seven layers as a map for troubleshooting and for reading design
  docs: what each layer does, how it maps onto TCP/IP, what "layer 4" and
  "layer 7" mean for load balancers and firewalls, and how to debug from
  the bottom up.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: true
level: beginner
---
## A site that ping says is down

`expired.badssl.com` is a page kept broken on purpose by the [badssl.com](https://badssl.com/) project, for testing exactly this kind of problem. Here is what four everyday tools said about it on 7 December 2026, run from a MacBook (Apple M3, macOS 26.5.2):

```bash
ping -c 3 expired.badssl.com
# 3 packets transmitted, 0 packets received, 100.0% packet loss

nc -vz expired.badssl.com 443
# Connection to expired.badssl.com port 443 [tcp/https] succeeded!

openssl s_client -connect expired.badssl.com:443 -servername expired.badssl.com </dev/null
# Verify return code: 10 (certificate has expired)

curl -sS -o /dev/null https://expired.badssl.com/
# curl: (60) SSL certificate problem: certificate has expired
```

Ping says the host is unreachable. Netcat says it's answering. Both are telling the truth, and the page still doesn't load. Run the same four lines yourself; the results will match unless the badssl project changes the site.

## Why does the OSI model matter?

The OSI model, Open Systems Interconnection, splits the job of getting data from one program to another into seven layers, each stacked on the one below. It is defined in ITU-T Recommendation X.200, which is free to read ([X.200](https://www.itu.int/rec/T-REC-X.200-199407-I/en)). Each layer offers a service to the one above and uses the one below. It earns its place in three ways.

It gave networking a common set of words. The standard's own stated purpose is "a common basis for the coordination of standards development" ([X.200, section 1.1](https://www.itu.int/rec/T-REC-X.200-199407-I/en)), so that equipment and software from different makers can be built to talk to each other. That's why a vendor can sell you "a layer 4 load balancer" and you know what it will and won't look at.

It splits one hard problem into smaller ones. A layer only has to do its own job and trust the one below for the rest: the code that reads an HTTP request doesn't care whether the bits came over fibre or Wi-Fi.

And it tells you where to look when something breaks, which is the use you'll get from it most often.

The natural first check when a site won't load is `ping`. It's quick, it's on every machine, and "is the server there?" sounds like the right first question. Above, it gave the wrong answer: no echo replies came back, yet the server was there.

Each tool tests one thing. `ping` sends an ICMP echo request, a message of the IP layer ([RFC 792](https://www.rfc-editor.org/rfc/rfc792)). In the run above, no replies came back even though the site was up, so something on the path drops them. `nc` opens a TCP connection to a port, so it tests addressing, routing and whether a program is listening. `openssl s_client` adds the TLS handshake on top. `curl` adds the HTTP request on top of that. A tool that passes proves that its level and everything under it work. It proves nothing about anything above it.

So to find a fault you need two things: a list of the levels a request passes through, in order, and the tool that tests each one. The OSI model is that list. Its layer numbers are how engineers name these levels, which is why you'll hear "a layer 4 load balancer" or "it's a layer 7 problem".

![Flowchart of the badssl run: ping gets no echo replies, which says nothing about the site; nc to port 443 succeeds, so layers 1 to 4 work; openssl s_client reports the certificate has expired, so the fault is in TLS; curl fails with error 60 and the page is never sent](/diagrams/prep/osi-model/probe.svg)

Read the main column from the top: the first tool that fails, after the last one that passed, marks the layer to look at. Ping sits off to the side because ICMP isn't on the path a web request takes, so its result doesn't belong in that chain.

## Layers

![Diagram of the seven OSI layers from application at the top to physical at the bottom, with what each carries: HTTP, gRPC and DNS at layer 7, encoding and compression at 6, keeping a conversation open at 5, TCP and UDP segments and ports at 4, IP packets and routing at 3, Ethernet frames and MAC addresses at 2, and bits on fibre, copper or radio at 1; the bottom four are marked as handled by the operating system and hardware, the top three as handled by your application and libraries](/diagrams/prep/osi-model/layers.svg)

The split at layer 4 is the useful line in that picture: below it, the operating system and the network do the work; above it, your program and its libraries do.

The layers, from the top down. Each one's purpose below is the standard's, from sections 7.1 to 7.7 of X.200; the protocol examples are today's.

### Application

Layer 7 is the only layer your program touches directly: X.200 calls it "the sole means for the application process to access" the network (section 7.1.2.1). The program itself, a browser or a mail client, isn't the layer. The layer is the protocol the program speaks, such as HTTP for web pages ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)) or SMTP for sending email ([RFC 5321](https://www.rfc-editor.org/rfc/rfc5321)).

### Presentation

Layer 6 deals with how data is represented, so that two programs can understand each other's data without agreeing on every detail of the other's format; the standard calls this "syntax independence" (section 7.2.2.2). Translating between formats is its job, and the standard names data compression as one of the transformations it may apply. Today that's the `Content-Encoding: gzip` an HTTP response can carry ([RFC 9110](https://www.rfc-editor.org/rfc/rfc9110)). Encryption is often listed here too, but that's convention: the 1994 text of X.200 doesn't put it at this layer.

### Session

Layer 5 opens a conversation between two sides, keeps it orderly while data moves, and closes it cleanly (section 7.3.2.1). It can also mark synchronization points, checkpoints both sides agree on, so a conversation that goes wrong can be reset to a known state and carry on instead of starting over (section 7.3.1.4). In the internet's protocols there's rarely a separate session layer; the nearest everyday thing is TLS session resumption, which lets a returning client skip part of the handshake ([RFC 8446, section 2.2](https://www.rfc-editor.org/rfc/rfc8446)).

### Transport

Layer 4 carries data from one end to the other, between the two programs that are talking, and hides how reliable, efficient delivery is achieved (section 7.4.2.1). Its protocols run only at the two ends, never in the routers between (section 7.4.2.3). TCP splits a stream into numbered segments and puts them back in order at the far end ([RFC 9293](https://www.rfc-editor.org/rfc/rfc9293)); UDP sends single datagrams with no such promise ([RFC 768](https://www.rfc-editor.org/rfc/rfc768)). Port numbers, which pick the program on each machine, live here.

### Network

Layer 3 moves data between machines across networks and takes care of routing and relaying, so the transport layer never has to think about the path (section 7.5.2.1). On the internet this is IP: each router picks the next hop for each packet.

It doesn't switch off when both machines are on the same local network. IP still carries the packet; it just sends it straight to the destination instead of through a router: "If the destination is on a connected network, the datagram is sent directly to the destination host" ([RFC 1122, section 3.3.1](https://www.rfc-editor.org/rfc/rfc1122)).

### Data link

Layer 2 moves data between neighbouring devices, and it detects, and can sometimes correct, errors that happen at the physical layer (section 7.6.2.2). Ethernet and Wi-Fi work here: they carry data across the local network in units called frames, addressing each device by its hardware (MAC) address.

### Physical

Layer 1 is the "mechanical, electrical, functional and procedural means" of sending bits: the cables, connectors and radio signals, and the agreement on how a 1 is told apart from a 0 (section 7.7.2). It knows nothing about frames or addresses, only bits.

The standard predates almost every protocol named above, so where today's protocols sit is convention, not something X.200 says. That's most true of TLS, which people put at 6, 5 or "4.5" depending on who's talking. My read: don't argue about it, because nothing depends on the answer.

What actually moves between the layers is one message, wrapped again at each step. Each layer puts its own header in front of whatever the layer above handed it; an IP datagram, for example, is "an IP header followed by transport layer data" ([RFC 1122, section 1.3.3](https://www.rfc-editor.org/rfc/rfc1122)).

![Flowchart: an HTTP request GET / gets a TCP header to become a TCP segment, then an IP header to become an IP packet, then an Ethernet header to become an Ethernet frame; the frame crosses the wire as bits, and the receiver strips each header in reverse until its program reads GET /](/diagrams/prep/osi-model/wrap.svg)

This is why each tool in the opening tests one level: `nc` only builds the TCP and IP layers of this stack, so it can succeed while the TLS and HTTP parts above it would fail.

## OSI versus what actually runs

The internet runs on the TCP/IP model, which has four layers: application, transport, internet and link ([RFC 1122, section 1.1.3](https://www.rfc-editor.org/rfc/rfc1122)). The RFC says its application layer "essentially combines the functions of the top two layers -- Presentation and Application -- of the OSI reference model". The rest of the mapping is convention: session is usually folded into application too, internet lines up with OSI 3, and link with 1 and 2. In my experience, engineers use the OSI numbers 2, 3, 4 and 7 and rarely the others.

## Why the layer numbers matter in design

- A layer 4 load balancer forwards TCP or UDP connections by address and port without reading what's inside. AWS's Network Load Balancer is described as working at the fourth layer and handling millions of requests per second ([AWS docs](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html)). It can't route by URL, because it never reads one.
- A layer 7 load balancer ends the client's connection, decrypts it, and reads the HTTP request ([AWS HTTPS listeners](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/create-https-listener.html)), so it can send `/api` and `/images` to different services using rules evaluated per request ([AWS Application Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html)). AWS's rules can match on the host, path, headers, method, query string or source IP ([rule conditions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-condition-types.html)).
- Firewalls split the same way. A security group rule names a protocol, a port range and a source ([AWS security groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html)): layer 4. A web application firewall rule can look for SQL injection inside the request ([AWS WAF](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-sqli-match.html)): layer 7.
- If TLS ends at the load balancer, the hop from the balancer to your servers uses whatever protocol you set for that target group ([AWS target groups](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html)). Choose plain HTTP there and traffic inside your network is unencrypted.

## Debugging from the bottom up

When something can't connect, walk up the layers and stop at the first one that fails:

1. Layers 1 and 2: is the interface up, is the cable or Wi-Fi connected?
2. Layer 3: does `traceroute` reach the host's network? Remember that a silent `ping` can mean ICMP is filtered, as above.
3. Layer 4: does `nc -vz host 443` connect?
4. TLS: does `openssl s_client -connect host:443 -servername host` finish the handshake? Expired or mismatched certificates show up here.
5. Layer 7: does `curl -v` get the status you expect?

At step 3 the way it fails matters. If the host is up but nothing listens on the port, its TCP stack answers the connection attempt with a reset ([RFC 9293, section 3.10.7.1](https://www.rfc-editor.org/rfc/rfc9293)) and you get "connection refused" at once. If a firewall silently drops the packets, nothing answers, and you wait until your own timeout gives up. Measured on the same MacBook:

| Case | Command | What came back | Time, median |
|---|---|---|---|
| Nothing listening | the Python below, 7 runs | Connection refused | 0.047 ms |
| Nobody answers | `/usr/bin/time -p nc -z -G 5 -w 5 192.0.2.1 443`, 5 runs | Nothing | 5.01 s |

```bash
python3 - <<'EOF'
import socket, time, statistics
times = []
for _ in range(7):
    s = socket.socket(); t = time.perf_counter()
    try: s.connect(("127.0.0.1", 1))
    except ConnectionRefusedError: times.append((time.perf_counter() - t) * 1000)
    s.close()
print(f"refused in {statistics.median(times):.3f} ms (median)")
EOF
```

`192.0.2.1` comes from a range reserved for documentation ([RFC 5737](https://www.rfc-editor.org/rfc/rfc5737)), so nothing on the internet answers it. The refusal stayed on one machine, so it shows only how quickly an answer comes back, not a network delay. The second number isn't the network's: it's whatever timeout you chose, and that's the point. A refusal is fast and means something answered with a reset, usually the host with nobody listening, though a firewall set to reject can do the same. A timeout means something on the way is dropping your packets.

There's one place this walk misleads you: a load balancer. `nc` to the balancer's address succeeds because the balancer itself accepts the connection, even when every server behind it is dead. The fault then shows up only at layer 7, as an HTTP error from the balancer: a 503 when the target group has no registered targets, a 502 or 504 when registered targets are dead or too slow ([ALB troubleshooting](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html)). If every target fails its health checks at once, an AWS load balancer keeps sending traffic to all of them anyway, which it calls failing open ([target group health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html)). Behind a balancer, run the same walk again from inside the network, against a server's own address.

## Questions interviewers ask

1. **What's the difference between a layer 4 and a layer 7 load balancer?** Layer 4 forwards connections by address and port; layer 7 reads the HTTP request and can route by host, path or header.
2. **Which layer do TCP and IP belong to?** TCP is layer 4, transport; IP is layer 3, network.
3. **Ping fails but you suspect the site is fine. What do you check?** Whether the port accepts a TCP connection (`nc -vz`), then the TLS handshake, then the HTTP response; ICMP is often filtered.
4. **Why do engineers still use OSI when the internet runs TCP/IP?** Its layer numbers are a shared shorthand for where a component works and where a fault is.
5. **What does a connection timeout suggest versus "connection refused"?** Refused means something answered with a reset, usually the host with nothing listening on that port; a timeout usually means packets are being dropped on the way.

## Sources

- ITU-T, [Recommendation X.200](https://www.itu.int/rec/T-REC-X.200-199407-I/en), the OSI basic reference model
- [RFC 1122](https://www.rfc-editor.org/rfc/rfc1122), requirements for internet hosts, including the four TCP/IP layers
- [RFC 792](https://www.rfc-editor.org/rfc/rfc792), ICMP, including echo request and reply
- [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), TCP, including the reset sent to a closed port
- AWS, [Network Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/network/introduction.html) and [Application Load Balancer](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html) overviews, [ALB rule conditions](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/rule-condition-types.html) [ALB target groups](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-target-groups.html), [HTTPS listeners](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/create-https-listener.html), [health checks](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html) and [troubleshooting](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html)
- AWS, [security groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) and [WAF SQL injection rule statement](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-sqli-match.html)
- [badssl.com](https://badssl.com/) ([source](https://github.com/chromium/badssl.com)), deliberately broken test sites
- [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737), the documentation range that `192.0.2.1` comes from
- Measurements: Apple M3, 8 GB, macOS 26.5.2, run on 7 December 2026. Refusal timed with Python 3.14.3 (script above); timeout timed with `/usr/bin/time -p` around macOS `nc`; probes used OpenSSL 4.1.0 and curl 8.7.1
