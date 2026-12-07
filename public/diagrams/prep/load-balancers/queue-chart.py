# Regenerates queue.svg and queue.dark.svg: open requests on the slow server over time,
# same model as the simulation in load-balancers.md (10 servers, one 5x slower, seed 1).
import heapq, random, hashlib, sys, pathlib

def trace(pick, servers=10, load=0.8, requests=200_000, seed=1, every=5000.0):
    rng = random.Random(seed); mean = 10.0
    speed = [5.0] + [1.0] * (servers - 1)
    busy_until = [0.0] * servers; done = [[] for _ in range(servers)]
    rate = load * servers / mean; t, rr, nxt, pts = 0.0, 0, 0.0, []
    for _ in range(requests):
        t += rng.expovariate(rate)
        for q in done:
            while q and q[0] <= t: heapq.heappop(q)
        while t >= nxt: pts.append((nxt / 1000, len(done[0]))); nxt += every
        open_ = [len(q) for q in done]
        if pick == "rr": s, rr = rr % servers, rr + 1
        else: s = min(range(servers), key=open_.__getitem__)
        start = max(t, busy_until[s])
        busy_until[s] = start + rng.expovariate(1 / mean) * speed[s]
        heapq.heappush(done[s], busy_until[s])
    return pts

rr, lc = trace("rr"), trace("lc")
here = pathlib.Path(__file__).parent
sha = hashlib.sha1(pathlib.Path(__file__).read_bytes()).hexdigest()
W, H, L, R, T, B = 640, 360, 70, 20, 30, 50
xmax = max(x for x, _ in rr); ymax = 16000
X = lambda x: L + x / xmax * (W - L - R); Y = lambda y: H - B - y / ymax * (H - T - B)
for name, fg, grid, c1, c2 in (("queue.svg", "#1f2328", "#d0d7de", "#cf222e", "#0969da"),
                               ("queue.dark.svg", "#e6edf3", "#30363d", "#ff7b72", "#79c0ff")):
    o = [f"<!-- src-sha1: {sha} -->",
         f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="system-ui, sans-serif" font-size="12" role="img" aria-label="Open requests on the slow server over time">']
    for y in range(0, ymax + 1, 4000):
        o.append(f'<line x1="{L}" x2="{W-R}" y1="{Y(y):.1f}" y2="{Y(y):.1f}" stroke="{grid}"/>')
        o.append(f'<text x="{L-8}" y="{Y(y)+4:.1f}" text-anchor="end" fill="{fg}">{y:,}</text>')
    for x in range(0, int(xmax) + 1, 50):
        o.append(f'<text x="{X(x):.1f}" y="{H-B+18}" text-anchor="middle" fill="{fg}">{x}</text>')
    o.append(f'<text x="{(L+W-R)/2}" y="{H-10}" text-anchor="middle" fill="{fg}">simulated seconds</text>')
    o.append(f'<text x="16" y="{(T+H-B)/2}" text-anchor="middle" fill="{fg}" transform="rotate(-90 16 {(T+H-B)/2})">open requests on the slow server</text>')
    for pts, col in ((rr, c1), (lc, c2)):
        o.append(f'<polyline fill="none" stroke="{col}" stroke-width="2.5" points="' + " ".join(f"{X(x):.1f},{Y(y):.1f}" for x, y in pts) + '"/>')
    o.append(f'<text x="{X(xmax*0.55):.1f}" y="{Y(rr[int(len(rr)*0.55)][1])-12:.1f}" fill="{c1}" text-anchor="end">round robin</text>')
    o.append(f'<text x="{W-R}" y="{Y(0)-8:.1f}" fill="{c2}" text-anchor="end">least connections: stays near zero</text>')
    o.append("</svg>")
    (here / name).write_text("\n".join(o) + "\n")
print("round robin end:", rr[-1], " least connections peak:", max(y for _, y in lc))
