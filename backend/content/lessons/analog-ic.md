## MOSFET small-signal model

Digital designers ask "is it on?". Analog designers ask "how much does the current change if the gate moves by one millivolt?" That number is gm, and most of analog design is about choosing it.

### Three formulas for the same gm

In saturation, with k = un x Cox x W/L and the square law:

```text
gm = k x VOV
gm = sqrt(2 x k x ID)
gm = 2 x ID / VOV
```

The last one is the most useful. It has no process parameter in it.

### Worked example

ID = 100 uA, VOV = 0.2 V, and the output resistance parameter lambda = 0.1 per volt.

```text
gm = 2 x 100 uA / 0.2 V          = 1 mS
ro = 1 / (lambda x ID)           = 1 / (0.1 x 100 uA) = 100 kOhm
intrinsic gain = gm x ro         = 100
```

If the gate moves by 1 mV, the drain current changes by 1 uA.

### The trade-off

Make VOV = 0.1 V with the same current. gm doubles to 2 mS. But the transistor needs a four times larger W/L, so it has more capacitance and is slower. A useful number is **gm/ID**:

- 5 per volt: strong inversion, fast, not efficient.
- 15 per volt: moderate inversion, often the best compromise.
- 25 per volt: weak inversion, efficient, slow. This is near the physical limit.

### Longer transistors

lambda is about proportional to 1/L. If you double L and W, ID and gm stay the same, but ro doubles, and so does the gain. The price is four times the gate area. This is why analog transistors are usually much longer than the minimum.

### How small is "small"?

The linear model is good only if the signal at the gate is much smaller than 2 x VOV. For VOV = 0.2 V, a 10 mV signal is fine. 200 mV is not.

### Common mistakes

- Using the model before checking that the transistor is in saturation.
- Forgetting the bulk: if the source moves, gmb adds about 10 to 30 percent of gm.
- Trusting the square law for a 30 nm transistor. Use it for the first idea, then simulate.

### Check yourself

1. ID = 50 uA and VOV = 0.25 V. What is gm?
2. With lambda = 0.2 per volt, what is ro?
3. How do you raise the intrinsic gain without changing the current?

### Answers

1. 0.4 mS.
2. 100 kOhm.
3. Use a longer channel, or a smaller overdrive with a wider device.

## Single-stage amplifiers

There are three ways to connect one transistor. Each is good at one thing.

```text
                  input   output   voltage gain       used for
common source     gate    drain    -gm x Rout         gain
common drain      gate    source   just below 1       driving a load (buffer)
common gate       source  drain    +gm x Rout         current input, cascode
```

### Worked example: common source

gm = 2 mS, ro = 50 kOhm, load resistor RD = 10 kOhm.

```text
Rout = 50k parallel 10k = 8.33 kOhm
gain = -2 mS x 8.33 kOhm = -16.7
```

Why not take RD = 100 kOhm? The DC current of, say, 200 uA would need 20 V across it. So a resistor limits the gain. Use a PMOS **current source** as the load: it has a high resistance for signals, but needs only about 0.2 V of DC voltage. With ro of 50 kOhm for both transistors, the gain is -2 mS x 25 kOhm = -50.

### Bandwidth

With a load of 1 pF, the pole is at:

```text
f = 1 / (2 x pi x Rout x C) = 1 / (6.28 x 25k x 1p) = 6.4 MHz
GBW = gain x f = 50 x 6.4 MHz = 318 MHz = gm / (2 x pi x C)
```

Rout is not in the last formula. More gain through Rout gives less bandwidth. Only gm gives you both, and gm costs current.

### The Miller effect

A capacitor of 10 fF between gate and drain looks from the input like 10 x (1 + 50) = 510 fF. If the signal source has 10 kOhm, this creates a pole at 31 MHz. A **cascode** transistor on top keeps the drain quiet and removes most of this effect.

### Source follower

Its gain is gm / (gm + gmb), maybe 0.85, not 1. Its output resistance is about 1 / gm = 500 Ohm. It loses about VTH + VOV of voltage range, which hurts at a 1 V supply.

### Common mistakes

- Forgetting ro when RD is large.
- Calculating gain at a bias point where the output sits at 0.05 V and the transistor is in the linear region.
- Ignoring the output swing. A gain of 50 is useless if the output can move only 0.1 V.

### Check yourself

1. gm = 1 mS, ro = 100 kOhm and an ideal current source load. What is the gain?
2. How much current do you need for twice the GBW with the same VOV and the same load?
3. Which stage would you use to drive 1 kOhm?

### Answers

1. -100.
2. Twice as much.
3. A source follower, or another stage with low output resistance.

## Current mirrors and biasing

An analog chip has one good reference current and dozens of copies. The mirror makes the copies.

### The principle

M1 has its gate connected to its drain. It finds the VGS that fits the reference current. M2 has the same VGS, so it carries the same current, if it has the same size and is in saturation. The ratio is set by the widths:

```text
Iout = Iref x (W/L)2 / (W/L)1
Iref = 10 uA, M1 = 2/1, M2 = 10/1   ->   Iout = 50 uA
```

Always use the same L, and build the wide one from five equal pieces of M1. Then edge effects are the same in both.

### Error 1: different drain voltages

M1 has VDS = 0.6 V and M2 has VDS = 1.2 V. With lambda = 0.1 per volt:

```text
(1 + 0.1 x 1.2) / (1 + 0.1 x 0.6) = 1.12 / 1.06 = 1.057
```

The copy is 5.7 percent too large. Remedies: a longer L, or a cascode, which holds the drain voltage of M2 constant.

### Error 2: random mismatch

Two equal transistors have slightly different thresholds. Pelgrom's law says:

```text
sigma(dVTH) = Avt / sqrt(W x L)      Avt about 3 mV x um in an older process
W x L = 9 um2   ->  1 mV
dI / I = 2 x dVTH / VOV = 2 x 1 mV / 0.2 V = 1 %
```

So mirrors use a *large* overdrive and a large area. This is the opposite of an input pair, where a small VOV is better. Interviewers like this comparison.

### Compliance voltage

The output works only down to VDS = VOV. A simple cascode needs about VTH + 2 x VOV. A **wide-swing** cascode needs only 2 x VOV.

### Where does Iref come from?

- A resistor from VDD: simple, but it changes with supply and temperature.
- A **beta-multiplier**: almost independent of the supply. It has a second stable state with zero current, so it needs a **start-up circuit**.
- A **bandgap**: adds a voltage that falls with temperature (VBE, about -2 mV/K) and one that rises (from kT/q) to get about 1.2 V, which stays nearly constant.

### Common mistakes

- Sending a gate *voltage* across the whole chip to make copies. The ground drop changes VGS. Send *currents* and mirror them locally.
- No start-up circuit. The simulation may start correctly and the chip may not.

### Check yourself

1. Iref = 20 uA with W = 4 um. Which W gives 100 uA?
2. The mirror area is made four times larger. What happens to the mismatch?
3. Why does a mirror want a large VOV?

### Answers

1. 20 um, as five units of 4 um.
2. It becomes half.
3. A threshold error then gives a smaller relative current error.

## Differential pairs

A wire on a chip picks up noise from the supply and from neighbours. If you use two wires and look only at the difference, noise that hits both disappears.

### How the pair works

Two equal transistors share one tail current ISS. If both gates are equal, each carries ISS / 2. If one gate goes up, the current moves to that side. The *sum* never changes.

```text
gm of each side      = ISS / VOV          (because ID = ISS / 2)
differential gain    = gm x (ro_n parallel ro_p)
full switching at    = sqrt(2) x VOV
```

### Worked example

ISS = 200 uA, VOV = 0.2 V, ro_n = ro_p = 100 kOhm.

- gm = 200 uA / 0.2 V = 1 mS.
- Gain = 1 mS x 50 kOhm = 50.
- An input difference of 0.28 V sends all the current to one side. The pair is then out of its linear range.

### Common mode

If both inputs rise together by 100 mV, the sources follow, and ideally nothing changes. In reality, the tail source has a resistance RSS of, say, 200 kOhm. With a current mirror load:

```text
common-mode gain  = about 1 / (2 x gm x RSS) = 1 / (2 x 1 mS x 200k) = 0.0025
CMRR              = 50 / 0.0025 = 20,000 = 86 dB
```

### Input range

The pair needs VGS + VOV of the tail above ground: 0.4 + 0.2 + 0.2 = 0.8 V for an NMOS pair with VTH = 0.4 V. With a 1.2 V supply, only the upper part is usable. For low input voltages, use a PMOS pair. For the full range, use both.

### Offset

Because of mismatch, the output is not zero for equal inputs. For a pair with W x L = 25 um2 and Avt = 3 mV x um, sigma is 0.6 mV. Three sigma is 1.8 mV. A sensor with a 1 mV signal needs offset cancellation, for example **chopping** or **auto-zero**.

### Slew rate

With a large input step, all of ISS charges the capacitor: SR = ISS / C = 200 uA / 2 pF = 100 V/us. This is not a small-signal effect, so gm does not help.

### Common mistakes

- Using ID = ISS in the gm formula. Each side has only half.
- Forgetting the common-mode range when choosing the bias.

### Check yourself

1. ISS = 100 uA and VOV = 0.1 V. What is gm of each side?
2. What limits the CMRR at high frequency?
3. ISS = 50 uA and C = 5 pF. What is the slew rate?

### Answers

1. 1 mS.
2. The capacitance at the tail node, which lowers the tail impedance.
3. 10 V/us.

## Op-amp basics

An op-amp has a huge and very inaccurate gain. Feedback changes this into a small and very accurate one.

### Why feedback works

```text
closed-loop gain = A / (1 + A x b)       b = part of the output that is fed back
b = 0.1 and A = 1000    ->  9.901    (1.0 % below 10)
b = 0.1 and A = 500     ->  9.804    (2.0 % below 10)
```

The open gain changed by half, and the result by only 1 percent. If you need 0.1 percent accuracy with b = 0.1, you need A of about 10,000 = 80 dB.

### Two stages

One stage gives maybe 40 dB. Two stages give 80 dB, but also two poles. Each pole turns the phase by up to 90 degrees. If the loop gain is still above 1 when the phase has turned by 180 degrees, the feedback becomes positive and the circuit oscillates.

**Phase margin** is the distance to 180 degrees at the frequency where the loop gain is 1:

- 45 degrees: stable, but it rings with more than 20 percent overshoot.
- 60 degrees: a good value.
- 75 degrees and more: no ringing.

### Miller compensation, with numbers

A capacitor Cc across the second stage makes the first pole very low and pushes the second one up.

```text
GBW  = gm1 / (2 x pi x Cc)
p2   = gm2 / (2 x pi x CL)

wanted: GBW = 10 MHz, CL = 5 pF, phase margin 60 degrees
rule  : p2 at 2.2 x GBW or higher, zero at 10 x GBW
gives : Cc = 0.22 x CL = 1.1 pF, take 1.5 pF
gm1   = 6.28 x 10 MHz x 1.5 pF = 94 uS
gm2   = 10 x gm1               = 0.94 mS
```

The path through Cc also creates a **zero** in the right half-plane, which reduces the phase margin. A resistor of about 1 / gm2 in series with Cc removes it.

### Other specifications

- **Slew rate** = I_tail / Cc.
- **Output swing**: VDD minus the overdrives in the last stage.
- **PSRR**: how well supply noise is rejected.
- **Input noise**: mostly from the first stage, so give it a large gm.

### Common mistakes

- Checking stability only with the nominal load.
- Saying "unity gain is the easy case". It has the most feedback, so it is the hardest case for stability.
- Simulating AC and never looking at a step response.

### Check yourself

1. b = 0.5 and A = 200. What is the closed-loop gain?
2. What happens to the phase margin when CL grows in a two-stage op-amp?
3. Which stage sets the noise?

### Answers

1. 200 / 101 = 1.98.
2. p2 falls, so the phase margin gets smaller.
3. The first.

## Analog layout

In digital layout, a rectangle that follows the rules is a good rectangle. In analog layout, two transistors with the same drawing can differ by 5 percent, only because of what lies beside them.

### Gradients and common centroid

Oxide thickness and temperature change slowly across the chip. Suppose the threshold rises by 0.1 mV per um. Two transistors A and B sit side by side, 20 um apart: a difference of 2 mV. Now split each into two halves:

```text
A B B A      positions 0, 10, 20, 30 um
A: average of 0 and 30  = 15
B: average of 10 and 20 = 15
```

Both have the same centre, so a linear gradient cancels. For an input pair, use the two-dimensional version: AB in the first row and BA in the second.

### Equal surroundings

- **Dummy** transistors at both ends of a row. The outer fingers are etched differently, so the outer ones should not be used.
- The same orientation, and current in the same direction.
- Nothing asymmetric above: a metal wire over only one of the pair changes its threshold a little.
- Distance from the well edge. Transistors close to it have a higher threshold (**well proximity effect**).

### Resistors and capacitors

Absolute values are poor: plus or minus 15 to 20 percent. Ratios are excellent: 0.1 percent is possible. So design with ratios. A gain set by R2 / R1 is accurate, and one set by gm x R is not.

For a ratio of 1 to 4, use five equal pieces. Never draw one resistor four times as long: the ends have their own resistance.

### Wires

A wire of 100 um x 1 um with 0.1 Ohm per square has 100 squares = 10 Ohm. With 1 mA, that is 10 mV. In a mirror, 10 mV on one source is a disaster. Use wide, short, equal wires, and connect sensitive grounds in a **star**.

### Noise from the digital side

The substrate connects everything. Put a **guard ring** around sensitive blocks, a deep n-well if possible, separate supplies, and distance. Do not run a clock wire over the input of an op-amp.

### Common mistakes

- Making the layout first small and then symmetrical. Start with symmetry.
- Forgetting extraction. Always simulate again with the extracted parasitics.
- Common centroid with very long wires, which add more error than the gradient.

### Check yourself

1. Do A A B B and A B A B cancel a linear gradient?
2. Why are ratios better than absolute values?
3. What is a dummy device?

### Answers

1. No. In A A B B the centres are two positions apart, and in A B A B they are one position apart. A B B A cancels it.
2. All pieces change together, so the error divides out.
3. A device that is not used electrically, and gives its neighbours the same surroundings.

## Hands-on lab: estimate common-source gain

You will design an amplifier on paper, check it, and then see what is wrong with the first try. Take a calculator.

### Specification

- Gain of at least 40 (32 dB)
- GBW of at least 100 MHz with a load of 1 pF
- Supply 1.8 V, NMOS input, PMOS current source as load
- VTHN = 0.45 V, un x Cox = 300 uA/V^2, lambda = 0.1 per volt at L = 0.5 um for both types

### Step 1: gm from the speed

gm = 2 x pi x 100 MHz x 1 pF = 0.63 mS. Take 0.8 mS for margin.

### Step 2: current

Choose VOV = 0.2 V. ID = gm x VOV / 2 = 80 uA.

### Step 3: size

W/L = 2 x ID / (300 uA/V^2 x VOV^2) = 160 / (300 x 0.04) = 13.3. With L = 0.5 um, W = 6.7 um.

### Step 4: gain

ro = 1 / (0.1 x 80 uA) = 125 kOhm for each transistor. Rout = 62.5 kOhm. Gain = 0.8 mS x 62.5 kOhm = 50. More than 40, good.

### Step 5: does everything stay in saturation?

- Output low limit: VOV of the NMOS = 0.2 V.
- Output high limit with 0.25 V of overdrive in the PMOS: 1.55 V.
- Swing: 0.2 V to 1.55 V. Put the DC level in the middle, at about 0.88 V.
- Input DC level: 0.45 + 0.2 = 0.65 V.

### Step 6: how sensitive is it?

The gain is 50, so an error of 10 mV at the input moves the output by 500 mV. A fixed bias voltage of 0.65 V will *not* work on a real chip, because VTH alone varies by 30 mV or more. That is why such a stage always sits in a feedback loop, or has its bias made by a mirror.

### Your turn

Change one thing at a time and predict the result before you calculate:

1. L becomes 1.0 um in both transistors, and W doubles as well.
2. The current doubles, at the same VOV (so W doubles).
3. VOV becomes 0.1 V at the same current.

### Solutions

1. gm is the same, ro doubles, and the gain becomes 100. The GBW stays the same. The input capacitance is four times larger.
2. gm doubles and ro halves, so the gain is still 50. The GBW doubles.
3. gm doubles and ro stays, so the gain becomes 100 and the GBW doubles. W must be four times larger, and the input capacitance too.

Case 2 surprises many students: more current does not give more gain.

### Common mistakes

- Taking ro of only one transistor. The load has one too.
- Finishing after step 4. Steps 5 and 6 are where real designs fail.

### Check yourself

1. gm = 1 mS, ro_n = 80 kOhm and ro_p = 120 kOhm. What is the gain?
2. What does the current change: gain or GBW?
3. How would you get a gain of 1000 from one stage?

### Answers

1. Rout = 48 kOhm, so -48.
2. The GBW, if VOV is constant.
3. With cascodes on both sides, which multiply Rout by about gm x ro.
