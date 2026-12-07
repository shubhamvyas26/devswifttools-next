---
title: Virtual machines and containers
summary: >-
  How virtual machines and containers isolate software, what a hypervisor
  and a container runtime each share and virtualise, the trade-offs in
  start-up time, density and isolation, and where Kubernetes, serverless
  and microVMs fit.
status: published
updated: '2026-12-07'
level: beginner
---
## "It works on my machine"

A team's report generator worked on every developer laptop and failed in production with a font error. Production had a slightly older version of a system library the PDF renderer depended on. Fixing it meant asking operations to upgrade a library on shared servers, which might break the two other apps running there. Once the service shipped as a container image, the exact library versions travelled with it, and the server only needed to run containers.

Both virtual machines and containers solve "run this software, isolated, anywhere". They do it at different layers.

## The two models

![Side-by-side stacks: on the left, physical hardware runs a hypervisor, which runs three virtual machines, each with its own guest operating system kernel, libraries and app; on the right, physical hardware runs one host operating system and a container runtime, which runs three containers that each hold only an app and its libraries and all share the host kernel](/diagrams/system-design/vm-vs-container.svg)

**A virtual machine** emulates a whole computer. A **hypervisor** (KVM, Xen, VMware ESXi, Hyper-V) splits the physical machine's CPU, memory, disks and network among VMs, and each VM boots its own full operating system. Cloud instances such as EC2 are VMs.

**A container** is an ordinary process on the host, fenced off by kernel features: **namespaces** give it its own view of files, processes, network and users, and **cgroups** cap how much CPU and memory it may use. Containers share the host's kernel and carry only the app and its libraries, packaged as an **image**. Docker popularised them; containerd and CRI-O run them in Kubernetes.

## Compared

| | Virtual machine | Container |
|---|---|---|
| Virtualises | Hardware | The operating system's view |
| Includes | A full guest OS | App and libraries only |
| Size | Gigabytes | Megabytes |
| Start-up | Tens of seconds to minutes | Milliseconds to seconds |
| Density per server | Tens | Hundreds |
| Isolation | Strong: separate kernels | Weaker: a kernel bug can affect every container |
| Different OS per workload | Yes, Windows next to Linux | Must match the host kernel's family |

## Why containers took over application deployment

- **The same image everywhere:** laptop, CI and production run identical bytes, so "works on my machine" mostly disappears.
- **Fast, dense, cheap:** start in seconds, pack many per machine, scale quickly.
- **Clean separation of jobs:** developers own what's in the image, operations own where images run.
- **Immutable deploys:** ship a new image rather than patching servers in place, and roll back by running the previous image.

## Where each is used

- **VMs** are the isolation boundary between cloud customers, and the home of workloads that need their own kernel or OS.
- **Containers** run on top of those VMs, orchestrated by **Kubernetes**, which schedules containers across a cluster, restarts failed ones, rolls out new versions, and gives each service a stable name; see [service discovery](/learn/system-design/service-discovery).
- **MicroVMs** such as Firecracker combine both: VM-level isolation that starts in about a hundred milliseconds. AWS Lambda and Fargate run on them, which is how serverless platforms safely run strangers' code side by side.
- **Serverless functions** hide all of it: you upload code, and the platform runs it in containers or microVMs on demand.

## Cautions

- Containers are **not a security boundary by default**. Don't run them as root, drop unneeded kernel capabilities, and use gVisor, Kata or microVMs for untrusted code.
- **Images go stale.** Rebuild regularly and scan them for known vulnerabilities.
- **Containers are disposable.** Anything written inside one is lost when it's replaced; keep state in databases, object storage or volumes. This is the same rule that makes apps [scale out](/learn/system-design/scalability).

## Questions interviewers ask

1. **What's the main difference between a VM and a container?** A VM virtualises hardware and runs its own kernel; a container is an isolated process sharing the host's kernel.
2. **Why do containers start faster?** There's no operating system to boot; starting one is starting a process.
3. **Are containers as isolated as VMs?** No; they share a kernel, so untrusted code needs extra sandboxing or microVMs.
4. **What do namespaces and cgroups do?** Namespaces limit what a process can see; cgroups limit how much it can use.
5. **Where does Kubernetes fit?** It schedules and manages containers across a cluster of machines, usually VMs.
