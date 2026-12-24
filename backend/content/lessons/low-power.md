## Where power goes

Before you save power, you must know where it goes. Engineers who skip this step often save 30 percent of something that is only 2 percent of the total.

### A power budget

A small chip runs at 0.8 V and 500 MHz. The report says:

```text
clock network          42 mW     35 %
registers              18 mW     15 %
logic                  26 mW     22 %
memories               20 mW     17 %
leakage                14 mW     12 %
total                 120 mW
```

The clock network and the clock pins of the registers are half of everything, although they do no calculation. So clock gating is the first method to try, almost always.

### Check one number yourself

20,000 flip-flops have a clock pin of 0.8 fF each: 16 pF. Add 24 pF for wires and buffers: 40 pF. The clock charges this once per cycle, so the activity is 1:

```text
P = C x V^2 x f = 40 pF x 0.64 x 500 MHz = 12.8 mW
```

If your estimate and the report differ by a factor of ten, find out why.

### Power or energy

A battery stores energy. 15 Wh at an average of 0.15 W lasts 100 hours. The average is made of short active times and long sleep times. A sensor that works for 10 ms each second with 100 mW and sleeps with 1 mW uses 0.01 x 100 + 0.99 x 1 = 1.99 mW. Half of this is sleep! Here leakage matters as much as the active power.

### Peak power

Average power decides battery life and heat. Peak power decides the size of the supply and the power grid. A chip can have a good average and still fail because everything starts at the same moment.

### Common mistakes

- Estimating with activity 0.1 for all signals. Use activity from a real simulation (SAIF or VCD) of a typical task.
- Measuring power while the chip does nothing useful.
- Comparing two designs without the same work per second.

### Check yourself

1. C = 100 pF, V = 0.9 V, f = 200 MHz, activity 0.2. What is the power?
2. A device is active 1 percent of the time with 50 mW and sleeps with 0.5 mW. What is the average?
3. Which part of the example budget would you look at first?

### Answers

1. 0.2 x 100 pF x 0.81 x 200 MHz = 3.24 mW.
2. 0.5 + 0.495 = about 1 mW.
3. The clock network.

## Clock gating

A flip-flop that keeps its value still uses energy at every clock edge. If a 32-bit register is loaded in only 1 of 20 cycles, 19 of 20 clock edges are wasted.

### Why a simple AND gate is wrong

`gclk = clk & en` looks right. But if `en` changes while `clk` is high, `gclk` gets a short, broken pulse. Some flip-flops see it and others do not. The standard cell solves this with a latch that is open only while the clock is low.

```verilog
module icg(input clk, en, test_en, output gclk);
  reg q;
  always @(*) if (!clk) q = en | test_en;       // latch: closed while clk is high
  assign gclk = clk & q;
endmodule

module bad_gate(input clk, en, output gclk);
  assign gclk = clk & en;
endmodule

module tb;
  reg clk = 0, en = 0;
  wire g_good, g_bad;
  integer good = 0, bad = 0;
  icg      u1(clk, en, 1'b0, g_good);
  bad_gate u2(clk, en, g_bad);
  always #5 clk = ~clk;
  always @(posedge g_good) good = good + 1;
  always @(posedge g_bad)  bad  = bad + 1;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #17 en = 1;          // rises while clk is high: the bad gate makes a short extra pulse
    #20 en = 0;          // falls while clk is high: the bad gate cuts a pulse short
    #30 $display("good gate: %0d pulses, bad gate: %0d pulses", good, bad);
    $finish;
  end
endmodule
```

Look at the waveform: the bad gate has pulses that are too short.

### What you write in RTL

Do not write the gate. Write an enable, and let synthesis insert it:

```text
always @(posedge clk) if (load) data <= din;
```

### Is it worth it?

A gating cell needs about as much area as one flip-flop, and uses some power itself. For 1 or 2 bits it does not pay. Typical tools use a minimum of 3 or 4 bits. For 32 bits that are idle 95 percent of the time, it saves most of the clock power of the register, and also removes 32 muxes.

### Levels

1. **Fine**: a register group, inserted by the tool.
2. **Module**: a whole unit has an "idle" signal. More saving, but you must design it.
3. **Top**: software stops the clock of a peripheral.

### Test and timing

In scan mode, the clocks must run, whatever the enable says. That is the job of `test_en`. The enable must be ready before the clock rises, and the gate sits early in the tree, so its setup time is often critical.

### Common mistakes

- An enable that is 1 almost all the time. The gate then only costs power. Check the **gating efficiency** in the report, and not only how many registers are gated.
- Handwritten gates that the test tool does not know.

### Check yourself

1. Why is the latch transparent only while the clock is low?
2. 90 percent of registers are gated, but the power did not fall. What do you check?
3. What does `test_en` do?

### Answers

1. So the enable cannot change while the clock is high, and there are no glitches.
2. How often the enables are really 0.
3. It keeps the clock running during scan test.

## Multi-voltage design

Power depends on the square of the voltage, so the strongest method is to give each block only the voltage that it needs.

### Numbers

A CPU needs 0.9 V for 2 GHz. The audio and peripheral logic reaches its 100 MHz easily at 0.65 V. If this logic used 40 mW at 0.9 V, at 0.65 V it uses 40 x (0.65 / 0.9)^2 = 21 mW. That is about half, with no change to the RTL.

### Level shifters

A 0.65 V signal goes to a gate that works at 0.9 V. The PMOS there sees 0.65 - 0.9 = -0.25 V and does not switch off completely. A steady current flows, and the output may be wrong. A **level shifter** has both supplies and creates a full swing.

- Low to high: always needed.
- High to low: often a normal buffer is enough for function, but a proper cell gives correct timing and protects the thin gate oxide.

### The hidden costs

- Each crossing gets slower by 50 to 100 ps.
- Two power grids in one area, and space between the domains.
- Many more corners: with 3 voltages for A and 3 for B, there are up to 9 combinations for crossing paths.
- Another regulator, which has its own losses. A linear regulator from 0.9 V to 0.65 V wastes 0.25 / 0.9 = 28 percent of the energy as heat. A switching regulator is better, but larger.

So two or three voltages usually make sense, and ten do not.

### Mixed thresholds in one domain

Changing the cell type (HVT, SVT, LVT) needs no additional supply and no shifters. Do this first. Typical result: 5 to 10 percent LVT on critical paths, and the rest HVT or SVT.

### Common mistakes

- Buffers of the wrong domain. A long wire crosses the 0.65 V area, and the tool puts a 0.65 V buffer into a 0.9 V signal. The UPF must say which cells are allowed.
- Shifter placed in the wrong domain, so its second supply is far away.
- Setting voltages before looking at the memories. SRAM often needs a higher minimum voltage than logic.

### Check yourself

1. A block uses 30 mW at 1.0 V. How much dynamic power does it use at 0.8 V with the same frequency?
2. Which direction always needs a level shifter?
3. Why not give every block its own voltage?

### Answers

1. 19.2 mW.
2. From low voltage to high voltage.
3. Shifters, regulators, power grids and additional corners cost more than the small remaining saving.

## Power gating

Clock gating stops switching. Leakage continues. To stop that too, the supply itself must be cut.

### The switch

A row of large HVT PMOS transistors sits between the real supply VDD and the internal supply VVDD of the block. This is a **header**. An NMOS on the ground side is a **footer**. In sleep, leakage falls by a factor of 10 to 100.

### Size of the switch

The block needs 100 mA at 0.8 V, and the switches may lose 20 mV. The total resistance must be 0.02 / 0.1 = 0.2 Ohm. If one switch cell has 400 Ohm, you need 2000 cells in parallel, spread over the block.

### Turning on slowly

The internal grid has a capacitance of, say, 5 nF. Charging it to 0.8 V needs a charge of 4 nC. If this happens in 10 ns, the current is 0.4 A, and the neighbours see their supply drop. So switches turn on in a **daisy chain**: a few weak ones first, then the rest. In 1 us it is only 4 mA. The price is a longer wake-up time.

### What the block needs

- **Isolation cells** on outputs. An unpowered output floats, and the powered block behind it would take a random value and a crowbar current.
- **Retention flip-flops** for state that must survive. They have a small second latch on the always-on supply, and cost 20 to 40 percent more area.
- Always-on buffers for signals that pass through the block.

### When does it pay?

Switching off and on costs energy: charging the grid, saving and restoring. If one cycle costs 2 uJ and sleeping saves 1 mW, then the **break-even time** is 2 uJ / 1 mW = 2 ms. For shorter breaks, leave the power on.

### Common mistakes

- Keeping everything in retention flip-flops. Often it is enough to save ten registers and reset the rest.
- An isolation control that comes from the block that is switched off.
- Not testing the case "wake-up request during power-down".

### Check yourself

1. Why must switches be HVT?
2. One cycle costs 5 uJ and saves 10 mW. What is the break-even time?
3. Why does an isolation cell need the always-on supply?

### Answers

1. They must leak very little when they are off.
2. 0.5 ms.
3. It must drive a safe value exactly when the block has no power.

## UPF and DVFS

RTL has no word for "supply". The simulator thinks that every gate always has power. UPF is a second file that describes the power intent, next to the RTL, and all tools read it.

### A small UPF file

```tcl
create_power_domain PD_TOP
create_power_domain PD_GPU -elements {u_gpu}

create_supply_net VDD      -domain PD_TOP
create_supply_net VSS      -domain PD_TOP
create_supply_net VDD_GPU  -domain PD_GPU        ;# switched supply

create_power_switch sw_gpu -domain PD_GPU \
  -input_supply_port  {in VDD} \
  -output_supply_port {out VDD_GPU} \
  -control_port       {sleep gpu_sleep} \
  -on_state           {on in {!sleep}}

set_isolation iso_gpu -domain PD_GPU -applies_to outputs \
  -clamp_value 0 -isolation_signal gpu_iso -isolation_sense high \
  -location parent

set_retention ret_gpu -domain PD_GPU \
  -save_signal {gpu_save high} -restore_signal {gpu_restore high}
```

A real file also has supply ports and a table of the allowed power states. In a power-aware simulation, all signals in `u_gpu` become `x` when the switch is off. If isolation is missing, the `x` spreads into the rest of the chip and you see the bug at once. An ordinary simulation shows nothing.

### DVFS

Dynamic voltage and frequency scaling changes the speed while the chip runs. The software chooses from a table of **operating points**:

```text
2.0 GHz   0.90 V    relative power 1.00
1.4 GHz   0.75 V    0.70 x 0.69 = 0.49
0.8 GHz   0.60 V    0.40 x 0.44 = 0.18
```

At 0.8 GHz a job takes 2.5 times longer, but uses 0.18 x 2.5 = 0.44 of the dynamic energy.

### The order is important

- To go **up**: raise the voltage first, wait until it is stable, then raise the frequency.
- To go **down**: lower the frequency first, then the voltage.

At no moment may the clock be faster than the voltage allows.

### Slow and steady, or race to sleep?

If leakage is high, it can be better to finish quickly and then switch the power off. If dynamic power is higher, slow is better. The best point is somewhere in the middle, and it must be measured.

### Common mistakes

- Running power-aware simulation only at the end.
- Clamping an active-low reset or a chip select to 0. The safe value is then 1.
- Forgetting that timing must be signed off at every operating point.

### Check yourself

1. Which is changed first when speeding up?
2. What clamp value would you choose for an active-low interrupt?
3. Why does ordinary RTL simulation not find missing isolation?

### Answers

1. The voltage.
2. 1, so there is no false interrupt.
3. It never removes the power, so the signals keep valid values.

## Hands-on lab: plan a safe power-down

You design the controller for a block that can be switched off. The order of the steps is everything. First think, then run the checker.

### The correct order

```text
Power down                      Power up
1. stop new work, wait idle     1. switch on, wait for "power good"
2. stop the clock               2. assert reset (while still isolated)
3. isolate outputs              3. restore the saved state
4. save the state               4. release isolation
5. assert reset                 5. start the clock, release reset
6. switch off                   6. accept new work
```

The controller below leaves out the reset, to keep it short. Details differ between libraries. For example, restore may need reset to be off. Read the data sheet of the retention cell. Two rules never change:

- Isolation is on *before* the power goes away, and goes off only *after* the power is good.
- State is saved while the power is still good.

### The controller, with a checker

```verilog
module pwr_ctrl(input clk, rst, sleep_req, power_good,
                output reg clk_en, iso, save, restore, sw_on);
  localparam ON = 0, STOP = 1, ISO = 2, SAVE = 3, OFF = 4, WAKE = 5, REST = 6, DEISO = 7;
  reg [2:0] s;
  always @(posedge clk)
    if (rst) s <= ON;
    else case (s)
      ON:    if (sleep_req)  s <= STOP;
      STOP:                  s <= ISO;
      ISO:                   s <= SAVE;
      SAVE:                  s <= OFF;
      OFF:   if (!sleep_req) s <= WAKE;
      WAKE:  if (power_good) s <= REST;
      REST:                  s <= DEISO;
      DEISO:                 s <= ON;
    endcase
  always @(*) begin
    clk_en  = (s == ON);
    iso     = (s != ON) && (s != STOP) && (s != DEISO);
    save    = (s == SAVE);
    restore = (s == REST);
    sw_on   = (s != OFF);
  end
endmodule

module tb;
  reg clk = 0, rst = 1, sleep_req = 0;
  wire clk_en, iso, save, restore, sw_on;
  reg [2:0] ramp = 3'b111;
  wire power_good = &ramp;                       // the supply needs three clocks to become good
  integer errors = 0, naps = 0, i;
  pwr_ctrl dut(clk, rst, sleep_req, power_good, clk_en, iso, save, restore, sw_on);
  always #5 clk = ~clk;
  always @(posedge clk) ramp <= sw_on ? {ramp[1:0], 1'b1} : 3'b000;
  always @(negedge clk) if (!rst) begin
    if ((!sw_on || !power_good) && !iso)    begin errors = errors + 1; $display("t=%0t output not isolated", $time); end
    if ((save || restore) && !power_good)   begin errors = errors + 1; $display("t=%0t save/restore without power", $time); end
    if (clk_en && (iso || !power_good))     begin errors = errors + 1; $display("t=%0t clock runs too early", $time); end
  end
  always @(negedge sw_on) naps = naps + 1;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #22 rst = 0;
    for (i = 0; i < 200; i = i + 1) begin
      repeat (1 + ($random & 15)) @(negedge clk);
      sleep_req = ~sleep_req;                    // also in the middle of a sequence
    end
    $display("%0d power cycles, %0d errors", naps, errors);
    $finish;
  end
endmodule
```

### Break it

1. Change `WAKE: if (power_good)` to `WAKE:` without the condition. Which rule fails?
2. Remove `(s != DEISO)` from `iso`. Does a rule fail? Why, or why not?

### Solutions

1. Restore runs before the power is good, and isolation ends too early.
2. No rule fails. Isolation then only stays on for one more clock and falls together with the start of the clock. This is a style choice with less margin: some libraries need the outputs to be connected before the clock starts.

### Check yourself

1. Which supply must this controller use?
2. What happens if `sleep_req` falls while the state is ISO?
3. Which signal prevents a floating output from reaching other blocks?

### Answers

1. The always-on supply.
2. The controller finishes the sequence, reaches OFF, and then wakes up at once. This is safe, but costs time.
3. `iso`.
