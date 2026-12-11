---
title: From logic gates to a CPU
summary: >-
  How transistors become gates, gates become adders and registers, and a
  clock ties them into a processor, with what that means for clock speed,
  power and the FPGAs you can program yourself.
status: published
updated: '2026-12-11'
level: beginner
---

# From logic gates to a CPU

A student's FPGA design for a simple counter works in simulation and on the board at 50 MHz. At 100 MHz, the count occasionally skips values. No line of the design changed. The tool's timing report has a warning nobody read: the longest path through the logic takes 13 ns, and at 100 MHz the clock ticks every 10.

Software usually hides this layer, but everything above it rests on it. A processor is gates, wired into adders and registers, and stepped by a clock. Once you see that, clock speeds, power use and "timing not met" errors stop being mysterious.

## Gates

A transistor in a chip works as a switch. A few transistors make a **logic gate**: a circuit whose output is a fixed function of its inputs.

- **NOT**: flips its input.
- **AND**: 1 only if both inputs are 1. **OR**: 1 if either is.
- **XOR**: 1 if exactly one input is 1.
- **NAND** and **NOR**: each can build every other gate on its own, which is why chips use them heavily.

These are the same operators you use in code: `&`, `|`, `^`, `~`. Bit manipulation in firmware is gate logic written down.

## Gates add numbers

![Flowchart: one-bit inputs A and B feed an XOR gate, which gives the sum bit, 1 when exactly one input is 1, and an AND gate, which gives the carry bit, 1 when both are 1; together they form a half adder, where 1 + 1 gives sum 0 and carry 1. Chain 64 full adders and you have the adder inside every CPU core](/diagrams/emb-logic/adder.svg)

Logic whose output depends only on its current inputs is **combinational**. An adder is the classic example. A **full adder** also takes a carry in, and chaining 32 or 64 of them adds whole numbers. Real CPUs use faster designs (carry-lookahead) so the carry doesn't ripple through every bit in turn, but the idea is the same. Multipliers, comparators and the rest of the **ALU** (arithmetic logic unit) are built the same way.

## The clock keeps everything in step

![Flowchart: a register of flip-flops holds the current value; combinational logic computes the next value from it and feeds it back; a clock edge, for example at 160 MHz every 6.25 ns, latches the new value into the register. The slowest path through the logic must finish before the next edge, which sets the maximum clock speed](/diagrams/emb-logic/clock.svg)

To remember anything, you need **sequential** logic. A **flip-flop** stores one bit and only updates on a **clock edge**. A group of them is a **register**. Every synchronous circuit, from a counter to a CPU core, has the same loop: registers feed combinational logic, which computes the next values, which the registers capture on the next clock edge.

That gives the two numbers that bound every chip:

- **Maximum clock speed**: the slowest path (the **critical path**) must settle before the next edge. That was the FPGA bug: 13 ns of logic doesn't fit in a 10 ns clock period. Fixes are shortening the path or **pipelining** it, splitting the work across two clock cycles with a register in between.
- **Power**: each switching transistor uses energy, so dynamic power grows with clock frequency and with voltage squared. That's why phones and microcontrollers lower their clock and voltage when idle, and why battery devices spend most of their life asleep.

## A CPU in one paragraph

A processor is this pattern at scale. A register called the **program counter** holds the address of the next instruction. Each cycle, logic **fetches** that instruction from memory, **decodes** its bits into control signals, **executes** it in the ALU, and **writes back** the result to a register. Modern cores pipeline these steps, run several instructions at once and predict branches, but a small microcontroller core like a Cortex-M0+ is close to the textbook version, which makes it a good place to learn.

## Try it yourself

- **Simulators**: Digital or Logisim Evolution let you wire gates into an adder and a counter in an afternoon.
- **Nand2Tetris** builds a whole computer from NAND gates up to an operating system, for free.
- **FPGAs** are chips of reconfigurable logic. Cheap boards (Lattice iCE40 and ECP5 with the open-source Yosys and nextpnr tools, or Tang Nano boards) let you describe hardware in Verilog, SystemVerilog or Amaranth and run it for real.

## Questions interviewers ask

- **Combinational versus sequential logic?** Combinational output depends only on current inputs. Sequential logic has state, stored in flip-flops and updated on clock edges.
- **What limits a chip's clock speed?** The critical path: the slowest logic between two registers must settle within one clock period.
- **What is pipelining?** Splitting work across stages separated by registers, so each stage is shorter and the clock can run faster.
- **Why does lowering voltage save so much power?** Dynamic power scales with voltage squared times frequency.
- **What is a half adder?** An XOR for the sum bit and an AND for the carry bit.
