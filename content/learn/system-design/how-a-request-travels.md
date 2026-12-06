---
title: How a request travels
summary: >-
  What happens between typing an address and seeing the page, hop by hop, from
  DNS and the TCP and TLS handshakes to the load balancer, app server, cache and
  database, with the real time each step takes.
status: published
updated: '2026-12-07'
level: intermediate
---
## Posting a letter to a shop

Say you want to order shoes from a shop in another city by post. First you need its address, so you look it up in a directory. Then you write your letter and post it. It travels through sorting offices to the shop, where the person at the front desk passes it to whichever clerk is free. The clerk checks the stock list on the wall, or walks to the back room to look in the big ledger if the list doesn't say. Then the clerk writes back, and the reply travels home to you.

Opening a web page is the same trip, done in a fraction of a second. You type `shop.example.com/shoes` and press Enter. Your browser looks up the shop's address, opens a line to it, makes the line private, and sends a request. At the shop, a load balancer, the front desk, hands the request to one of many app servers, the clerks. The app server checks a cache, the list on the wall, and only if it must, a database, the ledger in the back room. Then the answer travels back.

System design interviews are built on this trip. Every design you will draw later, a URL shortener, a chat app, a feed, is these same pieces arranged for a different job. So it pays to know what each hop does and, just as much, how long it takes. This page follows one request all the way, with real numbers at each step.

## How long things take

Before the trip, a sense of scale. The figures below come from the well-known list "Latency numbers every programmer should know", first put together by Jeff Dean and Peter Norvig, and from typical measured internet round trips. Latency means waiting time: how long from asking to getting the answer. Hardware keeps changing, so read these as sizes, not exact values. A millisecond (ms) is a thousandth of a second. A microsecond (µs) is a thousandth of a millisecond, and a nanosecond (ns) is a thousandth of a microsecond.

| What | Typical time | What it depends on |
|---|---|---|
| Read from a computer's own memory | about 100 ns | Very little |
| Read a random spot on an SSD | tens of µs to about 150 µs | The drive |
| Read a random spot on a spinning hard disk | about 10 ms | The arm has to move to the right place |
| Round trip between two machines in one data centre (a building full of servers) | about 0.1 to 0.5 ms | The network gear |
| Round trip within one city, wired | about 1 to 10 ms | Your provider |
| Round trip London to New York | about 70 to 80 ms | Distance; cables don't run straight |
| Round trip California to the Netherlands | about 150 ms | Distance |
| Extra on a mobile network, per round trip | about 20 to 100 ms | Signal strength, 4G or 5G |

A round trip is a message going there plus the reply coming back. A data centre holds racks of computers joined by fast cables, which is where a big site's machines live. Round trips across the world are slow for a reason nobody can fix: light in a glass fibre travels at about 200,000 km per second, two-thirds of its speed in empty space. London to New York is about 5,600 km in a straight line, so even a perfect straight cable would need 56 ms for a round trip. Real ones take 70 to 80 ms.

Notice the jumps. Reading memory is 1,000 to 5,000 times faster than one round trip inside a data centre, and a round trip across an ocean is hundreds of times slower again. That one fact shapes most designs: **the slow part of a web request is usually the number of round trips, not the work the computers do.**

## Step 1: Finding the address (DNS)

Computers on the internet find each other by IP address, a number like `203.0.113.10`, the way phones find each other by phone number. People prefer names like `shop.example.com`. DNS, the Domain Name System, is the internet's phone book: it turns a name into an IP address.

Your browser first checks whether it looked this name up recently, then asks your computer's operating system, which keeps its own short list. If neither knows, the question goes to a resolver. A resolver is a server whose job is to find answers to DNS questions for you. It is usually run by your internet provider, or it is a public one like Google's 8.8.8.8 or Cloudflare's 1.1.1.1.

If the resolver doesn't know the answer either, it works it out by asking three kinds of server in turn, the way you would find a street in a strange country: first the country, then the city, then the street.

![dns](/diagrams/prep/how-a-request-travels/dns.svg)

The root servers know who is in charge of each ending, such as `.com` or `.org`. There are 13 root server names, each answered by many machines around the world, well over a thousand in total. The `.com` servers know which name servers hold the records for `example.com`. Those name servers, set up by the shop and labelled "Shop's DNS" in the diagram, give the final answer: the IP address, plus a time to live, or TTL, which says how many seconds the answer may be kept and reused. Here it is 300 seconds, five minutes.

Each question is one round trip. DNS normally sends its questions over UDP, a way of sending a single message with no setup first, so there is no handshake to pay for. And in practice the resolver almost never asks all three. It has the `.com` servers' addresses saved from earlier, since those change rarely and come with TTLs of a day or two. So a lookup usually costs one round trip from you to the resolver plus one from the resolver to the shop's name server.

**Time:** 0 ms if your browser or computer still has the answer saved. How long that lasts depends on the TTL, explained above, which many big sites set to between 20 seconds and a few minutes; browsers also keep their own copy for about a minute. About 10 to 50 ms when the resolver has it saved. 100 ms or more when it has to ask a far-away name server, and several hundred in a bad case.

## Step 2: Opening a private line (TCP and TLS)

Now the browser knows where to send the request. The request itself is written in HTTP, the HyperText Transfer Protocol. A protocol is an agreed set of rules for a conversation, and HTTP's rules say how to ask for a page and how to answer. The browser's request reads `GET /shoes`, which means "send me the page at /shoes". The server's answer starts with a status code: `200 OK` means "here it is", and `404 Not Found` means there is no such page. HTTPS is the same HTTP sent over a private line, and the S, for secure, is the TLS step below.

Before the request can be sent, two handshakes happen.

### TCP: making sure messages arrive

Data crosses the internet in packets, small pieces of at most about 1,500 bytes on most networks, each finding its own way through routers, the sorting offices of the internet. Packets can arrive out of order, or not at all. TCP, the Transmission Control Protocol, fixes that. It numbers every packet, puts them back in order at the other end, and sends again any that went missing.

Before sending data, TCP has both sides agree to talk and agree on where their packet numbering starts. This is the three-way handshake: the browser sends SYN ("can we talk?"), the server answers SYN-ACK ("yes, can you hear me?"), and the browser sends ACK ("yes"). The browser can send its first data straight after that ACK, so the handshake costs **one round trip**.

### TLS: keeping messages private

Packets pass through many machines you don't control: the café's Wi-Fi, your provider, routers in between. Without protection, any of them could read your password or change the page. TLS, Transport Layer Security, is what puts the S in HTTPS. It does two jobs. It encrypts the messages, scrambling them so only the two ends can read them. And it proves the server really is `shop.example.com`, using a certificate: a document naming the site, signed by a certificate authority, a company your browser already trusts.

In TLS 1.3, the current version, the browser opens with a list of the ciphers, ways of scrambling, it understands, plus its half of a shared secret key. The server answers with its choice, its half of the key and its certificate. That is **one more round trip**. The older TLS 1.2, still in use on some servers, needs **two**.

![handshake](/diagrams/prep/how-a-request-travels/handshake.svg)

Only then does the browser send the actual request, which costs one more round trip: the request out, the page back.

**Time:** with TLS 1.3 over TCP, three round trips before the first byte of the page arrives: one for TCP, one for TLS, one for the request. From London to a server in New York at 75 ms each, that is 225 ms, plus the DNS lookup, plus however long the server takes to think. With TLS 1.2 it would be four round trips, 300 ms.

### Paying for the handshakes less often

Because round trips are the expensive part, a lot of engineering goes into avoiding them.

The first trick is reusing the line. Once a connection is open, the browser keeps it and sends its next requests, for the page's pictures, styles and scripts, along the same line, with no new handshakes. HTTP/2, the second big version of HTTP, goes further and lets many requests share one connection at the same time.

The second is a newer transport called QUIC, used by HTTP/3. It does the transport handshake and the TLS 1.3 handshake together, so a new connection costs **one** round trip before the request instead of two. When you come back to a site you visited recently, it can send the request in the very first message, **zero** extra round trips. TLS 1.3 over TCP has a similar shortcut for returning visitors, but it only removes the TLS round trip: the TCP handshake still costs one, so the best case there is one extra round trip, not zero. Both shortcuts come with a catch: an attacker who copies that first message could send it again, so servers only accept requests this way when doing them twice is harmless, such as loading a page, never placing an order.

The third is to make each round trip shorter by moving closer. A CDN, a content delivery network, keeps copies of a site's files on servers in many cities. For anything the CDN has a copy of, if the nearest copy is 10 ms away instead of 75, every round trip shrinks by the same factor, and the 225 ms of handshakes and request becomes 30.

## Step 3: The front desk (the load balancer)

A busy shop doesn't run on one server. It runs on many identical app servers, so that it can serve more people at once and keep working when one breaks. Something has to stand in front of them and decide which one gets each request. That is the load balancer. The IP address DNS gave you is really the load balancer's.

The load balancer picks a server by a simple rule. Round robin means taking turns: first, second, third, back to first. Least connections means sending each request to whichever server has the fewest requests in progress right now, which works better when some requests take much longer than others.

It also does health checks. Every few seconds it asks each server a tiny question, such as "are you OK?", and stops sending traffic to any server that fails to answer a few times in a row. That is how one broken server out of ten turns into "slightly less capacity" rather than "one in ten customers sees an error".

Often the load balancer is also where TLS ends. It holds the certificate, decrypts the request, and passes it on to an app server over the shop's own private network. Then the app servers don't each need the certificate or spend time on encryption.

**Time:** the load balancer sits in the same data centre as the app servers, so it adds well under a millisecond.

## Step 4: The clerk, the list and the ledger

### The app server

The app server runs the shop's own code. It reads the request, checks who you are if you are logged in, gathers the data the page needs, and builds the response, usually a page of HTML, the language web pages are written in, or data for an app.

Good app servers are stateless: they keep nothing about you between requests. Your shopping basket and your login live in the cache or the database, not in one server's memory. That is what lets the load balancer send each request to any server, and it is what makes a crashed server harmless: there was nothing on it that only it knew. If a server did keep your basket in its own memory, every one of your requests would have to go back to that same server, and a crash would empty your basket.

### The cache

The data the page needs, say the list of shoes and their prices, lives in the database. But databases are slower to ask, and most visitors ask for the same popular pages. So the app server first checks a cache, a store that keeps recent answers in memory, like the stock list pinned on the wall. Redis and Memcached are the two best-known.

When the answer is in the cache, that is a cache hit, and it comes back in well under a millisecond: one round trip inside the data centre plus a read from memory. When it isn't, that is a cache miss. The app server asks the database, then saves the answer in the cache with a TTL, so the next visitor gets a hit.

![inside](/diagrams/prep/how-a-request-travels/inside.svg)

The arrows show one request: the load balancer picks app server 1, which asks the cache, and asks the database only on a miss. The dotted arrows are the other servers the load balancer could have picked.

A little arithmetic shows why caches are everywhere. Say a cache hit takes 0.5 ms, and a miss costs that 0.5 ms for checking the cache plus 5 ms for the database, a typical indexed lookup (see the next part). If 90% of requests hit, the average is 0.9 × 0.5 + 0.1 × 5.5 = 0.45 + 0.55 = 1 ms. Without the cache every request takes 5 ms. That is five times faster, and the database gets one-tenth of the questions, so it can serve ten times as many visitors.

### The database

The database is the shop's ledger: the place where data is kept safely, written to disk so it survives a power cut. It answers questions such as "all shoes in size 7 under 50". To answer quickly, it uses indexes. An index is like the index at the back of a book: instead of reading every page to find "TCP", you look it up and jump to page 212. With an index, finding a few rows among millions takes a handful of steps. Without one, the database reads every row, which for millions of rows can take seconds.

**Time:** a simple lookup that uses an index usually takes about 1 to 5 ms, counting the round trip from the app server, and this page uses 5 ms for its sums. It is fastest when the data is already in the database's memory and slower when it must be read from disk, which is one reason databases are given as much memory as possible. A query that has to scan many rows can take hundreds of milliseconds or more.

## Step 5: The way back

The app server sends its response back through the load balancer, which encrypts it and sends it across the internet to you. That return journey is the second half of the request's round trip, already counted above.

Your browser then reads the HTML and finds that it needs more: style sheets, scripts, pictures. It asks for those over the connection it already has open, or from a CDN, so they don't pay the handshakes again. When enough has arrived, it draws the page.

## Adding it up

Here is one first visit from London to a shop whose servers are in New York, with a round trip of 75 ms and TLS 1.3 over TCP. The DNS answer is saved at the resolver, and the page data is in the cache.

| Step | Round trips | Time |
|---|---|---|
| DNS lookup, resolver has it | one, to a nearby resolver | about 20 ms |
| TCP handshake | 1 | 75 ms |
| TLS 1.3 handshake | 1 | 75 ms |
| Request out and response back | 1 | 75 ms |
| Load balancer, app server, cache hit | inside the data centre | about 5 ms |
| **First byte of the page arrives** | | **about 250 ms** |

About 225 of those 250 ms are spent waiting on the cable across the Atlantic. The servers' own work is about 5 ms. If the database had been asked as well, that might add 5 ms. If the page could be served from a CDN copy 10 ms away, the three round trips would cost 30 ms instead of 225. This is why, in system design interviews, so many answers come down to "fewer round trips" and "put it closer to the user".

## Common mistakes

The most common mistake is to assume the servers are the slow part. Look at the sum above: 5 ms of work, 225 ms of waiting. Making the code twice as fast saves 2 or 3 ms. Removing one round trip saves 75.

The second is forgetting that DNS answers are kept for their TTL. If you move a site to a new IP address, people whose resolvers saved the old answer keep going to the old address until the TTL runs out. With a TTL of one day, that is up to a day. Teams planning a move lower the TTL to a few minutes a day or so beforehand.

The third is forgetting that a cache can be out of date. When a price changes in the database, the cache still holds the old price until its TTL runs out or the code deletes the cached copy. A short TTL means fresher data but more misses, and a long one means fewer misses but staler data. Deciding how stale is acceptable is part of the design: a shoe description can be an hour old, a bank balance can't.

The fourth is letting app servers keep state, such as a logged-in user's basket held in one server's memory. It works on one server and breaks the day there are two, or the day that server restarts.

The last is a single load balancer. If every request goes through one machine, that machine going down takes the whole shop with it. Real systems run at least two, so one can take over when the other fails.

## Questions interviewers ask

- **What happens when you type a URL and press enter?** DNS lookup, TCP and TLS handshakes, the HTTP request through a load balancer to an app server, which reads a cache or database, then the response back.
- **Where does the time go on a first visit?** Mostly in network round trips, about one each for TCP, TLS and the request itself; server work is usually a few milliseconds.
- **How do you make a page load faster for distant users?** Cut round trips (connection reuse, TLS 1.3, HTTP/3) and move content closer with a CDN.
- **Why must app servers be stateless?** So any server can handle any request, and servers can be added, removed or restarted freely.
- **What's the risk of a long DNS TTL?** Changing the address takes up to the TTL to reach everyone; lower it before a planned move.
