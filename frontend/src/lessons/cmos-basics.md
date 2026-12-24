## Semiconductor physics

Start with one question: why does silicon conduct at all? A copper wire has about 8.5 x 10^22 free electrons per cubic centimetre. Pure silicon at room temperature (300 K) has only about 1 x 10^10. Silicon has about 5 x 10^22 atoms in the same volume, so only about one atom in five trillion gives a free electron. Pure silicon is close to an insulator, and that is useful, because it means we decide how well it conducts.

### Doping changes the numbers

Suppose we add 1 x 10^17 phosphorus atoms per cubic centimetre. That is only 2 atoms in every million. Each one gives a free electron, so the electron count n rises from 10^10 to 10^17, ten million times more.

The holes do not stay the same. In equilibrium the product of electrons and holes is fixed:

```text
n x p = ni^2 = (10^10)^2 = 10^20
p = 10^20 / 10^17 = 10^3 holes per cubic centimetre
```

So in this n-type silicon, electrons are the majority carriers and holes are the minority carriers, by a factor of 10^14.

### Two ways to move

- **Drift**: a field pulls the carriers. Speed = mobility x field. Electrons move roughly two to three times faster than holes in silicon, which is why a PMOS is often made wider than an NMOS of equal strength.
- **Diffusion**: carriers spread from crowded areas to empty ones, with no field needed.

At high fields the speed stops rising, at about 10^7 cm/s in silicon. This is **velocity saturation**, and it affects every short transistor.

### Common mistakes

- Saying n-type silicon is negatively charged. It is neutral. Each free electron is balanced by a fixed positive donor ion.
- Thinking heat always increases resistance. In doped silicon, mobility falls with heat, but in pure silicon the carrier count rises very fast.

### In industry

Leakage grows quickly with temperature because the number of thermally made carriers grows quickly. This is why leakage power is signed off at the hot corner, for example 125 C.

### Check yourself

1. Silicon is doped with 10^16 boron atoms per cubic centimetre. What are p and n?
2. Which carrier moves faster, and what does that mean for a PMOS?
3. Is p-type silicon positively charged?

### Answers

1. p = 10^16 and n = 10^20 / 10^16 = 10^4 per cubic centimetre.
2. Electrons. A PMOS uses holes, so it needs more width for the same current.
3. No. The holes are balanced by negative acceptor ions, so it is neutral.

## The PN junction

A junction has a built-in voltage even with no battery attached. We can calculate it.

```text
Vbi = (kT/q) x ln(Na x Nd / ni^2)
kT/q = 0.026 V at 300 K
```

Take Na = 10^17 and Nd = 10^17. Then Na x Nd / ni^2 = 10^34 / 10^20 = 10^14, and ln(10^14) = 32.2. So Vbi = 0.026 x 32.2 = 0.84 V. You cannot measure this with a voltmeter, because the metal contacts create voltages that cancel it.

### The diode equation

```text
I = Is x (exp(V / 0.026) - 1)
```

The exponential has a simple result that is worth remembering: the current grows ten times for about every 60 mV of forward voltage. If a diode carries 1 mA at 0.70 V, an ideal one carries 10 mA at 0.76 V and only 0.1 mA at 0.64 V. This is why we often say a silicon diode "drops 0.7 V": over a wide range of current, the voltage barely moves.

In reverse bias the exponential disappears and only a tiny leakage current is left, until the voltage is high enough for **breakdown**.

### Where junctions hide in a chip

- Every source and drain forms a junction with the silicon under it. These must stay reverse biased, so the p-type body goes to ground and the n-well goes to VDD.
- A reverse-biased junction acts like a capacitor. Its depletion region is the insulator. This capacitance is part of the load on every gate output.
- ESD protection at chip pins uses diodes to steer a static shock into the supply rails.

### Common mistakes

- Leaving an n-well unconnected. A forward-biased well junction can start **latch-up**, a path from VDD to ground that can destroy the chip.
- Thinking a wider depletion region means more capacitance. It means less, because the two "plates" are further apart.

### Check yourself

1. A diode carries 2 mA at 0.68 V. About what current flows at 0.74 V?
2. What happens to junction capacitance when reverse bias increases?
3. Why is the n-well connected to VDD?

### Answers

1. 60 mV more gives about ten times more, so about 20 mA.
2. It falls, because the depletion region gets wider.
3. To keep the junctions between the well and the p-type parts reverse biased.

## MOSFET operation

Think of the gate and the silicon as two plates of a capacitor, with thin oxide between them. A positive gate voltage collects electrons on the silicon side. Once there are enough, they form a conducting layer: the channel. The voltage needed for this is the threshold, VTH.

### Working out the current

Use k = un x Cox x (W/L), and call VOV = VGS - VTH the **overdrive**.

```text
Cut-off     VGS < VTH          ID is about 0
Linear      VDS < VOV          ID = k x (VOV x VDS - VDS^2 / 2)
Saturation  VDS >= VOV         ID = (k / 2) x VOV^2
```

Example: k = 400 uA/V^2, VTH = 0.5 V, VGS = 1.2 V, so VOV = 0.7 V.

- With VDS = 0.1 V: ID = 400 x (0.07 - 0.005) = 26 uA. The transistor acts like a resistor of 0.1 V / 26 uA = 3.8 kOhm.
- With VDS = 1.0 V, which is more than 0.7 V: ID = 200 x 0.49 = 98 uA. Raising VDS further changes little.

You can try the same model with sliders in the transistor on the [home page](/).

### Why saturation happens

At the drain end, the gate has to fight the drain voltage. When VDS reaches VOV, the channel just disappears at the drain. This is **pinch-off**. Electrons still cross the small gap, pulled by a strong field, but extra drain voltage falls mostly over the gap, so the current stays nearly flat.

### What the simple model misses

- **Short channels**: in modern processes, current rises closer to VOV^1.3 than VOV^2 because of velocity saturation.
- **Subthreshold leakage**: below VTH the current is small but not zero. It falls ten times for every 60 to 100 mV of gate voltage.
- **Body effect**: if the source is above the body voltage, VTH increases.

### Common mistakes

- Mixing up "saturation" in a MOSFET (flat, high output resistance) with saturation in a bipolar transistor (a closed switch).
- Checking VDS against VGS and forgetting to subtract VTH.

### Check yourself

1. VTH = 0.4 V, VGS = 1.0 V, VDS = 0.5 V. Which region?
2. In saturation, what happens to ID if the overdrive doubles, using the square law?
3. A transistor has VGS = 0. Does it use power?

### Answers

1. VOV = 0.6 V and VDS is smaller, so it is in the linear region.
2. It becomes four times larger.
3. Yes, a little, through subthreshold leakage.

## The CMOS inverter

The most useful picture of an inverter is its **voltage transfer curve**: output voltage against input voltage. It is flat at VDD, drops steeply in the middle, and is flat at 0. The steep middle is what cleans up noise.

### The switching threshold

VM is the input voltage where Vout = Vin. Both transistors are then in saturation and carry the same current. For the square-law model, with equal threshold sizes:

```text
VM = (VTN + r x (VDD - |VTP|)) / (1 + r),   r = sqrt(kp / kn)
```

Take VDD = 1.8 V, VTN = |VTP| = 0.4 V.

- If kp = kn, then r = 1 and VM = (0.4 + 1.4) / 2 = 0.9 V, exactly half of VDD.
- If both transistors have the same size, holes are slower, so kp is about kn / 2.5 and r = 0.63. Then VM = (0.4 + 0.63 x 1.4) / 1.63 = 0.79 V. The curve moves left.

This is why the PMOS is drawn about two times wider in many textbook designs.

### Noise margins

VIL is the highest input still read as 0, and VIH the lowest input read as 1. They are the points where the curve has a slope of -1.

```text
NML = VIL - VOL      NMH = VOH - VIH
```

If VIL = 0.7 V, VIH = 1.05 V, VOL = 0 V and VOH = 1.8 V, then NML = 0.7 V and NMH = 0.75 V. A 0.5 V glitch on a wire will not change the logic value.

### Where power is used

1. Charging the load. Every full 0-1-0 cycle takes C x VDD^2 of energy from the supply.
2. A short moment when both transistors conduct while the input is changing. Slow input edges make this worse.
3. Leakage, all the time.

### Common mistakes

- Believing the output "comes from" the input. The input only opens and closes switches. The output energy comes from VDD.
- Leaving an input floating. It can settle near VM, where both transistors conduct and current flows constantly.

### Check yourself

1. The PMOS is made stronger. Which way does VM move?
2. VOH = 1.2 V and VIH = 0.8 V. What is NMH?
3. Why are unused CMOS inputs tied to 0 or 1?

### Answers

1. Up, towards VDD.
2. 0.4 V.
3. A floating input can sit mid-way and cause a steady current through both transistors.

## Static CMOS gates

You can draw any static CMOS gate with a short method:

1. Write the output as an inverted function: Y = NOT(F).
2. Build the pull-down network from F. AND becomes series, OR becomes parallel.
3. Build the pull-up network as the opposite: every series becomes parallel, every parallel becomes series.

### Worked example: AOI21

Y = NOT(A x B + C). This is an and-or-invert gate.

- Pull-down: A and B in series, with C in parallel to that pair.
- Pull-up: A and B in parallel, in series with C.
- Total: 6 transistors.

Building the same function from separate gates (an AND2, then a NOR2) needs 6 + 4 = 10 transistors. This is why libraries have many AOI and OAI cells and synthesis tools use them often.

### Sizing

Assume an inverter with NMOS width 1 and PMOS width 2 has equal rise and fall. To give a 2-input gate the same strength in the worst case:

- NAND2: two NMOS in series, each width 2. Two PMOS in parallel, each width 2. Each input sees 2 + 2 = 4 units of gate capacitance.
- NOR2: two PMOS in series, each width 4. NMOS width 1. Each input sees 4 + 1 = 5 units.

The inverter input is 3 units, so the NAND costs 4/3 and the NOR costs 5/3 of an inverter. This number is called **logical effort**. It explains why designers prefer NAND to NOR.

### Common mistakes

- Trying to make an AND gate in one stage. NMOS passes a weak 1 and PMOS passes a weak 0, so static CMOS stages always invert. AND = NAND + inverter.
- Stacking too many transistors. More than 3 or 4 in series makes a slow gate, so large gates are split into a tree.

### Check yourself

1. How many transistors does a 3-input NAND need?
2. Describe the pull-down network for Y = NOT((A + B) x C).
3. Why is a NOR4 usually avoided?

### Answers

1. Six: three NMOS and three PMOS.
2. A and B in parallel, with C in series with that group.
3. It has four slow PMOS transistors in series, which must be very wide to be fast, and this loads the previous gate.

## Delay and power

A gate output is a resistor charging a capacitor. The time to reach half of VDD is:

```text
t = 0.69 x R x C
```

If a gate has R = 5 kOhm and drives C = 10 fF, then t = 0.69 x 5000 x 10 x 10^-15 = 34.5 ps.

### Driving a big load

Suppose an inverter with input capacitance 1 fF must drive 64 fF. Doing it directly is slow. If we use a chain, each inverter a fixed number of times larger than the one before, the total is shorter. Measure delay in units where an inverter driving an equal one takes about 1 + p, with p = 1 for its own parasitic load:

- 1 stage: 64 + 1 = 65 units.
- 2 stages, each 8 times larger: 2 x (8 + 1) = 18 units.
- 3 stages, each 4 times larger: 3 x (4 + 1) = 15 units.
- 6 stages, each 2 times larger: 6 x (2 + 1) = 18 units.

A step of about 4 is close to the best. This "fanout of 4" (FO4) delay is a common way to compare designs in different processes.

### Power with numbers

A block has 2 nF of capacitance in total. The activity is 0.1, VDD = 0.9 V and f = 1 GHz:

```text
P = 0.1 x 2x10^-9 x 0.81 x 10^9 = 0.162 W
```

At 0.7 V the same block uses 0.1 x 2 x 0.49 = 0.098 W, 40 percent less, before counting the lower speed.

### Energy or power?

Halving the frequency halves the power, but the job takes twice as long, so the dynamic energy per job is the same. Only lower voltage, lower capacitance or less activity saves battery energy.

### Common mistakes

- Making one cell bigger to fix a slow path without looking at the previous stage, which now has a larger load.
- Forgetting wires. In modern chips the wire capacitance is often larger than the gate capacitance.

### Check yourself

1. R = 2 kOhm and C = 20 fF. What is the delay?
2. VDD falls from 1.0 V to 0.8 V. How does dynamic power change at the same frequency?
3. Does running at half the speed double the battery life of a fixed task?

### Answers

1. 0.69 x 2000 x 20 fF = 27.6 ps.
2. It becomes 0.64 of the original.
3. No. The dynamic energy is the same, and leakage energy grows because the task takes longer.

## Hands-on lab: build a 3-input NAND

The aim is to go from a function to a sized transistor circuit, and then to check it in simulation. Take a sheet of paper before you read on.

### Step 1: draw it

1. The function is Y = NOT(A x B x C), so F = A x B x C.
2. AND means series: three NMOS from Y to ground.
3. The dual is parallel: three PMOS from VDD to Y.

### Step 2: size it

Reference inverter: NMOS 1, PMOS 2. Three NMOS in series must each be width 3 so that the stack has the resistance of one unit transistor. In the worst case only one PMOS is on, so each stays at width 2. Each input is loaded by 3 + 2 = 5 units.

### Step 3: simulate at switch level

Verilog has built-in transistor switches. `nmos(drain, source, gate)` and `pmos(drain, source, gate)` let you type the exact circuit you drew.

```verilog
module nand3_switch(output y, input a, b, c);
  supply1 vdd;
  supply0 gnd;
  wire n1, n2;             // nodes inside the NMOS stack
  pmos p1(y, vdd, a);
  pmos p2(y, vdd, b);
  pmos p3(y, vdd, c);
  nmos m1(y,  n1,  a);
  nmos m2(n1, n2,  b);
  nmos m3(n2, gnd, c);
endmodule

module tb;
  reg  [2:0] in;
  wire y;
  integer i;
  nand3_switch dut(.y(y), .a(in[2]), .b(in[1]), .c(in[0]));
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    for (i = 0; i < 8; i = i + 1) begin
      in = i; #10;
      if (y === ~&in) $display("%b -> %b  ok", in, y);
      else            $display("%b -> %b  WRONG", in, y);
    end
    $finish;
  end
endmodule
```

### Step 4: break it on purpose

Remove `p3` and run again. With input 110 no transistor drives Y, so the simulator prints `z`. This is a floating output, the most common bug when the two networks are not exact opposites.

### Which input should be the late one?

Connect the latest-arriving signal to the NMOS closest to Y. The lower nodes are then already discharged, and only the output has to move. Interviewers like this question.

### Check yourself

1. Which PMOS transistors are on for input 011?
2. What does Y show if both networks conduct at the same time?
3. How would you make a 3-input AND?

### Answers

1. Only the one driven by A, because a PMOS is on when its gate is 0.
2. A conflict: the simulator shows `x`, and a real circuit wastes current.
3. Add an inverter after this gate.
