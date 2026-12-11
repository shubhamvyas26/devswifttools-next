---
title: Virtual memory and paging
summary: >-
  Every address your program uses is translated by hardware. How pages,
  page tables and the TLB work, what page faults and swapping cost, and how
  to read RSS, virtual size and the OOM killer correctly.
status: published
updated: '2026-12-11'
level: intermediate
---

# Virtual memory and paging

`top` says your Java service uses 12 GB of virtual memory on a machine with 8 GB of RAM, and the alert fires. A teammate says that's normal. Meanwhile another service with only 1 GB "virtual" keeps getting killed by the OOM killer.

Both readings are about **virtual memory**. Virtual size (VSZ or VIRT) counts every address range a process has reserved, including memory it never touches. The number that matters for RAM is **resident set size** (RSS): how much physical memory is actually in use. The JVM reserves a lot of address space up front and touches only part of it. The other service really did fill its RAM.

## Every address is translated

Your program never sees physical memory. Every process gets its own **virtual address space**, and the CPU translates each address to a physical one as the program runs:

![Flowchart: a virtual address such as 0x7f3a2c014a20 is looked up in the TLB, a cache of recent translations that hits in about 1 ns; on a hit it becomes a physical address, a frame number plus an offset; on a miss the CPU walks the 4 or 5 level page table, which gives the physical address, or, if the page is not mapped, raises a page fault where the kernel loads the page or kills the process](/diagrams/os-vm/translate.svg)

Memory is managed in **pages**, normally 4 KB (16 KB on Apple Silicon and some ARM servers). The kernel keeps a **page table** for each process that maps its virtual pages to physical frames. Walking that table on every access would be far too slow, so the CPU caches recent translations in the **TLB** (translation lookaside buffer).

This indirection is what makes so much possible:

- **Isolation**: processes can't even name each other's memory.
- **Lazy allocation**: `malloc(1 GB)` just reserves addresses. Physical pages are handed out when you first write to them.
- **Copy-on-write**: after `fork()`, parent and child share pages until one of them writes.
- **Memory-mapped files**: `mmap` makes a file look like memory. The kernel loads pages as they're touched. Databases like SQLite and LMDB rely on this.
- **Shared libraries**: one copy of libc in RAM is mapped into every process.

## One process's address space

![Flowchart of a process's address space from top to bottom: the kernel, mapped in but off limits to user code; the stack, growing down, holding locals and return addresses; memory-mapped files and libraries such as libc.so; the heap, growing up, used by malloc, new and the garbage collector's arenas; data and BSS for globals; and text, the read-only machine code](/diagrams/os-vm/layout.svg)

The layout is randomised on every run (**ASLR**), which makes memory-corruption exploits harder because attackers can't predict addresses. A **segmentation fault** is the hardware reporting an access to an address that isn't mapped, or a write to a read-only page: a null pointer, a use after free, a stack overflow.

## Page faults, swap and the OOM killer

A **page fault** happens when the page you touch isn't mapped yet. It's usually normal:

- A **minor fault** just needs the kernel to map a page that's already in RAM, such as a fresh allocation or a file already in the page cache. Microseconds.
- A **major fault** has to read from disk: a memory-mapped file that isn't cached yet, or a page that was **swapped** out. Much slower.

When RAM runs short, the kernel first drops clean file pages from the page cache, which can be read again later. Then it can push anonymous memory to **swap**. Heavy swapping makes a machine crawl ("thrashing"), so many servers run with little or no swap. When there's nothing left to reclaim, the **OOM killer** picks a process, usually the one using the most memory, and kills it with SIGKILL. Containers hit the same thing at their cgroup memory limit, as the containers lesson shows.

## Huge pages and the TLB

The TLB holds only a few thousand entries. With 4 KB pages that covers a few megabytes, so programs with large working sets, such as databases and JVMs with big heaps, miss the TLB constantly. **Huge pages** (2 MB, or 1 GB) cover far more memory per entry. Linux's **transparent huge pages** use them automatically. Some databases, notably Redis and older MongoDB versions, recommend turning THP off because merging pages in the background causes latency spikes. Read your database's advice.

## Mistakes that bite

### Alerting on virtual size

Alert on RSS, or better on the cgroup's memory usage (`memory.current`), not on VIRT.

### Forgetting the page cache counts

Free memory near zero is normal on Linux. The kernel uses spare RAM as a file cache and gives it back when programs need it. Look at "available" in `free -h`, not "free".

### Assuming freed memory goes back to the OS

Allocators and garbage collectors often keep freed memory for reuse, so RSS doesn't drop after a spike. That's expected, not a leak. A leak is RSS that keeps climbing under steady load.

## Questions interviewers ask

- **What is virtual memory?** Each process gets its own address space, which the CPU translates to physical memory page by page.
- **What is a page fault?** An access to a page that isn't currently mapped. Minor faults map pages already in RAM, major faults read from disk.
- **What is the TLB?** A cache of recent virtual-to-physical translations, so most accesses skip the page table walk.
- **RSS versus virtual size?** RSS is physical memory in use. Virtual size is all reserved address space, much of it never touched.
- **What does the OOM killer do?** When memory can't be reclaimed, it kills a process, usually the largest, with SIGKILL.
- **Why use huge pages?** Each TLB entry covers more memory, so large working sets miss the TLB less often.
- **What is copy-on-write?** Sharing pages after fork until one side writes, when the kernel copies just that page.
