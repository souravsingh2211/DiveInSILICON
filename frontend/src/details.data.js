// Detail content for course pages and the Interview prep / Projects / Internships item pages.
// Each step is { t: title, d: text, a?: answer shown on demand }.
// A user's progress is stored per item as the list of finished step indexes (see ProgressContext).

const s = (t, d, a) => (a ? { t, d, a } : { t, d })
// A Pro module: only its title is here. The lesson itself is in backend/content/pro_modules.json,
// and the backend sends it only to accounts with Pro (GET /api/pro/courses/{id}).
const pro = t => ({ t, d: '', locked: true })

// ---------- Courses: modules (keyed by course id from courses.data.js) ----------
export const MODULES = {
  'cmos-basics': [
    s('Semiconductor physics', 'Silicon has a valence band and a conduction band separated by an energy gap. At room temperature, a small number of electrons gain enough energy to move into the conduction band, leaving holes behind. These electrons and holes are the carriers that let current flow. Doping adds controlled impurities: donors create extra electrons (n-type), while acceptors create extra holes (p-type).', 'Current in n-type silicon is carried mainly by electrons; in p-type silicon it is carried mainly by holes. Drift is carrier motion caused by an electric field. Diffusion is motion from a region of high carrier concentration toward a region of low concentration.'),
    s('The PN junction', 'Joining p-type and n-type silicon makes a PN junction. Electrons diffuse from the n side into the p side and recombine with holes, leaving fixed charged atoms near the boundary. This depleted area creates an electric field and a built-in voltage that opposes further diffusion. Forward bias lowers the barrier and lets current rise sharply; reverse bias widens the depletion region and allows only a small leakage current.', 'Forward bias means the p side is at a higher voltage than the n side. A diode is therefore useful for steering current in one direction, although a transistor is needed to control current with a separate input.'),
    s('MOSFET operation', 'A MOSFET uses the gate voltage to control a channel between source and drain. For an NMOS, when VGS is below threshold voltage VTH, the device is off (cut-off). Above threshold, a channel forms. At small VDS the device behaves roughly like a voltage-controlled resistor (linear region); at larger VDS it enters saturation, where drain current is controlled mostly by VGS.', 'For a long-channel NMOS in saturation, a useful first-order model is ID ≈ ½ μnCox(W/L)(VGS−VTH)². Increasing width W strengthens the transistor; increasing length L weakens it. Real devices also show short-channel effects and channel-length modulation.'),
    s('The CMOS inverter', 'A CMOS inverter pairs a PMOS pull-up with an NMOS pull-down. When input A is low, the PMOS turns on and connects output Y to VDD. When A is high, the NMOS turns on and connects Y to ground. Ideally, only one network conducts in a steady state, so the output is the logical complement of the input and static power is small.', 'The inverter truth table is A=0 → Y=1 and A=1 → Y=0. The voltage transfer curve shows how output voltage changes as input sweeps from 0 to VDD. Noise margins measure how much unwanted voltage disturbance a logic level can tolerate.'),
    s('Static CMOS gates', 'Build a static CMOS gate with two complementary transistor networks: the NMOS pull-down network connects the output to ground when the output should be 0; the PMOS pull-up network connects it to VDD when the output should be 1. A NAND uses series NMOS and parallel PMOS. A NOR uses parallel NMOS and series PMOS. The networks must implement complementary conditions.', 'For a 2-input NAND, Y = NOT(A AND B). The pull-down path conducts only when A=1 and B=1, so the NMOS devices are in series. The PMOS network is parallel, ensuring at least one PMOS turns on for every other input combination.'),
    s('Delay and power', 'A gate delay comes from charging or discharging the capacitance at its output. A simple estimate is delay ≈ Rdriver × Cload: a stronger (lower-resistance) transistor or smaller load makes a gate faster. Dynamic power is approximately Pdyn = α C V² f, where α is switching activity, C is switched capacitance, V is supply voltage, and f is frequency. Leakage adds power even when logic is idle.', 'Halving supply voltage ideally cuts dynamic power by about four times because voltage is squared. It also reduces transistor drive and can make timing harder, so low-power design balances voltage, frequency, capacitance, and performance.'),
    s('Hands-on lab: build a 3-input NAND', 'Sketch the NMOS pull-down and PMOS pull-up networks for Y = NOT(A AND B AND C). Make a small truth table for 000, 011, and 111, then explain which devices conduct in each case.', 'Put the three NMOS transistors in series so the output reaches ground only when A, B, and C are all 1. Put the three PMOS transistors in parallel so any low input can pull the output high. Therefore 000 and 011 produce Y=1, while 111 produces Y=0.'),
  ],
  'digital-for-vlsi': [
    s('Number systems and Boolean algebra', 'Digital circuits represent information with 0 and 1. An unsigned n-bit value ranges from 0 to 2ⁿ−1. Two’s complement represents signed values: invert the bits and add one to negate a number. Boolean algebra describes logic using NOT, AND, and OR; De Morgan’s laws let you rewrite between forms, such as NOT(A AND B) = NOT A OR NOT B.', 'For 4-bit two’s complement, +3 is 0011. Invert to get 1100, add one to get 1101, which represents −3. The representable range is −8 through +7.'),
    s('Logic minimisation', 'A truth table lists every input combination and the required output. Boolean simplification reduces the gates needed to implement it. Karnaugh maps arrange minterms so adjacent 1s differ in only one variable; group adjacent 1, 2, 4, or 8 cells to remove changing variables. Don’t-care cases may join a group when that makes the expression simpler.', 'For F(A,B)=1 when inputs are 01 or 11, the two minterms form a group where B stays 1 and A changes. The simplified result is F=B.'),
    s('Combinational building blocks', 'Combinational logic has no memory: its outputs depend only on current inputs. A multiplexer selects one of several inputs; a decoder activates an output for a binary code; an encoder performs the reverse mapping. Adders combine binary operands, while comparators report equality or ordering. These blocks are reusable pieces for datapaths and controllers.', 'A 2:1 mux follows Y = (NOT S AND D0) OR (S AND D1). When S=0 it selects D0; when S=1 it selects D1. Muxes are a direct way to express conditional data selection.'),
    s('Latches and flip-flops', 'A latch is level-sensitive: while its enable is active, its output can follow the data input. A flip-flop is edge-triggered: it captures data only at a clock edge. A D flip-flop stores one bit; a bank of flip-flops stores a multi-bit word. In synchronous systems, edge-triggered registers create clear boundaries between combinational logic stages.', 'A positive-edge D flip-flop implements Q(next)=D at each rising clock edge. Between edges Q holds its previous value. This storage behaviour is what makes counters, pipelines, and finite state machines possible.'),
    s('Finite state machines', 'An FSM combines state registers with next-state logic and output logic. A Moore machine’s outputs depend only on the current state; a Mealy machine’s outputs depend on state and current inputs. Start from a written behaviour, draw states and transitions, choose an encoding, then derive the logic. State diagrams make corner cases and reset behaviour visible before RTL is written.', 'For a traffic light, states might be GREEN, YELLOW, and RED. A timer or sensor determines transitions. If the light output is tied only to the state, it is Moore-style; if an output changes directly with an input during a state, it is Mealy-style.'),
    s('Timing basics', 'Signals take time to pass through gates. Setup time is how long data must be stable before a capturing clock edge; hold time is how long it must remain stable afterward. A setup violation means the data path may be too slow. A hold violation means it may be too fast. For a simple register-to-register path, the clock period must cover clock-to-Q, combinational delay, setup time, and uncertainty.', 'If a path has 0.2 ns clock-to-Q, 0.8 ns logic delay, and 0.1 ns setup time, it needs at least 1.1 ns before adding clock uncertainty and skew. The ideal maximum frequency is therefore below 1/1.1 ns ≈ 909 MHz.'),
    s('Hands-on lab: design a mod-6 counter', 'Plan a synchronous counter that visits 000, 001, 010, 011, 100, 101 and then returns to 000. Choose a reset value and decide what should happen from the unused encodings 110 and 111.', 'Three flip-flops are enough because 2² < 6 ≤ 2³. Reset to 000, advance through the six states, and explicitly recover unused states to 000. Check that reset has clear priority and that the count holds when an enable is low.'),
  ],
  'verilog-zero': [
    s('Modules and ports', 'A module is a reusable hardware block. Declare its interface with input, output, or inout ports, then describe its internal signals and logic. Use wire for connections driven by continuous assignments or module outputs; use reg in Verilog when a procedural always block assigns a variable. Instantiate a module by connecting its ports to signals in a parent module.', 'Example: `module and2(input wire a, b, output wire y); assign y = a & b; endmodule`. A named-port instance is `and2 u1(.a(x), .b(z), .y(out));`. Named connections are easier to review than positional connections.'),
    s('Data types and operators', 'A vector groups bits: `wire [3:0] count` is four bits wide, with bit 3 as the most significant bit. Sized literals avoid accidental width changes: `4\'b1010`, `8\'hA5`, and `8\'d12`. Bitwise operators work per bit; logical operators treat operands as true or false. Concatenation joins signals, while a reduction operator combines all bits.', 'For `wire [3:0] x = 4\'b1010`, `~x` is `0101`, `&x` is 0, and `{x[1:0],x[3:2]}` rotates the two bit pairs to `1010` in this particular pattern. Always check operand widths when adding or comparing vectors.'),
    s('Combinational logic', 'Use `assign` for simple continuous logic, or `always @(*)` for procedural combinational logic. Every output must receive a value on every possible path. If a branch leaves a value unassigned, hardware must remember the previous value and a latch can be inferred. Give outputs a default at the start of the block, then override them in conditions.', 'Latch-free mux: `always @(*) begin y = 1\'b0; if (sel) y = a; else y = b; end`. A complete if/else assigns y in both cases. In SystemVerilog, `always_comb` makes the intent clearer and enables extra checks.'),
    s('Sequential logic', 'A clocked process models state. `always @(posedge clk)` runs at the rising edge; `always @(negedge clk)` runs at the falling edge. Use non-blocking assignment (`<=`) for registers so all registers update together after evaluating the right-hand sides. A reset establishes a known starting state. Decide whether reset is synchronous (checked at the clock) or asynchronous (included in the event control).', 'A register with asynchronous active-high reset: `always @(posedge clk or posedge rst) if (rst) q <= 1\'b0; else q <= d;`. With non-blocking assignments, two registers swapping values on an edge both see the old values.'),
    s('FSM coding', 'An FSM stores its current state in a register and calculates a next state from inputs. Define named state constants with localparam, reset the state, and use a case statement for transitions. Include a default recovery state and assign defaults to combinational outputs. Separate state storage from next-state logic so behaviour is easy to inspect and test.', 'For a two-state controller, use `localparam IDLE=1\'b0, ACTIVE=1\'b1;`. In IDLE, move to ACTIVE when `start` is high; in ACTIVE, return when `done` is high. If the transition is from IDLE to ACTIVE on start, the output based only on state becomes active one clock later.'),
    s('Writing testbenches', 'A testbench is simulation code that drives inputs and checks outputs. It is not synthesized into the chip. Instantiate the design under test, generate a clock, apply reset and stimulus, and use `$display` or `$monitor` to inspect results. Add `$dumpfile` and `$dumpvars` to record a VCD waveform. Test normal cases, boundary cases, and reset behaviour.', 'A simple clock is `always #5 clk = ~clk;` with a 10 ns period when the timescale is 1 ns. A testbench can set `rst=1; #12 rst=0;` then change inputs and finish with `$finish;`. The provided Playground can run this design and show its output and waveform.'),
    s('Synthesis-friendly style', 'Synthesis converts RTL into gates and registers. Constructs such as `always @(posedge clk)`, `assign`, arithmetic, and case statements have hardware meaning. Delays like `#10`, file I/O, and most testbench system tasks are for simulation only. Keep synthesizable design code separate from the testbench. Lint warnings often point to width mismatches, inferred latches, undriven signals, or incomplete cases.', 'Before running synthesis, ask: Does every register have a clock? Does every combinational output get assigned on every path? Are arithmetic widths intentional? Are testbench-only delays and `$display` statements outside the design module? Fixing these checks early prevents simulation and hardware from disagreeing.'),
    s('Hands-on lab: create a self-checking mux test', 'Write a 4-bit 2:1 mux with inputs `a`, `b`, and `sel`. In a testbench, try both select values with at least two different input patterns, then compare the output to the selected input.', 'The expected rule is `y = sel ? b : a`. Check both select branches; a test that only tries `sel=0` cannot catch a swapped or ignored select. Use an `if (y !== expected)` check so unknown output bits also fail the test.'),
  ],
  'advanced-rtl': [
    s('SystemVerilog for design', 'Use `logic` for most variables, `always_ff` for clocked state, and `always_comb` for combinational logic. Enumerated types make FSM states readable; packed structs group related fields; packages let multiple modules share types and parameters. These features document intent and help tools catch accidental multiple drivers.', 'A declaration such as `typedef enum logic [1:0] {IDLE, BUSY, DONE} state_t;` gives the state register a readable type. Keep synthesizable constructs supported by your target tool and coding standard.'),
    pro('Pipelining'),
    pro('Clock domain crossing'),
    pro('FIFOs'),
    pro('Arbiters and interconnect'),
    pro('Coding for area, timing and power'),
    pro('Hands-on lab: trace a ready/valid transfer'),
  ],
  'sv-verification': [
    s('Verification planning', 'Turn each requirement into observable checks. List features, legal and illegal scenarios, reset cases, boundaries, and expected outputs. Decide how each item will be stimulated and checked, then define coverage goals. A test that runs without a failure is not enough; you need evidence that important behaviours were exercised.', 'For a FIFO, plan tests for empty read, full write, wraparound, simultaneous push/pop, reset while occupied, and ordering. Pair each scenario with a scoreboard check and a coverage point.'),
    s('OOP in SystemVerilog', 'Classes let a testbench represent transactions and reusable verification components. Encapsulation keeps data and methods together; inheritance extends a base type; polymorphism lets a base handle refer to a derived object. Class variables are handles, so assigning a handle copies a reference rather than duplicating the object.', 'If `pkt_b = pkt_a;`, both handles refer to the same packet unless you explicitly clone it. This matters when a driver, monitor, and scoreboard share transaction objects.'),
    s('Constrained-random stimulus', 'Declare randomized fields with `rand`, then constrain them to legal protocol values. `randomize()` finds a satisfying assignment; use seeds to reproduce a failure. Constraints should model the specification and deliberately include boundary values. Random stimulus explores combinations, while directed tests remain useful for known corner cases.', 'For an 8-bit address aligned to four bytes, constrain `addr[1:0] == 2\'b00`. Save the seed and failing transaction so the same issue can be replayed.'),
    s('Interfaces and clocking blocks', 'An interface groups related signals and can define modports for driver and monitor directions. A clocking block specifies when a testbench samples and drives signals relative to a clock, reducing race conditions with the DUT. A virtual interface lets class-based components access a concrete interface instance created by the top-level testbench.', 'Drive on the falling edge and sample on the rising edge (or use a clocking block with explicit skews) so the testbench does not race the DUT’s sequential logic.'),
    s('Assertions (SVA)', 'Assertions encode temporal expectations. Immediate assertions check a condition now; concurrent assertions sample signals on a clock and describe behaviour across cycles. Use `|->` for overlapping implication and `|=>` for non-overlapping implication. Disable properties during reset when the specification says outputs are not meaningful.', 'Example: `assert property (@(posedge clk) disable iff (rst) req |-> ##[1:3] ack);` checks that every request is acknowledged within one to three cycles.'),
    s('Functional coverage', 'Functional coverage records whether specification scenarios occurred. A covergroup contains coverpoints and bins; crosses measure combinations of features. Coverage is not a correctness check, so it complements assertions and scoreboards. Review uncovered bins and decide whether to add stimulus or mark a scenario unreachable with justification.', 'For a request/response protocol, cover request type, response status, and their cross. A high line-coverage percentage alone cannot show that all protocol combinations were checked.'),
    s('Hands-on lab: verify a FIFO corner case', 'Write a short verification plan for a depth-4 FIFO. Include filling it, attempting one extra write, draining it, attempting one extra read, and doing a read and write together. State what the scoreboard should predict after every accepted transfer.', 'The extra write while full and extra read while empty must not corrupt data or move pointers. On an accepted simultaneous read/write, compare the old head item and keep occupancy unchanged. Check ordering with a reference queue and cover the full, empty, and simultaneous-transfer cases.'),
  ],
  uvm: [
    s('UVM architecture', 'UVM separates test intent from reusable components. Components form a hierarchy and participate in phases such as build, connect, run, and report. Objects represent data such as transactions and do not live in the component hierarchy. The factory creates objects and components so tests can substitute derived implementations without editing the environment.', 'Use build_phase to create components and connect_phase to connect them. Keep time-consuming stimulus in run_phase and summarize results in report_phase.'),
    pro('Transactions and sequences'),
    pro('Agents'),
    pro('Scoreboards and checking'),
    pro('Configuration and reuse'),
    pro('Register model (RAL)'),
    pro('Hands-on lab: trace one UVM transaction'),
  ],
  synthesis: [
    s('What synthesis does', 'Synthesis elaborates RTL, simplifies logic, infers registers and memories, then maps the result to cells in a target library. It must preserve the RTL behaviour for all defined inputs. Constraints guide decisions such as cell sizing and timing optimisation. The mapped netlist is a structural description of the hardware the implementation tools will place and route.', 'Synthesis does not know your intended clock or input arrival times unless they are constrained. An unconstrained design can produce a netlist that is logically correct but misses real timing requirements.'),
    s('Standard cell libraries', 'A standard-cell library describes legal cells and their electrical and timing behaviour. Liberty data includes Boolean functions, area, pin capacitance, setup/hold requirements, and delay tables across input slew and output load. Multiple process, voltage, and temperature corners model how silicon speed changes. The mapper chooses among cells to meet the design goal.', 'A higher-drive-strength inverter has larger area and input capacitance but can drive a heavier load faster. Upsizing one cell may slow the previous stage because it increases the load seen at that stage.'),
    s('Writing SDC constraints', 'SDC describes the timing environment. Define clocks with period and waveform, set input delays for signals arriving from outside the block, and output delays for signals that must reach external endpoints. Add uncertainty for jitter and margin. Use false-path and multicycle exceptions only when functionally justified and reviewed.', 'Start with a clock such as `create_clock -period 2.0 [get_ports clk]`. A 2 ns period sets an initial 500 MHz target before uncertainty and other constraints reduce available data time.'),
    s('Reading synthesis reports', 'Check whether every intended clock and path is constrained. Review worst setup slack, total negative slack, area, and high-fanout nets. A critical path report lists launch/capture points, cell delays, net delays, and required time. Fix the largest contributors rather than optimising random RTL. Also review inferred latches and unexpected memories or black boxes.', 'If net delay dominates a path, logic rewriting alone may not help; placement, fanout, buffering, or pipelining may be needed. If cell delay dominates, reduce logic depth or improve cell choices.'),
    s('Optimisation techniques', 'Synthesis can share common expressions, balance logic, resize cells, and restructure gates. Retiming moves registers across combinational logic while preserving cycle-level behaviour under supported conditions. Resource sharing can save area but add mux delay. Clock gating reduces switching only when implemented with a safe integrated gating cell and a methodology that handles test and clock-tree requirements.', 'Compare area and timing together. An area-saving shared multiplier may create a longer muxed path; duplicating logic can sometimes improve both timing and routing congestion.'),
    s('Hands-on lab: constrain a small block', 'Write a starter SDC for a block with a `clk` input and a 5 ns target period. List the other timing information you would request before trusting the report: input arrival times, output requirements, clock uncertainty, and any justified exceptions.', 'A starting clock is `create_clock -name core_clk -period 5.0 [get_ports clk]`. That alone does not constrain every I/O path. Add input and output delays from the surrounding interface, uncertainty from the clock budget, and exceptions only when the architecture proves a path is untimed or multicycle.'),
  ],
  sta: [
    s('Timing paths', 'A register-to-register setup path begins at a launch register, passes through combinational cells and wires, and ends at a capture register. STA also checks input-to-register, register-to-output, and input-to-output paths. The report separates cell delay from net delay and shows the clock path at both endpoints.', 'Start by identifying the launch and capture clocks, the path group, and whether cell or net delay dominates. Confirm the path is real and constrained before changing RTL.'),
    pro('Setup and hold checks'),
    pro('Clocks in STA'),
    pro('Variation and corners'),
    pro('Exceptions'),
    pro('Fixing violations'),
    pro('Hands-on lab: read setup and hold slack'),
  ],
  'pd-flow': [
    s('Inputs and floorplanning', 'Physical design starts with a mapped netlist, technology LEF, cell libraries, timing constraints, and floorplan rules. Choose die/core dimensions, place macros, reserve routing channels, and create power rings or mesh. Poor macro placement or insufficient pin access can create congestion that later stages cannot repair cheaply.', 'Keep adequate space for power distribution and routing around SRAMs and hard macros. Check utilization and aspect ratio early; maximum utilization is not automatically best if it blocks routing.'),
    pro('Placement'),
    pro('Clock tree synthesis'),
    pro('Routing'),
    pro('Signoff'),
    pro('Hands-on lab: make a signoff checklist'),
  ],
  'low-power': [
    s('Where power goes', 'Dynamic power is used to charge and discharge capacitance as logic switches; a common estimate is P = αCV²f. Short-circuit power occurs briefly when both transistors in a CMOS gate conduct during a transition. Leakage flows even when a block is idle. Lower switching activity, capacitance, voltage, or frequency can reduce dynamic power, but each has functional or timing trade-offs.', 'If voltage is reduced to 80% while other factors stay constant, ideal dynamic power becomes 0.8² = 64% of its previous value. Real leakage and timing behaviour do not scale this simply.'),
    pro('Clock gating'),
    pro('Multi-voltage design'),
    pro('Power gating'),
    pro('UPF and DVFS'),
    pro('Hands-on lab: plan a safe power-down'),
  ],
  dft: [
    s('Why test', 'Manufacturing variation and defects can leave a chip that does not match its design. Test applies patterns and observes responses to screen faulty parts and estimate yield. Fault models such as stuck-at simplify physical defects into logical behaviours that ATPG tools can target. Testability depends on controlling internal values and observing internal responses.', 'A stuck-at-0 fault means a node behaves as though permanently tied low. A test must set the good circuit value to 1 and propagate the difference to an observable output.'),
    pro('Scan design'),
    pro('ATPG'),
    pro('Memory BIST'),
    pro('Boundary scan'),
    pro('Hands-on lab: reason through scan data'),
  ],
  'analog-ic': [
    s('MOSFET small-signal model', 'Around a chosen DC bias point, a small input change can be analysed with a linearised model. Transconductance gm converts a small gate-source voltage change into drain-current change; output resistance ro models finite output resistance. Intrinsic gain is approximately gm·ro, before loading and topology effects.', 'The DC operating point matters: gm and ro change with bias current, device dimensions, and process. Check that every transistor stays in its intended operating region for the full signal swing.'),
    pro('Single-stage amplifiers'),
    pro('Current mirrors and biasing'),
    pro('Differential pairs'),
    pro('Op-amp basics'),
    pro('Analog layout'),
    pro('Hands-on lab: estimate common-source gain'),
  ],
  'vlsi-interview': [
    s('CMOS fundamentals', 'Start with the NMOS and PMOS switching conditions, then explain a CMOS inverter using its pull-up and pull-down paths. Connect the transistor behaviour to the voltage transfer curve, switching threshold, noise margin, and why a static CMOS gate uses little power when its input is stable. In an interview, draw the circuit and trace both input cases instead of memorising a definition.', 'Practice: explain what happens when inverter input changes from 0 to 1. A strong answer says the PMOS turns off, the NMOS turns on, and the output discharges toward ground. Mention that both devices briefly conduct during a transition, which contributes short-circuit power.'),
    s('Digital design', 'Be ready to move from a written behaviour to a truth table, block diagram, or FSM. For sequential questions, identify the state, reset behaviour, transition conditions, and output timing. For timing fundamentals, explain setup and hold relative to the capturing edge, and describe metastability as a risk when an asynchronous signal changes near that edge.', 'Practice: outline a controller for a traffic light. Define states, reset to a safe state, name the timer or sensor that causes each transition, and say whether outputs depend on state alone (Moore) or state plus inputs (Mealy). Do not leave reset and illegal-state behaviour unspecified.'),
    s('Verilog questions', 'Explain the difference between combinational and clocked processes. Use blocking assignments for combinational calculations and non-blocking assignments for registers. An incomplete combinational assignment can infer a latch, so set defaults and cover every branch. Be prepared to write a small mux, counter, edge detector, or FSM and explain which parts are synthesizable.', 'Practice: describe why `if (enable) q = d;` in a combinational block may infer storage. When enable is 0, q has no new value, so hardware must retain its previous value. To make a mux instead, assign q on both branches or give it a default first.'),
    s('Timing and STA', 'A timing report compares data arrival with a required arrival time. Setup asks whether data is ready before the next capture edge; hold asks whether new data arrives late enough after the same edge. Read the path startpoint, endpoint, clock relationship, cell delay, net delay, and slack before proposing a fix. Exceptions should reflect a real protocol, not hide a failing path.', 'Practice: suggest separate fixes for setup and hold. Setup can improve by reducing logic depth, improving drive, lowering fanout, shortening routing, or pipelining. Hold usually needs data-path delay or a clock-tree correction; slowing the clock does not fix a same-edge hold check.'),
    s('Projects and resume', 'Present each project in a clear sequence: problem and requirements, architecture, your specific contribution, verification approach, and measured result. Be ready to draw the block diagram and explain one trade-off or bug you solved. State tools and results accurately, including what you personally implemented; an interviewer may ask you to reproduce a design choice on a whiteboard.', 'Practice: prepare a two-minute explanation for one project. Include one concrete result (such as tested operations, clock target, or coverage goal), one difficult corner case, and how your testbench checked it. If you have not measured a metric, describe the method you would use rather than inventing a number.'),
    s('Hands-on lab: explain a CDC synchronizer', 'In 45 seconds, explain why a single asynchronous control bit can make a destination flip-flop metastable, and how a two-flop synchronizer reduces the chance of that value reaching the rest of the design.', 'The first destination flop may sample close to a transition and become metastable. The second flop samples one destination clock later, giving the first extra time to resolve. This reduces the probability of propagation but does not remove metastability; pulses and multi-bit buses need suitable transfer protocols.'),
  ],
  'rtl-practice': [
    s('Counters and dividers', 'For a counter, first choose its width and range, then define reset, enable, and wrap behaviour. A divide-by-2^N clock can use a counter bit, but irregular ratios and generated clocks need careful duty-cycle and timing treatment. In most synchronous RTL, prefer a clock enable over creating an unconstrained internal clock.', 'Exercise: write a 4-bit up-counter with synchronous reset and enable. Check reset priority, hold when enable is low, and wrap from 15 to 0. Self-check: the next value is 0 on reset, `count + 1` when enabled, and the current count otherwise.'),
    s('Shift registers and detectors', 'A shift register moves data by one bit on each active clock edge and can support serial interfaces, delay lines, or pattern detection. For a sequence detector, track the longest suffix of the bits seen so far that is also a prefix of the target pattern. That rule naturally handles overlapping matches. An edge detector stores the previous sample and compares it with the current input.', 'Exercise: detect the overlapping bit pattern 1011. After a match, retain the suffix `1` as a possible start of the next match. Self-check: keep states for the matched prefixes 1, 10, and 101, plus the initial state; on the final 1, assert a one-cycle pulse.'),
    s('FSM problems', 'Turn each requirement into named states and transitions before writing code. Separate the state register, next-state logic, and outputs when that makes the design easier to review. Give the state a reset value, assign combinational defaults, and define recovery from an illegal encoding. Check whether outputs should change immediately with an input or only after entering a state.', 'Exercise: design a vending controller for a 10-unit item accepting 5-unit coins. Decide whether to return change, what happens on reset, and how to handle a coin while dispensing. Self-check: write down those assumptions first; then cover idle, partial payment, vend, and any change-return state with explicit transitions.'),
    s('FIFOs and buffers', 'A synchronous FIFO uses memory plus read and write pointers. Track occupancy or compare the next pointer to determine full and empty; for non-power-of-two depths, pointer wrap needs explicit handling. Define what simultaneous accepted read and write do, and whether data output is registered or combinational. Never advance a pointer for a rejected operation.', 'Exercise: sketch a depth-4 FIFO and list expected flags after reset, three writes, a fourth write, one read, then simultaneous read/write. Self-check: full and empty must never both be true for a nonzero-depth FIFO; accepted writes increase occupancy, accepted reads decrease it, and a simultaneous accepted pair keeps occupancy unchanged.'),
    s('Arbiters', 'An arbiter accepts requests from multiple clients and grants access to at most one at a time. Fixed priority is simple but can starve a low-priority requester. Round-robin arbitration rotates priority after a successful grant. If the resource can stall, distinguish a proposed grant from an accepted transfer so priority advances only when the transaction actually completes.', 'Exercise: design a 4-requester round-robin arbiter with one-hot grants. Check no request means no grant, a grant always corresponds to an active request, and priority advances after acceptance. Self-check: if request 0 and request 2 stay high, repeated accepted transfers should alternate between them rather than starving request 2.'),
    s('Hands-on lab: debug before you optimize', 'Take any RTL exercise and make a short debug checklist before changing the code: define reset expectations, write down input/output timing, choose boundary cases, and inspect the first failing waveform edge by edge.', 'First reproduce the failure with a small deterministic test. Compare expected and observed values at the sampling edge, then trace the earliest divergence backward to its source. Fix the behaviour, rerun the original case, and add that case to the regression. Optimize only after correctness is restored.'),
  ],
}

// ---------- Interview prep, Projects and Internships: steps (keyed by item id from catalog.data.js) ----------
export const STEPS = {
  // Question banks: answers are hidden until the learner reveals them
  'i-cmos': [
    s('Why is the PMOS in an inverter usually wider than the NMOS?', 'Think about carrier mobility.', 'Holes have roughly 2 to 3 times lower mobility than electrons, so a PMOS of the same size is weaker. Making it wider evens out the rise and fall times and centres the switching threshold near VDD/2.'),
    s('What sets the switching threshold (VM) of a CMOS inverter?', 'Consider the PMOS/NMOS strength ratio.', 'VM is where both transistors are saturated and carry equal current. It depends on the ratio of PMOS to NMOS strength (W/L times mobility) and the threshold voltages. A stronger PMOS pushes VM up, a stronger NMOS pulls it down.'),
    s('Why is static CMOS power consumption low?', 'What happens when the inputs are not changing?', 'In a steady state one network is off, so there is no direct path from VDD to ground. Only leakage flows. Most power is dynamic, spent charging and discharging load capacitance (P = a·C·V²·f).'),
    s('Why are NAND gates usually preferred over NOR gates in CMOS?', 'Look at where the series transistors are.', 'A NAND puts NMOS in series and PMOS in parallel. A NOR puts the slower PMOS in series, which needs much wider devices to match speed. NAND gates are therefore smaller and faster for the same drive.'),
    s('What is the body effect?', 'Source-to-body voltage.', 'When the source is above the body potential (VSB > 0), the threshold voltage rises. It matters in stacked transistors, where upper devices see a raised source and switch more slowly.'),
  ],
  'i-digital': [
    s('Define setup time and hold time.', 'Relative to the active clock edge.', 'Setup time is how long the data must be stable before the clock edge; hold time is how long it must stay stable after it. Violating either can make the flip-flop capture the wrong value or go metastable.'),
    s('What is metastability and how do you reduce its risk?', 'Asynchronous inputs.', 'If the input changes inside the setup/hold window, the flop output can hang between 0 and 1 for an unbounded time. Use a two- (or three-) flop synchroniser so the signal gets a full clock period to resolve, which raises MTBF exponentially.'),
    s('Moore versus Mealy machine: what is the difference?', 'Where do outputs come from?', 'Moore outputs depend only on the current state, so they are glitch-free and change one cycle later. Mealy outputs depend on state and inputs, react in the same cycle and often need fewer states.'),
    s('How do you design a divide-by-3 clock with 50% duty cycle?', 'Use both clock edges.', 'Build a mod-3 counter on the rising edge, create a signal that is high for one count on the rising edge and one copy shifted by half a cycle on the falling edge, then OR them. The result is high for 1.5 of 3 input periods.'),
    s('How would you pass a multi-bit counter value between clock domains?', 'Why not synchronise each bit?', 'Bits can be sampled at different moments, giving an invalid value. Convert the counter to Gray code (only one bit changes per step) and synchronise that, or use a handshake or async FIFO.'),
  ],
  'i-rtl': [
    s('Blocking (=) versus non-blocking (<=): when do you use each?', 'Think about the order of evaluation.', 'Use non-blocking in clocked always blocks so every flop samples the old values at the same time. Use blocking in combinational always @(*) blocks. Mixing them in one block causes simulation/synthesis mismatches.'),
    s('How does an unintended latch get inferred?', 'Incomplete assignment.', 'In a combinational block, if some path through if/case does not assign an output, the tool must remember its old value, which is a latch. Assign defaults at the top of the block or cover every branch.'),
    s('What is the difference between == and ===?', 'X and Z values.', '== returns X if either operand has X or Z bits. === compares X and Z literally and always returns 0 or 1. === is for testbenches; it is not synthesizable.'),
    s('Why should a reset be synchronous or asynchronous?', 'Trade-offs.', 'Asynchronous reset works without a clock and resets immediately but needs synchronised de-assertion. Synchronous reset is timed like data and is glitch-safe but needs a running clock. Many designs use async assert, sync de-assert.'),
    s('Write the Verilog for a rising-edge detector.', 'Keep the previous value.', 'Register the signal: always @(posedge clk) d <= sig; then assign rise = sig & ~d; The output is high for one cycle after sig goes from 0 to 1.'),
  ],
  'i-sta': [
    s('Write the setup slack equation.', 'Required minus arrival.', 'Setup slack = (clock period + capture clock latency - setup time - uncertainty) - (launch clock latency + clock-to-Q + data path delay). Negative slack means the path is too slow.'),
    s('Does clock skew help or hurt setup and hold?', 'Positive skew = capture clock later.', 'Positive skew gives the data more time, helping setup but hurting hold. Negative skew does the opposite. This is why hold must be checked after clock tree synthesis.'),
    s('Why does hold not depend on the clock frequency?', 'Same edge.', 'Hold compares launch and capture on the same clock edge, so the period cancels out. Fixing hold by slowing the clock does nothing; you add delay to the data path instead.'),
    s('What is a false path versus a multicycle path?', 'Exceptions.', 'A false path is one that can never be exercised functionally, so it is not timed. A multicycle path is real but the design allows several cycles for the data to arrive, so the setup check moves out by N cycles (and hold usually by N-1).'),
    s('How do you fix a setup violation?', 'Make the data faster or the clock later.', 'Upsize cells, insert buffers on long wires, restructure logic, use lower-Vt cells, pipeline the path, or use useful skew to delay the capture clock.'),
  ],
  'i-dv': [
    s('What is constrained-random verification?', 'Versus directed tests.', 'Inputs are randomised within legal constraints so many scenarios get exercised automatically. It finds corner cases nobody thought of. Coverage tells you what has actually been hit.'),
    s('Code coverage versus functional coverage?', 'What does each measure?', 'Code coverage (line, branch, toggle, FSM) is collected automatically and shows which RTL was exercised. Functional coverage is written by the engineer from the spec and shows which features and scenarios were tested.'),
    s('What are UVM phases and why do they exist?', 'Ordering.', 'Phases (build, connect, end_of_elaboration, run, extract, check, report) give every component the same lifecycle, so the environment is built top-down, connected, run and checked in a fixed order.'),
    s('What does the UVM factory let you do?', 'Overrides.', 'It creates objects by type name, so a test can replace a component or transaction with a derived class (type or instance override) without editing the environment code.'),
    s('Write an SVA property: req must be followed by ack within 1 to 3 cycles.', 'Implication and delay range.', 'property p; @(posedge clk) disable iff (rst) req |-> ##[1:3] ack; endproperty  assert property (p);'),
  ],
  'i-pd': [
    s('What are the main steps of the physical design flow?', 'From netlist to GDS.', 'Floorplanning and power planning, placement, clock tree synthesis, routing, then signoff: extraction, STA, physical verification (DRC/LVS) and IR/EM checks.'),
    s('What is the goal of clock tree synthesis?', 'Skew and latency.', 'Distribute the clock to every sink with minimum skew and acceptable latency and transition, while keeping power and area low.'),
    s('What is the antenna effect and how is it fixed?', 'Charge during fabrication.', 'Long metal connected to a gate collects charge during etching and can damage the gate oxide. Fix it with metal jumpers to a higher layer or by adding antenna diodes.'),
    s('What does scan insertion do?', 'Controllability and observability.', 'It replaces flip-flops with scan flops and links them into chains, so test patterns can be shifted in, captured in one functional cycle and shifted out.'),
    s('What is the difference between DRC and LVS?', 'Rules versus connectivity.', 'DRC checks the layout against the foundry\'s geometric rules (widths, spacings). LVS checks that the layout\'s devices and connections match the schematic or netlist.'),
  ],

  // Coding practice: each step is a problem to solve (try them in the Verilog Playground)
  'i-code': [
    s('Mod-10 counter with synchronous reset', 'Count 0 to 9 and wrap. Add an enable input.'),
    s('Sequence detector for 1011 (overlapping)', 'Moore FSM; output high for one cycle when the pattern completes.'),
    s('Synchronous FIFO, depth 8', 'Write, read, full and empty flags. Handle simultaneous read and write.'),
    s('Round-robin arbiter for 4 requesters', 'Grant one request per cycle and rotate priority after each grant.'),
    s('Clock divider by 3 with 50% duty cycle', 'Use both edges of the input clock.'),
  ],
  'i-puzzles': [
    s('Build a 2:1 mux using only NAND gates', 'How many gates do you need at minimum?'),
    s('Make an XOR from a 2:1 mux', 'Use one input as the select line.'),
    s('Detect whether a number is divisible by 3', 'Serial input, MSB first: an FSM with three states (remainders 0, 1, 2).'),
    s('Count the 1s in an 8-bit word', 'Combinational adder tree; compare with a sequential version.'),
    s('Swap two registers without a temporary', 'Hint: XOR. Then do it with non-blocking assignments.'),
  ],

  // Mock rounds
  'i-mock-rtl': [
    s('Read the problem (5 min)', 'Design a parameterised FIFO. Ask clarifying questions about depth, width and flags.'),
    s('Draw the block diagram (10 min)', 'Memory, read and write pointers, and full/empty logic.'),
    s('Write the RTL (30 min)', 'Synthesizable Verilog, no latches, clear reset behaviour.'),
    s('Walk through your code (15 min)', 'Explain corner cases: simultaneous read/write, full and empty at the same time.'),
  ],
  'i-mock-dv': [
    s('Understand the DUT (5 min)', 'A simple ALU with a valid/ready interface.'),
    s('Write a verification plan (15 min)', 'List features, corner cases and coverage goals.'),
    s('Build a testbench (30 min)', 'Driver, monitor and a scoreboard with a reference model.'),
    s('Discuss coverage (10 min)', 'What would you add to reach full functional coverage?'),
  ],
  'i-mock-fund': [
    s('CMOS warm-up (10 min)', 'Inverter VTC, sizing and power.'),
    s('Digital design (15 min)', 'Design an FSM from a word problem and minimise its logic.'),
    s('Timing (15 min)', 'Calculate setup and hold slack for a given path.'),
    s('Wrap-up (5 min)', 'Questions for the interviewer and feedback.'),
  ],

  // Projects: milestones
  'p-alu': [
    s('Write the spec', 'List the operations (ADD, SUB, AND, OR, XOR, shifts, compare) and the flags (zero, carry, overflow, negative).'),
    s('Design the datapath', 'Opcode decoding and one combinational block per operation.'),
    s('Write the RTL', 'A single synthesizable module with a case statement on the opcode.'),
    s('Build a self-checking testbench', 'Compare against a reference model in the testbench; include random tests.'),
    s('Write it up', 'A short README with the spec, waveforms and test results.'),
  ],
  'p-traffic': [
    s('Draw the state diagram', 'Green, yellow, red for two roads, plus a pedestrian request.'),
    s('Choose timings', 'A counter decides how long each state lasts.'),
    s('Write the FSM in Verilog', 'Separate next-state logic, state register and output logic.'),
    s('Test every transition', 'A testbench that checks each state and the pedestrian request.'),
  ],
  'p-uart': [
    s('Study the UART frame', 'Start bit, 8 data bits, optional parity, stop bit.'),
    s('Baud-rate generator', 'Divide the system clock to get the baud tick and 16x oversampling tick.'),
    s('Transmitter', 'Shift register and FSM that sends one frame.'),
    s('Receiver', 'Detect the start bit, sample mid-bit and check the stop bit.'),
    s('Loopback test', 'Connect TX to RX in a testbench and send random bytes.'),
  ],
  'p-fifo': [
    s('Design the FIFO', 'Memory array, read/write pointers, full and empty flags.'),
    s('Write the RTL', 'Parameterised width and depth.'),
    s('Build a class-based testbench', 'Random reads and writes with a queue-based scoreboard.'),
    s('Add assertions', 'Never write when full, never read when empty, flags never both set.'),
    s('Measure coverage', 'Cover full, empty, almost-full and simultaneous read/write.'),
  ],
  'p-i2c': [
    s('Learn the protocol', 'Start/stop conditions, addressing, ACK/NACK, open-drain lines.'),
    s('Clock generation', 'Generate SCL from the system clock (100 kHz standard mode).'),
    s('Master FSM', 'Write and read transactions, byte by byte.'),
    s('Slave model', 'A simple memory slave in the testbench.'),
    s('Test reads and writes', 'Check data, ACKs and a NACK from a wrong address.'),
  ],
  'p-arb': [
    s('Fixed-priority arbiter', 'Start simple: the lowest index always wins.'),
    s('Round-robin version', 'Rotate a priority pointer after each grant.'),
    s('Assertions', 'Grant is one-hot, only to a requester, and no requester starves.'),
    s('Random testbench', 'Random request patterns and fairness checks.'),
  ],
  'p-fir': [
    s('Model in Python or MATLAB', 'Pick coefficients and get golden outputs.'),
    s('Fixed-point format', 'Choose bit widths and check the quantisation error.'),
    s('Direct-form RTL', 'Shift register, multipliers and an adder tree.'),
    s('Pipeline it', 'Add registers to meet a target clock frequency.'),
    s('Verify against the model', 'Compare RTL outputs with the golden data file.'),
  ],
  'p-risc': [
    s('Single-cycle RV32I', 'Get every instruction working without a pipeline first.'),
    s('Split into five stages', 'IF, ID, EX, MEM, WB with pipeline registers.'),
    s('Forwarding', 'Forward results from EX/MEM and MEM/WB to avoid stalls.'),
    s('Hazards and stalls', 'Load-use stalls and branch flushing.'),
    s('Run programs', 'Assemble small programs and check register results.'),
    s('Write it up', 'Diagram, hazard handling and performance (CPI) results.'),
  ],
  'p-axi': [
    s('Learn AXI-lite', 'Five channels, valid/ready handshakes and responses.'),
    s('Design the slave', 'A small register file with read and write channels.'),
    s('UVM agent', 'Driver, monitor and sequencer for AXI-lite.'),
    s('Scoreboard and register model', 'Predict register values and compare.'),
    s('Coverage closure', 'Cover back-to-back transfers, wait states and error responses.'),
  ],

  // Internships: a readiness checklist for each track
  'n-rtl': [
    s('Finish "Verilog HDL from Zero"', 'Comfortable writing synthesizable Verilog.'),
    s('Build two RTL projects', 'For example the ALU and the UART.'),
    s('Know CDC and FIFOs', 'From "Advanced RTL Design".'),
    s('Practise RTL interview problems', 'At least 20 problems from RTL Coding Practice.'),
    s('Prepare your resume', 'One page, with links to your project write-ups.'),
  ],
  'n-digital': [
    s('Strong digital fundamentals', 'FSMs, timing and logic minimisation.'),
    s('Read and clean up RTL', 'Understand lint warnings and fix them.'),
    s('Basic timing analysis', 'Setup, hold and critical paths.'),
    s('One complete project', 'Spec, RTL, testbench and write-up.'),
  ],
  'n-dv': [
    s('Finish "SystemVerilog for Verification"', 'Classes, constraints, assertions and coverage.'),
    s('Build the FIFO verification project', 'Class-based testbench with a scoreboard.'),
    s('Learn UVM basics', 'Components, sequences and phases.'),
    s('Practise verification interview questions', 'The Verification and UVM question bank.'),
  ],
  'n-uvm': [
    s('Finish the UVM Masterclass', 'Agents, sequences, scoreboards and the factory.'),
    s('Build the AXI-lite UVM project', 'A complete, reusable environment.'),
    s('Write a verification plan', 'Map features to tests and coverage.'),
    s('Mock round: Verification', 'Practise explaining your testbench.'),
  ],
  'n-pd': [
    s('Finish the Physical Design Flow course', 'Floorplan to signoff.'),
    s('Learn STA', 'You will read timing reports every day.'),
    s('Run an open-source flow', 'Take a small design through OpenROAD/OpenLane.'),
    s('Practise DFT and PD questions', 'From the interview question bank.'),
  ],
  'n-sta': [
    s('Finish the Static Timing Analysis course', 'Setup, hold, clocks and exceptions.'),
    s('Write SDC constraints', 'From "Logic Synthesis and Constraints".'),
    s('Fix timing on a real design', 'Pipeline the FIR filter project to meet a target clock.'),
    s('Practise STA interview questions', 'The STA question bank.'),
  ],
  'n-dft': [
    s('Finish "DFT and Scan Design"', 'Scan, ATPG and BIST.'),
    s('Understand fault models', 'Stuck-at, transition and bridging faults.'),
    s('Know basic STA', 'Scan shift and capture have their own timing.'),
    s('Practise DFT interview questions', 'From the DFT and Physical Design question bank.'),
  ],
}

// Courses and projects to suggest on each internship track page
export const RELATED = {
  'n-rtl': { courses: ['verilog-zero', 'advanced-rtl'], projects: ['p-alu', 'p-uart'] },
  'n-digital': { courses: ['digital-for-vlsi', 'advanced-rtl'], projects: ['p-traffic', 'p-arb'] },
  'n-dv': { courses: ['sv-verification', 'uvm'], projects: ['p-fifo'] },
  'n-uvm': { courses: ['uvm', 'sv-verification'], projects: ['p-axi'] },
  'n-pd': { courses: ['pd-flow', 'sta'], projects: [] },
  'n-sta': { courses: ['sta', 'synthesis'], projects: ['p-fir'] },
  'n-dft': { courses: ['dft', 'sta'], projects: [] },
}
