## Verification planning

Verification has no natural end. You can always run one more test. A plan answers the question "when are we done?" before the work starts.

### From a sentence to a plan row

Take one line from a UART specification: "The receiver sets the frame error flag when the stop bit is 0." Good questions to ask:

- What must happen? The flag goes high, and the byte is not marked valid.
- What must *not* happen? The next correct byte must still be received.
- What are the edges? A stop bit that is low for half a bit time. Two bad frames in a row. Reset during a frame.

Each plan row then has five parts:

```text
Feature      Frame error on bad stop bit
Stimulus     Random bytes, 5 % sent with stop bit = 0
Check        Scoreboard: flag seen once per bad frame, no valid pulse
Coverage     good -> bad, bad -> good, bad -> bad
Priority     High
```

### How big is the space?

A block with a 32-bit address, 32-bit data and 1 write bit has 2^65 possible single transfers. You can never try all of them. The plan's job is to choose the few hundred situations that matter.

### Three measures, three different meanings

- **Code coverage** (line, branch, toggle): was this RTL executed?
- **Functional coverage**: did this situation from the plan happen?
- **Assertion and scoreboard results**: was the behaviour right?

100 percent code coverage cannot show a missing feature, because there is no code for it. Functional coverage can.

### Common mistakes

- Copying the RTL structure into the plan. Write the plan from the specification, or you verify what was built and not what was asked.
- Listing only good cases. Many bugs live in errors, resets and back-to-back events.
- No owner and no priority, so the hard items stay open until the last week.

### In interviews

"How would you verify a FIFO?" is really a planning question. Start with features and corner cases, then stimulus, then checks, then coverage. Do not start with UVM class names.

### Check yourself

1. Code coverage is 100 percent and functional coverage is 70 percent. What does it mean?
2. Functional coverage is 100 percent and code coverage is 80 percent. What do you check first?
3. Who should review the plan?

### Answers

1. All the code ran, but some planned situations never happened. Add stimulus.
2. The uncovered code. It is dead code, or the plan misses a feature.
3. The designer and the architect as well as the verification engineer, because each knows different corner cases.

## OOP in SystemVerilog

Modules exist for the whole simulation. Objects are created while the simulation runs. That makes classes the right tool for things that come and go, such as packets.

### Handles

A class variable does not hold the object. It holds a handle, like an address on a paper. This example runs in the Playground.

```systemverilog
class packet;
  int id;
  bit [7:0] data;
  function new(int id, bit [7:0] data);
    this.id = id;
    this.data = data;
  endfunction
  function packet copy();
    copy = new(id, data);          // a new object with the same values
  endfunction
  function void print(string name);
    $display("%s: id=%0d data=%h", name, id, data);
  endfunction
endclass

module tb;
  packet a, b, c;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    a = new(1, 8'h11);
    b = a;                          // same object, second handle
    c = a.copy();                   // different object
    a.data = 8'hFF;
    a.print("a");
    b.print("b");
    c.print("c");
    $finish;
  end
endmodule
```

`a` and `b` both show FF. `c` still shows 11.

This is a real bug pattern: a driver creates one packet, sends its handle to the scoreboard, then changes the same packet for the next transfer. The scoreboard queue then holds ten handles to one object. Create a new object for each transfer.

### Shallow and deep copy

If a packet contains another object, copying the handle inside is a **shallow** copy. A **deep** copy also creates a new inner object.

### Polymorphism

This is what makes reuse possible. Icarus Verilog has limited support for it, so use Questa, VCS or Xcelium.

```text
class packet;
  virtual function string kind();  return "good"; endfunction
endclass
class bad_packet extends packet;
  virtual function string kind();  return "bad";  endfunction
endclass

packet p;
bad_packet b = new();
p = b;                       // a base handle can hold a derived object
$display(p.kind());          // prints "bad", because the method is virtual
```

Without the word `virtual`, the type of the *handle* decides, and it prints "good".

To go back from base to derived, use `$cast(b, p)`. It checks at run time and returns 0 if the object has the wrong type.

### Common mistakes

- Using a handle before `new`. The result is a null handle error.
- Forgetting `super.new()` arguments in a derived class.
- Expecting `==` between handles to compare contents. It only checks if both point to the same object.

### Check yourself

1. After `b = a;` how many objects exist?
2. What does `virtual` change?
3. When do you need `$cast`?

### Answers

1. One.
2. The type of the object, not of the handle, decides which method runs.
3. When assigning a base handle to a derived handle.

## Constrained-random stimulus

Random does not mean uncontrolled. A constraint is a set of rules, and the solver picks a random solution that follows all of them.

### A useful transaction

Needs Questa, VCS or Xcelium. Icarus Verilog does not support `rand` constraints.

```text
class bus_item;
  rand bit [31:0] addr;
  rand bit [2:0]  size;      // number of bytes is 2^size
  rand bit        write;
  rand int        delay;

  constraint c_size  { size inside {[0:2]}; }
  constraint c_align { addr % (1 << size) == 0; }
  constraint c_delay { delay dist { 0 := 50, [1:5] :/ 40, [20:50] :/ 10 }; }
  constraint c_rom   { addr inside {[32'h0:32'hFFF]} -> !write; }
endclass

bus_item it = new();
if (!it.randomize() with { write == 1; }) $error("no solution");
```

### `:=` and `:/`

`[1:5] := 40` gives *each* of the five values weight 40, so 200 in total. `[1:5] :/ 40` shares 40 between them, so 8 each. In the example, 50 percent of the delays are 0. Back-to-back transfers find many bugs, so make them common.

### Order matters for probability

Take `rand bit on; rand bit [3:0] level; constraint c { !on -> level == 0; }`. The legal pairs are on=0 with level 0 (1 pair) and on=1 with 16 levels. So on=0 is chosen only once in 17. Adding `solve on before level;` makes it one in two. It does not change which solutions are legal.

### Without a solver

In plain Verilog you can still make legal random values by construction.

```systemverilog
module tb;
  reg [31:0] addr;
  reg [2:0]  size;
  integer i, bad = 0;
  integer count [0:2];
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 3; i = i + 1) count[i] = 0;
    for (i = 0; i < 3000; i = i + 1) begin
      size = $urandom_range(2, 0);
      addr = ($urandom >> size) << size;       // clear the low bits: always aligned
      count[size] = count[size] + 1;
      if (addr % (1 << size) != 0) bad = bad + 1;
      #1;
    end
    $display("size 1: %0d, size 2: %0d, size 4: %0d, misaligned: %0d", count[0], count[1], count[2], bad);
    $finish;
  end
endmodule
```

### Common mistakes

- Ignoring the return value of `randomize()`. If the rules conflict, the fields keep their old values and the test quietly sends the same thing again.
- Negative numbers. `rand int len; constraint c { len < 10; }` allows -2000000000.
- Constraining so tightly that the corner cases can never happen.

### Check yourself

1. What is the difference between `[0:9] := 10` and `[0:9] :/ 10`?
2. How do you reproduce a random failure?
3. How do you switch off one constraint for an error test?

### Answers

1. The first gives each value weight 10 (100 in total). The second shares 10 among ten values (1 each).
2. Run again with the same seed, the same code and the same simulator version.
3. `item.c_align.constraint_mode(0);`

## Interfaces and clocking blocks

Suppose a bus has 20 signals and 5 modules use it. Without an interface you write 100 port connections, and one new signal means editing every file. With an interface you pass one bundle.

### A runnable interface

```systemverilog
interface vr_if(input logic clk);
  logic       valid;
  logic       ready;
  logic [7:0] data;
  modport src(input clk, ready, output valid, data);
  modport dst(input clk, valid, data, output ready);
endinterface

module source(vr_if.src bus);
  initial begin bus.valid = 0; bus.data = 8'd0; end
  always @(posedge bus.clk)
    if (!bus.valid || bus.ready) begin       // the last value was taken, or nothing was offered yet
      bus.valid <= 1;
      bus.data  <= bus.data + 8'd1;
    end
endmodule

module sink(vr_if.dst bus);
  initial bus.ready = 0;
  always @(posedge bus.clk) begin
    if (bus.valid && bus.ready) $display("t=%0t got %0d", $time, bus.data);
    bus.ready <= $urandom_range(1, 0);
  end
endmodule

module tb;
  logic clk = 0;
  always #5 clk = ~clk;
  vr_if  bus(clk);
  source u_src(bus);
  sink   u_dst(bus);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #150 $finish;
  end
endmodule
```

The numbers arrive in order with no gaps, even though `ready` is random.

### What a clocking block adds

Needs Questa, VCS or Xcelium.

```text
clocking cb @(posedge clk);
  default input #1step output #2;
  input  ready;
  output valid, data;
endclocking
```

- `input #1step` samples the value from just before the clock edge, so the testbench sees exactly what a flip-flop sees.
- `output #2` drives 2 time units after the edge, like a real signal with some delay.
- The driver writes `vif.cb.valid <= 1; @(vif.cb);` and there is no race with the design.

### Why "virtual" interface?

Classes are created at run time, but an interface instance is fixed hardware. A `virtual vr_if vif;` is a handle to that instance. It has nothing to do with virtual methods.

### Common mistakes

- Using a null virtual interface because nobody connected it. This is the most common first error in UVM.
- Driving with `=` at the clock edge.
- Mixing direct access (`vif.valid`) and clocking access (`vif.cb.valid`) for one signal.

### Check yourself

1. What does a modport check?
2. Why sample one step before the edge?
3. Can a class contain an interface instance?

### Answers

1. The direction in which each module may use the signals.
2. To get the values that the flip-flops capture, before they change.
3. No. It can only hold a virtual interface, which is a handle to one.

## Assertions (SVA)

An assertion is a rule that is watched on every clock, for the whole simulation, by every test. When it fails, it points at the exact cycle. A wrong value in a scoreboard may appear thousands of cycles after the real bug.

### Reading a property

Needs Questa, VCS or Xcelium. Icarus Verilog does not run concurrent assertions.

```text
// after a request, a grant comes within 1 to 3 clocks
property p_grant;
  @(posedge clk) disable iff (rst)
  $rose(req) |-> ##[1:3] gnt;
endproperty
a_grant: assert property (p_grant) else $error("no grant");
c_grant: cover  property (p_grant);
```

Say it aloud: "At a clock edge, when req has just risen, then 1 to 3 clocks later gnt must be 1."

Useful pieces:

- `##2` waits two clocks. `[*3]` means three clocks in a row.
- `$rose`, `$fell`, `$stable` and `$past(x, 2)` compare with earlier clocks.
- `|->` starts checking in the same clock, and `|=>` in the next clock.

### Three rules for a valid/ready bus

```text
valid && !ready |=> valid                    // do not take back an offer
valid && !ready |=> $stable(data)            // do not change the offered data
$onehot0(grant)                              // never two grants
```

### The same idea in plain Verilog

You can write a checker that works in any simulator, using a register for "the previous clock". Here the design has a bug on purpose.

```verilog
module offer(input clk, rst, ready, output reg valid, output reg [7:0] data);
  always @(posedge clk)
    if (rst) begin valid <= 0; data <= 0; end
    else begin
      valid <= 1;
      data  <= data + 8'd1;          // BUG: it changes even when ready is 0
    end
endmodule

module tb;
  reg clk = 0, rst = 1, ready = 0;
  wire valid;
  wire [7:0] data;
  reg       was_waiting = 0;
  reg [7:0] old_data;
  integer   fails = 0;
  offer dut(clk, rst, ready, valid, data);
  always #5 clk = ~clk;
  always @(posedge clk) begin                    // the checker
    if (!rst && was_waiting && data !== old_data) begin
      fails = fails + 1;
      if (fails <= 3) $display("t=%0t data changed from %0d to %0d while waiting", $time, old_data, data);
    end
    was_waiting <= valid && !ready && !rst;
    old_data    <= data;
  end
  always @(negedge clk) ready = $random;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #12 rst = 0;
    #300 $display("%0d violations. Fix the design and run again.", fails);
    $finish;
  end
endmodule
```

To fix it, change `data` only when `!valid || ready`.

### Common mistakes

- **Vacuous pass.** If `req` never rises, `a_grant` never fails, and it also never checks anything. Always add a matching `cover`.
- Forgetting `disable iff (rst)`.
- Checking a combinational signal in the middle of a cycle. Concurrent assertions use sampled values from just before the edge.

### Check yourself

1. Write a property: `busy` is never high for more than 8 clocks.
2. What is a vacuous pass?
3. Which operator means "starting in the next clock"?

### Answers

1. `$rose(busy) |-> ##[1:8] !busy`
2. The left side never happened, so nothing was checked.
3. `|=>`

## Functional coverage

Random tests have a weak point: you do not know what they did. Coverage is the record.

### A covergroup

Needs Questa, VCS or Xcelium.

```text
covergroup cg @(posedge clk iff (valid && ready));
  cp_size : coverpoint size  { bins one = {0}; bins two = {1}; bins four = {2}; }
  cp_write: coverpoint write;
  cp_addr : coverpoint addr  { bins low = {[0:255]}; bins mid = {[256:65279]}; bins high = {[65280:65535]}; }
  cp_turn : coverpoint write { bins w_then_r = (1 => 0); bins r_then_w = (0 => 1); }
  x_all   : cross cp_size, cp_write;
endgroup
```

The cross has 3 x 2 = 6 bins. If `cp_addr` is added to the cross it becomes 18. Crosses grow fast, so cross only what the plan needs.

### How long does random take?

If a bin has a 1 percent chance per transfer, 100 transfers hit it with a chance of only 1 - 0.99^100 = 63 percent. You need about 460 transfers for 99 percent. If a bin needs one exact 32-bit address, random will practically never hit it. Add a `dist`, or a directed test.

### Coverage without a covergroup

Counting is enough to learn the idea.

```verilog
module tb;
  reg [1:0] size;
  reg       write;
  integer   hits [0:7];
  integer   i, n, filled;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 8; i = i + 1) hits[i] = 0;
    n = 0; filled = 0;
    while (filled < 6) begin
      size = $random; write = $random; #1;
      if (size != 2'd3) begin                        // size 3 is illegal, so it is not a bin
        n = n + 1;
        if (hits[{write, size}] == 0) begin
          filled = filled + 1;
          $display("transfer %0d fills bin write=%b size=%0d", n, write, size);
        end
        hits[{write, size}] = hits[{write, size}] + 1;
      end
    end
    $display("all 6 bins filled after %0d transfers", n);
    $finish;
  end
endmodule
```

Notice how the last bins take the longest.

### The closure loop

1. Run many seeds and merge the results.
2. Look at the holes.
3. For each hole: change constraints, write a directed test, or prove it cannot happen and exclude it with a written reason.

### Common mistakes

- Sampling when nothing is transferred, for example on every clock. The numbers look good and mean nothing.
- Sampling the *stimulus* instead of what the monitor saw on the bus.
- Reaching 100 percent by deleting hard bins.

### Check yourself

1. How many bins has a cross of 4, 3 and 2 bins?
2. Coverage is 100 percent and there is no scoreboard. Is the design verified?
3. What is an `illegal_bins` for?

### Answers

1. Twenty-four.
2. No. Everything happened, but nobody checked if it was right.
3. To report an error if a value that must never happen is seen.

## Hands-on lab: verify a FIFO corner case

Now you put everything together: a plan, stimulus, a model and a check. We use a queue as the model, because a queue *is* a perfect FIFO.

### The design under test, with a hidden bug

This FIFO passes simple tests. It has one bug in a corner case. Run it and read the first error.

```systemverilog
module fifo4(input logic clk, rst, wr, rd, input logic [7:0] din,
             output logic [7:0] dout, output logic full, empty);
  logic [7:0] mem [0:3];
  logic [1:0] wp, rp;
  logic [2:0] count;
  assign full  = (count == 3'd4);
  assign empty = (count == 3'd0);
  assign dout  = mem[rp];
  always_ff @(posedge clk)
    if (rst) begin wp <= 0; rp <= 0; count <= 0; end
    else begin
      if (wr && !full)  begin mem[wp] <= din; wp <= wp + 2'd1; end
      if (rd && !empty) rp <= rp + 2'd1;
      if (wr && !full)       count <= count + 3'd1;
      else if (rd && !empty) count <= count - 3'd1;
    end
endmodule

module tb;
  logic clk = 0, rst = 1, wr = 0, rd = 0, full, empty;
  logic [7:0] din = 0, dout;
  logic [7:0] model [$];                         // the queue is the reference model
  integer errors = 0, i;
  bit do_wr, do_rd;
  fifo4 dut(.*);
  always #5 clk = ~clk;

  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    for (i = 0; i < 1000 && errors < 3; i = i + 1) begin
      wr = $urandom_range(1, 0); rd = $urandom_range(1, 0); din = $urandom;
      #1;                                         // outputs belong to the state before the edge
      if (full  !== (model.size() == 4)) begin errors = errors + 1; $display("t=%0t full=%b, model holds %0d", $time, full, model.size()); end
      if (empty !== (model.size() == 0)) begin errors = errors + 1; $display("t=%0t empty=%b, model holds %0d", $time, empty, model.size()); end
      if (model.size() > 0 && dout !== model[0]) begin errors = errors + 1; $display("t=%0t dout=%h, want %h", $time, dout, model[0]); end
      do_wr = wr && model.size() < 4;             // decide both before changing the model
      do_rd = rd && model.size() > 0;
      if (do_rd) void'(model.pop_front());
      if (do_wr) model.push_back(din);
      @(negedge clk);
    end
    if (errors == 0) $display("PASS"); else $display("BUG FOUND after %0d cycles", i);
    $finish;
  end
endmodule
```

### Your task

1. Find which case is wrong. Hint: look at `wr` and `rd` in the cycle before the first error.
2. Fix `count` and run until you see PASS.
3. Write down which plan row would have caught it.

### The answer

When a write and a read are both accepted, `count` should not change, but the code adds 1. One possible fix:

```text
case ({wr && !full, rd && !empty})
  2'b10: count <= count + 3'd1;
  2'b01: count <= count - 3'd1;
  default: ;
endcase
```

### Common mistakes

- Popping the model before deciding if the write is allowed. When the FIFO is full, the read frees a place in the model, and then the model accepts a write that the design refused.
- Only testing "fill, then drain". This bug is invisible there.

### Check yourself

1. Why is a queue a good model?
2. Which three coverage bins would you add for this FIFO?
3. Would 100 percent line coverage prove that this bug is gone?

### Answers

1. It has the same behaviour and is written completely differently from the RTL.
2. For example: read and write together while full, while empty, and while partly filled.
3. No. All lines run in the buggy version too.
