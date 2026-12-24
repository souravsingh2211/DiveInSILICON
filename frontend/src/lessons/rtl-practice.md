## Counters and dividers

A counter question is never only about counting. It is about reset, enable, wrap and width. Say all four before you write.

### Width

A counter from 0 to N-1 needs enough bits for N-1. For N = 1000: 2^9 = 512 is too small, 2^10 = 1024 fits, so 10 bits. In SystemVerilog: `$clog2(1000)` = 10.

### Worked problem: a tick every N clocks

A 100 MHz clock must give one pulse every 1 ms. N = 100,000,000 / 1000 = 100,000. The simulation below uses N = 5.

```verilog
module tick_gen #(parameter N = 5, W = 17)(input clk, rst, en, output tick);
  reg [W-1:0] cnt;
  wire last = (cnt == N - 1);
  assign tick = en && last;
  always @(posedge clk)
    if (rst)     cnt <= {W{1'b0}};
    else if (en) cnt <= last ? {W{1'b0}} : cnt + 1'b1;
endmodule

module tb;
  reg clk = 0, rst = 1, en = 0;
  wire tick;
  integer cycles = 0, ticks = 0;
  tick_gen #(.N(5), .W(3)) dut(clk, rst, en, tick);
  always #5 clk = ~clk;
  always @(posedge clk) if (!rst && en) begin
    cycles = cycles + 1;
    if (tick) ticks = ticks + 1;
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0; en = 1;
    repeat (100) @(negedge clk);
    en = 0; repeat (7) @(negedge clk);        // paused: nothing may happen
    en = 1; repeat (100) @(negedge clk);
    $display("%0d ticks in %0d enabled clocks", ticks, cycles);
    $finish;
  end
endmodule
```

You must see 40 ticks in 200 clocks.

### Why not use the counter output as a clock?

`always @(posedge cnt[3])` works in simulation. On a chip, it is a new clock: it needs a clock tree, constraints, and safe crossings. With `if (tick)` everything stays in one clock domain.

### Variations that interviewers ask

- Up/down counter that stops at the ends.
- BCD counter: each digit wraps at 9 and enables the next one.
- Gray counter: `gray = bin ^ (bin >> 1)`.
- Counter with load: which wins, load or enable?

### Common mistakes

- `cnt == N` instead of `N - 1`, so the period is one clock too long.
- `cnt == N - 1` with a width that cannot hold it, so it never matches.
- Forgetting `en` in the tick, so it stays high while the counter is paused.

### Check yourself

1. How many bits does a counter for 0 to 4999 need?
2. Your tick comes every 6 clocks and not 5. What is wrong?
3. What does a mod-10 counter followed by a mod-6 counter count?

### Answers

1. Thirteen.
2. The compare uses N and not N - 1.
3. 0 to 59.

## Shift registers and detectors

Shift registers turn time into space: the last N input bits are visible at the same moment. Many "remember the past" problems become easy with them.

### Worked problem: detect 1011 in two ways

Method 1 stores the last 4 bits and compares. Method 2 is an FSM. Both must agree.

```verilog
module det_shift(input clk, rst, d, output found);
  reg [3:0] last;
  always @(posedge clk) last <= rst ? 4'd0 : {last[2:0], d};
  assign found = (last == 4'b1011);
endmodule

module det_fsm(input clk, rst, d, output found);
  localparam S0 = 0, S1 = 1, S10 = 2, S101 = 3, S1011 = 4;
  reg [2:0] s;
  always @(posedge clk)
    if (rst) s <= S0;
    else case (s)
      S0:      s <= d ? S1    : S0;
      S1:      s <= d ? S1    : S10;
      S10:     s <= d ? S101  : S0;
      S101:    s <= d ? S1011 : S10;     // 1010 ends with "10"
      S1011:   s <= d ? S1    : S10;     // 10110 ends with "10"
      default: s <= S0;
    endcase
  assign found = (s == S1011);
endmodule

module tb;
  reg clk = 0, rst = 1, d = 0;
  wire f1, f2;
  integer i, hits = 0, diff = 0;
  det_shift u1(clk, rst, d, f1);
  det_fsm   u2(clk, rst, d, f2);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 2000; i = i + 1) begin
      d = $random; @(negedge clk);
      if (f1) hits = hits + 1;
      if (f1 !== f2) diff = diff + 1;
    end
    $display("%0d matches in 2000 random bits, %0d disagreements", hits, diff);
    $finish;
  end
endmodule
```

With random bits you expect about 2000 / 16 = 125 matches.

### Which one is better?

- Shift register: 4 flip-flops and a small compare. Easy to change to another pattern, and it can even be programmable.
- FSM: 3 flip-flops in binary. Better for long patterns: a 32-bit pattern needs 32 flip-flops as a shift register, but only 6 as an FSM.

One trap with the shift register: after reset it holds 0000. For the pattern 0001 it would find a match after a single 1. Add a counter of valid bits.

### Edge detectors

```text
rise   = x & ~x_d
fall   = ~x & x_d
toggle = x ^ x_d          x_d is x one clock ago
```

If `x` comes from outside, synchronise it first and use the synchronised signal in both places.

### Common mistakes

- In the FSM, going back to S0 after every wrong bit. Ask: which ending of what I have seen is a beginning of the pattern?
- Shifting in the wrong direction for the bit order.

### Check yourself

1. For the pattern 1101, which state follows "110" when the next bit is 0?
2. How many clocks after the last bit does `found` go high here?
3. How would you detect "three 1s in the last five bits"?

### Answers

1. S0, because 1100 ends with nothing useful.
2. One clock edge: the edge that captures that bit.
3. A 5-bit shift register and a count of ones that is 3 or more.

## FSM problems

The usual interview FSM is a vending machine or a traffic light. The task sentence always leaves something out, so ask.

### Worked problem: a vending machine

An item costs 15. It accepts coins of 5 and 10, one per clock. It gives the item and any change. Questions to ask: "Can both coins come together?" (No.) "Is change needed?" (Yes, 5.)

The states are the money so far: 0, 5 and 10. Three states are enough if the outputs are Mealy, meaning they depend on the state and the coin.

```verilog
module vend(input clk, rst, five, ten, output reg item, output reg change5);
  localparam M0 = 2'd0, M5 = 2'd1, M10 = 2'd2;
  reg [1:0] s, n;
  always @(posedge clk) s <= rst ? M0 : n;
  always @(*) begin
    n = s; item = 1'b0; change5 = 1'b0;           // defaults
    case (s)
      M0:  if (five) n = M5;
           else if (ten) n = M10;
      M5:  if (five) n = M10;
           else if (ten) begin n = M0; item = 1'b1; end
      M10: if (five) begin n = M0; item = 1'b1; end
           else if (ten) begin n = M0; item = 1'b1; change5 = 1'b1; end
      default: n = M0;                             // recover from the unused code
    endcase
  end
endmodule

module tb;
  reg clk = 0, rst = 1, five = 0, ten = 0;
  wire item, change5;
  integer i, paid = 0, sold = 0, back = 0, r;
  vend dut(clk, rst, five, ten, item, change5);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 1000; i = i + 1) begin
      r = $unsigned($random) % 3;
      five = (r == 1); ten = (r == 2);
      #1 paid = paid + 5 * five + 10 * ten;
      sold = sold + item; back = back + change5;
      @(negedge clk);
    end
    $display("paid %0d, sold %0d items (%0d), change %0d, still inside %0d",
             paid, sold, sold * 15, back * 5, paid - sold * 15 - back * 5);
    $finish;
  end
endmodule
```

The test uses an **invariant**: money in = items x 15 + change + money still inside. "Still inside" must be 0, 5 or 10. This checks the machine without copying its logic.

### Mealy or Moore here?

The Mealy output appears in the same cycle as the coin, but can glitch when the coin input glitches. A Moore version needs two more states, "sold" and "sold with change", and the output comes one clock later.

### A method for any FSM question

1. What must the machine remember? Each different answer is a state.
2. For each state, go through *all* inputs.
3. Mark the outputs.
4. Check reset and the unused codes.
5. Walk through one example aloud.

### Common mistakes

- Forgetting the "no coin" case.
- Two arrows from one state that can both be true.
- Too many states. If two states have the same outputs and the same next states, merge them.

### Check yourself

1. How many states would you need for a price of 20?
2. What should happen if `five` and `ten` are both 1?
3. Why does the test use an invariant?

### Answers

1. Four: 0, 5, 10 and 15.
2. The specification must decide. In this code, `five` wins and the 10 is lost, so say that aloud.
3. It is simple, independent from the design, and true for every input sequence.

## FIFOs and buffers

If you learn only one block for interviews, learn the FIFO. It has memory, pointers, flags and corner cases in 25 lines.

### The extra pointer bit

With depth 8, the address needs 3 bits. If both pointers are equal, is the FIFO full or empty? Add one more bit to each pointer:

- **Empty**: all 4 bits are equal.
- **Full**: the 3 address bits are equal and the top bits are different. The writer is exactly one round ahead.

No counter is needed.

```verilog
module sfifo #(parameter W = 8, A = 3)(
  input clk, rst, wr, rd, input [W-1:0] din,
  output [W-1:0] dout, output full, empty);
  reg [W-1:0] mem [0:(1<<A)-1];
  reg [A:0] wp, rp;                                 // one bit more than the address
  assign empty = (wp == rp);
  assign full  = (wp[A] != rp[A]) && (wp[A-1:0] == rp[A-1:0]);
  assign dout  = mem[rp[A-1:0]];                    // the oldest word is always visible
  always @(posedge clk) begin
    if (wr && !full) mem[wp[A-1:0]] <= din;
    if (rst) begin wp <= 0; rp <= 0; end
    else begin
      if (wr && !full)  wp <= wp + 1'b1;
      if (rd && !empty) rp <= rp + 1'b1;
    end
  end
endmodule

module tb;
  reg clk = 0, rst = 1, wr = 0, rd = 0;
  reg [7:0] din = 0;
  wire [7:0] dout;
  wire full, empty;
  reg [7:0] model [0:4095];
  integer head = 0, tail = 0, errors = 0, i, seen_full = 0, w, r;
  sfifo dut(clk, rst, wr, rd, din, dout, full, empty);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 4000; i = i + 1) begin
      wr = ($random & 3) != 0 || i[8];              // sometimes the writer is faster
      rd = ($random & 3) != 0 || !i[8];             // sometimes the reader
      din = $random; #1;
      if (empty !== (tail == head) || full !== (tail - head == 8)) errors = errors + 1;
      if (!empty && dout !== model[head]) errors = errors + 1;
      if (full) seen_full = seen_full + 1;
      w = wr && !full; r = rd && !empty;
      if (w) begin model[tail] = din; tail = tail + 1; end
      if (r) head = head + 1;
      @(negedge clk);
    end
    $display("%0d words passed, full in %0d cycles, %0d errors", head, seen_full, errors);
    $finish;
  end
endmodule
```

The test also prints how often the FIFO was full. If that number were 0, the most important case would be untested.

### Questions that follow

- *Write while full and read in the same cycle?* Here the write is refused. If you allow it, `full` depends on `rd`, which makes a long combinational path between two blocks.
- *Depth 6?* The extra-bit trick needs a power of two. Use a counter and wrap the pointers by hand.
- *Two clocks?* Convert the pointers to Gray code, then synchronise them.

### Common mistakes

- Moving the pointer without checking the flag.
- Registering `full` one clock late, so one word is lost.
- Testing only writes, then only reads.

### Check yourself

1. Depth 16 needs pointers of how many bits with this method?
2. wp = 1010 and rp = 0010. Is the FIFO full or empty?
3. How many words are inside if wp = 0110 and rp = 0011?

### Answers

1. Five.
2. Full: the top bits differ and the low bits are equal.
3. Three.

## Arbiters

The neat trick in arbiter questions is this expression, which keeps only the lowest 1 of a vector:

```text
req & (~req + 1)        same as   req & -req

req    = 0110 1000
-req   = 1001 1000
result = 0000 1000
```

It works because adding 1 to the inverted value ripples through the low bits and stops at the first 1.

### Worked problem: a round-robin arbiter

Use a mask that hides everyone up to the last winner. If a request is left above the mask, choose from those. If not, start again from the bottom.

```verilog
module rr4(input clk, rst, input [3:0] req, input accept, output [3:0] gnt);
  reg  [3:0] mask;
  wire [3:0] hi   = req & mask;
  wire [3:0] pick = |hi ? hi : req;
  assign gnt = pick & (~pick + 4'd1);
  always @(posedge clk)
    if (rst)                  mask <= 4'b0000;
    else if (accept && |gnt)  mask <= ~(gnt | (gnt - 4'd1));   // ones above the winner
endmodule

module tb;
  reg clk = 0, rst = 1, accept = 1;
  reg [3:0] req = 0;
  wire [3:0] gnt;
  integer wins [0:3];
  integer i, k, bad = 0;
  rr4 dut(clk, rst, req, accept, gnt);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (k = 0; k < 4; k = k + 1) wins[k] = 0;
    @(negedge clk) rst = 0;
    req = 4'b1111;
    for (i = 0; i < 6; i = i + 1) begin #1 $display("req=%b gnt=%b", req, gnt); @(negedge clk); end
    req = 4'b1010;
    for (i = 0; i < 4; i = i + 1) begin #1 $display("req=%b gnt=%b", req, gnt); @(negedge clk); end
    for (i = 0; i < 2000; i = i + 1) begin
      req = $random; accept = $random; #1;
      if ((gnt & ~req) || (gnt & (gnt - 4'd1)) || (|req && !gnt)) bad = bad + 1;
      for (k = 0; k < 4; k = k + 1) if (gnt[k] && accept) wins[k] = wins[k] + 1;
      @(negedge clk);
    end
    $display("wins: %0d %0d %0d %0d, rule violations: %0d", wins[0], wins[1], wins[2], wins[3], bad);
    $finish;
  end
endmodule
```

With all four asking, the grants go 0001, 0010, 0100, 1000, 0001. With only 1 and 3 asking, they take turns.

### What fairness means

With N requesters, nobody waits for more than N-1 accepted grants of others. With fixed priority, there is no limit at all. In a real system this limit is part of the specification, because a display that waits too long shows a black line.

### Common mistakes

- Moving the priority when `accept` is 0. The requester loses its turn without using it.
- Changing the grant while the winner is still waiting. If the protocol does not allow this, hold the grant until `accept`.
- A `for` loop with a modulo. It works, but makes more logic and a longer path than the mask.

### Check yourself

1. What does `req & -req` give for 1100?
2. The last winner was 2 and req = 0111. Who wins now?
3. How would you give requester 0 twice the share?

### Answers

1. 0100.
2. Requester 0: nobody is above 2, so start again from the bottom.
3. Weighted round-robin: let it win twice before the pointer moves, or give it two request slots.

## Hands-on lab: debug before you optimize

Here is a module with **three bugs**. The specification: "Count the length of the current run of 1s on `d`. When `d` is 0, the length is 0. Stop at 15. `longest` holds the longest run since reset."

```verilog
module runs(input clk, rst, d, output reg [3:0] len, longest);
  always @(posedge clk)
    if (rst) begin
      len <= 4'd0;
    end else begin
      len <= d ? len + 4'd1 : 4'd0;
      if (len > longest) longest <= len;
    end
endmodule

module tb;
  reg clk = 0, rst = 1, d = 0;
  wire [3:0] len, longest;
  integer i, mlen = 0, mlong = 0, errors = 0;
  runs dut(clk, rst, d, len, longest);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    repeat (2) @(negedge clk);
    rst = 0;
    for (i = 0; i < 400; i = i + 1) begin
      d = (i > 300 && i < 330) ? 1'b1 : $random;       // one very long run
      @(negedge clk);
      mlen = d ? ((mlen < 15) ? mlen + 1 : 15) : 0;
      if (mlen > mlong) mlong = mlen;
      if (len !== mlen || longest !== mlong) begin
        errors = errors + 1;
        if (errors <= 4) $display("t=%0t d=%b len=%0d (%0d) longest=%0d (%0d)", $time, d, len, mlen, longest, mlong);
      end
    end
    if (errors == 0) $display("PASS"); else $display("%0d mismatches", errors);
    $finish;
  end
endmodule
```

### Work like this

1. Run it. Look only at the *first* wrong line. Later errors are often results of the first.
2. Write what you expect at that clock edge, before you look at the waveform.
3. Find the first signal that is wrong, and go back to what drives it.
4. Change one thing. Run again.

### The three bugs

1. `longest` has no reset, so it is `x`. `len > x` is `x`, which counts as false, so it stays `x` forever.
2. `longest` is compared with the *old* `len`, so it is one clock late. Calculate the next length first and use it for both.
3. `len` wraps from 15 to 0 in the long run.

### The repaired version

```text
wire [3:0] next = !d ? 4'd0 : (len == 4'd15) ? 4'd15 : len + 4'd1;
always @(posedge clk)
  if (rst) begin len <= 4'd0; longest <= 4'd0; end
  else begin
    len <= next;
    if (next > longest) longest <= next;
  end
```

Put it into the design and check that you get PASS.

### What this teaches

- Bug 1 hides the other two. Fix, run, look again.
- Bug 3 appears only because the test has a run of more than 15. Without that line, the broken design would pass.
- None of the three is a syntax error. The compiler was silent.

### Check yourself

1. Why does the testbench compare with `!==`?
2. The specification changes: `longest` may be one clock late. Which bug disappears?
3. What is the first thing to do with a failing random test?

### Answers

1. With `!=`, the `x` in bug 1 would make the condition unknown and the error would be missed.
2. Number 2. Always ask what the specification says about timing.
3. Write down the seed and make the failure repeat.
