## CMOS fundamentals

Interviewers use CMOS questions to see if you can reason, not if you can remember. A good answer has three parts: a drawing, the reason, and a number.

### Question: why is the PMOS wider than the NMOS?

A weak answer: "Because of mobility." A strong answer: "Holes move about two to three times slower than electrons, so an equal PMOS gives less current and the output rises slower than it falls. Making it about twice as wide balances the edges. But wider also means more input capacitance, so for the lowest average delay the best ratio is closer to 1.5. In FinFET processes the two are nearly equal, so the ratio is close to 1."

The second answer shows you know the trade-off and where the rule stops being true.

### Question: what happens if you swap the NMOS and PMOS in an inverter?

With the NMOS on top and the PMOS at the bottom you get a poor buffer. An NMOS passes a 1 only up to VDD - VTH, and a PMOS passes a 0 only down to |VTP|. With VDD = 1.0 V and thresholds of 0.3 V, the output swings from 0.3 V to 0.7 V. After a few of these stages the signal is lost.

### Question: how do you size a NAND2 like a 2:1 inverter?

NMOS in series, each width 2. PMOS in parallel, each width 2. Say *why*: two resistors in series, so each must be half as large.

### Question: name the leakage paths

1. Subthreshold leakage from drain to source when VGS = 0.
2. Gate leakage through the thin oxide.
3. Junction leakage from drain to body.

Then add: leakage rises with temperature and falls with a higher threshold.

### How to practise

- Draw an inverter, NAND2, NOR2 and AOI21 from memory in under 3 minutes.
- For each one, trace every input case aloud.
- Always say your assumptions: "I assume a long-channel device."

### Common mistakes

- Starting to talk before the drawing is finished.
- Saying "zero power" for a stable CMOS gate. Leakage is always there.
- Guessing. "I am not sure, but I would work it out like this" is a good sentence.

### Check yourself

1. How many transistors does a CMOS 2-input AND need?
2. An input is stuck at VDD/2. What happens in the inverter?
3. Which is slower for the same area, NAND4 or NOR4?

### Answers

1. Six: a NAND2 and an inverter.
2. Both transistors conduct, and a steady current flows from VDD to ground.
3. NOR4, because it has four PMOS in series.

## Digital design

Most digital questions test one habit: do you ask about the specification before you start? Take 30 seconds for questions. "Is the reset synchronous? Do overlaps count? What happens when both inputs are 1?"

### Question: divide a clock by 3 with 50 percent duty cycle

A mod-3 counter gives a pulse that is high for 1 of 3 clocks. That is 33 percent. To get 50 percent, make a second copy that is delayed by half a clock (on the falling edge), and OR them. High time: 1 + 0.5 = 1.5 of 3 clocks.

```verilog
module div3(input clk, rst, output out);
  reg [1:0] cnt;
  reg p, n;
  always @(posedge clk)
    if (rst) begin cnt <= 0; p <= 0; end
    else begin
      cnt <= (cnt == 2'd2) ? 2'd0 : cnt + 2'd1;
      p   <= (cnt == 2'd0);
    end
  always @(negedge clk) n <= rst ? 1'b0 : p;     // half a clock later
  assign out = p | n;
endmodule

module tb;
  reg clk = 0, rst = 1;
  wire out;
  time rise, fall;
  div3 dut(clk, rst, out);
  always #5 clk = ~clk;
  always @(posedge out) rise = $time;
  always @(negedge out) if (!rst && rise > 0) begin
    fall = $time;
    $display("high for %0d ns of 30", fall - rise);
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #12 rst = 0;
    #150 $finish;
  end
endmodule
```

Then say the honest part: "In a real chip I would use a PLL or a clock enable, because this uses both edges and needs care in timing."

### Question: make an XOR from 2-input NANDs

Four gates. N1 = NAND(A,B), N2 = NAND(A,N1), N3 = NAND(B,N1), Y = NAND(N2,N3).

### Question: how deep must the FIFO be?

A writer sends a burst of 120 words at 80 MHz, one per clock. The reader takes one word per clock at 50 MHz.

- The burst takes 120 / 80 MHz = 1.5 us.
- In this time the reader takes 1.5 us x 50 MHz = 75 words.
- The FIFO must hold 120 - 75 = 45 words, plus a few for the synchronizer delay.

This question appears in many forms. Always work with time first.

### Common mistakes

- Drawing the FSM before deciding between Moore and Mealy.
- Forgetting the reset state.
- Going silent. The interviewer wants to hear your thinking.

### Check yourself

1. A burst of 100 words is written at 100 MHz and read at 25 MHz. What depth do you need?
2. How many NAND2 gates make an OR2?
3. How many flip-flops does a divide-by-5 counter need?

### Answers

1. The burst takes 1 us, and 25 words are read, so 75 words plus margin.
2. Three: two as inverters, one NAND.
3. Three.

## Verilog questions

You will be asked to write code on paper or in a shared editor. Nobody expects perfect syntax. They look for clean structure, correct widths, a reset, and the right assignment type.

### The five blocks to know by heart

1. Counter with enable and wrap.
2. Edge detector.
3. Sequence detector.
4. Synchronous FIFO.
5. Round-robin arbiter.

You will find all five in [RTL Coding Practice](/courses/rtl-practice).

### Question: what does this print?

This tests the event order inside one time step. Think first, then run it.

```verilog
module tb;
  reg [3:0] a, b;
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    a = 1; b = 2;
    a <= b;
    b <= a;
    $display("display: a=%0d b=%0d", a, b);
    $strobe ("strobe:  a=%0d b=%0d", a, b);
    #1 $display("later:   a=%0d b=%0d", a, b);
    $finish;
  end
endmodule
```

`$display` runs at once and shows the old values 1 and 2. The non-blocking updates happen later in the same time step. `$strobe` waits until the end of the step and shows 2 and 1.

### Question: find the problems

```text
always @(posedge clk or rst)
  if (rst) q = 0;
  else if (en) q = d;
```

- `rst` has no edge, so the block also runs when reset *falls*. If `en` is 1 then, `d` is loaded without a clock edge. Write `posedge rst`.
- Blocking assignments in a clocked block. Use `<=`.
- `q = 0` has no width. It works, but `q <= 1'b0` shows the intent.
- There is no `else` for `en`, and that is correct. Do not "fix" it.

### Question: `case`, `casez` or `casex`?

`case` compares x and z exactly. `casez` treats z and `?` as "do not care". `casex` treats x as "do not care" too, so an unknown select matches the first branch and hides a bug. Avoid `casex`.

### How to work in the interview

1. Repeat the task in your own words.
2. Draw the registers, then write the code.
3. Test it by hand for reset, one normal case and one corner case.
4. Say what you would improve.

### Common mistakes

- Forgetting `[3:0]`, so a counter is 1 bit wide.
- Writing `if (a = b)`.
- Using a loop for something that should take several clocks.

### Check yourself

1. What is the difference between `wire` and `reg`? Is a `reg` always a register?
2. When does `$strobe` print?
3. How do you detect a rising edge of `x` in one line?

### Answers

1. A `reg` is assigned in a procedural block. It becomes a flip-flop only in a clocked block.
2. At the end of the current time step.
3. `assign rise = x & ~x_d;` where `x_d` is `x` delayed by one clock.

## Timing and STA

There is one timing question that you will almost certainly get: a small circuit with numbers, and you must find the maximum frequency and check hold. Do it the same way every time.

### A full example

```text
FF1: Tcq = 0.15 to 0.20 ns
Logic between FF1 and FF2: 0.10 to 1.30 ns
FF2: Tsetup = 0.10 ns, Thold = 0.08 ns
Clock reaches FF2 0.05 ns later than FF1
```

1. Setup uses the largest delays: 0.20 + 1.30 + 0.10 - 0.05 = 1.55 ns, so Fmax = 645 MHz.
2. Hold uses the smallest delays: arrival 0.15 + 0.10 = 0.25 ns. Required: 0.08 + 0.05 = 0.13 ns. Slack = +0.12 ns. It passes.

Write the units and say "largest" and "smallest" aloud. That is what the interviewer listens for.

### Question: setup fails after the chip is made. What now?

Lower the frequency, or raise the voltage a little. For a hold failure, a lower frequency does not help, because the period is not in the hold equation. Another voltage may help a little, but in general the chip is not usable. This is why hold is checked with extra margin.

### Question: can both fail on the same path?

Yes. The endpoint can have a long path and a short path at the same time, or the same path can fail setup in the slow corner and hold in the fast corner. Adding a buffer to fix hold can then break setup.

### Question: what are the ways to fix setup?

Order them by cost:

1. Resize or change the threshold type of a cell.
2. Buffer or duplicate a high-fanout driver.
3. Improve placement.
4. Use useful skew.
5. Change the RTL: pipeline, retime, compute early.
6. Lower the target frequency.

### Common mistakes

- Putting the skew on the wrong side. Late capture clock: good for setup, bad for hold.
- Saying hold depends on the frequency.
- Declaring a false path because the slack is bad.

### Check yourself

1. Tcq = 0.1, logic = 0.8, setup = 0.1, launch clock late by 0.1 (all ns). What is the smallest period?
2. Minimum path: Tcq = 0.05, logic = 0, hold = 0.07. What is the slack?
3. How would you fix number 2?

### Answers

1. 0.1 + 0.8 + 0.1 + 0.1 = 1.1 ns.
2. -0.02 ns, a violation.
3. Add a delay buffer in the data path, and check setup again.

## Projects and resume

The project discussion is the part you can prepare completely. The interviewer reads your resume for a minute and then asks "Tell me about this one." After that, you lead.

### A two-minute structure

1. **What and why** (15 seconds): "I built a UART receiver and transmitter in Verilog. I wanted to learn how to sample an asynchronous signal."
2. **Architecture** (30 seconds): draw three to five blocks.
3. **One hard problem** (45 seconds): what went wrong, how you found it, what you changed.
4. **Proof** (15 seconds): "200 random bytes in loopback, plus a test with a 2 percent clock error."
5. **What you would do next** (15 seconds).

### Before and after

Weak resume line: "Designed a FIFO in Verilog and verified it."

Better: "Designed a parameterised synchronous FIFO in Verilog. Wrote a self-checking testbench with a queue model and 10,000 random operations. Found and fixed a count bug on simultaneous read and write when full."

The second line has facts, and each fact invites a question that you can answer.

### Questions you should expect

- Why this depth, this width, this number of states?
- What limits the frequency, and how do you know?
- What happens if reset comes in the middle?
- How would you make it twice as fast? Half the size?
- Which part did *you* write?

Write down your answers for each project. If you cannot answer one, spend an hour on it. It is worth more than a new project.

### Be exact and honest

If you followed a tutorial, say so, and say what you changed. If something was never tested on hardware, say "in simulation". Experienced engineers notice exaggeration very quickly, and then doubt everything else.

Choose two or three projects from [Projects](/projects) and know them deeply. One UART you understand completely is better than a processor you copied.

### Common mistakes

- Listing ten tools you opened once.
- Reading the resume aloud.
- Having no numbers: no frequency, no test count, no area.

### Check yourself

1. Can you draw your main project from memory in one minute?
2. What was the worst bug, and what did it teach you?
3. Which resume line could you not defend for five minutes?

### Answers

1. If not, practise it on paper every day for a week.
2. Prepare the story: symptom, search, cause, fix.
3. Rewrite that line or remove it.

## Hands-on lab: explain a CDC synchronizer

This lab trains a short, complete, spoken answer. Use a timer.

### The circuit

```verilog
module sync2(input clk_dst, rst, async_in, output reg out);
  reg meta;                                  // may be metastable for a while
  always @(posedge clk_dst)
    if (rst) begin meta <= 1'b0; out <= 1'b0; end
    else begin
      meta <= async_in;
      out  <= meta;
    end
endmodule

module tb;
  reg clk = 0, rst = 1, a = 0;
  wire out;
  integer changes = 0;
  sync2 dut(clk, rst, a, out);
  always #5 clk = ~clk;                      // 100 MHz destination clock
  always @(out) if (!rst) begin
    changes = changes + 1;
    $display("t=%0t out=%b", $time, out);
  end
  initial begin
    $dumpfile("dump.vcd"); $dumpvars(0, tb);
    #12 rst = 0;
    #11 a = 1;                               // a long level: always seen
    #47 a = 0;
    #36 a = 1; #3 a = 0;                     // a 3 ns pulse between two edges: lost
    #60 $display("out changed %0d times; the short pulse was missed", changes);
    $finish;
  end
endmodule
```

Simulation does not show metastability. It only shows the delay and the lost pulse. That is worth saying in the interview too.

### A model answer, about 45 seconds

"The input can change at any time, so it can break the setup or hold time of the first flip-flop. Its output can then stay between 0 and 1 for a while. This is metastability. It ends by itself, and the chance that it lasts longer than a time t falls exponentially. The second flip-flop samples one full clock later, so the first one has nearly a clock period to settle. The mean time between failures goes from maybe seconds to many years. The rest of the design sees either the old or the new value, one or two clocks late, but always a clean one."

### The follow-up questions

- *Can I use it for an 8-bit bus?* No. Each bit may arrive in a different clock, so for a moment you can read a value that never existed. Use a handshake, an asynchronous FIFO, or Gray code for a counter.
- *Can I put logic between the two flip-flops?* No. It uses up the settling time.
- *Must the input come from a flip-flop?* Yes. Combinational logic can glitch, and a glitch can be captured.
- *How long must a pulse be?* Longer than one destination clock period plus setup and hold. 1.5 periods is a common rule. Otherwise use a toggle synchronizer.

### Practise

1. Record yourself. Listen once. Remove every sentence that adds nothing.
2. Do it again with a drawing.
3. Ask a friend to interrupt with the follow-up questions.

### Check yourself

1. Does the second flip-flop remove metastability?
2. Why do some designs use three flip-flops?
3. A Gray-coded counter crosses safely. Why?

### Answers

1. No. It makes it extremely unlikely to spread.
2. At very high frequency there is less settling time per stage, so one more stage gives the needed MTBF.
3. Only one bit changes per step, so the receiver sees the old or the new count, and never a mix.
