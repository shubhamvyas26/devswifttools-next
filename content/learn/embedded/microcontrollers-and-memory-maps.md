---
title: Microcontrollers and memory maps
summary: >-
  What is inside a microcontroller, how flash, RAM and peripherals all sit at
  addresses in one map, what happens between reset and main(), and how to
  pick a chip family in 2026.
status: published
updated: '2026-12-11'
level: beginner
---

# Microcontrollers and memory maps

A firmware engineer adds a 40 KB lookup table to a project as a global array. The build succeeds and flashes fine, but the board now crashes at boot before reaching `main()`. The chip has 32 KB of RAM. The array wasn't marked `const`, so the startup code tried to copy all 40 KB from flash into RAM.

On a microcontroller, where data lives is your decision, not the operating system's. There's no virtual memory and no OS, just one map of addresses: some are flash, some are RAM, and some are the hardware itself. Knowing the map, and what runs before `main()`, explains most early firmware mysteries.

## What's on the chip

A **microcontroller** (MCU) puts a whole small computer on one chip:

- a CPU core, very often an **Arm Cortex-M** (M0+, M4, M33, M55) or, increasingly, **RISC-V**
- **flash** for code and constants, usually tens of KB to a few MB
- **SRAM** for variables and the stack, a few KB to about a MB
- **peripherals**: GPIO pins, timers, UART, SPI, I2C, ADCs, USB, sometimes radios

Compared with a Raspberry Pi-style **application processor**, an MCU has no MMU, runs no Linux, boots in milliseconds, has predictable timing, and can sleep at microamps. That's why it's in your keyboard, washing machine and car.

## Everything is an address

![Flowchart: a Cortex-M CPU loads and stores 32-bit addresses; flash at 0x0800_0000 holds code and constants, SRAM at 0x2000_0000 holds the stack, heap and globals, and peripherals at 0x4000_0000 include GPIO, UART and timers](/diagrams/emb-mcu/map.svg)

The CPU sees one **memory map**. On a typical STM32, flash starts at `0x0800_0000`, SRAM at `0x2000_0000`, and peripherals from `0x4000_0000`. The datasheet and **reference manual** list every region.

Peripherals are **memory-mapped**: each has registers at fixed addresses, and writing to them controls the hardware. Turning on an LED is a store to an address:

```c
#define GPIOA_ODR (*(volatile uint32_t *)0x48000014)
GPIOA_ODR |= (1u << 5);   // drive pin PA5 high
```

In practice you use the vendor's generated headers (CMSIS for Arm) or a Rust **PAC**, which name every register and bit, but underneath it's still a load or store to an address.

The **linker script** decides where your code and data go. `const` data stays in flash. Initialised globals (`.data`) live in flash and are copied to RAM at startup. Zero-initialised globals (`.bss`) take RAM. Read the **map file** the linker writes after each build to see exactly how much of each you're using.

## From reset to main()

![Flowchart: after reset, from power-on or the reset pin, the CPU reads the vector table to get the initial stack pointer and the reset handler address; the startup code copies .data to RAM, zeroes .bss and sets up clocks; then main() initialises peripherals and loops forever](/diagrams/emb-mcu/boot.svg)

On Cortex-M, the first two words of flash are the **vector table**: the initial stack pointer, then the address of the reset handler. The rest of the table holds addresses of interrupt handlers. The reset handler, the **startup code**, prepares RAM (copying `.data`, zeroing `.bss`), often sets up the clock tree to run faster than the reset default, and calls `main()`.

`main()` never returns. Firmware is one loop, or an RTOS scheduler, running until power is removed. That's why the 40 KB array crashed before `main()`: the copy in the startup code overflowed RAM.

## Choosing a chip family

- **STM32** (ST): a huge range of Cortex-M parts, good docs, the default in industry.
- **ESP32** (Espressif): cheap, with Wi-Fi and Bluetooth built in. Newer parts (C3, C6, H2, P4) are RISC-V.
- **RP2040 and RP2350** (Raspberry Pi): cheap, well documented, with programmable I/O state machines. The RP2350 in the Pico 2 has both Cortex-M33 and RISC-V cores.
- **nRF52 and nRF54** (Nordic): low-power Bluetooth.

For learning, a Pico 2 or an ESP32-C6 board costs a few dollars and works with C, Rust, MicroPython and Zephyr.

## Questions interviewers ask

- **Microcontroller versus microprocessor?** An MCU has CPU, memory and peripherals on one chip with no MMU and usually no OS. An application processor runs a full OS with external RAM.
- **What is memory-mapped I/O?** Peripheral registers appear at fixed addresses and are controlled with ordinary loads and stores.
- **What is in the Cortex-M vector table?** The initial stack pointer, the reset handler and the interrupt handler addresses.
- **What does startup code do before `main()`?** Copies initialised data to RAM, zeroes `.bss`, sets up clocks, then calls `main()`.
- **Where does a `const` global array live?** In flash, so it doesn't use RAM.
