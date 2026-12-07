---
title: Virtual machines and containers
summary: >-
  How virtual machines and containers isolate software, what a hypervisor
  and a container runtime each share and virtualise, the trade-offs in
  start-up time, density and isolation, and where Kubernetes, serverless
  and microVMs fit.
status: published
updated: '2026-12-07'
last_verified: '2026-12-07'
benchmarked: false
level: beginner
---
## A standard unit of software

Docker defines its product's core idea in one sentence: "A container is a standard unit of software that packages up code and all its dependencies so the application runs quickly and reliably from one computing environment to another" ([Docker](https://www.docker.com/resources/what-container/)).

The problem it solves is old and familiar: an application works on a developer's laptop and fails in production, because production has a slightly different version of some library the application depends on. Fixing it means changing the server, which may break other applications on it. Virtual machines solved part of this problem first; containers solved it more cheaply. This lesson covers both.

## The two models

![Side-by-side stacks: on the left, physical hardware runs a hypervisor, which runs three virtual machines, each with its own guest operating system kernel, libraries and app; on the right, physical hardware runs one host operating system and a container runtime, which runs three containers that each hold only an app and its libraries and all share the host kernel](/diagrams/prep/vms-and-containers/vm-vs-container.svg)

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

## Why use a virtual machine?

A virtual machine (VM) is a complete virtual computer, with its own CPU, memory, network interface and storage, created on physical hardware. Software called a **hypervisor**, or virtual machine monitor, separates the machine's resources from the hardware and shares them out: it treats CPU, memory and storage as a pool that can be divided among VMs and moved between them. VMs are isolated from each other, many can run on one server, and they can be moved between servers to balance load.

- **Server consolidation:** most operating systems and applications use only a small part of a server's resources. Running many virtual servers on each physical one makes much better use of the hardware.
- **Isolation:** whatever runs inside a VM can't interfere with the rest of the host, so VMs are good for testing new applications or setting up production environments, and for running different operating systems side by side.

## Why use containers?

- **Separation of responsibility:** developers own the application and its dependencies; operations teams own deployment and running it.
- **Portability:** a container runs the same almost anywhere, which makes development and deployment much easier.
- **Isolation:** each application gets its own logically isolated view of the operating system: CPU, memory, storage and network.
- **Faster development:** developers stop worrying about differences between environments.
- **Efficiency:** containers are lightweight and use only the resources they need.

## Questions interviewers ask

1. **What's the main difference between a VM and a container?** A VM virtualises hardware and runs its own kernel; a container is an isolated process sharing the host's kernel.
2. **Why do containers start faster?** There's no operating system to boot; starting one is starting a process.
3. **Are containers as isolated as VMs?** No; they share a kernel, so untrusted code needs extra sandboxing or microVMs.
4. **What do namespaces and cgroups do?** Namespaces limit what a process can see; cgroups limit how much it can use.
5. **Where does Kubernetes fit?** It schedules and manages containers across a cluster of machines, usually VMs.

## Sources

- Docker, [What is a container?](https://www.docker.com/resources/what-container/)
