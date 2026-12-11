---
title: Probability for engineers
summary: >-
  The probability behind tail latency, alerting, retries and A/B tests:
  independence, expected value, conditional probability and Bayes, and why
  averages hide the numbers your users actually feel.
status: published
updated: '2026-12-11'
level: intermediate
---

# Probability for engineers

Each backend service in a search system is slow only 1% of the time. The search page calls 100 of them in parallel and waits for all. Average latency looks great on every dashboard, yet users complain that search is slow most of the time.

They're right. If each call is independently slow with probability 0.01, the chance that *all 100* are fast is 0.99¹⁰⁰ ≈ 0.37. So 63% of searches wait on at least one slow call. Rare events stop being rare when you multiply them, and a little probability tells you exactly how fast that happens.

## Independent events multiply

![Flowchart: one backend call is slower than 1 second 1% of the time; a request that calls 10 backends waits on a slow call in 1 − 0.99^10, about 9.6%, of requests; scaling up to 100 backends, 63% of requests wait on a slow call](/diagrams/m-prob/fanout.svg)

For **independent** events, the probability that all happen is the product of their probabilities. The useful corollary: the chance that *at least one* of n independent things happens is 1 − (1 − p)ⁿ.

That one formula explains a lot:

- **Fan-out amplifies tail latency**, as above. That's why large systems track p99 and p99.9, and use hedged requests and timeouts.
- **Availability in series multiplies**: five services each at 99.9% in a request path give at most 0.999⁵ ≈ 99.5%.
- **Redundancy in parallel helps**: two independent replicas, each down 1% of the time, are both down only 0.01% of the time. The key word is *independent*: two replicas in the same rack, region or config push fail together.

## Expected value and averages

The **expected value** is the probability-weighted average outcome. It's how you compare options: a retry that succeeds 90% of the time and costs 50 ms adds an expected 5 ms if needed on 10% of requests.

But averages hide the tail. A service where 99 requests take 10 ms and 1 takes 5 seconds has a mean of about 60 ms, a number no user ever experiences. For latency, report **percentiles** (p50, p95, p99), which say "99% of requests were faster than this". And never average percentiles across servers: compute them from the combined data, or use histograms that can be merged (HDR histograms, Prometheus native histograms).

## Conditional probability and Bayes

![Flowchart: of 10,000 checks, a real incident occurs in 10; an alert that is 99% accurate fires on about 10 real incidents and on 1% of the 9,990 healthy checks, about 100 false alerts; so the probability an alert is real is about 9%, 10 out of 110](/diagrams/m-prob/bayes.svg)

**Conditional probability** P(A | B) is the probability of A given that B happened. **Bayes' rule** turns it around: P(A | B) = P(B | A) × P(A) / P(B).

The practical lesson is the **base rate**. An alert that catches 99% of real incidents and fires falsely on only 1% of healthy checks sounds excellent. But if real incidents are rare, 1 in 1,000 checks, then false alarms outnumber real ones ten to one, and on-call learns to ignore it. Before trusting a detector, a fraud model or a test, ask how common the thing it detects really is.

## Distributions you'll meet

- **Uniform**: every value equally likely. Good random IDs and jitter.
- **Normal (Gaussian)**: the bell curve, for sums of many small effects. Measurement noise.
- **Exponential and Poisson**: time between independent random arrivals, and the count per interval. Request arrivals are roughly Poisson, which is what queueing theory builds on.
- **Long-tailed** (log-normal, Pareto): latency, file sizes, users per customer. Most values are small, a few are huge, and the mean is dragged up by the tail. Most real system metrics look like this, which is another reason to use percentiles.

## A/B tests

An A/B test asks whether a difference is real or noise. The two mistakes to avoid:

- **Stopping early when it looks good** ("peeking"). Random fluctuations cross any threshold eventually. Fix the sample size in advance, or use a sequential method designed for peeking.
- **Testing many metrics and reporting the one that moved.** With 20 metrics at a 5% significance level, you expect one false positive. Choose the main metric first.

## Questions interviewers ask

- **Why does fan-out hurt tail latency?** The chance that at least one of n calls is slow is 1 − (1 − p)ⁿ, which grows quickly with n.
- **Why use percentiles instead of the average latency?** Latency is long-tailed, so the mean hides the slow requests users feel.
- **What is the availability of three 99.9% services in series?** About 0.999³ ≈ 99.7%.
- **What is the base rate fallacy?** Ignoring how rare an event is, so a detector's false positives swamp its true positives.
- **Why shouldn't you average p99s across servers?** Percentiles don't combine by averaging. Merge the underlying histograms instead.
