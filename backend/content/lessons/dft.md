## Why test

Verification asks: "is the design right?" Test asks: "is this one chip built right?" The first is done once, and the second is done for every chip that is sold.

### Yield in numbers

A simple model for the part of good chips on a wafer:

```text
Y = exp(-A x D)       A = chip area, D = defects per cm2
```

With D = 0.1 per cm2, a chip of 1 cm2 gives 90 percent, and a chip of 6 cm2 gives 55 percent. So one of ten small chips and almost half of the big ones are bad, even if the design is perfect.

### How many bad chips reach the customer?

```text
DL = 1 - Y^(1 - T)    T = fault coverage of the test
```

With Y = 0.9:

- T = 95 percent: 1 - 0.9^0.05 = 0.0053, so 5300 bad parts per million.
- T = 99 percent: 1050 ppm.
- T = 99.9 percent: 105 ppm.

A car maker wants less than 1 ppm. A phone has many chips. That is why a coverage of 95 percent is not good enough, although it sounds high.

### The rule of ten

A bad chip found on the wafer costs cents. Found after packaging, it costs ten times more. On a board, again ten times more. In a car on the road, it can cost a recall.

### Fault models

- **Stuck-at**: a node is always 0 or always 1. Simple, and finds many real defects.
- **Transition**: a node is too slow to rise or fall. The test must run at real speed.
- **Bridging**: two wires touch.
- **Cell-aware**: uses defects inside the cells, found from the layout.

### Controllability and observability

To find a stuck-at-0 on a node, you must set it to 1 (control) and see the result at an output (observe). For a node behind a 32-bit counter, you might need 4 billion clocks to control it. DFT exists to make both easy.

### Common mistakes

- Thinking simulation patterns are good test patterns. They often cover only 60 to 80 percent.
- Adding DFT at the end. It changes area, timing and pins.

### Check yourself

1. Chip area is 2 cm2 and D is 0.2. What is the yield?
2. To test for stuck-at-1, what value must the node have?
3. Why is 95 percent coverage often too low?

### Answers

1. exp(-0.4) = 67 percent.
2. 0. If the output shows 1, the fault is there.
3. Thousands of bad parts per million would pass the test.

## Scan design

A chip with 100,000 flip-flops has more states than you could ever reach through its pins. Scan solves this with a trick: in test mode, all flip-flops become one long shift register. Now every state can be loaded and read.

### The scan flip-flop

It is a normal flip-flop with a mux in front: `D` in normal mode, `SI` in shift mode, selected by `SE`.

```verilog
module sdff(input clk, d, si, se, output reg q);
  always @(posedge clk) q <= se ? si : d;
endmodule

// three flip-flops with a little logic between them, connected as one chain
module block(input clk, se, si, a, output so);
  wire [2:0] q;
  sdff f0(clk, a ^ q[2],    si,   se, q[0]);
  sdff f1(clk, q[0] & a,    q[0], se, q[1]);
  sdff f2(clk, q[1] | q[0], q[1], se, q[2]);
  assign so = q[2];
endmodule

module tb;
  reg clk = 0, se = 1, si = 0, a = 1;
  wire so;
  reg [2:0] pattern = 3'b011;               // wanted: q[2]=0, q[1]=1, q[0]=1
  reg [2:0] result;
  integer i;
  block dut(clk, se, si, a, so);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 2; i >= 0; i = i - 1) begin      // 1. shift in, the last flip-flop first
      si = pattern[i]; @(negedge clk);
    end
    $display("loaded  q = %b", dut.q);
    se = 0; @(negedge clk);                   // 2. one normal clock: capture
    $display("capture q = %b", dut.q);
    se = 1;                                   // 3. shift out
    for (i = 2; i >= 0; i = i - 1) begin
      result[i] = so; @(negedge clk);
    end
    $display("read out  = %b, expected 111", result);
    $finish;
  end
endmodule
```

Check it by hand with a = 1: f0 gets 1 XOR 0 = 1, f1 gets 1 AND 1 = 1, f2 gets 1 OR 1 = 1.

### Test time

One chain with 100,000 flip-flops, 2000 patterns, shifting at 50 MHz:

```text
100,000 x 2000 / 50 MHz = 4 seconds
```

That is far too long, because tester time costs money. With 100 chains of 1000 it takes 40 ms. With **compression**, a few pins feed hundreds of short internal chains, and the result is squeezed into a small signature.

### The price

Each flip-flop becomes about 10 to 20 percent larger, every data path gets one mux delay, and there is one additional signal, `SE`, to route everywhere.

### Rules for scan

- All clocks must be controllable from a pin in test mode.
- No asynchronous reset made by internal logic, unless it can be blocked.
- No latches that are not transparent in test.

### Common mistakes

- Two clock domains in one chain without a **lock-up latch**. Skew then causes hold errors while shifting.
- Shifting too fast. All flip-flops toggle at once, and the supply drops.

### Check yourself

1. A chain has 500 flip-flops. How many clocks do you need to load one pattern?
2. In capture, what is the value of `SE`?
3. Why use many short chains?

### Answers

1. 500.
2. 0.
3. The test time depends on the longest chain.

## ATPG

Automatic test pattern generation is a puzzle solver. For each fault, it looks for an input that makes the good chip and the bad chip give different outputs.

### Solve one by hand

Circuit: `n = a AND b`, `y = n OR c`. The fault: `n` is stuck-at-0.

1. **Activate**: `n` must be 1 in the good circuit, so a = 1 and b = 1.
2. **Propagate**: `n` must be visible at `y`. An OR passes a signal if the other input is 0, so c = 0.
3. The pattern is a b c = 1 1 0. Good: y = 1. Bad: y = 0.

This same pattern also finds a stuck-at-0, b stuck-at-0 and y stuck-at-0. The tool then does **fault simulation** and removes all faults that were found by luck. So the first 100 patterns often find 80 percent, and the last 1000 find only 2 percent.

### A fault simulator in a few lines

```verilog
module cut(input a, b, c, input [1:0] fault, output y);
  wire n0 = a & b;
  wire n  = (fault == 2'd1) ? 1'b0 : (fault == 2'd2) ? 1'b1 : n0;   // 1: stuck-at-0, 2: stuck-at-1
  assign y = n | c;
endmodule

module tb;
  reg  [2:0] p;
  wire good, sa0, sa1;
  integer i;
  cut g(p[2], p[1], p[0], 2'd0, good);
  cut f0(p[2], p[1], p[0], 2'd1, sa0);
  cut f1(p[2], p[1], p[0], 2'd2, sa1);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 8; i = i + 1) begin
      p = i; #1;
      $display("abc=%b good=%b  finds n/0: %s  finds n/1: %s", p, good,
               (good !== sa0) ? "yes" : "-  ", (good !== sa1) ? "yes" : "-");
    end
    $finish;
  end
endmodule
```

Only one pattern finds n stuck-at-0, but three patterns find n stuck-at-1.

### Coverage words

```text
fault coverage = detected / all faults
test coverage  = detected / (all faults - untestable faults)
```

Example: 10,000 faults, 9,700 detected, 200 untestable. Fault coverage is 97.0 percent, and test coverage is 9700 / 9800 = 98.98 percent.

An **untestable** fault cannot change any output, for example in redundant logic. An **aborted** fault is one where the tool gave up. These may be testable, so they need more effort.

### At-speed test

For transition faults, two fast clocks are needed. **Launch-on-capture** uses two normal clocks after shifting. **Launch-on-shift** uses the last shift as the first one, but then `SE` must switch very fast.

### Common mistakes

- Comparing coverage numbers without asking which definition was used.
- Unknown values (`x`) from memories or analog blocks, which hide faults. Block them with bypass logic.

### Check yourself

1. Find a pattern for `y` stuck-at-1 in the example.
2. Why do the last few percent need so many patterns?
3. What is the difference between untestable and aborted?

### Answers

1. y must be 0: c = 0, and a or b = 0, for example 000.
2. Easy faults are found by many patterns. The rest need very special values, so each pattern finds only one or two.
3. Untestable is proven to have no pattern. Aborted means that none was found within the limit.

## Memory BIST

Memory has the densest structures on the chip, so it has the most defects. Scan cannot test it, because the bits are not flip-flops. So we put a small tester beside the memory.

### Why simple tests are not enough

"Write 0 everywhere, read 0, write 1, read 1" finds stuck cells. It does not find these:

- **Coupling fault**: writing cell 5 changes cell 6.
- **Address decoder fault**: address 9 also opens cell 13.
- **Transition fault**: a cell can go from 0 to 1, but not back.

### March tests

A march test walks through all addresses, up or down, with a fixed set of operations at each one. March C-:

```text
any    (w0)
up     (r0, w1)
up     (r1, w0)
down   (r0, w1)
down   (r1, w0)
any    (r0)
```

That is 10 operations per address. 4096 words at 500 MHz: 40,960 / 500 MHz = 82 us.

The direction matters. If writing cell 5 disturbs cell 6, the walk upwards reads cell 6 later and finds the wrong value.

```verilog
module ram(input clk, we, input [3:0] addr, input d, output q);
  reg mem [0:15];
  assign q = mem[addr];
  always @(posedge clk) if (we) begin
    mem[addr] <= d;
    if (addr == 4'd5 && d) mem[6] <= 1'b1;       // DEFECT: writing 1 to cell 5 also sets cell 6
  end
endmodule

module tb;
  reg clk = 0, we = 0, d = 0;
  reg [3:0] addr = 0;
  wire q;
  integer i, simple = 0, march = 0;
  ram dut(clk, we, addr, d, q);
  always #5 clk = ~clk;
  task wr(input [3:0] a, input v); begin
    @(negedge clk) addr = a; d = v; we = 1;
    @(negedge clk) we = 0;
  end endtask
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk);
    for (i = 0; i < 16; i = i + 1) wr(i, 0);     // simple test
    for (i = 0; i < 16; i = i + 1) begin addr = i; #1 if (q !== 0) simple = simple + 1; end
    for (i = 0; i < 16; i = i + 1) wr(i, 1);
    for (i = 0; i < 16; i = i + 1) begin addr = i; #1 if (q !== 1) simple = simple + 1; end

    for (i = 0; i < 16; i = i + 1) wr(i, 0);     // the first part of March C-
    for (i = 0; i < 16; i = i + 1) begin         // up (r0, w1)
      addr = i; #1 if (q !== 0) begin march = march + 1; $display("march: cell %0d is %b, want 0", i, q); end
      wr(i, 1);
    end
    $display("simple test: %0d errors, march test: %0d errors", simple, march);
    $finish;
  end
endmodule
```

### Repair

Large memories have spare rows and columns. BIST finds the bad address, a repair unit chooses a spare, and the choice is stored in fuses. A memory with one bad cell can then still be sold. This can raise the yield of a large chip by many percent.

### Common mistakes

- Running all memories at the same time. The current may be higher than in normal use. Test them in groups.
- Forgetting the logic between the flip-flops and the memory pins. It needs its own test.

### Check yourself

1. How many operations does March C- need for 1024 words?
2. Why walk in both directions?
3. Which fault did the simple test miss?

### Answers

1. 10,240.
2. A cell can disturb a neighbour with a higher or a lower address.
3. The coupling fault between cells 5 and 6.

## Boundary scan

Modern packages have their contacts underneath. Nobody can touch the solder joints with a probe. Boundary scan, the standard IEEE 1149.1 or JTAG, puts a small test cell behind every pin, so the board can test its own connections.

### Four wires

- **TCK**: test clock
- **TMS**: test mode select, which steers the state machine
- **TDI** and **TDO**: serial data in and out
- **TRST**: optional reset

The chips on a board are connected in a ring: TDO of the first to TDI of the next.

### The TAP controller

A state machine with 16 states reads TMS at each rising edge of TCK. You do not have to remember all of them, but this fact is a favourite question: *five clocks with TMS = 1 lead to Test-Logic-Reset from any state*.

### Testing a connection

Chip A pin 7 is connected to chip B pin 12.

1. Load the instruction EXTEST into both chips.
2. Shift a pattern so that A pin 7 drives 1.
3. Update, then capture at chip B.
4. Shift out. B pin 12 must show 1.
5. Repeat with 0, and with different values on neighbours to find shorts.

To find any short between 100 nets, you do not need 100 tests. Give each net its own binary number and send the bits one after the other: about log2(100 + 2) = 7 patterns.

### Important instructions

- **BYPASS**: one flip-flop between TDI and TDO, so the ring becomes short.
- **IDCODE**: a 32-bit number with manufacturer, part and version. If it is wrong, the wrong chip is on the board.
- **SAMPLE/PRELOAD**: look at the pins while the chip works.
- **EXTEST**: test the wires outside.

### Example: ring length

Three chips with 300, 150 and 50 boundary cells. You only want to test the second one: 1 + 150 + 1 = 152 bits, because the other two are in BYPASS.

### More than board test

The same port is used to program flash, load an FPGA and debug a CPU. It also starts the memory BIST. That makes it a security risk: production chips often lock it.

### Common mistakes

- Mixing up the clock edges. TDI and TMS are sampled at the rising edge of TCK, and TDO changes at the falling edge.
- Forgetting pull-ups on TMS and TDI, so an open connection leaves the chip in a random state.

### Check yourself

1. How do you reach the reset state without TRST?
2. A ring has four chips, three in BYPASS and one with a 32-bit IDCODE register. How long is it?
3. Which instruction tests the solder joints?

### Answers

1. Hold TMS = 1 for five clocks.
2. 35 bits.
3. EXTEST.

## Hands-on lab: reason through scan data

A chip has failed on the tester. You get the data and must find the fault. No tools, only thinking.

### The circuit

Four scan flip-flops in one chain. The order from SI to SO is F0, F1, F2, F3. In capture mode they load:

```text
F0 = F1 AND F2
F1 = NOT F0
F2 = F0 OR F3
F3 = F1 XOR F2
```

### Part 1: how to load a pattern

You want F0 F1 F2 F3 = 1 0 1 1. In which order do you send the bits?

The first bit travels furthest, to F3. So send the value for F3 first: 1, then F2 = 1, then F1 = 0, then F0 = 1.

### Part 2: the expected result

After one capture clock:

```text
F0 = 0 AND 1 = 0
F1 = NOT 1   = 0
F2 = 1 OR 1  = 1
F3 = 0 XOR 1 = 1
```

At SO you first see F3, then F2, F1, F0: 1, 1, 0, 0.

### Part 3: the failing chip

```text
pattern   loaded F0-F3   expected F0-F3   measured F0-F3
P1        1 0 1 1        0 0 1 1          0 0 1 1
P2        0 1 1 0        1 1 0 0          1 1 0 0
P3        1 1 0 0        0 0 1 1          0 0 0 1
P4        0 0 0 1        0 1 1 0          0 1 1 0
```

Only P3 fails, and only at F2. F2 = F0 OR F3. List the values of the OR inputs:

- P1: F0 = 1, F3 = 1: correct.
- P2: 0, 0: correct.
- P3: 1, 0: **wrong**, 0 in place of 1.
- P4: 0, 1: correct.

The output of the OR is not stuck, because it can be 1 (P1, P4) and 0 (P2). In P3, only F0 makes the output 1. So the input of the OR that comes from F0 is **stuck-at-0**.

Is F0 itself broken? No: F1 = NOT F0 gives the right value in P3. So the defect is in the branch from F0 to the OR gate.

### Part 4: the chain itself is broken

If a flip-flop in the chain is stuck-at-0, everything that shifts through it becomes 0. So before the real patterns, a **chain test** sends 00110011 through and checks that it comes out. If you see only 0, the chain is broken, and the capture data is useless.

### What a diagnosis engineer does

The same reasoning, with software, for thousands of failing chips. If many chips point at the same via, the factory has found a systematic problem.

### Check yourself

1. Which pattern would test the *other* OR input, from F3, for stuck-at-0?
2. In the chain above, you send 1 0 0 0, first bit first. What is loaded?
3. All outputs of all patterns are 1. What do you suspect?

### Answers

1. F0 = 0 and F3 = 1. That is P4, which passed.
2. F3 = 1, and F2, F1, F0 = 0.
3. The scan chain or its output pin is stuck-at-1.
