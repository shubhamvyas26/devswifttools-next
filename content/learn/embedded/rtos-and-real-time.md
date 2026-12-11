---
title: RTOS and real-time scheduling
summary: >-
  When a superloop is no longer enough: tasks, priorities and preemption in
  FreeRTOS and Zephyr, what real-time actually means, priority inversion and
  its fix, and how to share data between tasks safely.
status: published
updated: '2026-12-11'
level: advanced
---

# RTOS and real-time scheduling

In 1997 NASA's Mars Pathfinder lander kept resetting itself a few days after landing. A low-priority weather task held a shared bus lock, a high-priority bus task waited for it, and a medium-priority communications task kept running in between. The high-priority task missed its deadline, a watchdog noticed, and the system rebooted. Engineers diagnosed it from Earth and switched on **priority inheritance** in the VxWorks RTOS with a remote patch.

That's **priority inversion**, and it's the classic bug of real-time systems. A real-time OS gives you priorities and preemption so urgent work happens on time, and with them a set of new ways to get timing wrong.

## Superloop or RTOS?

Small firmware is a **superloop**: `while (1) { read_sensors(); update_control(); handle_uart(); }` plus interrupts. It's simple, predictable and fine until one job is slow and makes everything else late. When you have several activities with different deadlines, a network stack, or code that needs to block and wait, use an **RTOS**:

- **FreeRTOS** (MIT licence, maintained by AWS): tiny and everywhere, the default in ESP-IDF.
- **Zephyr** (Linux Foundation): a full platform with drivers, Bluetooth and networking, and devicetree configuration, increasingly the industry choice for new products.
- **ThreadX** (now Eclipse ThreadX), **NuttX**, and commercial systems like VxWorks and QNX for certified products.

## Priorities decide who runs

![Flowchart: the RTOS scheduler runs the highest-priority ready task and preempts lower ones; motor control has priority 3 and runs every 1 ms, sensor read priority 2 every 10 ms, and logging priority 1 when idle](/diagrams/emb-rtos/tasks.svg)

An RTOS runs **tasks** (threads), each with its own stack and a **priority**. The scheduler always runs the highest-priority task that's ready, and **preempts** a lower one the moment a higher one becomes ready, usually through an interrupt or timer tick. Tasks block on queues, semaphores, or delays, using no CPU while they wait.

**Real-time** means *predictable*, not fast. A **hard** real-time deadline (airbag, motor commutation) must never be missed. A **soft** one (audio buffer, display refresh) can be missed occasionally at some cost. To meet deadlines, give priorities by rate or deadline: the most frequent task gets the highest priority (**rate-monotonic scheduling**), keep high-priority tasks short, and measure worst-case execution times rather than averages.

## Priority inversion

![Sequence diagram: the low task takes the mutex; the high task wants the lock and blocks; the medium task preempts the low task for a long time; so the high task ends up waiting on the medium task. Priority inheritance fixes it: the low task temporarily runs at the high task's priority while it holds the lock](/diagrams/emb-rtos/inversion.svg)

Priority inversion happens when a high-priority task waits for a lock held by a low-priority one, and a medium-priority task preempts the low one. The high task is now effectively waiting on the medium task, which has nothing to do with it.

The fix is **priority inheritance**: while a task holds a mutex that a higher-priority task wants, it runs at that higher priority. FreeRTOS mutexes (not binary semaphores) and Zephyr mutexes do this. Also keep locked sections short, and prefer message queues to shared data where possible.

## Sharing data safely

- **Queues** are the default: copy messages from one task to another. Producer and consumer never touch the same memory.
- **Mutexes** protect shared structures. Never take one in an ISR.
- **From ISRs** use only the "FromISR" APIs (FreeRTOS) or ISR-safe primitives, to signal a task, then let the task do the work.
- **Task notifications** (FreeRTOS) are a fast way to wake one task.
- Watch each task's **stack high-water mark**, and use a watchdog that checks every task is still alive, not just one.

## Questions interviewers ask

- **What makes an OS real-time?** Predictable, bounded response times, so deadlines can be guaranteed, not raw speed.
- **Hard versus soft real-time?** A missed hard deadline is a failure. A missed soft deadline degrades quality.
- **What is priority inversion?** A high-priority task waiting on a lock held by a low-priority task that a medium-priority task keeps preempting.
- **How does priority inheritance fix it?** The lock holder temporarily takes the waiting task's higher priority.
- **Superloop versus RTOS?** A superloop is simpler and fine for few, similar-rate jobs. An RTOS suits several tasks with different deadlines or blocking work.
- **What is rate-monotonic scheduling?** Giving higher priority to tasks that run more often.
