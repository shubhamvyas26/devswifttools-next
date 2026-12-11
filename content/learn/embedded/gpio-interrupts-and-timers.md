---
title: GPIO, interrupts and timers
summary: >-
  Driving and reading pins, debouncing buttons, why interrupts beat polling,
  the rules for writing interrupt handlers, and using hardware timers and PWM
  instead of busy-wait delays.
status: published
updated: '2026-12-11'
level: intermediate
---

# GPIO, interrupts and timers

A door sensor counts people walking in. Testing with a button, each press sometimes counts as three or four. Worse, during a busy UART transfer, some presses are missed entirely. The code polls the pin in the main loop and adds one whenever it reads low.

Two separate problems: mechanical switches **bounce**, flickering between high and low for a few milliseconds when pressed, and a loop that's busy elsewhere can miss short pulses. The fixes are the bread and butter of firmware: interrupts to catch events, timers to measure time, and debouncing to clean up the signal.

## GPIO

**General-purpose I/O** pins are configured through registers:

- **Direction**: input or output.
- **Output type**: push-pull (drives high and low) or open-drain (only pulls low, used for shared lines like I2C).
- **Pull-up or pull-down**: an internal resistor so an unconnected input reads a defined value. A button to ground needs a pull-up.
- **Alternate function**: hand the pin to a peripheral such as a UART or timer.

Pins have limits: a few milliamps of current and a specific voltage, usually 3.3 V. Driving a motor or relay straight from a pin damages the chip. Use a transistor or driver, and a flyback diode for anything with a coil.

## Polling versus interrupts

![Flowchart: when a button is pressed, polling means a loop checks the pin, which keeps the CPU busy and may miss short pulses; with an interrupt, hardware jumps to the handler within cycles; the handler, the ISR, sets a flag and returns fast](/diagrams/emb-irq/poll.svg)

**Polling** reads a pin or status register in a loop. It's simple and fine when the loop is fast and nothing else matters. An **interrupt** makes the hardware stop the current code, save its state, and jump to an **interrupt service routine** (ISR) when an event happens: a pin edge, a received byte, a timer expiring. On Cortex-M, the **NVIC** handles priorities and can nest a higher-priority interrupt inside a lower one, with latency of about a dozen cycles.

Interrupts also save power: the CPU can sleep (`WFI`, wait for interrupt) until something happens.

## Keep the handler short

![Sequence diagram: the main loop is working; the NVIC signals the UART ISR that a byte was received; the ISR pushes the byte into a ring buffer and returns; the main loop then parses bytes from the buffer](/diagrams/emb-irq/isr.svg)

ISRs block everything of equal or lower priority, so the rules are strict:

- **Do the minimum**: copy the data, clear the flag, signal the main loop or a task, return.
- **No blocking, no printing, no malloc** in an ISR.
- **Share data safely**: variables shared with the main loop must be `volatile` (or atomic), and multi-byte updates need interrupts briefly disabled or a lock-free structure like a single-producer ring buffer.
- **Clear the interrupt flag**, or the handler runs again forever.

## Timers and PWM

Never time things with busy loops (`for (i = 0; i < 100000; i++);`). Their duration changes with the clock, compiler and optimisation level, and they waste power. Hardware **timers** count clock ticks independently:

- **Periodic interrupts**: a 1 kHz tick for scheduling or sampling.
- **Input capture**: record the exact tick when a pin changes, for measuring pulse widths and frequencies.
- **PWM** (pulse-width modulation): the timer toggles a pin with a set period and duty cycle, so an LED dims or a motor slows with no CPU work at all. Servos expect a 1–2 ms pulse every 20 ms.
- **Watchdog**: a timer that resets the chip unless firmware "feeds" it regularly. It recovers from hangs in the field. Feed it from the main loop when everything is healthy, never from a timer interrupt.

## Debouncing

For the door sensor: trigger on the falling edge, then ignore the pin for 20–50 ms, or sample it every millisecond from a timer and accept a change only after it's been stable for several samples. A small RC filter in hardware also helps. Count in the main loop, not in the ISR.

## Questions interviewers ask

- **Polling versus interrupts?** Polling checks repeatedly in a loop. Interrupts let hardware call a handler when the event happens, with less latency and lower power.
- **What should an ISR do?** As little as possible: capture data, clear the flag, signal other code, return.
- **Why must shared variables be volatile?** So the compiler re-reads them, because an ISR can change them at any time.
- **What is PWM?** A signal switched on and off at a fixed period, where the fraction of time on sets the average power.
- **What is switch bounce and how do you handle it?** A switch flickers for milliseconds when pressed. Ignore changes for a short window, or accept a state only once it is stable.
- **What is a watchdog timer?** A timer that resets the system unless the firmware feeds it, recovering from hangs.
