---
title: CPU scheduling
summary: >-
  How the kernel decides which thread runs next, what a context switch
  costs, how Linux's EEVDF scheduler works, and why CPU limits in containers
  cause latency spikes.
status: published
updated: '2026-12-11'
level: intermediate
---

# CPU scheduling

Your API runs in Kubernetes with a CPU limit of 2. Average CPU use is 40%, nowhere near the limit, yet p99 latency jumps from 30 ms to 300 ms several times a minute. Adding replicas barely helps.

The pod is being **throttled**. A CPU limit isn't "2 cores". It's a budget: 200 ms of CPU time in every 100 ms window. Your runtime started 16 threads, one per core on the node, and when a burst of requests arrives, all of them run at once and use the budget in about 12 ms. For the remaining 88 ms of that window, the kernel won't run your process at all. Average use looks low, but requests that land in those gaps wait.

## What the scheduler does

A machine has a few dozen cores and usually thousands of threads. Most of them are blocked, waiting for I/O, a timer or a lock. The **scheduler** decides which of the runnable ones gets each core, and for how long:

![Sequence diagram: the scheduler runs web thread A on core 0 and web thread B on core 1; A blocks on a database query so the scheduler runs batch job C on core 0; B's time slice is up so it runs log shipper D on core 1; when A's data is back the scheduler runs A on the next free core. A switch costs a few microseconds plus cold caches afterwards](/diagrams/os-sched/timeline.svg)

A thread gives up the core when it blocks, or the kernel takes it away when its **time slice** ends (**preemption**), so one busy thread can't starve the rest. Switching costs more than it looks: the **context switch** itself (saving and restoring registers, switching address spaces between processes) takes a few microseconds, and afterwards the new thread finds the caches full of someone else's data.

## How Linux chooses

Since kernel 6.6 (2023), Linux's default scheduler is **EEVDF** (Earliest Eligible Virtual Deadline First), which replaced the Completely Fair Scheduler used since 2007. The idea is still fairness: each thread accumulates "virtual runtime", and threads that have had less CPU than their fair share get to run first. EEVDF adds a deadline for each thread, so latency-sensitive threads that ask for short slices get the CPU sooner without having to be given a bigger share.

You can influence the decision:

- **nice** values (from -20 to 19) change a thread's share. `nice -n 10 ./batch-job` makes a background job yield to everything else.
- **Real-time** policies (`SCHED_FIFO`, `SCHED_RR`) always run before normal threads. They're for audio and control systems, and a busy real-time thread can freeze a machine.
- **CPU affinity** (`taskset`) pins threads to particular cores, which keeps caches warm and is common for latency-critical work.
- **sched_ext** (since kernel 6.12) lets you load a whole scheduling policy written in eBPF, without patching the kernel. Some large companies use it to tune scheduling per workload.

## Why CPU limits cause spikes

![Flowchart: a container limit of 2 CPUs means 200 ms of CPU every 100 ms period; when 8 threads are busy at once they use the 200 ms in 25 ms; the container is then throttled for 75 ms, requests wait and p99 latency jumps; the fix is to size thread pools to the limit and set GOMAXPROCS](/diagrams/os-sched/limits.svg)

Containers are limited by the **cgroup** CPU controller using a quota and a period (100 ms by default). When the quota runs out, every thread in the container waits for the next period. You can see it in the metrics: `container_cpu_cfs_throttled_periods_total` in Prometheus, or `nr_throttled` in the cgroup's `cpu.stat` file.

The fixes:

- **Match the runtime to the limit.** Go 1.25 and later sets `GOMAXPROCS` from the container's CPU limit automatically; older versions need it set by hand or the `automaxprocs` library. The JVM is container-aware, but check `-XX:ActiveProcessorCount` and your thread pool sizes. Node's libuv thread pool defaults to 4.
- **Use requests, and be careful with limits.** A CPU request guarantees a share under contention without throttling. Many teams set requests and leave CPU limits off for latency-sensitive services, while keeping memory limits.
- **Watch throttling, not just usage.** A pod at 40% average use can be throttled badly.

## Load average

`uptime` and `top` show three **load averages**: the average number of threads that were running or waiting to run over 1, 5 and 15 minutes. On Linux, threads blocked in uninterruptible disk I/O count too. Compare it to your core count: a load of 8 on 16 cores is fine, a load of 40 means threads are queuing.

## Questions interviewers ask

- **What is a context switch, and why is it expensive?** Saving one thread's state and loading another's. It costs microseconds plus cold caches.
- **What is preemption?** The kernel taking the CPU from a running thread when its slice ends, so no thread can hog a core.
- **How does Linux schedule threads?** EEVDF since kernel 6.6: fair shares by virtual runtime, with deadlines that favour threads asking for short slices.
- **Why does a container with low average CPU have latency spikes?** CPU throttling: the quota is used up in a burst and the container waits for the next period.
- **Request versus limit for CPU in Kubernetes?** A request is a guaranteed share used for placement. A limit is a hard quota enforced by throttling.
- **What is load average?** The average number of runnable (and on Linux, uninterruptibly waiting) threads over time. Compare it to the core count.
