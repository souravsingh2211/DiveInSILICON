## Timing paths

Simulation asks "what does the circuit do for these inputs?". STA asks "can any signal ever be too late or too early?" It needs no input patterns, because it adds up delays along every path. A design with a million flip-flops can be checked in minutes to hours.

### How the tool sees your design

It builds a graph. Each pin is a node. Each cell arc and each wire is an edge with a delay. Going forward, it calculates the **arrival time** at each pin. Going backward from the endpoints, it calculates the **required time**. The difference is the slack.

### Worked example

Pin X can be reached through two paths:

- Path 1: 0.10 + 0.25 + 0.05 = 0.40 ns
- Path 2: 0.10 + 0.12 + 0.05 = 0.27 ns

For setup, the arrival at X is the maximum, 0.40 ns. For hold, it is the minimum, 0.27 ns. If the rest of the path needs 0.35 ns and the endpoint requires 1.00 ns, then the required time at X is 0.65 ns, and the slack is 0.65 - 0.40 = 0.25 ns.

### Rise and fall are different

A NAND may take 30 ps to rise and 22 ps to fall. An inverting gate turns a rising input into a falling output. So the tool keeps separate rise and fall times for every pin. A report shows `r` or `f` beside each point.

### The endpoints

- Data pins of flip-flops and latches
- Output ports
- Enable pins of clock gates (often forgotten, and often critical, because the clock arrives there early)
- Asynchronous reset pins: **recovery** and **removal** checks

### Path groups

Tools collect paths in groups, normally one per capture clock. They optimise the worst path of each group. If bad I/O constraints create one hopeless path of -3 ns in a group, the tool may spend its effort there and ignore the real problems. Put I/O paths in their own group.

### Common mistakes

- Believing that STA checks function. It does not know what your logic does.
- Reading only the summary. The path details tell you what to fix.
- Forgetting that a path the logic can never use is still timed. That is what exceptions are for.

### Check yourself

1. Does STA use test vectors?
2. Which arrival time is used for hold: the earliest or the latest?
3. Why are clock-gating enable paths often critical?

### Answers

1. No.
2. The earliest.
3. The clock gate sits near the root of the clock tree, so its clock arrives earlier than at the flip-flops, and less time is left.

## Setup and hold checks

Let us do both checks properly, with the clock network included, as the tool does.

### The circuit

```text
clock period          1.00 ns
launch clock latency  0.30 ns
capture clock latency 0.35 ns
Tcq                   0.08 ns (max)   0.06 ns (min)
data path             0.70 ns (max)   0.03 ns (min)
setup 0.04   hold 0.03   setup uncertainty 0.05   hold uncertainty 0.02
```

### Setup

```text
arrival   = 0.30 + 0.08 + 0.70                = 1.08
required  = 1.00 + 0.35 - 0.05 - 0.04         = 1.26
slack     = 1.26 - 1.08                       = +0.18
```

### Hold

```text
arrival   = 0.30 + 0.06 + 0.03                = 0.39
required  = 0.35 + 0.02 + 0.03                = 0.40
slack     = 0.39 - 0.40                       = -0.01
```

Setup passes with a lot of room, and hold fails by 10 ps. Note the direction: for setup, slack = required - arrival. For hold, slack = arrival - required.

### Fix it

Add a delay buffer of 0.03 ns in the data path. Hold becomes +0.02. Setup becomes about +0.15, because the slow version of the buffer is a little slower. Both pass. Hold is usually easy to fix when setup has room.

### Where setup time itself comes from

It is not a constant. The library gives a table: setup depends on how slow the data edge is and how slow the clock edge is. A flip-flop can even have a *negative* hold time. That means the data may change slightly before the clock edge, because the clock is delayed inside the cell.

### Useful skew

Look at a flip-flop in the middle of a pipeline. If its clock comes later, the path that *ends* there gains time and the path that *starts* there loses the same amount. So if the incoming path has +0.18 of slack and the outgoing path has -0.10, make the clock of the middle flip-flop 0.10 *earlier*: the slacks become +0.08 and 0.00. Work out the direction with the equations each time, and check hold on both sides.

### Common mistakes

- Using the same formula for both slacks.
- Forgetting the latency of the launch clock.
- Fixing hold before the clock tree exists. The skew is not known yet.

### Check yourself

1. Arrival is 1.42 and required is 1.40 for setup. What is the slack?
2. A middle flip-flop gets its clock 50 ps later. Which side gains setup time?
3. Can a hold time be negative?

### Answers

1. -0.02 ns.
2. The path that ends at it gains. The path that starts at it loses.
3. Yes.

## Clocks in STA

Every timing number is measured against a clock. If the clock definition is wrong, all reports are wrong, and they will still look normal.

### Ideal and propagated

Before clock tree synthesis there is no real clock network. You use an **ideal** clock with an estimated latency and a larger uncertainty. After CTS you switch to **propagated** clocks, and the tool calculates the real delay to every flip-flop.

```tcl
# before CTS
create_clock -name clk -period 1.0 [get_ports clk]
set_clock_latency 0.30 [get_clocks clk]
set_clock_uncertainty -setup 0.10 [get_clocks clk]   ;# jitter 0.04 + expected skew 0.06

# after CTS
set_propagated_clock [all_clocks]
set_clock_uncertainty -setup 0.05 [get_clocks clk]   ;# jitter and margin only
```

If you forget to reduce the uncertainty after CTS, skew is counted twice.

### Two related clocks

Clock A has a period of 4 ns and clock B 6 ns, both from the same PLL. The tool finds the pair of edges with the least time:

```text
A edges: 0  4  8  12
B edges: 0  6  12
A -> B:  0 to 6 = 6 ns,  4 to 6 = 2 ns,  8 to 12 = 4 ns
```

So the setup check for A to B uses 2 ns. If the periods are 4.0 and 4.1 ns, the smallest gap is only 0.1 ns, and no logic can meet it. That is a sign that these clocks should be treated as asynchronous.

### Asynchronous clocks

```tcl
set_clock_groups -asynchronous -group {clk_a} -group {clk_b}
```

This turns off *all* checks between them. Before you do this, every crossing needs a synchronizer or a FIFO.

### Generated clocks

A divided clock is not new. It is a child of the source clock. `create_generated_clock` keeps the relation, so latency is counted correctly from the source.

### Common mistakes

- Two clocks through one mux: without `set_clock_groups -logically_exclusive`, the tool times paths between clocks that never exist together.
- Defining a clock on an internal pin with `create_clock`, which cuts off the latency before that point.
- Forgetting duty cycle. A path from a rising to a falling edge has only half a period.

### Check yourself

1. Clocks of 10 ns and 15 ns are synchronous. What is the tightest setup window from the 10 ns clock to the 15 ns clock?
2. What does uncertainty contain before CTS that it does not contain afterwards?
3. How much time does a posedge to negedge path have at 500 MHz with 50 percent duty cycle?

### Answers

1. Edges at 0, 10, 20 and 0, 15, 30: from 10 to 15 is 5 ns.
2. The expected skew.
3. 1 ns.

## Variation and corners

No two chips are the same, and no chip stays the same. Signoff must prove that every sold chip works, in winter and in summer, with a full or a weak battery.

### PVT

- **Process**: SS (slow NMOS, slow PMOS), TT (typical), FF (fast), and mixed corners such as SF and FS.
- **Voltage**: for example 0.9 V plus or minus 10 percent.
- **Temperature**: for example -40 to 125 C.

A path of 1.00 ns at TT may take 1.35 ns at SS with low voltage and 0.75 ns at FF with high voltage. Setup is usually worst in the slow corner and hold in the fast corner. But hold must be checked in all corners, because skew also changes.

### Temperature inversion

You learn that hot means slow. At low supply voltages the opposite happens: heat lowers the threshold, and this helps more than the lost mobility hurts. So at 0.6 V the slowest point can be -40 C. This is why both temperatures are signed off.

### Wires vary too

Extraction corners have names such as Cworst, RCworst and Cbest. A path with long wires may have a different worst corner from a path with many gates.

### Variation inside one chip

Two equal inverters on the same chip are not equal. The simple method is a flat derate, called **OCV**:

```text
setup: launch path x 1.05, capture path x 0.95
```

Take a clock latency of 0.50 ns, of which 0.40 ns is common to both flip-flops. The derate makes the launch 0.525 and the capture 0.475: a loss of 50 ps. But the common part cannot be fast and slow at the same time. The tool gives back 0.40 x 0.10 = 40 ps. This is called **CRPR** or CPPR.

### Better models

- **AOCV**: the derate gets smaller for longer paths, because random errors average out.
- **POCV/LVF**: each cell has a mean and a sigma, and the tool combines them statistically. For 16 equal stages with a sigma of 2 ps, the path sigma is 2 x sqrt(16) = 8 ps, not 32 ps.

### Common mistakes

- Signing off setup only in SS and hold only in FF.
- Turning off CRPR and then fighting violations that are not real.
- Using a flat 10 percent derate on long paths, which wastes area and power.

### Check yourself

1. Why can a cold chip be the slowest one?
2. The common clock path is 0.6 ns with derates of 1.04 and 0.96. How much does CRPR give back?
3. Random sigma is 3 ps per stage. What is it for 9 stages?

### Answers

1. At low voltage, the higher threshold in the cold matters more than the better mobility.
2. 0.6 x 0.08 = 48 ps.
3. 9 ps.

## Exceptions

By default, STA assumes that every path must work in one clock. An exception tells the tool that this is not true for some paths. It is powerful and dangerous: a wrong exception hides a real bug, and no report will show it.

### False paths

A path that can never matter:

```tcl
set_false_path -from [get_ports test_mode]          ;# static during operation
set_false_path -from [get_clocks jtag_clk] -to [get_clocks core_clk]
```

A classic logical false path: two muxes with the same select. A signal enters mux 1 on input 0 and mux 2 on input 1. The select can never be 0 and 1 at the same time, so the long path through both does not exist.

### Multicycle paths, step by step

A multiplier needs 2.5 ns and the clock is 1 ns. The FSM starts it and reads the result 3 clocks later.

```tcl
set_multicycle_path 3 -setup -through [get_pins u_mul/*]
set_multicycle_path 2 -hold  -through [get_pins u_mul/*]
```

```text
default        setup at edge 1, hold at edge 0
setup 3 only   setup at edge 3, hold at edge 2   <- demands 2 ns of minimum delay!
with hold 2    setup at edge 3, hold at edge 0   <- what we want
```

The RTL must guarantee two things: the inputs stay stable for 3 clocks, and the result is captured only at the third. If the register captures on every clock, the exception is wrong, even if you do not use the early values.

### Case analysis

`set_case_analysis 0 [get_ports scan_en]` fixes a signal for this mode. All paths that need the other value disappear. Do one run per mode: functional, scan shift, scan capture.

### Max delay

`set_max_delay` replaces the clock-based limit. It is used for asynchronous crossings, to limit how far the bits of a Gray pointer can drift apart.

### How to review exceptions

1. Who asked for it, and why? Write the reason as a comment.
2. Which RTL line makes it safe?
3. Is there an assertion that proves it in simulation?
4. Is it as narrow as possible? `-from` a specific register is better than a whole clock.

### Common mistakes

- Wildcards that match more than planned after a rename.
- A forgotten hold multicycle.
- Exceptions copied from the last project.

### Check yourself

1. The setup multicycle is 5. Which hold number do you need?
2. Which command fixes a mode pin to a constant?
3. Why is `set_false_path` between two asynchronous clocks risky without a CDC check?

### Answers

1. 4.
2. `set_case_analysis`.
3. It hides crossings that have no synchronizer.

## Fixing violations

Fixing timing is a matter of diagnosis. Look at the path and ask which part is unusual.

### Read the symptoms

- One cell with a large delay: high fanout, or a small cell on a long wire. Buffer or upsize.
- Many cells, each normal (for example 35 levels at 1 GHz): the logic is too deep. Change the RTL.
- Large net delays: the cells are far apart. Fix the placement or the floorplan.
- Large skew: look at the clock tree, not at the data.
- Slow transition along the path: insert a buffer in the middle of a long wire.

### Why a buffer can make a wire faster

Wire delay grows with the *square* of the length, because both R and C grow:

```text
1 mm wire:                    0.38 x R x C = 200 ps (example)
cut into two halves:          2 x (200 / 4) = 100 ps, plus a buffer of 30 ps = 130 ps
cut into four:                4 x (200 / 16) = 50 ps, plus 3 x 30 = 140 ps
```

There is a best number of repeaters. Here it is one, almost the same as two.

### Hold fixing

Add delay near the *endpoint*, where it affects the fewest other paths. If you add it near the start, you may slow down a critical setup path that shares the same wire. Check the slow corner after each hold fix: a buffer with 20 ps in the fast corner may add 45 ps in the slow corner.

### ECOs

Late in the project you do not run synthesis again. You make an **engineering change order**: a small list of cell swaps and buffer insertions. The cheapest ECO is a swap from HVT to LVT with the same footprint, because the layout does not move at all.

### When to stop

A path with -2 ps in a corner that is already pessimistic may be waived, with a signature. A path with -80 ps needs a real solution. Know the difference between margin and error.

### Common mistakes

- Fixing setup in one corner and never rerunning hold.
- Upsizing every cell on the path. The first one now loads its driver more.
- Hundreds of small fixes for one bad floorplan.

### Check yourself

1. A path has 40 logic levels and no slow cell. Where do you fix it?
2. Where do you insert a hold buffer, and why?
3. Why is a VT swap a popular late fix?

### Answers

1. In the RTL: pipeline, or restructure.
2. Near the endpoint, so that other paths are not slowed.
3. The cell has the same size, so placement and routing do not change.

## Hands-on lab: read setup and hold slack

Work with a full report. Cover the answers and calculate first.

### The setup report

```text
Startpoint: u_ctl/state_reg[2]  (rising edge clk)
Endpoint:   u_dp/acc_reg[31]    (rising edge clk)

Point                                 Incr      Path
clock clk (rise edge)                 0.000     0.000
clock network delay (propagated)      0.412     0.412
u_ctl/state_reg[2]/Q (DFFX1)          0.121     0.533 r
u_ctl/U45/Y (INVX1)                   0.310     0.843 f    fanout 48
u_dp/U101/Y (MUX2X2)                  0.095     0.938 f
u_dp/add/U7/CO (FAX1) ... 14 cells    0.912     1.850 f
u_dp/acc_reg[31]/D                    0.000     1.850 f
data arrival time                               1.850

clock clk (rise edge)                 1.500     1.500
clock network delay (propagated)      0.398     1.898
clock uncertainty                    -0.060     1.838
library setup time                   -0.045     1.793
data required time                              1.793
```

### Questions

1. What is the slack?
2. What is the skew, and does it help or hurt?
3. Which single line would you attack first?
4. If you replace the INVX1 by a buffer tree with 0.12 ns, what is the new slack?
5. What is the highest frequency of the original path?

### Solutions

1. 1.793 - 1.850 = -0.057 ns.
2. 0.398 - 0.412 = -0.014 ns. The capture clock is early, so it hurts setup.
3. The INVX1 with 0.310 ns. A tiny inverter drives 48 loads. The adder is longer in total, but it is 14 normal cells.
4. The path gets 0.190 ns faster: slack = +0.133 ns.
5. The period must grow by 0.057 to 1.557 ns: 642 MHz.

### Now hold, at the same endpoint

Earliest arrival is 0.52 ns. The capture clock latency in this corner is 0.44 ns, the hold uncertainty 0.03 ns and the library hold time 0.02 ns.

Required = 0.44 + 0.03 + 0.02 = 0.49 ns. Slack = 0.52 - 0.49 = +0.03 ns. It passes. After your fix in the control path, check this again: a faster path can lose hold slack.

### Habits to keep

- Write "required minus arrival" for setup and "arrival minus required" for hold on top of the page.
- Look at Incr, not at Path, to find the problem.
- Read the start and end points first. They tell you which feature this is.

### Check yourself

1. Which numbers would change after moving to a slower corner?
2. The adder is replaced by a faster one that saves 0.3 ns. Is the INVX1 problem gone?
3. Which team would you ask about the 48 loads?

### Answers

1. Nearly all of them: cell delays, clock network delays and the setup time.
2. This path passes, but other paths from the same register still suffer.
3. The RTL owner. One state bit controls 48 muxes, so duplicating the register or decoding earlier may be better.
