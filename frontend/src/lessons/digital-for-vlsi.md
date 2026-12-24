## Number systems and Boolean algebra

Hardware does not know if 1100 means 12 or -4. The bits are the same. Only the way we use them is different. The nice thing about two's complement is that one adder works for both meanings.

### The sign bit has a negative weight

For 4 bits, the weights are -8, 4, 2, 1. So 1100 = -8 + 4 = -4. As an unsigned number the weights are 8, 4, 2, 1, and 1100 = 12.

### Carry and overflow are different

Add 0110 (6) and 0101 (5). The result is 1011.

- Unsigned: 11, correct, no carry out.
- Signed: 1011 = -8 + 3 = -5. But 6 + 5 = 11 does not fit in the range -8 to 7. This is **signed overflow**.

The rule: signed overflow happens when both inputs have the same sign and the result has a different sign.

```verilog
module add4(input [3:0] a, b, output [3:0] sum, output carry, overflow);
  assign {carry, sum} = a + b;
  assign overflow = (a[3] == b[3]) && (sum[3] != a[3]);
endmodule

module tb;
  reg  [3:0] a, b;
  wire [3:0] sum;
  wire carry, overflow;
  add4 dut(a, b, sum, carry, overflow);
  task try(input [3:0] x, y);
    begin
      a = x; b = y; #10;
      $display("%b + %b = %b  unsigned %0d carry=%b  signed %0d overflow=%b",
               a, b, sum, sum, carry, $signed(sum), overflow);
    end
  endtask
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    try(4'd6, 4'd5);
    try(4'd12, 4'd5);
    try(4'd8, 4'd8);
    $finish;
  end
endmodule
```

### Sign extension

To make a signed number wider, copy the sign bit: 1100 becomes 11111100. To make an unsigned number wider, add zeros. Mixing the two is a very common RTL bug.

### Boolean identities that save gates

- A + A x B = A
- A + (NOT A) x B = A + B
- NOT(A + B) = (NOT A) x (NOT B)

NAND alone can build any function, and so can NOR alone. This is why they are called universal gates.

### Check yourself

1. What is 10010110 as a signed number and as an unsigned number?
2. Which 4-bit number has no positive partner in two's complement?
3. Does 1000 + 1000 in 4 bits give carry, signed overflow, or both?

### Answers

1. Signed: -128 + 22 = -106. Unsigned: 150.
2. 1000, which is -8. The value +8 does not fit.
3. Both. The sum is 0000, with carry 1, and -8 + -8 = -16 does not fit.

## Logic minimisation

Fewer literals means fewer transistors. But the goal is not only small area. A smaller function also has fewer levels, so it is usually faster.

### Worked example: a 4-variable map

F(A,B,C,D) is 1 for the minterms 0, 2, 5, 7, 8, 10, 13, 15. Write the map with rows AB and columns CD, both in the order 00, 01, 11, 10:

```text
          CD=00  01  11  10
AB=00       1    0   0   1
AB=01       0    1   1   0
AB=11       0    1   1   0
AB=10       1    0   0   1
```

- The four 1s in the middle: B = 1 and D = 1, so the term is B x D.
- The four corners touch each other, because a K-map wraps around: B = 0 and D = 0, so the term is B' x D'.

F = B x D + B' x D', which is an XNOR of B and D. The function does not depend on A or C at all. Eight minterms with four literals each became one gate.

### Don't-care values

A BCD digit is only 0 to 9, so the codes 10 to 15 never happen. For "digit is 5 or more", using those codes as don't-cares gives F = A + B x D + B x C. Without them you would need larger terms.

Be careful: a don't-care is a promise. If the "impossible" code does arrive, the output is whatever the simplified logic gives.

### Hazards

F = A x S + B x S' is a mux. With A = B = 1, F should stay 1 when S changes. But S' arrives a little later than S, so F can drop to 0 for a moment. This **glitch** is harmless in front of a flip-flop, but dangerous on a clock, a reset or a latch enable. Adding the extra term A x B removes it.

### Do people still use K-maps at work?

Synthesis tools do minimisation for you. K-maps stay useful for interviews, for small control logic, and for understanding why a tool's result looks strange.

### Check yourself

1. What group sizes are allowed on a K-map?
2. Simplify F(A,B,C) = minterms 1, 3, 5, 7.
3. Why must a clock never come from ordinary combinational logic?

### Answers

1. Powers of two: 1, 2, 4, 8, 16.
2. F = C, because C is 1 in all four and the others change.
3. It can glitch, and each glitch looks like an extra clock edge.

## Combinational building blocks

Large datapaths are made of a few blocks. The interesting question is what each one costs in delay.

### Why adders are slow

In a ripple-carry adder each bit waits for the carry of the bit below. If one full adder needs 50 ps from carry-in to carry-out, a 32-bit adder needs about 32 x 50 = 1600 ps, so it cannot run at 1 GHz.

A carry-lookahead or prefix adder computes two signals for each bit:

```text
generate  g = a AND b     this bit makes a carry
propagate p = a XOR b     this bit passes a carry on
```

Combining these in a tree gives a carry in about log2(32) = 5 levels instead of 32 steps, but with more area and wiring. In RTL you simply write `a + b`, and the synthesis tool picks a structure that meets the clock period.

### A priority encoder

This block finds the highest active request. It is used in interrupt controllers and arbiters.

```verilog
module prio8(input [7:0] req, output reg [2:0] index, output valid);
  integer i;
  assign valid = |req;
  always @(*) begin
    index = 3'd0;
    for (i = 0; i < 8; i = i + 1)
      if (req[i]) index = i[2:0];   // a later i overrides, so the highest bit wins
  end
endmodule

module tb;
  reg  [7:0] req;
  wire [2:0] index;
  wire valid;
  prio8 dut(req, index, valid);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    req = 8'b0000_0000; #10 $display("%b index=%0d valid=%b", req, index, valid);
    req = 8'b0000_0001; #10 $display("%b index=%0d valid=%b", req, index, valid);
    req = 8'b0010_0110; #10 $display("%b index=%0d valid=%b", req, index, valid);
    req = 8'b1000_1111; #10 $display("%b index=%0d valid=%b", req, index, valid);
    $finish;
  end
endmodule
```

Note the `valid` output. Without it, "nobody asked" and "request 0" look the same. Forgetting it is a classic mistake.

### Muxes are not free

A 32-bit 8-to-1 mux needs 32 x 7 = 224 two-input muxes, plus strong drivers for the select lines, because each select drives many cells. Wide muxes in register files and buses are often the critical path.

### Check yourself

1. How many 2-to-1 muxes make one 16-to-1 mux?
2. Why does a prefix adder have fewer levels than a ripple adder?
3. A 3-to-8 decoder has an enable input. How many outputs are 1 when enable is 0?

### Answers

1. Fifteen: 8 + 4 + 2 + 1.
2. It joins groups of bits in a tree, so the depth grows with log2 of the width.
3. None.

## Latches and flip-flops

A flip-flop is made of two latches. The first one (the master) is open while the clock is low. The second one (the slave) is open while the clock is high. When the clock rises, the master closes and holds the value it saw last, and the slave opens and shows it. There is never a direct path from D to Q, and that is why it is called edge-triggered.

### See the difference

```verilog
module storage(input clk, d, output reg q_latch, q_ff);
  always @(*) if (clk) q_latch = d;       // level-sensitive latch, on purpose
  always @(posedge clk) q_ff <= d;        // edge-triggered flip-flop
endmodule

module tb;
  reg clk, d;
  wire q_latch, q_ff;
  storage dut(clk, d, q_latch, q_ff);
  always #10 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    $monitor("t=%0t clk=%b d=%b latch=%b ff=%b", $time, clk, d, q_latch, q_ff);
    clk = 0; d = 0;
    #12 d = 1;          // clk is high: the latch follows, the flip-flop does not
    #4  d = 0;
    #2  d = 1;
    #20 $finish;
  end
endmodule
```

Run it and look at the waveform. While the clock is high, the latch copies every change of `d`. The flip-flop changes only at the rising edge.

### Why most designs avoid latches

- An open latch lets data run through to the next stage in the same cycle, so timing analysis is harder.
- Scan testing is built around flip-flops.
- Most latches in RTL are accidents: an `if` with no `else` in a combinational block.

Latches are still used on purpose, for example inside clock-gating cells and in some very fast CPU pipelines, because they are smaller and allow **time borrowing**.

### Setup time from the circuit

Before the clock rises, D must travel into the master latch and settle its feedback loop. That is the setup time. If D changes too close to the edge, the loop can balance between 0 and 1 for a while. This is **metastability**.

### Check yourself

1. In a rising-edge flip-flop, when is the master latch open?
2. Name one place where a latch is the right choice.
3. What code usually creates a latch by accident?

### Answers

1. While the clock is low.
2. Inside a clock-gating cell, to keep the enable stable while the clock is high.
3. A combinational block that does not assign an output in every branch.

## Finite state machines

Moore or Mealy is a choice about time. A Mealy output can react in the same cycle as the input. A Moore output comes one cycle later, but it is clean, because it depends only on flip-flops.

### Worked example: detect 101

We want `found` = 1 whenever the last three bits were 1, 0, 1. Overlaps count, so 10101 contains two matches.

States say how much of the pattern we have so far:

1. S0: nothing useful.
2. S1: the last bit was 1.
3. S10: the last two bits were 10.
4. S101: the full pattern (Moore only).

```verilog
module detect101(input clk, rst, din, output found);
  localparam S0 = 2'd0, S1 = 2'd1, S10 = 2'd2, S101 = 2'd3;
  reg [1:0] state, next;
  always @(posedge clk) state <= rst ? S0 : next;
  always @(*)
    case (state)
      S0:      next = din ? S1   : S0;
      S1:      next = din ? S1   : S10;
      S10:     next = din ? S101 : S0;
      default: next = din ? S1   : S10;   // S101: its last 1 can start a new match
    endcase
  assign found = (state == S101);
endmodule

module tb;
  reg clk = 0, rst = 1, din = 0;
  wire found;
  reg [11:0] bits = 12'b1010_1100_1010;
  integer i, count = 0;
  detect101 dut(clk, rst, din, found);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 11; i >= 0; i = i - 1) begin
      din = bits[i]; @(negedge clk);
      if (found) count = count + 1;
      $display("bit=%b found=%b", din, found);
    end
    $display("matches = %0d (expected 3)", count);
    $finish;
  end
endmodule
```

### Encoding

- **Binary**: 4 states need 2 flip-flops. Small, but the decode logic is larger.
- **One-hot**: 4 states need 4 flip-flops. Each next-state equation is short, so it is fast. It is popular on FPGAs, which have many flip-flops.

### Common mistakes

- Not deciding what happens in unused states. With one-hot and 4 flip-flops, 12 of the 16 codes are illegal.
- Forgetting overlap: going back to S0 after a match instead of S1 or S10.

### Check yourself

1. How many flip-flops does a 10-state FSM need in binary and in one-hot?
2. In the example, which state follows S101 when din = 0, and why?
3. How many states would a Mealy version need?

### Answers

1. Four and ten.
2. S10, because the last two bits are now 10.
3. Three: S0, S1 and S10.

## Timing basics

Every path between two flip-flops must pass two tests. Setup asks: is the data early enough for the *next* edge? Hold asks: does the old data stay long enough after the *same* edge?

```text
Setup:  Tclk >= Tcq + Tlogic(max) + Tsetup - Tskew
Hold:   Tcq + Tlogic(min) >= Thold + Tskew
Tskew = clock arrival at capture flop - clock arrival at launch flop
```

### Worked example

Tcq = 80 ps, slowest logic = 700 ps, fastest logic = 20 ps, Tsetup = 40 ps, Thold = 50 ps, skew = 0.

- Smallest period: 80 + 700 + 40 = 820 ps, so the maximum frequency is about 1.22 GHz.
- Hold: 80 + 20 = 100 ps, which is more than 50 ps. It passes with 50 ps of slack.

Now the capture clock arrives 70 ps late:

- Setup gets easier: 820 - 70 = 750 ps.
- Hold fails: we need 50 + 70 = 120 ps but have only 100 ps.

### The most important result

The clock period is not in the hold equation. If a chip has a setup problem, you can sell it at a lower speed. If it has a hold problem, no clock frequency will fix it.

### Metastability in numbers

The average time between failures of a synchronizer grows exponentially with the waiting time:

```text
MTBF = exp(t / tau) / (T0 x fclk x fdata)
```

With tau = 20 ps, one extra 1 ns clock period multiplies the MTBF by exp(50), about 5 x 10^21. That is why a second flip-flop helps so much.

### Common mistakes

- Trying to repair a hold problem by slowing the clock.
- Using only the slowest path for both checks. Setup uses the slowest path and hold uses the fastest one.

### Check yourself

1. Tcq = 0.1 ns, logic = 1.5 ns, Tsetup = 0.1 ns. What is the maximum frequency?
2. Two flip-flops are connected directly, with no logic between them. Which check is at risk?
3. Skew makes the capture clock early. Which check gets harder?

### Answers

1. 1 / 1.7 ns = 588 MHz.
2. Hold.
3. Setup.

## Hands-on lab: design a mod-6 counter

This lab takes one small block through the full routine: specification, table, code, test.

### Step 1: decide the details

- Count 0 to 5, then return to 0.
- Synchronous reset, which wins over everything.
- `en` = 0 holds the value.
- `tc` (terminal count) is 1 when the count is 5 and `en` is 1, so counters can be chained.
- If the counter ever lands on 6 or 7, it goes to 0 on the next enabled clock.

### Step 2: next-state equations

If you do it by hand with D flip-flops and a K-map, using 6 and 7 as "go to 0", you get:

```text
D0 = Q2' x Q0'  +  Q1' x Q0'
D1 = Q2' x (Q1 XOR Q0)
D2 = Q2' x Q1 x Q0  +  Q2 x Q1' x Q0'
```

Check one row: for 011 (3), D2 = 1, D1 = 0, D0 = 0, which is 100 (4). Good.

### Step 3: write it and test it

```verilog
module mod6(input clk, rst, en, output reg [2:0] q, output tc);
  assign tc = en && (q == 3'd5);
  always @(posedge clk)
    if (rst)     q <= 3'd0;
    else if (en) q <= (q >= 3'd5) ? 3'd0 : q + 3'd1;
endmodule

module tb;
  reg clk = 0, rst = 1, en = 0;
  wire [2:0] q;
  wire tc;
  integer i, model = 0, errors = 0;
  mod6 dut(clk, rst, en, q, tc);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 200; i = i + 1) begin
      en = $random;
      @(negedge clk);
      if (en) model = (model + 1) % 6;
      if (q !== model) begin errors = errors + 1; $display("t=%0t q=%0d want %0d", $time, q, model); end
    end
    force dut.q = 3'd7; #1 release dut.q;   // push it into an illegal state
    en = 1; @(negedge clk);
    if (q !== 0) begin errors = errors + 1; $display("did not recover"); end
    if (errors == 0) $display("PASS");
    else             $display("FAILED: %0d errors", errors);
    $finish;
  end
endmodule
```

Look at how the test compares with a simple model (`% 6`) instead of reading the waveform by eye.

### Step 4: extend it

Chain a mod-10 counter and this mod-6 counter to count seconds from 00 to 59. The `tc` of the mod-10 counter becomes the `en` of the mod-6 counter.

### Common mistakes

- Using `q == 5` without thinking about 6 and 7. From 6 the counter would go to 7, then 0. It recovers, but only by luck.
- Forgetting `en` in `tc`. The next counter would then advance many times while this one waits at 5.

### Check yourself

1. How many flip-flops does a mod-60 counter need as one binary counter?
2. Why is `tc` combined with `en`?
3. What is the output frequency of `tc` for a 60 MHz clock with `en` = 1?

### Answers

1. Six, because 2^5 = 32 is too small and 2^6 = 64 is enough.
2. So the next stage moves exactly once for each wrap.
3. 10 MHz.
