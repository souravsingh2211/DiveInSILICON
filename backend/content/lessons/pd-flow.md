## Inputs and floorplanning

The floorplan is a set of decisions that no later tool can undo. A good one makes the rest boring. A bad one costs weeks.

### How big is the block?

Start with areas. Suppose the synthesised standard cells need 0.60 mm2 and there are four memories of 0.10 mm2 each.

```text
utilisation target for cells    70 %
cell area with free space       0.60 / 0.70 = 0.86 mm2
memories with their halo        4 x 0.11    = 0.44 mm2
core area                       1.30 mm2, for example 1.14 mm x 1.14 mm
```

Why only 70 percent? The free space is needed for clock buffers, hold buffers, decoupling cells and routing. With 90 percent, the design fits on the first day and cannot be finished on the last.

### Placing macros

- Along the edges, with the pins towards the centre, where the logic is.
- Memories that work together stay together. Look at the fly-lines, which show the connections.
- Leave channels between them that are wide enough for buffers, or no channel at all. A narrow channel is a trap: cells get in, and wires cannot get out.
- Do not break the core into L or U shapes. Wires must go around.

### The power grid

A block uses 0.5 W at 0.8 V, so I = 0.625 A. The allowed drop on the grid is 5 percent, 40 mV. The grid resistance from the bumps to the worst cell must then be below about 0.04 / 0.625 = 64 mOhm, as a first estimate. If it is higher: wider straps, more straps, or more bumps.

### The files

- LEF: the outline and pins of each cell, without its inside.
- Liberty: timing and power.
- Netlist and SDC from synthesis.
- UPF: power domains.
- DEF: the floorplan itself.

### Common mistakes

- Macros placed for a pretty picture and not for the data flow.
- Forgetting the halo around macros, so there are pins that cannot be reached.
- Reading in an SDC that belongs to an older netlist.

### Check yourself

1. Cells need 0.35 mm2. What area do you plan at 70 percent utilisation?
2. Why do macro pins face the core?
3. The IR drop is too large in the centre. Name two fixes.

### Answers

1. 0.5 mm2.
2. The logic that uses them is there, so wires are short.
3. More or wider power straps, or more supply bumps near the centre. Decoupling cells help with fast current peaks.

## Placement

Placement decides the wire lengths, and in modern processes the wires decide the timing.

### What the placer minimises

A usual measure is the **half-perimeter wirelength**. For each net, draw the smallest box around its pins and add the width and height. A net with pins at (0,0), (30,10) and (20,40) um has HPWL = 30 + 40 = 70 um. The placer reduces the sum over all nets, with a higher weight for critical nets.

### Three steps

1. **Global placement**: cells float to good positions and may overlap a little.
2. **Legalisation**: each cell moves to a legal row and site.
3. **Detailed placement and optimisation**: swapping neighbours, resizing, buffering.

### Congestion

The chip is divided into small squares. Each has a number of routing tracks. If a square has 20 tracks and 24 wires want to pass, the overflow is 4.

```text
cause                                what to do
many small cells with many pins      cell padding, lower local density
narrow channel between macros        move the macros, or a blockage
one big mux or crossbar              change the RTL, pipeline it
high density around a memory         halo, partial blockage of 50 %
```

A little overflow, spread out, is solved by the router. A red spot in the map is not.

### Timing after placement

Now the tool can estimate each wire from the real distance. Slack here is worth believing within about 10 percent. If WNS is -200 ps at this point with a 1 ns clock, do not go on to CTS and hope. Go back.

### Scan chain reordering

Synthesis connects scan flip-flops in the order of their names. After placement, neighbours in the chain may be 1 mm apart. The tool may change the order freely, because the order does not matter for the test. This saves a lot of wire.

### Common mistakes

- Maximum density everywhere, so there is no space for hold buffers later.
- Region constraints (fences) for every module. The tool is usually better without them.
- Looking at timing and not at congestion.

### Check yourself

1. What is the HPWL of pins at (0,0) and (50,20)?
2. Why can scan chains be reordered?
3. A hot spot sits in a wide crossbar. Is this a placement problem?

### Answers

1. 70 um.
2. Every flip-flop is only one place in a shift register, and the test tool gets the new order.
3. Mostly not. It is a structural problem in the RTL. Spreading the cells helps only a little.

## Clock tree synthesis

The clock reaches every flip-flop in the block, on every cycle. It is the largest net, often uses 20 to 40 percent of the dynamic power, and all timing depends on it.

### Why a tree

One buffer cannot drive 20,000 flip-flops. With a fanout of 20 per buffer: 20 x 20 x 20 = 8000 is too few, so four levels are needed. If each level has 60 ps, the latency is about 240 ps.

### Skew and latency

- **Skew**: the difference between two flip-flops. *Local* skew, between flip-flops that talk to each other, matters. *Global* skew, between any two, is only a rough quality number.
- **Latency**: the total delay from the root. A long tree is bad even with zero skew, because on-chip variation grows with length. With 5 percent derate, 600 ps of latency that is not common costs 60 ps.

### What to give the tool

```tcl
# names differ from tool to tool; the ideas are the same
# target skew        : 50 ps
# max transition     : 80 ps on clock nets
# allowed cells      : CLKBUFX4 CLKBUFX8 CLKBUFX16 (balanced rise and fall)
# routing            : double width, double spacing, shielded, upper metals
```

Clock buffers have equal rise and fall delays. With normal buffers, a 50 percent clock could become 45 percent after ten stages. This is **duty cycle distortion**.

### Clock gates

A gating cell near the root switches off a large branch and saves the most power. But its enable must arrive earlier, because the clock there is early. A gating cell near the leaves is easy for timing, but saves less. Tools move and copy these cells to find a compromise.

### After CTS

Now clocks are propagated, and real hold violations appear for the first time. This is the normal moment to start hold fixing.

### Structures

- **Tree**: standard, low power.
- **Mesh**: a metal grid driven by many buffers. Very low skew, high power. Used in fast CPUs.
- **Multi-source**: a small mesh or H-tree at the top and trees below.

### Common mistakes

- Balancing flip-flops that never exchange data. This adds buffers for nothing.
- Making skew zero at any price. A little useful skew can fix setup.
- Forgetting generated clocks, so that the divided clock is not aligned with its source.

### Check yourself

1. How many levels are needed for 5000 sinks with a fanout of 20?
2. Why is long latency bad?
3. Why use special clock buffers?

### Answers

1. 20 x 20 = 400 and 20^3 = 8000, so three.
2. More variation between branches, more power, more jitter.
3. Equal rise and fall delay keeps the duty cycle.

## Routing

A block with 500,000 nets needs kilometres of wire, on 8 to 15 layers, with every wire following hundreds of rules. It is done in steps.

### Global, track, detail

1. **Global routing** chooses the coarse way, square by square.
2. **Track assignment** gives each long piece a track.
3. **Detailed routing** draws the exact shapes and vias and then repairs violations in loops: 50,000, 3,000, 200, 5, 0.

If the number stops falling at 2,000, the problem is not the router. It is congestion in one place.

### Layers have characters

Lower layers are thin, with narrow tracks and high resistance. Upper layers are thick and fast. Suppose metal 2 has 10 ohm/um and metal 8 has 0.5 ohm/um. A 500 um wire has 5000 ohm on one and 250 ohm on the other. So long and critical nets go up, and short local ones stay down. Neighbouring layers run in alternating directions, horizontal and vertical.

### Crosstalk

Two long parallel wires are coupled by a capacitor. If the neighbour (the **aggressor**) switches in the opposite direction, our wire (the **victim**) needs more charge and becomes slower. In the same direction, it becomes faster. So crosstalk hurts setup *and* hold. If the victim is quiet, it gets a small glitch.

Remedies: more spacing, a shield wire, a buffer in the middle, or a change of layer.

### Antenna effect

During manufacturing, plasma charges long metal wires. If such a wire is connected only to a gate, the charge can break the thin oxide. The rule limits the ratio of metal area to gate area:

```text
limit 400, wire 300 um x 0.1 um = 30 um2, gate area 0.05 um2
ratio = 600: violation
```

Remedies: jump to a higher layer near the gate, so the long piece is connected later, or add an antenna diode.

### Vias

A single via can fail. Routers add a second one where there is space. This raises the yield at almost no cost.

### Common mistakes

- Starting the final route with open congestion problems.
- Hand-routing many nets before the automatic route. They become obstacles.
- Fixing DRC errors and forgetting to check timing again.

### Check yourself

1. Why do critical nets use upper metals?
2. Why does crosstalk matter for hold?
3. How does a layer jump fix an antenna violation?

### Answers

1. The wires are thicker, so resistance is lower.
2. A neighbour that switches in the same direction can speed up the data.
3. While lower layers are made, the gate is connected only to a short piece of wire.

## Signoff

Masks for a modern process cost millions of dollars, and a new chip takes about three months to make. Signoff is the last moment when a mistake is cheap.

### Five questions

1. **Can it be made?** DRC, density, antenna. Must be zero, or have a written waiver from the foundry.
2. **Is it the right circuit?** LVS compares the layout with the netlist. LEC compares the netlist with the RTL.
3. **Is it fast enough?** STA with extracted wires, in all modes and corners, with crosstalk.
4. **Does it get enough power?** Static and dynamic IR drop.
5. **Will it last?** Electromigration, for a life of maybe 10 years.

### IR drop and timing are connected

A cell that should get 0.80 V gets only 0.74 V. That is 7.5 percent less. A cell in such a process may become about 10 percent slower. If the critical path runs through this area, a pass in STA becomes a failure in silicon. So drop limits are part of the timing agreement.

Dynamic drop is often worse than static: when 5000 flip-flops switch in the same 50 ps, the current peak is many times the average.

### Electromigration with numbers

A wire of 0.1 um width and 0.2 um thickness has a cross-section of 0.02 um2. With a limit of 1 mA per um of width, it may carry 0.1 mA. A clock buffer that needs 0.3 mA on average needs a wire at least three times wider, or parallel wires and vias.

### A typical LVS problem

LVS says: "Net VDD and net vdd_mem are shorted". Do not look at the whole chip. Ask for the shortest path between two labelled points and find the one shape that connects them. Isolate the short, fix it, and most of the other 4000 errors disappear.

### Common mistakes

- Running signoff tools for the first time in the last week. Run them early, even on a bad layout, to find setup problems.
- Waiving a violation without a name, a reason and a date.
- A late ECO without running *all* checks again.

### Check yourself

1. Which check finds a missing via between two wires that should be connected?
2. LEC passes and LVS fails. Where is the problem?
3. Why is dynamic IR drop worse near clock buffers?

### Answers

1. LVS reports an open net. DRC does not, because the shapes themselves can be legal.
2. Between the netlist and the layout, so in the physical implementation or in the LVS setup.
3. They switch at the same moment on every cycle.

## Hands-on lab: make a signoff checklist

You are the owner of a small block: 80,000 cells, two memories, 800 MHz. Write the checklist that you would want to have signed before you give it to the chip team. Try it alone for 20 minutes, then compare.

### A model checklist

```text
FLOORPLAN
[ ] netlist, SDC and UPF have the same version tag
[ ] utilisation below 72 %, halo of 5 um around both memories
[ ] early static IR drop below 3 %
[ ] block pins are on the right side and layer

PLACEMENT
[ ] no unplaced or overlapping cells
[ ] congestion overflow below 1 %, no hot spots
[ ] setup WNS better than -50 ps with estimated wires
[ ] scan chains reordered

CLOCK TREE
[ ] skew below 50 ps, latency below 350 ps
[ ] all transitions on clock nets below 80 ps
[ ] clocks propagated, uncertainty reduced
[ ] hold fixing started, free space still above 20 %

ROUTING
[ ] zero opens and shorts, DRC below 100 before cleanup
[ ] crosstalk included in timing
[ ] antenna violations zero

SIGNOFF
[ ] STA: all modes and corners, setup and hold, zero violations
[ ] DRC and LVS clean with the foundry rule deck
[ ] LEC: RTL equal to final netlist
[ ] IR drop below 5 % static and 10 % dynamic, EM clean
[ ] waiver list signed
```

The limits are examples. Your project sets its own.

### Practise a decision

At the CTS step you have: skew 45 ps, latency 480 ps, free space 14 percent, 9,000 hold violations with an average of -15 ps. Go on or go back?

Think about it: every hold violation may need one buffer. 9,000 buffers are 11 percent more cells. With 14 percent of free space, almost nothing is left, and routing becomes hard. The long latency suggests that the tree is not well built. The better decision is to go back, find out why the latency is 480 and not 350, and perhaps increase the area.

### What makes a good checklist line

- It can be measured. "Timing looks OK" is not a check.
- It names the report or the file.
- It is done by a script where possible.

### Common mistakes

- One big checklist at the end. The point is to stop early.
- Changing the limit when the block fails.

### Check yourself

1. Which line would find a wrong SDC version?
2. Why is free space on the list for the clock tree?
3. Who should be able to check your list without asking you?

### Answers

1. The first one.
2. Hold buffers and clock cells still need space.
3. Any engineer on the team, because each line names a file and a limit.
