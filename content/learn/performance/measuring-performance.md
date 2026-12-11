---
title: Measuring performance
summary: >-
  Latency, throughput and percentiles, why averages mislead, how to run
  benchmarks you can trust, load testing, and the Core Web Vitals that
  measure what users feel in the browser.
status: published
updated: '2026-12-11'
level: beginner
---

# Measuring performance

A team rewrites a hot function and their microbenchmark shows it's 40% faster. In production, p99 latency gets worse. The benchmark ran the same small input a million times, so everything sat in CPU cache, and the new version allocated more memory, which only hurt once the garbage collector was under real load.

Performance work starts and ends with measurement, and bad measurements are worse than none, because they make you confident. Measure what users actually experience, with realistic inputs and enough runs to tell signal from noise.

## The average hides the slow requests

![Flowchart: of 1,000 requests, the mean is 62 ms, which no user felt; p50 is 12 ms, the typical request; p99 is 2.1 s, so 10 users per 1,000 wait this long](/diagrams/perf-measure/pct.svg)

- **Latency**: how long one operation takes. **Throughput**: how many complete per second. They interact: pushing throughput up raises latency, as the queueing lesson shows.
- **Report percentiles**: p50 (median) for the typical case, p95 and p99 for the tail. Latency distributions are long-tailed, so the mean is dragged around by outliers and describes nobody.
- **The tail matters more than it looks**: a page that makes 50 backend calls hits each service's p99 on most loads, and your heaviest users make the most requests.
- **Record histograms**, not pre-computed percentiles, so you can combine data from many servers correctly.
- Beware **coordinated omission**: a load generator that waits for each response before sending the next one stops sending during a stall, and under-reports exactly the slow periods. Tools like wrk2, k6 and Gatling's open models send at a fixed rate.

## A benchmark you can trust

![Flowchart: start with a question such as whether the new parser is faster on real input; use realistic, production-like input and warm up the JIT and caches; run many times and compare distributions with benchstat, hyperfine or JMH; explain the result by profiling to see why it changed](/diagrams/perf-measure/bench.svg)

- **Ask a specific question**, and benchmark the operation that matters, with realistic data sizes and shapes.
- **Use the right harness**: Go's `testing.B` with `-benchmem` and **benchstat**, Java's **JMH**, Rust's **criterion** or **divan**, **hyperfine** for whole commands, **pytest-benchmark** or **pyperf** for Python. They handle warm-up, repetition and statistics.
- **Compare distributions**, not single numbers. Run each version many times, and treat differences inside the noise as no difference.
- **Control the machine**: same hardware, no other load, fixed CPU frequency if you can. Laptops on battery throttle.
- **Watch for dead-code elimination**: compilers delete work whose result is unused, producing impossibly fast results.
- **Explain the result** with a profile before believing it.

## Load testing

Microbenchmarks test a function. **Load tests** (k6, Gatling, Locust, Vegeta) test the system: send production-like traffic at increasing rates and watch latency percentiles, error rates and resource use. Find the **knee** where latency starts climbing sharply, and keep normal peak load well below it. Test in an environment that resembles production, including data volumes, or the results won't transfer.

## What users feel in the browser

For web pages, Google's **Core Web Vitals** measure user experience from real visits:

- **LCP** (Largest Contentful Paint): when the main content appears. Good is under 2.5 s.
- **INP** (Interaction to Next Paint, which replaced FID in 2024): how quickly the page responds to clicks and key presses. Good is under 200 ms.
- **CLS** (Cumulative Layout Shift): how much content jumps around. Good is under 0.1.

Lab tools (Lighthouse, WebPageTest) help debug. **Real-user monitoring** (the `web-vitals` library, CrUX data) tells you what users on real phones and networks experience, at the 75th percentile.

## Questions interviewers ask

- **Why report p99 instead of average latency?** Latency is long-tailed, and the mean hides the slow requests that many users actually hit.
- **Latency versus throughput?** Time per operation versus operations per second.
- **What makes a microbenchmark misleading?** Unrealistic inputs, no warm-up, too few runs, dead-code elimination, and noisy machines.
- **What is coordinated omission?** A load tester that stops sending during stalls, under-reporting latency in exactly the bad periods.
- **What are Core Web Vitals?** LCP, INP and CLS: loading, responsiveness and visual stability measured from real users.
