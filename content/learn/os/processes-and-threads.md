---
title: Processes and threads
summary: >-
  What separates a process from a thread, what fork and exec really do, how
  zombies and orphans happen, and why the process with PID 1 in your
  container has special duties.
status: published
updated: '2026-12-11'
level: intermediate
---

# Processes and threads

You deploy a Node app in Docker. On `docker stop` it takes exactly ten seconds to shut down every time, then gets killed, and in-flight requests are cut off. Meanwhile `ps` inside a long-running container shows a growing list of `<defunct>` processes.

Both problems come from one detail: your app is running as **PID 1** in the container. On Linux, PID 1 has jobs no other process has. It doesn't get the default handling for signals like SIGTERM, so unless your code handles SIGTERM, nothing happens until Docker loses patience and sends SIGKILL. And PID 1 is supposed to collect its exited children, which your app never does. The fix is an init process (`docker run --init`, or `tini`) or handling the signals yourself, but you only know that if you know how processes work.

## Process versus thread

![Flowchart: process A, PID 4120, has its own memory, files and sockets, shared by its two threads, each with its own stack and registers; process B, PID 4121, has its own memory, files and sockets, invisible to process A, and one thread](/diagrams/os-proc/vs.svg)

A **process** is a running program with its own resources: its own address space (memory), open files and sockets, environment, and user ID. Processes are isolated from each other. One can't read another's memory, and a crash in one doesn't touch the other.

A **thread** is a path of execution inside a process. Every process has at least one. Threads in the same process share all of its memory and files, and each has only its own stack and registers. That makes threads cheap to communicate between, since they share variables, and also dangerous, since two threads can change the same data at once. That's the whole subject of the concurrency lessons.

The trade-off shows up in real designs:

- **Processes** give isolation. Chrome runs each site in its own process so one tab can't read another's memory. Postgres uses a process per connection. Python uses multiple processes (`multiprocessing`, or several gunicorn workers) to use more than one core.
- **Threads** give cheap sharing. The JVM, .NET and most C++ servers use thread pools in one process.
- **Lightweight tasks** sit on top of threads: goroutines in Go, virtual threads in Java 21 and later, async tasks in Rust and Node. The runtime multiplexes thousands of them over a few OS threads.

Python 3.13 added an experimental **free-threaded** build without the global interpreter lock, and 3.14 made it officially supported, so CPU-bound Python threads can now run in parallel when you use that build.

## How a process starts and ends

On Unix, new processes come from two calls:

- `fork()` makes a copy of the current process. It's cheap, because memory is shared **copy-on-write** until one side changes a page.
- `execve()` replaces the program in the current process with a new one.

A shell running `ls` forks itself, and the child calls `execve("/bin/ls")`. Every process has a parent, all the way up to PID 1.

![Flowchart: a process is created by fork then execve and becomes ready, waiting for a core; the scheduler picks it and it runs on a core; when its time slice is used up it goes back to ready; when it waits for disk, network or a lock it becomes blocked until the data arrives and it is ready again; when it exits it becomes a zombie until its parent calls wait](/diagrams/os-proc/states.svg)

When a process exits, it doesn't vanish at once. It stays as a **zombie** holding its exit code until its parent calls `wait()` to read it. A parent that never waits leaves zombies piling up: the `<defunct>` entries above. If the parent dies first, the children become **orphans** and are adopted by PID 1, which is expected to reap them. An app running as PID 1 usually doesn't.

## Signals

**Signals** are how the OS and other processes interrupt a process: `SIGTERM` (please stop), `SIGINT` (Ctrl-C), `SIGKILL` (stop now, can't be caught), `SIGHUP` (often "reload config"), `SIGCHLD` (a child exited).

Graceful shutdown means handling SIGTERM: stop accepting new work, finish in-flight requests, flush buffers, then exit. Kubernetes and Docker send SIGTERM, wait for a grace period (30 seconds in Kubernetes, 10 in Docker), then send SIGKILL. Exit code `128 + signal number` tells you what happened: 137 is SIGKILL (often the OOM killer), 143 is SIGTERM.

## Mistakes that bite

### Shell-form commands in Dockerfiles

`CMD npm start` runs your app under `/bin/sh -c`, and the shell may not forward SIGTERM. Use the exec form, `CMD ["node", "server.js"]`, so your app gets the signals directly, and add `--init` if it starts child processes.

### Forking a multi-threaded process

`fork()` copies only the calling thread. Locks held by other threads stay locked forever in the child. In multi-threaded programs, fork only to call `exec` straight away. Python 3.14 changed its default start method on Linux from `fork` to `forkserver` for this reason.

### Counting threads as free

Each OS thread has a stack (often 1 to 8 MB reserved) and costs a context switch. Ten thousand threads for ten thousand connections hurts. Use pools or lightweight tasks.

## Questions interviewers ask

- **Process versus thread?** A process has its own memory and resources. Threads share their process's memory and have their own stacks.
- **What do fork and exec do?** Fork copies the process (copy-on-write). Exec replaces the program running in it.
- **What is a zombie process?** One that has exited but whose parent hasn't read its exit status with `wait()`.
- **What happens to orphaned processes?** They're adopted by PID 1, which should reap them when they exit.
- **SIGTERM versus SIGKILL?** SIGTERM can be caught for a graceful shutdown. SIGKILL can't be caught or ignored.
- **What does exit code 137 mean?** Killed by SIGKILL (128 + 9), often the out-of-memory killer.
- **Why is PID 1 special in a container?** It gets no default signal handling and must reap orphaned children.
