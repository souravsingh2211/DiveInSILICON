## What synthesis does

Think of synthesis as three translations, one after the other.

1. **Elaboration**: the text becomes a graph of generic blocks: adders, muxes, registers.
2. **Technology-independent optimisation**: constants are removed, equal logic is shared, Boolean functions are simplified.
3. **Mapping**: the generic logic is covered with real cells from the library, and sizes are chosen so that the paths meet the timing.

### Follow one line

`assign y = sel ? a + b : a + c;`

A direct translation has two adders and one mux. The tool can see that `a` is common and change it to `a + (sel ? b : c)`: one mux and one adder. For 32 bits, this removes a full adder. But the select signal now passes through the adder too. If `sel` arrives late, the first version is faster. So the same RTL gives different hardware for different constraints.

### What the tool cannot do

- It will not change the number of clock cycles, except for retiming, which moves registers but keeps the behaviour.
- It cannot invent a better algorithm. If you write a 64-bit divider in one cycle, you get a huge, slow divider.
- It cannot know that two signals are never 1 together, unless you tell it.

### Check that the netlist is right

After synthesis, teams run **logical equivalence checking** (LEC). It proves mathematically that the RTL and the netlist have the same function. This is much stronger than simulating the netlist again.

### Common mistakes

- Ignoring warnings. "Signal has no driver" or "removed register" often shows a real bug in the RTL.
- Judging a design by area without giving a clock. With no timing goal, the tool uses the smallest and slowest cells.
- Expecting `x` in RTL to mean "unknown". For synthesis, an assigned `x` means "don't care", and the tool will choose 0 or 1.

### Check yourself

1. Two registers always hold the same value. What will a synthesis tool usually do?
2. Which check compares RTL and netlist without test vectors?
3. Why can a tighter clock increase area?

### Answers

1. Merge them into one, unless you tell it to keep both.
2. Logical equivalence checking.
3. The tool uses larger cells and faster structures, such as parallel adders.

## Standard cell libraries

A library may have only about ten basic functions, but thousands of cells, because each function comes in many sizes and threshold types.

### Reading a cell name

Names differ between vendors, but the parts are similar:

```text
NAND2_X4_LVT
NAND2  function: 2-input NAND
X4     drive strength: 4 times the unit size
LVT    low threshold voltage: fast, but leaks more
```

### Drive strength with numbers

Suppose an X1 inverter has an output resistance of 8 kOhm and an input capacitance of 1 fF. An X4 has about 2 kOhm and 4 fF. Driving a 40 fF wire:

- X1: 0.69 x 8000 x 40 fF = 221 ps.
- X4: 0.69 x 2000 x 40 fF = 55 ps.

The X4 is much faster here, but the cell before it now drives 4 fF instead of 1 fF. Sizing moves the problem one step back. That is why tools must optimise the whole path.

### Threshold types

- **LVT**: fast and leaky. Use only on critical paths.
- **SVT**: in the middle.
- **HVT**: slow with low leakage. Use for everything that has time to spare.

The leakage difference between LVT and HVT is often ten times or more. A normal flow starts with HVT and swaps to LVT only where the slack is negative.

### How delay is stored

For each input-to-output arc, the Liberty file has a table. One axis is the slope of the input signal, and the other is the load on the output. The tool interpolates between the table points. If your slope or load is outside the table, the tool extrapolates, and the number is not reliable. That is why `max_transition` and `max_capacitance` limits exist.

### Special cells to know

- Integrated clock gates, level shifters and isolation cells
- Tie-high and tie-low cells, which give a constant 1 or 0
- Filler, decap and antenna cells, which are added later in layout

### Common mistakes

- Thinking the biggest cell is always the fastest choice.
- Comparing two designs that used different libraries or different corners.

### Check yourself

1. A path has 300 ps of positive slack. Which threshold type should its cells have?
2. What two values index a delay table?
3. Why are there tie cells instead of direct connections to VDD?

### Answers

1. HVT, to save leakage.
2. Input transition time and output load.
3. To protect the thin gate oxide from voltage spikes on the supply.

## Writing SDC constraints

A tool only checks what you describe. A path without constraints is not "fine". It is not checked at all.

### A complete small example

```tcl
# 500 MHz clock with 100 ps of uncertainty for jitter and margin
create_clock -name clk -period 2.0 [get_ports clk]
set_clock_uncertainty -setup 0.10 [get_clocks clk]
set_clock_uncertainty -hold  0.03 [get_clocks clk]

# data arrives up to 0.8 ns after the clock edge, and not before 0.1 ns
set_input_delay  -clock clk -max 0.8 [get_ports din*]
set_input_delay  -clock clk -min 0.1 [get_ports din*]

# the next chip needs data 0.6 ns before its clock edge
set_output_delay -clock clk -max 0.6 [get_ports dout*]

set_driving_cell -lib_cell BUF_X4 [get_ports din*]
set_load 0.02 [get_ports dout*]

# rst_n is asynchronous and is synchronised inside
set_false_path -from [get_ports rst_n]
```

### How much time is left inside?

For the path from `din` to the first register: 2.0 - 0.8 (outside) - 0.10 (uncertainty) - 0.05 (setup) = 1.05 ns for our logic. A simple starting rule for a block is to give 60 percent of the period to the outside and keep 40 percent, so that both teams have a margin.

### Generated clocks

If a register divides the clock by two, tell the tool:

```tcl
create_generated_clock -name clk_div2 -source [get_ports clk] -divide_by 2 [get_pins div_reg/Q]
```

If you use `create_clock` there instead, the tool thinks that the two clocks are not related in latency.

### Multicycle paths have two parts

A path with 3 cycles for setup:

```tcl
set_multicycle_path 3 -setup -from [get_pins a_reg*/C] -to [get_pins b_reg*/D]
set_multicycle_path 2 -hold  -from [get_pins a_reg*/C] -to [get_pins b_reg*/D]
```

Without the second line, the hold check moves forward two cycles too, and the tool adds a lot of useless delay buffers. This is a favourite interview question.

### Common mistakes

- `set_false_path` between two clocks just to remove violations, while real data crosses there.
- Mixing up input delay ("time already used outside") with time allowed inside.
- Forgetting that many tools use ns, but the library decides the unit.

### Check yourself

1. The period is 4 ns, the input delay is 1.5 ns, uncertainty is 0.2 ns and setup is 0.1 ns. How much time is left for logic?
2. What hold value belongs to a setup multicycle of 4?
3. What happens to a port with no input delay?

### Answers

1. 2.2 ns.
2. 3.
3. Its paths are unconstrained or assumed to be ideal, depending on the tool. In both cases the check is not useful.

## Reading synthesis reports

Read reports in a fixed order: first "is everything checked?", then "does it pass?", and only then "how good is it?".

### 1. Is everything checked?

- `check_timing`: registers without a clock, inputs without a delay.
- Latches. The number should be zero, or exactly the ones you planned.
- Black boxes: modules the tool could not find.

### 2. Does it pass?

Three numbers describe setup:

- **WNS**, worst negative slack: how bad is the worst path?
- **TNS**, total negative slack: the sum over all failing endpoints.
- **NVP**: how many endpoints fail?

Compare two reports:

```text
Design A   WNS -0.30   TNS -0.9     NVP 4
Design B   WNS -0.05   TNS -180.0   NVP 5200
```

A looks worse, but it has 4 bad paths and probably one cause. B fails almost everywhere by a little, so the clock target is too high for the architecture. B is the bigger problem.

### 3. Read one path

```text
Point                        Incr    Path
clock clk (rise)             0.00    0.00
state_reg[1]/Q               0.09    0.09
U14/Y  (NAND2_X1)            0.04    0.13
U20/Y  (BUF_X1, fanout 64)   0.38    0.51
U33/Y  (AOI21_X2)            0.06    0.57
sum_reg[7]/D                 0.00    0.57
data required                        0.45
slack (VIOLATED)                    -0.12
```

One line uses 0.38 of 0.57 ns: a small buffer drives 64 loads. The fix is a stronger buffer or a small tree, not a new adder. Always look for the largest increment first.

### 4. How good is it?

Area is given in square micrometres or in **gate equivalents** (area divided by the area of a NAND2_X1). GE lets you compare designs in different technologies. 40,000 um2 with a NAND2 of 0.8 um2 is 50,000 GE.

### Common mistakes

- Looking only at WNS.
- Fixing one path by hand while thousands have the same cause.
- Trusting wire delays before placement. They are only estimates.

### Check yourself

1. TNS is -5 ns with 1000 failing endpoints. What is the average violation?
2. What would you do about a cell with a fanout of 200?
3. Why is GE useful?

### Answers

1. -5 ps. Small everywhere, so usually sizing or a slightly slower clock helps.
2. Buffer it, or duplicate the register that drives it.
3. It removes the technology from the area number.

## Optimisation techniques

The tool works on gates. You work on structure. The best results come from knowing who should do what.

### Retiming, by example

Stage 1 has 1.4 ns of logic and stage 2 has 0.6 ns. The clock is limited by 1.4 ns. If the register between them moves back over 0.4 ns of logic, both stages have 1.0 ns, and the clock can be 40 percent faster. The latency in cycles does not change.

It does not work if the moved register has an asynchronous reset with a value that cannot be moved, or if it is needed for debug or as a synchronizer.

### Sharing or copying

- **Share** when speed is not a problem: one multiplier used in 4 cycles instead of 4 multipliers.
- **Copy** when speed is a problem: compute both results at the same time and select at the end.

"Compute early, select late" is the most useful trick when one signal arrives late:

```verilog
module late_select(input [7:0] a, b, c, input sel_late, output [7:0] y_slow, y_fast);
  assign y_slow = a + (sel_late ? b : c);          // sel_late passes the mux and the adder
  wire [7:0] ab = a + b, ac = a + c;               // two adders, ready early
  assign y_fast = sel_late ? ab : ac;              // sel_late passes only the mux
endmodule

module tb;
  reg [7:0] a, b, c;
  reg s;
  wire [7:0] slow, fast;
  integer i, bad = 0;
  late_select dut(a, b, c, s, slow, fast);
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 1000; i = i + 1) begin
      a = $random; b = $random; c = $random; s = $random; #1;
      if (slow !== fast) bad = bad + 1;
    end
    $display("1000 tests, %0d differences: same function, different timing", bad);
    $finish;
  end
endmodule
```

Press Synthesize in the [Playground](/playground) to see both structures.

### Clock gating

A 32-bit register with an enable needs 32 muxes and its clock pins toggle on every cycle. With one clock-gating cell, the muxes disappear and the clock stops when the enable is 0. Tools insert these cells when you write `if (en) q <= d;` for a group of bits, usually from about 3 or 4 bits upwards.

### Constants and hierarchy

If a mode pin is tied to 0 in this chip, the tool can remove the logic behind it, but only if it may optimise across module borders. **Flattening** allows this. It also makes the netlist harder to read, so teams often flatten only small blocks.

### Common mistakes

- Making clock gates with an AND gate in RTL. It can glitch.
- Overconstraining the clock by 30 percent "to be safe". The tool then wastes area and power everywhere. About 5 to 10 percent, or a proper uncertainty, is more usual.

### Check yourself

1. Two stages take 0.9 and 1.5 ns. What is the best period after perfect retiming, ignoring register overhead?
2. Why does "compute early, select late" cost area?
3. What RTL style helps automatic clock gating?

### Answers

1. 1.2 ns.
2. The logic is built twice.
3. A clear enable around a group of registers.

## Hands-on lab: constrain a small block

You get this block. Your job is to write the constraints and to say what you still do not know.

```verilog
module mac8(input clk, rst_n, valid, input [7:0] a, b, output reg [19:0] acc);
  reg [15:0] product;
  reg        valid_q;
  always @(posedge clk or negedge rst_n)
    if (!rst_n) begin product <= 0; valid_q <= 0; acc <= 0; end
    else begin
      valid_q <= valid;
      product <= a * b;                          // path 1: input to register
      if (valid_q) acc <= acc + product;         // path 2: register to register
    end
endmodule

module tb;
  reg clk = 0, rst_n = 0, valid = 0;
  reg [7:0] a = 0, b = 0;
  wire [19:0] acc;
  integer i, model = 0;
  mac8 dut(clk, rst_n, valid, a, b, acc);
  always #5 clk = ~clk;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #12 rst_n = 1;
    for (i = 0; i < 10; i = i + 1) begin
      @(negedge clk) valid = 1; a = $random; b = $random; model = model + a * b;
    end
    @(negedge clk) valid = 0;
    repeat (3) @(negedge clk);
    if (acc === model) $display("acc=%0d, matches the model", acc);
    else               $display("acc=%0d, want %0d", acc, model);
    $finish;
  end
endmodule
```

### Step 1: list the path types

1. `a`, `b`, `valid` to the first registers: needs input delays.
2. `product` to `acc`: needs only the clock.
3. `acc` to the output port: needs output delays.
4. `rst_n`: asynchronous. The release needs a recovery check, or it must be synchronised outside.

### Step 2: write the SDC

```tcl
create_clock -name clk -period 5.0 [get_ports clk]
set_clock_uncertainty 0.20 [get_clocks clk]
set_input_delay  -clock clk -max 2.0 [get_ports {a* b* valid}]
set_input_delay  -clock clk -min 0.2 [get_ports {a* b* valid}]
set_output_delay -clock clk -max 2.0 [get_ports acc*]
set_output_delay -clock clk -min -0.1 [get_ports acc*]
```

### Step 3: find the hard path

The multiplier has 5.0 - 2.0 - 0.2 - setup = about 2.7 ns. The accumulator has almost the full 5 ns. So the input path is the critical one. The best repair is in the architecture: register `a` and `b` first. The multiplier then gets about 4.7 ns, and the latency grows by one clock.

### Step 4: questions for the system team

- Which chip or block drives `a` and `b`, and how late?
- What load does `acc` drive?
- Is `rst_n` released in sync with `clk`?

### Check yourself

1. Why is `clk` not in the input delay list?
2. After adding the input registers, what must change around `valid`?
3. What does a negative minimum output delay mean?

### Answers

1. The clock is a reference. It is not data.
2. It needs one more register too, so it stays aligned with the data.
3. The receiver has a positive hold time: our data must stay stable that long after the edge.
