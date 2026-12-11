---
title: Firmware in C and Rust
summary: >-
  Writing firmware without an operating system: volatile and why it matters,
  no heap and fixed-size buffers, the layers from registers to HAL, and how
  embedded Rust with embedded-hal and Embassy compares with C.
status: published
updated: '2026-12-11'
level: intermediate
---

# Firmware in C and Rust

Firmware that waits for a UART byte works in a debug build. In the release build, compiled with `-O2`, it hangs forever on the very first byte. The loop is `while (!(UART->SR & RXNE)) {}`, and the register definition was hand-written without `volatile`. The optimiser saw a loop that reads the same memory and never writes it, read it once, and turned the loop into an infinite one.

Firmware is ordinary C or Rust with different rules: memory can change underneath you, there's usually no heap, no OS to catch your mistakes, and a crash means a device in the field stops working. The language features that matter are the ones that make hardware access explicit and memory use predictable.

## Why registers need volatile

![Flowchart: the loop while (!(UART->SR & RXNE)) {} without volatile is read once by the compiler and loops forever; with volatile every iteration reads the hardware register](/diagrams/emb-fw/volatile.svg)

`volatile` tells a C compiler that every read and write to that object must actually happen, in order, because something outside the program (hardware or an interrupt) can see or change it. Use it for:

- memory-mapped registers (vendor headers already do this)
- variables shared between an ISR and the main loop

`volatile` doesn't make anything atomic or thread-safe. A 32-bit counter updated by the main loop and read by an ISR is fine on a 32-bit core, but a 64-bit one can be read half updated. Use C11 `<stdatomic.h>` or briefly disable interrupts for those.

In Rust, register access goes through `read_volatile` and `write_volatile`, which the generated register crates (PACs) do for you.

## Memory without an OS

- **No heap, or a tiny fixed one.** `malloc` on a small MCU fragments memory over weeks of uptime. Allocate everything statically or at startup, and use fixed-size buffers and pools. Safety standards such as MISRA C ban dynamic allocation after initialisation.
- **Know your stack.** Each task and interrupt needs stack space, and overflow silently corrupts other memory. Use the compiler's `-fstack-usage`, fill the stack with a pattern and check how much was used, and enable the MPU's stack guard if the chip has one.
- **Handle faults.** Install a HardFault handler that records the fault registers and program counter, so a crash in the field leaves evidence.

## Layers of a firmware project

![Flowchart: the application, your logic such as reading a sensor and sending a packet, sits on a HAL or embedded-hal with portable drivers like i2c.write; that sits on a PAC or CMSIS layer with register definitions generated from SVD files, which accesses the hardware registers](/diagrams/emb-fw/layers.svg)

Vendors publish **SVD files** describing every register. Tools generate register headers (CMSIS in C) or a Rust **PAC** (peripheral access crate) from them. A **HAL** (hardware abstraction layer) wraps peripherals in functions like `uart_write` or `i2c.write_read`. Keeping the application above the HAL means it can be unit-tested on your laptop, with the hardware faked.

## Embedded Rust

Rust has become a serious option for firmware:

- **`embedded-hal` 1.0** (January 2024) defines traits for I2C, SPI, GPIO and delays, so one sensor driver crate works on any chip with a HAL.
- **Embassy** is an async framework: `uart.read(&mut buf).await` puts the task to sleep until the interrupt fires, giving RTOS-like concurrency with no threads and very little RAM.
- **RTIC** schedules tasks by interrupt priority with compile-time checks that shared resources can't race.
- **probe-rs** flashes and debugs from `cargo run`, and **defmt** gives cheap, efficient logging.
- **Ferrocene** is a Rust toolchain qualified for safety standards such as ISO 26262.

Ownership helps directly: a peripheral is a value you take once, so two parts of the code can't configure the same UART by accident.

C remains the default in industry, with every vendor SDK, RTOS and certification path behind it. Zephyr, ESP-IDF and the STM32 tools are C first. A common path is a C codebase with new drivers or modules in Rust, or Rust from the start on a greenfield project with a supported chip.

## Questions interviewers ask

- **What does volatile do?** It forces every access to really happen, because hardware or an ISR may read or change the value.
- **Does volatile make a variable thread-safe?** No. It gives no atomicity or ordering between threads. Use atomics or disable interrupts.
- **Why avoid malloc in firmware?** Fragmentation and unpredictable failure over long uptimes. Allocate statically instead.
- **What is a HAL?** A layer of functions over the raw registers, so application code is portable and testable.
- **What does embedded-hal provide?** Common Rust traits for peripherals, so drivers work across chips.
