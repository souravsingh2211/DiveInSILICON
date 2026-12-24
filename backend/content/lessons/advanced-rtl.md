## SystemVerilog for design

Most RTL bugs are not logic errors. They are small slips: a wrong width, a second driver, a missing branch. The SystemVerilog design features exist to turn these slips into compile errors.

### What each keyword promises

- `always_comb`: "this is combinational". The tool warns about latches. It also runs once at time zero, which `always @(*)` does not.
- `always_ff`: "this is a flip-flop". Only one block may write each variable.
- `logic`: one driver. If two `assign` statements drive it, you get an error instead of a silent `x`.
- `unique case`: "exactly one branch matches". The simulator reports it if none or two match.

### Types that explain themselves

```systemverilog
package bus_pkg;
  typedef enum logic [1:0] {IDLE, WAIT, SEND} state_t;
  typedef struct packed {
    logic        write;
    logic [6:0]  addr;
    logic [7:0]  data;
  } cmd_t;                                   // 16 bits, "write" is bit 15
endpackage

module cmd_unit import bus_pkg::*; (
  input  logic clk, rst, start, ready,
  input  logic [15:0] raw,
  output logic valid,
  output logic [7:0] data_out);
  state_t state, next;
  cmd_t   cmd;
  wire    is_write = raw[15];
  always_ff @(posedge clk)
    if (rst) begin state <= IDLE; cmd <= '0; end
    else begin
      state <= next;
      if (state == IDLE && start) cmd <= raw;   // the fields get their bits by position
    end
  always_comb begin
    next = state;
    case (state)
      IDLE:    if (start) begin
                 if (is_write) next = SEND;     // a write goes straight on
                 else          next = WAIT;      // a read waits one extra clock
               end
      WAIT:    next = SEND;
      SEND:    if (ready) next = IDLE;
      default: next = IDLE;
    endcase
  end
  assign valid    = (state == SEND);
  assign data_out = cmd.write ? cmd.data : {1'b0, cmd.addr};
endmodule

module tb;
  import bus_pkg::*;
  logic clk = 0, rst = 1, start = 0, ready = 1, valid;
  logic [15:0] raw = 0;
  logic [7:0] data_out;
  cmd_t c;
  cmd_unit dut(.*);
  always #5 clk = ~clk;
  always @(posedge clk) if (valid && ready) $display("t=%0t out=%h", $time, data_out);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    c.write = 1; c.addr = 7'h12; c.data = 8'hA5;
    raw = c; start = 1; @(negedge clk) start = 0;
    repeat (3) @(negedge clk);
    c.write = 0;
    raw = c; start = 1; @(negedge clk) start = 0;
    repeat (4) @(negedge clk);
    $finish;
  end
endmodule
```

A packed struct is just a vector with names. The first field is at the top.

### Parameters that calculate

`localparam int AW = $clog2(DEPTH);` keeps the address width correct when somebody changes DEPTH. Add a check: `initial if (DEPTH < 2) $fatal(1, "DEPTH too small");`.

### Common mistakes

- `$clog2(DEPTH)` is the width of an *address*. A counter that must hold the value DEPTH needs `$clog2(DEPTH+1)`.
- Using `int` for hardware. It is 32 bits and signed.
- Thinking `unique` makes logic correct. If you promise "never two" and it happens, simulation warns but the gates do something else.

### Check yourself

1. How wide must a counter be to hold 0 to 16?
2. Which bit is `write` in `cmd_t`?
3. What does `always_comb` do at time zero?

### Answers

1. Five bits.
2. Bit 15, the highest, because it is the first field.
3. It runs once, so outputs are correct even before any input changes.

## Pipelining

A laundry has a washer (30 minutes) and a dryer (40 minutes). One load takes 70 minutes. But if you start a new wash while the first load dries, you finish one load every 40 minutes. The time per load did not improve. The rate did. That is a pipeline, and the slowest stage sets the speed.

### With numbers

Logic of 2.4 ns, register overhead (Tcq + setup) of 0.15 ns:

```text
1 stage     2.55 ns     392 MHz    latency 1 clock  = 2.55 ns
2 stages    1.35 ns     741 MHz    latency 2 clocks = 2.70 ns
4 stages    0.75 ns    1333 MHz    latency 4 clocks = 3.00 ns
8 stages    0.45 ns    2222 MHz    latency 8 clocks = 3.60 ns
```

Two stages do not double the speed, because the overhead is paid in every stage. With 8 stages, one third of the period is overhead. This assumes that the logic splits evenly, which is rarely true.

### Keep the valid bit beside the data

```verilog
module mac_pipe(input clk, rst, in_valid, input [7:0] a, b, c,
                output reg out_valid, output reg [16:0] y);
  reg        v1;
  reg [15:0] prod;
  reg [7:0]  c1;                       // c must wait one clock too
  always @(posedge clk) begin
    if (rst) begin v1 <= 1'b0; out_valid <= 1'b0; end
    else     begin v1 <= in_valid; out_valid <= v1; end
    prod <= a * b;                     // stage 1
    c1   <= c;
    y    <= prod + c1;                 // stage 2
  end
endmodule

module tb;
  reg clk = 0, rst = 1, in_valid = 0;
  reg [7:0] a = 0, b = 0, c = 0;
  wire out_valid;
  wire [16:0] y;
  reg [16:0] want [0:255];
  integer w = 0, r = 0, errors = 0, i;
  mac_pipe dut(clk, rst, in_valid, a, b, c, out_valid, y);
  always #5 clk = ~clk;
  always @(posedge clk) begin
    if (!rst && in_valid) begin want[w] = a * b + c; w = w + 1; end
    if (!rst && out_valid) begin
      if (y !== want[r]) errors = errors + 1;
      r = r + 1;
    end
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 200; i = i + 1) begin
      in_valid = $random; a = $random; b = $random; c = $random;
      @(negedge clk);
    end
    in_valid = 0; repeat (4) @(negedge clk);
    $display("%0d in, %0d out, %0d errors", w, r, errors);
    $finish;
  end
endmodule
```

Only the valid bits need a reset. The data registers do not, because nobody looks at them while valid is 0. This saves area.

### Remove `c1` and try again

If you use `c` directly in stage 2, each product is added to the `c` of the *next* operation. This is called a pipeline alignment error, and it is the most common pipelining bug.

### When pipelining does not help

If a result is needed for the next input, as in `acc = acc * x + y`, you cannot start the next step before this one ends. This is a **feedback loop**. More registers only add empty cycles. You must change the algorithm, or run several independent streams through the same pipeline.

### Common mistakes

- Delaying the data but not the control signals.
- Cutting where it is easy, not in the middle of the critical path.
- Forgetting stall: if the last stage must wait, every stage before it must hold.

### Check yourself

1. Logic is 3 ns and overhead 0.2 ns. What is the period with 3 equal stages?
2. Which registers need a reset?
3. Why does a feedback loop limit the gain?

### Answers

1. 1.2 ns.
2. The valid bits and other control state.
3. The next input depends on the finished result, so stages cannot work at the same time.

## Clock domain crossing

CDC bugs are the worst type: simulation passes, timing analysis passes, and the chip fails once a day. So you must recognise the situation by eye and know the right pattern.

### Choose the pattern

- One slow level signal: two-flop synchronizer.
- One short pulse: toggle synchronizer.
- A bus that changes sometimes: handshake, or "hold the data, synchronise a flag".
- A stream of data: asynchronous FIFO.
- A counter: Gray code and two flops.

### A pulse across domains

A 10 ns pulse from a 100 MHz domain can fall between two edges of a 40 MHz clock and disappear. The toggle method changes a level for each pulse. A level cannot be missed.

```verilog
module pulse_cdc(input clk_a, rst_a, pulse_a, input clk_b, rst_b, output pulse_b);
  reg t;
  always @(posedge clk_a) if (rst_a) t <= 1'b0; else if (pulse_a) t <= ~t;
  reg s1, s2, s3;
  always @(posedge clk_b)
    if (rst_b) {s3, s2, s1} <= 3'b000;
    else       {s3, s2, s1} <= {s2, s1, t};
  assign pulse_b = s2 ^ s3;                   // each change of the level is one pulse
endmodule

module tb;
  reg ca = 0, cb = 0, rst = 1, pa = 0;
  wire pb;
  integer sent = 0, got = 0, i;
  pulse_cdc dut(ca, rst, pa, cb, rst, pb);
  always #5    ca = ~ca;                      // 100 MHz
  always #12.5 cb = ~cb;                      // 40 MHz
  always @(posedge cb) if (!rst && pb) got = got + 1;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #60 rst = 0;
    for (i = 0; i < 50; i = i + 1) begin
      @(negedge ca) pa = 1; sent = sent + 1;
      @(negedge ca) pa = 0;
      repeat (6 + ($random & 3)) @(negedge ca);   // leave room between pulses
    end
    #200 $display("sent %0d, received %0d", sent, got);
    $finish;
  end
endmodule
```

Change `repeat (6 + ...)` to `repeat (1)` and pulses get lost. The pulses must be at least about two destination clocks apart, because the level must be seen before it changes again.

### Why not synchronise a bus bit by bit?

Let a 2-bit value change from 01 to 10. The two wires have slightly different delays. The receiver can capture 00 or 11 for one clock. Neither value was ever sent. If this is a FIFO pointer, you read empty memory.

### Reconvergence

Two control bits, each with its own correct synchronizer, can arrive one clock apart. If later logic combines them, it sees a state that never existed. Synchronise *one* signal and derive the others from it.

### In industry

Simulation cannot prove CDC. Teams use structural CDC tools (for example SpyGlass CDC or Questa CDC). Every crossing must be recognised as a known pattern or have a written explanation. The SDC needs `set_max_delay -datapath_only` or similar on Gray buses, so that the bits do not drift more than one clock apart.

### Common mistakes

- Combinational logic just before the synchronizer.
- A `set_false_path` on everything between the domains, without a check of the structure.
- Synchronising the same signal in two places. The copies can disagree for one clock.

### Check yourself

1. Which pattern do you use for an 8-bit configuration value that changes once a second?
2. Why must a Gray-coded counter have a power-of-two length?
3. What does the third flip-flop do in `pulse_cdc`?

### Answers

1. Hold the value stable, synchronise a single "updated" flag, and capture the value when the flag arrives.
2. Only then does the step from the last value to 0 also change exactly one bit.
3. It remembers the previous value, so a change can be found.

## FIFOs

You already know the synchronous FIFO. The asynchronous FIFO is a favourite senior-level question, because each part has a reason.

### The three ideas

1. The data stays in a memory and never goes through a synchronizer. Only the pointers cross.
2. The pointers cross in Gray code, so a wrong sample is only one step old, and never a random value.
3. Each flag is made in the domain that needs it: `full` in the write domain and `empty` in the read domain.

### Why it is safe to be late

The write side sees the read pointer two or three clocks late. So it may think that the FIFO is full when a place has just become free. That costs a little speed, but no data is lost. The error is always on the careful side. The same is true for `empty`.

### Full in Gray code

For Gray pointers with one extra bit, "one full round ahead" means: the top **two** bits are inverted and the rest are equal.

```verilog
module afifo #(parameter W = 8, A = 3)(
  input wclk, wrst, wr, input [W-1:0] wdata, output reg full,
  input rclk, rrst, rd, output [W-1:0] rdata, output reg empty);
  reg [W-1:0] mem [0:(1<<A)-1];
  reg [A:0] wbin, wgray, rbin, rgray;
  reg [A:0] wq1, wq2, rq1, rq2;                       // synchronizers for the Gray pointers

  wire [A:0] wbin_n  = wbin + (wr && !full);
  wire [A:0] wgray_n = wbin_n ^ (wbin_n >> 1);
  always @(posedge wclk) if (wr && !full) mem[wbin[A-1:0]] <= wdata;
  always @(posedge wclk)
    if (wrst) begin wbin <= 0; wgray <= 0; rq1 <= 0; rq2 <= 0; full <= 1'b0; end
    else begin
      wbin <= wbin_n; wgray <= wgray_n;
      rq1 <= rgray;   rq2 <= rq1;
      full <= (wgray_n == {~rq2[A:A-1], rq2[A-2:0]});
    end

  wire [A:0] rbin_n  = rbin + (rd && !empty);
  wire [A:0] rgray_n = rbin_n ^ (rbin_n >> 1);
  assign rdata = mem[rbin[A-1:0]];
  always @(posedge rclk)
    if (rrst) begin rbin <= 0; rgray <= 0; wq1 <= 0; wq2 <= 0; empty <= 1'b1; end
    else begin
      rbin <= rbin_n; rgray <= rgray_n;
      wq1 <= wgray;   wq2 <= wq1;
      empty <= (rgray_n == wq2);
    end
endmodule

module tb;
  reg wclk = 0, rclk = 0, rst = 1, wr = 0, rd = 0;
  reg [7:0] wdata = 0;
  wire [7:0] rdata;
  wire full, empty;
  reg [7:0] model [0:8191];
  integer w = 0, r = 0, errors = 0, fulls = 0;
  afifo dut(wclk, rst, wr, wdata, full, rclk, rst, rd, rdata, empty);
  always #5 wclk = ~wclk;
  always #7 rclk = ~rclk;
  always @(posedge wclk) if (!rst) begin
    if (wr && !full) begin model[w] = wdata; w = w + 1; end
    if (full) fulls = fulls + 1;
  end
  always @(posedge rclk) if (!rst && rd && !empty) begin
    if (rdata !== model[r]) errors = errors + 1;
    r = r + 1;
  end
  always @(negedge wclk) begin wr = $random; wdata = $random; end
  always @(negedge rclk) rd = $random;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #40 rst = 0;
    #40000 $display("written %0d, read %0d, full for %0d clocks, errors %0d", w, r, fulls, errors);
    $finish;
  end
endmodule
```

### How deep?

The writer sends bursts of 64 words at 200 MHz. The reader takes one word in 100 MHz. A burst lasts 64 / 200 MHz = 320 ns, and the reader takes 32 words. So 32 places are needed, plus about 4 to 6 for the synchronizer delay. The next power of two is 64. The reader must also finish before the next burst begins.

### Common mistakes

- Making the Gray code with combinational logic *after* the last register. It must come straight from a flip-flop.
- Resetting only one side.
- Using a count of words for flow control as if it were exact. In an async FIFO the count is always a little old.

### Check yourself

1. What is the Gray code of binary 0110?
2. Why is data not synchronised?
3. The read clock stops. Can data be lost?

### Answers

1. 0101.
2. It is written long before the read side is told about it, so it is already stable.
3. No. The FIFO fills up and `full` stops the writer, if the writer respects it.

## Arbiters and interconnect

An interconnect is a set of muxes with arbiters that control them. If you can design a 2-master, 1-slave bus, you understand the core of every larger one.

### Throughput with numbers

Four masters each want 400 MB/s from one memory port. The port is 64 bits wide at 200 MHz, so it can carry 1600 MB/s. On paper it fits exactly. In reality, an idle cycle at every change of owner, with bursts of 4 beats, wastes 1 in 5 cycles: 1280 MB/s. Bursts of 16 beats waste 1 in 17: 1506 MB/s. This is why buses use bursts, and why the arbiter should hold its grant for the whole burst.

### An arbiter that holds the grant

```verilog
module arb_burst(input clk, rst, input [1:0] req, input last, ready, output reg [1:0] gnt);
  reg turn;                                        // who wins if both ask
  wire done = ready && last && |gnt;               // final beat accepted
  wire free = (gnt == 2'b00) || done;
  always @(posedge clk)
    if (rst) begin gnt <= 2'b00; turn <= 1'b0; end
    else if (free) begin
      if (req == 2'b00)                    gnt <= 2'b00;
      else if (req[turn])                  begin gnt <= 2'b01 << turn;  turn <= ~turn; end
      else                                 gnt <= 2'b01 << !turn;
    end
endmodule

module tb;
  reg clk = 0, rst = 1, ready = 1;
  reg [1:0] req = 0;
  reg [1:0] beat = 0;
  wire [1:0] gnt;
  wire last = (beat == 2'd3);
  integer bursts [0:1];
  integer broken = 0;
  reg [1:0] prev;
  arb_burst dut(clk, rst, req, last, ready, gnt);
  always #5 clk = ~clk;
  always @(posedge clk) begin
    if (|gnt && ready) begin
      beat <= beat + 2'd1;
      if (last) bursts[gnt[1]] = bursts[gnt[1]] + 1;
    end
    prev <= gnt;
    if (beat != 0 && prev != gnt) broken = broken + 1;   // the owner changed inside a burst
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    bursts[0] = 0; bursts[1] = 0;
    @(negedge clk) rst = 0; req = 2'b11;
    repeat (400) begin @(negedge clk); ready = ($random & 3) != 0; end
    $display("bursts: master 0 = %0d, master 1 = %0d, broken = %0d", bursts[0], bursts[1], broken);
    $finish;
  end
endmodule
```

### Deadlock

Master A holds slave 1 and waits for slave 2. Master B holds slave 2 and waits for slave 1. Nobody moves again. Three classic protections:

1. Always take resources in the same order.
2. Never make `valid` wait for `ready`. In AXI this is a written rule.
3. Give responses their own path, so they can never be blocked by requests.

### Quality of service

A display must get its data in time. A CPU wants low latency. A copy engine only wants the average. So real arbiters mix methods: fixed priority between classes, round-robin inside a class, and a timer that raises the priority of anybody who waits too long.

### Common mistakes

- Dropping the grant when `req` falls for one clock in the middle of a burst.
- A combinational path from `ready` of one side to `ready` of the other through many blocks. It becomes the critical path. Break it with a register slice.

### Check yourself

1. Bursts of 8 with one idle cycle: what is the efficiency?
2. Why must `valid` not wait for `ready`?
3. What does fixed priority risk?

### Answers

1. 8 / 9 = 89 percent.
2. If `ready` also waits for `valid`, both wait forever.
3. Starvation of the low-priority requester.

## Coding for area, timing and power

Good RTL engineers can estimate. Before synthesis, they already know roughly how many flip-flops a module has and where the longest path is.

### Count it

- Flip-flops: count the bits that are assigned with `<=` in clocked blocks. This is exact.
- An adder of n bits: about 5 to 10 gates per bit, depending on the speed.
- An n x n multiplier: about n x n full adders. 16 x 16 costs roughly as much as sixteen 16-bit adders.
- A 2-to-1 mux: about 2 to 3 gates per bit.

### Area: use one unit twice

Four products every 4 clocks need only one multiplier with muxes at its inputs. You trade area for time. Always ask how often a result is really needed.

### Timing: look for priority you do not need

```verilog
module pick(input [3:0] s, input [31:0] a, b, c, d, output reg [31:0] y_prio, output [31:0] y_flat);
  always @(*)                                      // s[0] is checked first: a chain of muxes
    if      (s[0]) y_prio = a;
    else if (s[1]) y_prio = b;
    else if (s[2]) y_prio = c;
    else if (s[3]) y_prio = d;
    else           y_prio = 32'd0;
  assign y_flat = ({32{s[0]}} & a) | ({32{s[1]}} & b) |   // AND-OR: every input has the same short path
                  ({32{s[2]}} & c) | ({32{s[3]}} & d);
endmodule

module tb;
  reg [3:0] s;
  reg [31:0] a, b, c, d;
  wire [31:0] p, f;
  integer i, onehot_diff = 0, multi_diff = 0;
  pick dut(s, a, b, c, d, p, f);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 1000; i = i + 1) begin
      a = $random; b = $random; c = $random; d = $random;
      s = 4'b0001 << ($random & 3); #1;
      if (p !== f) onehot_diff = onehot_diff + 1;
      s = 4'b0011; #1;
      if (p !== f) multi_diff = multi_diff + 1;
    end
    $display("one-hot select: %0d differences. Two selects on: %0d differences", onehot_diff, multi_diff);
    $finish;
  end
endmodule
```

Both are equal only if the select is one-hot. If you use the flat form, add an assertion that proves it.

### Power: stop what you do not use

- Write `if (en) q <= d;`. The tool can then gate the clock.
- **Operand isolation**: hold the inputs of a multiplier while its result is not used. Otherwise it burns power for nothing.
- Avoid counters that run all the time. A 32-bit binary counter toggles about 2 bits per clock on average, but all 32 clock pins toggle every time.
- Use one-hot or Gray encoding for buses that change often.

### Comparisons cost too

`count < 100` needs a subtractor-like circuit. `count == 99` needs only a few gates. Counting down to zero is even simpler.

### Common mistakes

- Optimising before measuring. Synthesise first, then look at the real critical path.
- Clever code that nobody can read, for a gain of 0.1 percent.
- Sharing a multiplier on the critical path. The added muxes make it slower.

### Check yourself

1. How many flip-flops: `reg [7:0] a; reg [3:0] st; reg valid;` all clocked?
2. What must be true for the AND-OR mux?
3. A multiplier result is used in 1 of 10 clocks. What do you do?

### Answers

1. Thirteen.
2. At most one select is 1. If none is 1, the output is 0.
3. Isolate its operands, or slow it down over several clocks if the timing allows.

## Hands-on lab: trace a ready/valid transfer

You will trace a pipeline register by hand, then run it, and finally improve it. This is one of the most used circuits in modern chips.

### The rule

A transfer happens on a clock edge where `valid` and `ready` are both 1. Nothing else counts.

### The circuit

A one-entry stage can accept new data if it is empty, or if its data is leaving in this same clock:

`in_ready = !out_valid || out_ready`

### Trace it on paper first

Fill in `out_valid` and `out_data` after each edge:

```text
edge   in_valid  in_data  out_ready   in_ready   after the edge
 1        1        A          0           1       holds A
 2        1        B          0           0       holds A, B waits outside
 3        1        B          1           1       A leaves, B enters
 4        0        -          1           1       B leaves, empty
```

At edge 3, one word leaves and one enters in the same clock. A simpler rule, `in_ready = !out_valid`, would waste every second clock.

### Run it

```verilog
module stage(input clk, rst, in_valid, output in_ready, input [7:0] in_data,
             output reg out_valid, input out_ready, output reg [7:0] out_data);
  assign in_ready = !out_valid || out_ready;
  always @(posedge clk)
    if (rst) out_valid <= 1'b0;
    else if (in_ready) begin
      out_valid <= in_valid;
      if (in_valid) out_data <= in_data;
    end
endmodule

module tb;
  reg clk = 0, rst = 1, in_valid = 0, out_ready = 0;
  reg [7:0] in_data = 0;
  wire in_ready, out_valid;
  wire [7:0] out_data;
  reg [7:0] expect_next = 0;
  integer got = 0, errors = 0, i;
  reg took;
  stage dut(clk, rst, in_valid, in_ready, in_data, out_valid, out_ready, out_data);
  always #5 clk = ~clk;
  always @(posedge clk) if (!rst && out_valid && out_ready) begin
    if (out_data !== expect_next) errors = errors + 1;
    expect_next = expect_next + 8'd1; got = got + 1;
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 500; i = i + 1) begin
      if (!in_valid) in_valid = $random;          // once offered, keep offering
      out_ready = $random;
      #1 took = in_valid && in_ready;
      @(negedge clk);
      if (took) begin in_data = in_data + 8'd1; in_valid = $random; end
    end
    $display("%0d words in order, %0d errors", got, errors);
    $finish;
  end
endmodule
```

### Improve it: the skid buffer

`in_ready` depends directly on `out_ready`. Ten such stages in a row make one long combinational path for `ready`. A **skid buffer** has two places, so `in_ready` can come from a flip-flop. If the consumer stops, the word that is already on the way "skids" into the second place.

Task: write it. State: `main_valid`, `skid_valid`. Rule: `in_ready = !skid_valid`. Use the testbench above without any change.

### Common mistakes

- Changing `in_data` while `in_valid` = 1 and `in_ready` = 0.
- Making `in_valid` wait for `in_ready`.
- Counting a word when only `valid` is 1.

### Check yourself

1. In the table, at which edges does a transfer happen at the output?
2. What is the highest throughput of this stage?
3. How many places does a skid buffer need, and why?

### Answers

1. Edges 3 and 4.
2. One word per clock.
3. Two: one for the normal word, and one for the word that arrives in the clock when the consumer stops.
