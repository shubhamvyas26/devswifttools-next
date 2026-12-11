---
title: System calls and the kernel
summary: >-
  Why your program has to ask the kernel for files, sockets and memory, what
  a system call costs, and how strace shows you exactly what a misbehaving
  process is doing.
status: published
updated: '2026-12-11'
level: intermediate
---

# System calls and the kernel

A log-processing script reads a 2 GB file and takes four minutes. A colleague's version of the same logic takes eight seconds. Both are in Python, both read line by line, and both produce the same output.

`strace -c` shows the difference in one line: the slow version makes 2 billion `read` calls of one byte each, the fast one makes about 30,000 reads of 64 KB. Each read is a **system call**, a request from your program to the kernel, and while each costs only a fraction of a microsecond, two billion of them add up to minutes.

## Two modes

The CPU runs code in two privilege levels. Your program runs in **user mode**: it can compute and use its own memory, but it can't touch hardware, other processes' memory, or files directly. The **kernel** runs in **kernel mode** with full access to everything. That split is what stops one buggy program from crashing the machine or reading another user's data.

So whenever your program needs something outside its own memory, it has to ask:

![Flowchart: the kernel, one privileged program per machine, handles files with open, read, write and fsync; the network with socket, connect, send and recv; processes with fork, execve, exit and kill; memory with mmap and brk; and time and waiting with clock_gettime, epoll_wait and futex](/diagrams/os-syscall/what.svg)

Linux has about 450 system calls. You rarely call them directly: your language's standard library (`os.Open`, `fs.readFile`, `open()`) wraps them. But every file, socket, process, thread and memory allocation eventually comes down to one.

## What a call looks like

![Sequence diagram: your program calls read with a file descriptor and a 4096-byte buffer; libc executes the syscall instruction, entering kernel mode; the kernel starts the I/O on the device or uses the page cache; the data is copied into the buffer and the program returns to user mode. The switch itself costs around 100 ns; millions of tiny reads are what hurt](/diagrams/os-syscall/modes.svg)

The program puts the call number and arguments in registers and executes a special instruction (`syscall` on x86-64, `svc` on ARM64). The CPU switches to kernel mode and jumps to the kernel's handler, which checks the arguments, does the work, and switches back.

The switch alone costs on the order of 100 nanoseconds, more on machines with Spectre and Meltdown mitigations. The real cost is often what the call does: a read that's served from the page cache takes microseconds, while one that waits for the disk or network can take milliseconds, and the thread is **blocked** until then.

Some calls never enter the kernel at all. `clock_gettime`, which every timestamp in your logs needs, is served through the **vDSO**, a small piece of kernel code mapped into every process, because it's called so often.

## Buffering is the fix

The slow script at the top made one system call per byte. The fix is the standard one: **buffer**. Read a large block into memory with one call, then hand out lines from the buffer. Python's `open()` buffers by default, which is why the fast version was fast. The slow version had passed `buffering=0`.

The same applies to writes. Logging libraries, `bufio.Writer` in Go and `BufferedWriter` in Java collect small writes and flush them in big chunks. The trade-off is that buffered data isn't written yet: flush before exiting, and see the durability lesson for when it's actually on disk.

## Seeing what a process is doing

**strace** prints every system call a process makes, and it's one of the most useful debugging tools on Linux:

```sh
strace -f -e trace=openat,connect -p 4120   # which files and hosts is it touching?
strace -c ./slow-script                      # count calls and time per call
```

Use it when a program hangs (what is it blocked on?), can't find a config file (which paths did it actually try?), or is mysteriously slow (thousands of tiny reads?). It slows the traced program a lot, so be careful in production. For lower-overhead tracing on live systems, **eBPF** tools such as `bpftrace` and the `bcc` collection can count or time system calls across a whole machine with little cost.

## Mistakes that bite

### Unbuffered I/O in a loop

One write per log line or per byte multiplies system calls. Buffer, and flush at sensible points.

### Ignoring errors from close and write

A `write` can succeed and the later `close` can fail, for example on a network file system or a full disk. Check both if the data matters.

### Short reads and writes

A `read` asking for 4,096 bytes may return fewer, and a socket `write` may accept only part of the buffer. Loop until you have what you need. Most standard libraries offer `readFull` or `writeAll` helpers for this.

## Questions interviewers ask

- **What is a system call?** A request from a user program to the kernel for something it can't do itself, like I/O or creating a process.
- **User mode versus kernel mode?** User code runs with restricted privileges. The kernel runs with full access to hardware and all memory.
- **Why are system calls expensive?** Each needs a mode switch plus the kernel's checks and work, and blocking calls can wait for I/O.
- **How do you reduce system call overhead?** Buffer reads and writes, batch operations, and use APIs that do more per call.
- **What is strace for?** Seeing every system call a process makes: which files it opens, what it's blocked on, where time goes.
- **What is the vDSO?** Kernel code mapped into every process so calls like reading the clock skip the mode switch.
