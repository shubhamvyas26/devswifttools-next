---
title: 'Containers: namespaces and cgroups'
summary: >-
  A container is an ordinary Linux process with limits on what it can see
  and use. How namespaces, cgroups v2, image layers and seccomp fit
  together, and what happens when a container hits its memory limit.
status: published
updated: '2026-12-11'
level: intermediate
---

# Containers: namespaces and cgroups

A pod keeps restarting with `OOMKilled`. The app's own metrics say its heap never goes above 300 MB, and the memory limit is 512 MiB. The team raises the limit to 1 GiB, and a week later it's OOMKilled again.

The limit applies to everything the container's processes use, not just the heap: thread stacks, the runtime's own memory, native libraries, memory-mapped files and, depending on how it's counted, some of the file cache. A JVM, Node or Python process uses quite a bit beyond its heap. Once you see a container as a normal process inside a cgroup, the kernel's accounting and the restarts make sense.

## A process with walls

![Flowchart: your process is an ordinary Linux process; namespaces control what it can see, such as PIDs, network, mounts and users; cgroups v2 control what it can use, such as CPU, memory and I/O; image layers give it its own root file system through overlayfs; and seccomp and capabilities control which system calls and privileges it gets](/diagrams/os-containers/parts.svg)

There is no "container" object in the Linux kernel. Docker, containerd and Podman build one from four kernel features:

- **Namespaces** change what the process can **see**. In a new PID namespace it's PID 1 and sees only its own children. A network namespace gives it its own interfaces, IP and ports. A mount namespace gives it its own file system tree. User namespaces can map root inside to an unprivileged user outside.
- **cgroups** (control groups) limit what it can **use**: CPU quota, memory, I/O bandwidth, number of processes. Modern distributions and Kubernetes use **cgroups v2**, a single unified hierarchy. Kubernetes has put v1 support into maintenance and plans to remove it.
- An **image** gives it its own root file system: read-only layers stacked with **overlayfs**, plus a thin writable layer on top.
- **seccomp, capabilities and LSMs** (AppArmor, SELinux) restrict what it's **allowed** to do: Docker's default seccomp profile blocks a few dozen risky system calls, and most root capabilities are dropped.

From the host, a container's processes show up in `ps` like any others. That's also why containers start in milliseconds, unlike virtual machines: nothing boots. And it's why they're a weaker boundary than VMs: every container shares the host's kernel. For untrusted code, use sandboxes that add a layer, such as gVisor, or micro-VMs like Firecracker and Kata Containers.

## What happens at the memory limit

![Flowchart: when usage reaches memory.max, for example 512 MiB, the kernel first reclaims memory by dropping page cache and swapping if allowed; if it is still over, the OOM killer kills the process with exit code 137, and Kubernetes restarts the pod with reason OOMKilled](/diagrams/os-containers/oom.svg)

When a cgroup reaches its `memory.max`, the kernel first tries to reclaim memory inside it, mostly by dropping file cache. If that isn't enough, the OOM killer kills a process in the cgroup. Exit code 137 (128 + SIGKILL) and the reason `OOMKilled` are the signs. CPU works differently: as the scheduling lesson showed, a container over its CPU quota is throttled, never killed.

To keep a service under its limit:

- **Leave headroom for non-heap memory.** For the JVM, size the heap as a percentage (`-XX:MaxRAMPercentage=75`) rather than a fixed `-Xmx`. For Node, set `--max-old-space-size` below the limit. Go 1.19 and later honour `GOMEMLIMIT` as a soft target for the garbage collector.
- **Measure what the kernel measures.** Look at the cgroup's `memory.current` and `memory.stat`, or `container_memory_working_set_bytes` in Prometheus, which is what the kubelet uses. That's the number compared to the limit, not your heap metric.
- **Set requests equal to limits for memory**, for predictable behaviour. Memory can't be throttled, so overcommitting it ends in OOM kills.

## Looking inside

```sh
cat /proc/self/cgroup                          # which cgroup am I in?
cat /sys/fs/cgroup/memory.max                  # my memory limit
cat /sys/fs/cgroup/cpu.stat                    # nr_throttled, throttled_usec
nsenter -t <pid> -n ss -tlnp                   # run a host tool in the container's network namespace
```

`nsenter` is especially handy for debugging minimal images that have no shell or tools: you use the host's tools inside the container's namespaces.

## Mistakes that bite

### Running as root inside the container

Root in a container is root on the host's kernel, limited only by the dropped capabilities and seccomp. Set `USER` in the Dockerfile, use a read-only root file system where you can, and never mount the Docker socket into an app container.

### Runtimes that ignore the limits

Older runtimes read the host's CPU and memory, not the container's, and size thread pools and heaps for a 64-core, 256 GB machine. Recent Java, .NET, Go and Node versions are container-aware, but check yours.

## Questions interviewers ask

- **What is a container, technically?** A normal process isolated with namespaces, limited with cgroups, given its own root file system from an image, and restricted with seccomp and capabilities.
- **Namespaces versus cgroups?** Namespaces control what a process can see. cgroups control how much it can use.
- **Container versus virtual machine?** Containers share the host kernel and start in milliseconds. VMs run their own kernel on virtual hardware, a stronger boundary.
- **What happens when a container exceeds its memory limit?** The kernel tries to reclaim, then the OOM killer kills a process: exit code 137.
- **And when it exceeds its CPU limit?** It's throttled until the next period, not killed.
- **Why is running as root in a container risky?** It shares the host kernel, so a kernel bug or a misconfiguration can turn container root into host root.
