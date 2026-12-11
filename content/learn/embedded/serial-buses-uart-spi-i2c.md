---
title: 'Serial buses: UART, SPI and I2C'
summary: >-
  How a microcontroller talks to sensors, displays, flash chips and other
  boards: the three common buses, when to use each, how an I2C register read
  works, and how to debug a bus that won't talk.
status: published
updated: '2026-12-11'
level: intermediate
---

# Serial buses: UART, SPI and I2C

A new temperature sensor is wired to a board's I2C pins. Every read returns NACK: the sensor doesn't answer. The datasheet says its address is 0xEC. The code uses 0xEC. After a day of rewiring, someone notices the datasheet gives the 8-bit address, including the read/write bit, and the driver wants the 7-bit address, 0x76.

Bus problems are almost always like this: an address, a mode, a missing pull-up resistor, a voltage mismatch. Knowing how each bus works on the wire makes them quick to find, especially with a cheap logic analyser.

## Three buses, three trade-offs

![Flowchart: a microcontroller can use UART, 2 wires with no clock, for GPS modules and consoles; I2C, 2 shared wires with addressed devices, for sensors; or SPI, 4 or more wires and fast, for displays and flash](/diagrams/emb-bus/compare.svg)

**UART** (universal asynchronous receiver-transmitter): two wires, TX and RX, crossed between the devices, plus ground. There's no clock line, so both sides must agree on the **baud rate** (115200 is common) and framing (8 data bits, no parity, 1 stop bit, "8N1"). It's point to point. Uses: debug consoles, GPS modules, cellular and Wi-Fi modems, and RS-485 for long industrial cables.

**I2C** (inter-integrated circuit): two shared wires, SDA (data) and SCL (clock), with many devices on the same pair, each at a 7-bit **address**. Lines are open-drain, so they need **pull-up resistors** (often 2.2–10 kΩ). Speeds are 100 kHz (standard), 400 kHz (fast) and 1 MHz (fast-mode plus). Uses: sensors, EEPROMs, small displays, power management chips.

**SPI** (serial peripheral interface): a clock (SCK), data out (MOSI, now often called COPI), data in (MISO or CIPO), and a **chip select** line per device. Full duplex, no addresses, and fast: tens of MHz. You must match the **mode** (clock polarity and phase, modes 0–3) to the device. Uses: displays, SD cards, flash memory, fast ADCs.

Rule of thumb: I2C for many slow devices with few pins, SPI for speed, UART for talking to other processors and modules.

## An I2C register read

![Sequence diagram: the controller sends START and address 0x76 with the write bit; it sends the register number 0xFA; it sends a repeated START and 0x76 with the read bit; the sensor returns 3 data bytes; the controller sends NACK and STOP](/diagrams/emb-bus/i2c.svg)

Most I2C devices expose numbered registers. Reading one is a write of the register number followed by a read, joined by a **repeated start** so no other controller can grab the bus in between. Each byte is acknowledged (ACK) by the receiver. A NACK after the address means no device answered at that address.

In code, HALs wrap this in one call, such as `i2c.write_read(0x76, &[0xFA], &mut buf)` in Rust's `embedded-hal`, or `HAL_I2C_Mem_Read` in STM32's C HAL.

## Debugging a bus

- **Get a logic analyser.** A cheap 8-channel one with the free **sigrok/PulseView** software, or a Saleae, decodes UART, I2C and SPI on screen. It turns guessing into reading.
- **I2C scan first**: try every address and print which ones ACK. It catches address mix-ups like the 0xEC/0x76 one at once.
- **Check pull-ups and voltage levels.** A 5 V device on a 3.3 V MCU needs a level shifter. Missing pull-ups give a bus stuck low or slow rising edges.
- **UART garbage** means a baud-rate mismatch or a wrong clock configuration. Nothing at all usually means TX and RX aren't crossed.
- **SPI wrong data** usually means the wrong mode or the chip select toggling at the wrong time.
- **Use DMA** for bulk transfers like display frames, so the CPU isn't moving bytes one at a time.

## Beyond the basics

- **CAN** and **CAN FD**: robust differential bus with priorities, the standard in cars and industrial machines.
- **USB**: built into many MCUs. USB CDC makes a board appear as a serial port.
- **I3C**: the newer, faster successor to I2C, backward compatible with many I2C devices.

## Questions interviewers ask

- **I2C versus SPI?** I2C uses two shared wires and addresses but is slower. SPI uses more wires with a chip select per device but is much faster and full duplex.
- **Why does I2C need pull-up resistors?** Devices only pull lines low (open-drain), so resistors pull them high.
- **What does a UART need both sides to agree on?** Baud rate and framing, because there is no shared clock.
- **What is a repeated start?** A new START condition without a STOP, used to switch from writing a register address to reading data.
- **How do you debug a bus that doesn't respond?** A logic analyser, an address scan, and checking wiring, pull-ups, voltage levels and mode.
