## Modules and ports

Verilog looks like a programming language, but a module is not a function you call. It is a piece of hardware that exists all the time. If you instantiate an adder three times, you get three adders on the chip, all working at once.

### Building a big block from small ones

Here is a 1-bit full adder used four times. Every instance has its own name.

```verilog
module full_adder(input a, b, cin, output sum, cout);
  assign sum  = a ^ b ^ cin;
  assign cout = (a & b) | (cin & (a ^ b));
endmodule

module adder4(input [3:0] a, b, output [3:0] sum, output cout);
  wire c1, c2, c3;                       // carries between the bits
  full_adder fa0(.a(a[0]), .b(b[0]), .cin(1'b0), .sum(sum[0]), .cout(c1));
  full_adder fa1(.a(a[1]), .b(b[1]), .cin(c1),   .sum(sum[1]), .cout(c2));
  full_adder fa2(.a(a[2]), .b(b[2]), .cin(c2),   .sum(sum[2]), .cout(c3));
  full_adder fa3(.a(a[3]), .b(b[3]), .cin(c3),   .sum(sum[3]), .cout(cout));
endmodule

module tb;
  reg  [3:0] a, b;
  wire [3:0] sum;
  wire cout;
  adder4 dut(.a(a), .b(b), .sum(sum), .cout(cout));
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    a = 4'd3;  b = 4'd4;  #10 $display("%0d + %0d = %0d", a, b, {cout, sum});
    a = 4'd15; b = 4'd1;  #10 $display("%0d + %0d = %0d", a, b, {cout, sum});
    a = 4'd9;  b = 4'd9;  #10 $display("%0d + %0d = %0d", a, b, {cout, sum});
    $finish;
  end
endmodule
```

### Parameters

A parameter lets one module serve many sizes. `module reg_n #(parameter W = 8)(...)` can be used as `reg_n #(.W(32)) u1(...)`. The value is fixed when the design is built. It is not a signal.

### Common mistakes

- **Unconnected ports.** An input left open is `z`, and the logic after it becomes `x`. Simulators only warn.
- **Wrong width.** Connecting a 4-bit wire to an 8-bit port is legal. The extra bits are filled or cut without an error.
- **Misspelled wire names.** Verilog silently creates a 1-bit wire for an unknown name in a port connection. The compiler directive `default_nettype none` at the top of a file (written with a backtick in front) turns this into an error.

### In industry

A real chip has thousands of modules in a tree. Teams use clear instance names like `u_fifo`, because timing reports and waveforms show the full path, for example `u_core/u_alu/sum_reg[3]`.

### Check yourself

1. You instantiate a module twice. How many copies of the hardware exist?
2. Why are named connections safer than positional ones?
3. Can a parameter change while the chip is running?

### Answers

1. Two.
2. If somebody adds or reorders ports, named connections stay correct.
3. No. It is fixed at build time.

## Data types and operators

Every Verilog bit has four possible values: `0`, `1`, `x` (unknown) and `z` (not driven). Real hardware only has 0 and 1. The other two are tools that help you find bugs.

### Width rules decide the answer

In Verilog, the width of a calculation depends on the operands and on the place where the result goes. This catches everyone once.

```verilog
module widths(input [3:0] a, b, output [3:0] avg_bad, output [3:0] avg_good, output signed_less);
  assign avg_bad  = {a + b} >> 1;          // inside {} the sum is only 4 bits: the carry is lost
  assign avg_good = ({1'b0, a} + b) >> 1;  // 5 bits keep the carry
  assign signed_less = $signed(a) < $signed(b);
endmodule

module tb;
  reg [3:0] a, b;
  wire [3:0] bad, good;
  wire less;
  widths dut(a, b, bad, good, less);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    a = 4'd14; b = 4'd12; #10;
    $display("average of 14 and 12: bad=%0d good=%0d", bad, good);
    a = 4'b1111; b = 4'b0001; #10;
    $display("as signed numbers, -1 < 1 is %b; as unsigned, 15 < 1 is %b", less, a < b);
    $display("reduction: &a=%b |a=%b ^a=%b", &a, |a, ^a);
    $display("replication: %b", {2{a[1:0], 1'b0}});
    $display("1'bx == 1 gives %b, 1'bx === 1 gives %b", 1'bx == 1'b1, 1'bx === 1'b1);
    $finish;
  end
endmodule
```

### Two comparisons

- `==` gives `x` if any bit is unknown. Use it in design code.
- `===` compares all four values and always gives 0 or 1. Use it in testbenches.

### Bitwise or logical

With `a = 4'b0010` and `b = 4'b0100`, `a & b` is 0000, but `a && b` is 1, because both are not zero. Mixing them up compiles without any warning.

### Common mistakes

- Writing `'b10` or `10` without a size. An unsized number is at least 32 bits wide.
- Mixing a signed and an unsigned operand. If one is unsigned, the whole expression becomes unsigned.
- Comparing `count == 16` when `count` has only 4 bits. It can never be true.

### Check yourself

1. How many bits do you need to add two 8-bit numbers without losing anything?
2. What is `{3{2'b01}}`?
3. `a = 4'b1010`. What are `!a` and `~a`?

### Answers

1. Nine.
2. `6'b010101`.
3. `!a` is 0, because a is not zero. `~a` is 0101.

## Combinational logic

The body of an `always @(*)` block is read from top to bottom, but the result is one piece of logic. Later assignments win over earlier ones. This gives a very useful pattern: set defaults first, then change what you need.

### `if` chains and `case` are different hardware

- `if / else if / else if` describes priority. The first true condition wins, and the last one has the longest path.
- `case` on one signal describes a parallel choice, like a mux.

### A small ALU

```verilog
module mini_alu(input [7:0] a, b, input [1:0] op, output reg [7:0] y, output reg zero);
  always @(*) begin
    y = 8'd0;                 // default: no latch, whatever happens below
    case (op)
      2'b00: y = a + b;
      2'b01: y = a - b;
      2'b10: y = a & b;
      2'b11: y = a | b;
    endcase
    zero = (y == 8'd0);       // uses the y just calculated above
  end
endmodule

module tb;
  reg  [7:0] a, b;
  reg  [1:0] op;
  wire [7:0] y;
  wire zero;
  integer i;
  mini_alu dut(a, b, op, y, zero);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    a = 8'd20; b = 8'd20;
    for (i = 0; i < 4; i = i + 1) begin
      op = i; #10 $display("op=%b y=%0d zero=%b", op, y, zero);
    end
    $finish;
  end
endmodule
```

Notice the blocking assignment `=`. The value of `y` must be ready for the `zero` line in the same pass.

### Try making a latch

Remove the default line and the `2'b11` branch, then press Synthesize in the [Playground](/playground). You will see a latch appear, because for `op` = 11 the hardware has to remember the old `y`.

### Common mistakes

- Writing `always @(a or b)` and forgetting `op`. The simulation then does not update when `op` changes, but the real hardware does. Always use `@(*)`.
- Making a combinational loop, for example `assign x = x + 1;`. It has no register, so it never settles.
- Using `casex`. It treats unknown inputs as matches and hides bugs. If you need wildcards, use `casez` with `?`.

### Check yourself

1. Which wins if a signal is assigned twice in one combinational block?
2. Why does `op` = 11 create a latch when its branch is missing and there is no default?
3. Is a combinational block allowed to contain `<=`?

### Answers

1. The last assignment that runs.
2. The output must keep its old value, and that needs memory.
3. It compiles, but the simulation can show wrong intermediate values. Use `=`.

## Sequential logic

The reason for `<=` is simple. In a real chip, all flip-flops look at their D inputs at the same moment. None of them sees the new value of another one. A non-blocking assignment copies this: first all right-hand sides are read, then all left-hand sides change.

### See the difference

Both modules below try to make a 2-stage delay. Only one does.

```verilog
module delay_good(input clk, d, output reg q2);
  reg q1;
  always @(posedge clk) begin q1 <= d; q2 <= q1; end
endmodule

module delay_bad(input clk, d, output reg q2);
  reg q1;
  always @(posedge clk) begin q1 = d; q2 = q1; end   // q2 gets the new q1: one flip-flop is lost
endmodule

module tb;
  reg clk = 0, d = 0;
  wire good, bad;
  delay_good g(clk, d, good);
  delay_bad  b(clk, d, bad);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    repeat (2) @(negedge clk);
    d = 1;
    repeat (3) begin
      @(negedge clk) $display("t=%0t d=%b good=%b bad=%b", $time, d, good, bad);
    end
    $finish;
  end
endmodule
```

The bad version shows the 1 one clock too early.

### Synchronous or asynchronous reset?

- **Synchronous**: `always @(posedge clk) if (rst) ...`. Simple timing, but it needs a running clock.
- **Asynchronous**: `always @(posedge clk or negedge rst_n) if (!rst_n) ...`. It works without a clock, for example at power-on.

An asynchronous reset has a trap. *Leaving* reset must still be synchronous. If it ends close to a clock edge, some flip-flops may start one cycle earlier than others. The common solution is a reset synchronizer: assert at once, release through two flip-flops.

### Clock enable

```text
always @(posedge clk) if (en) q <= d;
```

There is no `else`, and that is correct here. In a clocked block, "no assignment" means "keep the value", which is what a flip-flop does. No latch is made.

### Common mistakes

- Assigning the same `reg` in two `always` blocks. The hardware would have two drivers.
- Mixing `=` and `<=` for the same signal.
- Making a slow clock from a counter bit. Use a clock enable instead.

### Check yourself

1. Swap `a` and `b` on each clock in one line of code.
2. How many flip-flops does `delay_bad` really describe?
3. What is dangerous about releasing an asynchronous reset at a random time?

### Answers

1. `a <= b; b <= a;`
2. One is enough, because `q1` and `q2` always hold the same value.
3. The release can break the recovery time of some flip-flops, so they leave reset in different cycles or become metastable.

## FSM coding

The FSM template with three parts is worth learning by heart. Interviewers know it, and lint tools accept it.

1. A clocked block that only stores the state.
2. A combinational block that finds the next state.
3. The outputs.

### Worked example: a button that opens a door

`open` goes high when `req` arrives, stays high for exactly 4 clocks, and a new `req` during this time is ignored.

```verilog
module door(input clk, rst, req, output reg open);
  localparam IDLE = 1'b0, OPEN = 1'b1;
  reg state, next;
  reg [1:0] count;

  // 1. registers
  always @(posedge clk)
    if (rst) begin state <= IDLE; count <= 2'd0; end
    else begin
      state <= next;
      count <= (state == OPEN) ? count + 2'd1 : 2'd0;
    end

  // 2. next state
  always @(*) begin
    next = state;                        // default: stay
    case (state)
      IDLE: if (req)           next = OPEN;
      OPEN: if (count == 2'd3) next = IDLE;
    endcase
  end

  // 3. output
  always @(*) open = (state == OPEN);
endmodule

module tb;
  reg clk = 0, rst = 1, req = 0;
  wire open;
  integer high = 0;
  door dut(clk, rst, req, open);
  always #5 clk = ~clk;
  always @(negedge clk) if (open) high = high + 1;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    @(negedge clk) req = 1;
    @(negedge clk) req = 0;
    @(negedge clk) req = 1;              // must be ignored
    @(negedge clk) req = 0;
    repeat (8) @(negedge clk);
    #1 $display("open was high for %0d clocks (expected 4)", high);
    $finish;
  end
endmodule
```

### A timer beside the FSM

The counter is outside the state. Without it, we would need four states just for waiting. Keep counting and control separate: the FSM stays small even if the time becomes 4 million clocks.

### Registered outputs

A combinational output can glitch while the state bits change. If the output leaves the chip or controls something asynchronous, give it its own flip-flop. It then appears one clock later, unless you calculate it from `next`.

### Common mistakes

- Off-by-one errors in the timer. Count edges on paper, or check it in the testbench as above.
- No `next = state;` default, so the next-state logic makes a latch.
- Using the numbers 0, 1, 2 in the code instead of names.

### Check yourself

1. Change the door to stay open for 6 clocks. What do you edit?
2. Why is the default `next = state` useful?
3. What makes a registered output one clock later?

### Answers

1. Compare with 5 and make `count` 3 bits wide.
2. It prevents latches, and only the real transitions need code.
3. It passes through one more flip-flop.

## Writing testbenches

A good testbench has four parts: a clock, a way to drive inputs, a **model** that knows the right answer, and a comparison. If a person has to look at the waveform to decide, the test will not be run often enough.

### The race you must avoid

If the testbench changes an input exactly at the rising edge, the simulator may let the design see the old or the new value. Drive on the falling edge, or use `<=` in the testbench. Check just before the next rising edge.

### A reusable pattern

```verilog
module updown(input clk, rst, up, down, output reg [3:0] q);
  always @(posedge clk)
    if (rst) q <= 4'd0;
    else if (up && !down && q != 4'd15) q <= q + 4'd1;   // stops at the ends, does not wrap
    else if (down && !up && q != 4'd0)  q <= q - 4'd1;
endmodule

module tb;
  reg clk = 0, rst = 1, up = 0, down = 0;
  wire [3:0] q;
  integer model = 0, errors = 0, i, seed = 7;
  updown dut(.clk(clk), .rst(rst), .up(up), .down(down), .q(q));
  always #5 clk = ~clk;

  task step(input u, input d);
    begin
      up = u; down = d;
      @(negedge clk);                    // the rising edge has passed
      if (u && !d && model < 15) model = model + 1;
      if (d && !u && model > 0)  model = model - 1;
      if (q !== model) begin
        errors = errors + 1;
        $display("ERROR t=%0t up=%b down=%b q=%0d want=%0d", $time, u, d, q, model);
      end
    end
  endtask

  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    @(negedge clk) rst = 0;
    repeat (20) step(1, 0);              // directed: reach the top and push further
    repeat (20) step(0, 1);              // and the bottom
    for (i = 0; i < 500; i = i + 1) step($random(seed), $random(seed));
    if (errors == 0) $display("PASS"); else $display("FAILED, %0d errors", errors);
    $finish;
  end
endmodule
```

The directed tests hit the corners for certain. The random tests find what you did not think of. The fixed `seed` makes a failure repeatable.

### Add a timeout

If the design hangs, a `wait` never ends. Add one line to every testbench:

```text
initial begin #1_000_000; $display("TIMEOUT"); $finish; end
```

### Common mistakes

- Comparing with `!=`. If `q` is `x`, the result is `x`, the `if` is false, and the test passes. Use `!==`.
- Copying the design code into the model. Both then have the same bug.
- Printing PASS at the end without counting errors.

### Check yourself

1. Why does the testbench change inputs on the falling edge?
2. What does a fixed random seed give you?
3. How would you prove that this test can fail?

### Answers

1. So inputs are stable at the rising edge and there is no race.
2. The same sequence every time, so a bug can be reproduced.
3. Put a bug in the design, for example remove the check for 15, and see that errors appear.

## Synthesis-friendly style

Simulation follows the language rules. Synthesis builds gates from a smaller part of the language. A **mismatch** is when the two behave differently. These bugs are expensive, because the simulation was green.

### What synthesis ignores or rejects

- `#10` delays are ignored.
- `$display` and file access are ignored or rejected.
- `initial` works for registers on most FPGAs, but not on an ASIC, where flip-flops wake up with random values. Use a reset.
- Division by a variable is accepted by many tools, but makes a very large and slow circuit.

### A `for` loop is copies, not time

This loop does not take 8 clocks. It is unrolled into 8 pieces of logic that work together in one clock.

```verilog
module ones(input [7:0] d, output reg [3:0] count);
  integer i;
  always @(*) begin
    count = 4'd0;
    for (i = 0; i < 8; i = i + 1) count = count + d[i];   // eight adders in a chain
  end
endmodule

module tb;
  reg  [7:0] d;
  wire [3:0] count;
  integer i, j, want, errors = 0;
  ones dut(d, count);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 256; i = i + 1) begin
      d = i; #1;
      want = 0;
      for (j = 0; j < 8; j = j + 1) if ((i >> j) & 1) want = want + 1;
      if (count !== want) errors = errors + 1;
    end
    $display("all 256 inputs tested, %0d errors", errors);
    $finish;
  end
endmodule
```

Synthesis tools may rebuild this chain as a tree, which is faster.

### A review checklist

1. Every flip-flop uses the same clock edge, and has a reset if it holds control state.
2. No signal is driven from two blocks.
3. All widths are written on purpose, with no hidden cut.
4. No latches in the synthesis report.
5. Inputs from another clock pass through a synchronizer.

### In industry

Teams run lint tools before anyone reviews the code. A rule such as "no latch without a comment" is checked by a script, not by a person.

### Common mistakes

- Reading a signal in a combinational block that is not in the sensitivity list. Simulation and gates then differ.
- Resetting large data memories. It costs area and prevents the use of RAM blocks. Reset the valid bits only.

### Check yourself

1. How many clocks does a `for` loop with 16 steps take in a combinational block?
2. Why is `initial q = 0;` not enough on an ASIC?
3. Name one thing that simulates but does not synthesize.

### Answers

1. None. It is all combinational logic.
2. The power-up value of a flip-flop is random. The `initial` block has no hardware there.
3. For example `#5`, `$random` or `$fopen`.

## Hands-on lab: create a self-checking mux test

You will write a test, then prove that the test is good. The second part is what most students skip.

### Step 1: list what can go wrong

Before any code, think like a bug:

- The select is swapped.
- One bit of the output is connected wrongly.
- The mux ignores `sel`.
- An input is inverted.

A test is good if it catches all of these.

### Step 2: use all inputs, because we can

A 4-bit 2-to-1 mux has 4 + 4 + 1 = 9 input bits, so 512 combinations. That takes no time, so test everything.

```verilog
module mux2x4(input [3:0] a, b, input sel, output [3:0] y);
  assign y = sel ? b : a;
endmodule

module tb;
  reg  [3:0] a, b;
  reg  sel;
  wire [3:0] y;
  reg  [3:0] expected;
  integer i, errors = 0;
  mux2x4 dut(.a(a), .b(b), .sel(sel), .y(y));
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 512; i = i + 1) begin
      {sel, a, b} = i;
      #1;
      case (sel)                         // written differently from the design
        1'b0: expected = a;
        1'b1: expected = b;
      endcase
      if (y !== expected) begin
        errors = errors + 1;
        if (errors <= 5) $display("ERROR sel=%b a=%h b=%h y=%h want=%h", sel, a, b, y, expected);
      end
    end
    if (errors == 0) $display("PASS: 512 cases");
    else             $display("FAILED: %0d of 512", errors);
    $finish;
  end
endmodule
```

### Step 3: mutation testing

Change the design in these ways, one at a time, and run again. Write down the number of errors.

1. `sel ? a : b`. Fails in 480 cases. It passes in 32, when `a` equals `b`.
2. `assign y = a;`. Fails in 240 cases.
3. `sel ? {b[3:1], a[0]} : a`. Fails in 128 cases.

If a change gives no error, your test has a hole.

### When you cannot test everything

A 32-bit mux has 65 input bits. At a billion tests per second, all cases would take over a thousand years. Then you choose: corner values, one bit at a time ("walking ones"), and random values.

### Common mistakes

- Using only `a = 0` and `b = 0`. Many bugs give the right answer when both inputs are equal.
- Printing thousands of errors. The first five are enough.

### Check yourself

1. Why is `a = b` a poor test case for a mux?
2. How many cases does an 8-bit version of this mux have?
3. What does it mean if a mutated design still passes?

### Answers

1. The output is the same for both values of `sel`.
2. 2^17 = 131072. Still easy to test completely.
3. The test does not check that behaviour, so a real bug there would be missed.
