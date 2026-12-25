// One-page cheat sheets. A block is { h: heading, rows: [[left, right]] }, { h, code } or { h, list }.
export const SHEETS = [
  { id: 'verilog', title: 'Verilog', about: 'Syntax and the patterns that synthesize.', course: 'verilog-zero', blocks: [
    { h: 'Module', code: `module counter #(parameter W = 8) (
    input              clk, rst_n, en,
    output reg [W-1:0] q
);
    always @(posedge clk or negedge rst_n)
        if (!rst_n)  q <= 0;
        else if (en) q <= q + 1'b1;
endmodule

counter #(.W(4)) u0 (.clk(clk), .rst_n(rst_n),
                     .en(en), .q(count));` },
    { h: 'Numbers', rows: [["8'hFF", '8 bits, hexadecimal'], ["4'b10_10", '_ is only for reading'], ["8'sd5", 'signed decimal'], ["'0  '1", 'all zeros / all ones (SystemVerilog)'], ['12', 'signed, at least 32 bits']] },
    { h: 'Operators', rows: [['&  |  ^  ~', 'bit by bit'], ['&&  ||  !', 'true or false'], ['&a  |a  ^a', 'reduction: AND, OR, parity of all bits'], ['{a, b}', 'join'], ['{4{a}}', 'repeat'], ['a[i +: 8]', '8 bits upwards from i'], ['>>  >>>', 'logical / arithmetic shift right'], ['==  ===', '=== also compares x and z']] },
    { h: 'Combinational block', code: `always @(*) begin
    y = 0;             // default: no latch
    case (sel)
        2'd0: y = a;
        2'd1: y = b;
        default: y = c;
    endcase
end` },
    { h: 'Golden rules', list: ['Use <= in clocked blocks, = in combinational blocks. Never both for one signal.', 'Give every output a value on every path, or you get a latch.', 'Drive a signal from one always block only.', 'Declare a signal signed if it can be negative. One unsigned operand makes the whole comparison unsigned.', 'The sum of two 8-bit numbers needs 9 bits.'] },
    { h: 'Two-block FSM', code: `localparam IDLE = 2'd0, RUN = 2'd1, DONE = 2'd2;
reg [1:0] state, next;

always @(posedge clk or negedge rst_n)
    if (!rst_n) state <= IDLE;
    else        state <= next;

always @(*) begin
    next = state;
    case (state)
        IDLE: if (start) next = RUN;
        RUN:  if (last)  next = DONE;
        DONE:            next = IDLE;
        default:         next = IDLE;
    endcase
end` },
    { h: 'Memory', code: `reg [7:0] mem [0:255];
always @(posedge clk) begin
    if (we) mem[addr] <= din;
    dout <= mem[addr];      // read is one clock later
end` },
    { h: 'Testbench', code: `\`timescale 1ns/1ps
module tb;
    reg clk = 0;
    always #5 clk = ~clk;          // 100 MHz
    initial begin
        $dumpfile("dump.vcd");
        $dumpvars(0, tb);
        repeat (10) @(posedge clk);
        if (q !== 8'd10) $display("FAILED");
        $finish;
    end
endmodule` },
    { h: 'Does not synthesize', list: ['Delays such as #10', 'initial blocks in ASIC flows (FPGAs accept them for start values)', '$display, $random and other $ tasks', 'fork and join, wait, force'] },
  ] },
  { id: 'systemverilog', title: 'SystemVerilog', about: 'Design types, randomisation, assertions and coverage.', course: 'sv-verification', blocks: [
    { h: 'For design', rows: [['logic', 'replaces reg and wire when there is one driver'], ['always_comb', 'combinational, warns about latches'], ['always_ff', 'flip-flops only'], ['always_latch', 'a latch on purpose'], ['unique case', 'reports overlap and missing cases']] },
    { h: 'Types', code: `typedef enum logic [1:0] {IDLE, RUN, DONE} state_t;
typedef struct packed {
    logic        valid;
    logic [31:0] data;
} beat_t;

int  dyn[];              // dyn = new[8];
int  q[$];               // push_back, pop_front
int  hits[string];       // associative array` },
    { h: 'Interface', code: `interface bus_if (input logic clk);
    logic valid, ready;
    logic [7:0] data;
    clocking cb @(posedge clk);
        output valid, data;
        input  ready;
    endclocking
    modport tb (clocking cb);
endinterface` },
    { h: 'Class and constraints', code: `class packet;
    rand bit [7:0] len;
    rand bit [3:0] kind;
    constraint c_len  { len inside {[1:64]}; }
    constraint c_kind { kind dist {0 := 8, [1:3] := 1}; }
    constraint c_mix  { kind == 3 -> len > 32; }
endclass

packet p = new();
if (!p.randomize() with { len < 10; })
    $error("randomize failed");` },
    { h: 'Assertions', code: `property p_ack;
    @(posedge clk) disable iff (!rst_n)
    req |-> ##[1:4] ack;
endproperty
a_ack: assert property (p_ack);
c_ack: cover  property (p_ack);` },
    { h: 'Assertion operators', rows: [['|->', 'then, starting in the same clock'], ['|=>', 'then, starting one clock later'], ['##2', 'two clocks later'], ['[*3]', 'three clocks in a row'], ['$rose(a)', 'a went from 0 to 1'], ['$stable(a)', 'a did not change'], ['$past(a, 2)', 'a, two clocks ago'], ['$onehot(g)', 'exactly one bit is 1'], ['throughout', 'holds during a whole sequence']] },
    { h: 'Coverage', code: `covergroup cg @(posedge clk);
    cp_len:  coverpoint len {
        bins small = {[1:15]};
        bins big   = {[16:64]};
        illegal_bins zero = {0};
    }
    cp_kind: coverpoint kind;
    cx:      cross cp_len, cp_kind;
endgroup` },
    { h: 'Threads', rows: [['join', 'wait for all'], ['join_any', 'wait for the first'], ['join_none', 'do not wait'], ['mailbox', 'passes objects between threads'], ['semaphore', 'counts keys for a shared resource'], ['event', '-> to trigger, @ to wait']] },
  ] },
  { id: 'uvm', title: 'UVM', about: 'Structure, phases and the macros you type every day.', course: 'uvm', blocks: [
    { h: 'Who does what', rows: [['sequence_item', 'one transaction'], ['sequence', 'creates items'], ['sequencer', 'hands items to the driver'], ['driver', 'turns items into pin activity'], ['monitor', 'watches pins, writes items out'], ['agent', 'sequencer + driver + monitor'], ['scoreboard', 'compares with what is expected'], ['env', 'agents + scoreboard'], ['test', 'configures the env, starts sequences']] },
    { h: 'Item', code: `class item extends uvm_sequence_item;
    rand bit [7:0] addr, data;
    rand bit       write;
    \`uvm_object_utils(item)
    function new(string name = "item");
        super.new(name);
    endfunction
endclass` },
    { h: 'Sequence', code: `task body();
    repeat (20) begin
        req = item::type_id::create("req");
        start_item(req);
        if (!req.randomize()) \`uvm_error("SEQ", "randomize")
        finish_item(req);
    end
endtask` },
    { h: 'Driver', code: `task run_phase(uvm_phase phase);
    forever begin
        seq_item_port.get_next_item(req);
        drive(req);
        seq_item_port.item_done();
    end
endtask` },
    { h: 'Phases, in order', rows: [['build', 'create children, top down'], ['connect', 'connect ports, bottom up'], ['end_of_elaboration', 'last look at the structure'], ['start_of_simulation', 'print the setup'], ['run', 'the only one that takes time'], ['extract, check', 'collect and compare'], ['report, final', 'summary, close files']] },
    { h: 'Config and factory', code: `// top module
uvm_config_db#(virtual bus_if)::set(null, "*", "vif", vif);
// component, build_phase
if (!uvm_config_db#(virtual bus_if)::get(this, "", "vif", vif))
    \`uvm_fatal("CFG", "no interface")
// test: use bad_item wherever item is created
item::type_id::set_type_override(bad_item::get_type());` },
    { h: 'Monitor to scoreboard', code: `uvm_analysis_port #(item) ap;          // monitor
ap.write(tr);
uvm_analysis_imp #(item, sb) imp;      // scoreboard
function void write(item t); ... endfunction
agt.mon.ap.connect(scb.imp);           // env, connect_phase` },
    { h: 'End of test', code: `task run_phase(uvm_phase phase);
    phase.raise_objection(this);
    seq.start(env.agt.sqr);
    phase.drop_objection(this);
endtask` },
    { h: 'Common mistakes', list: ['No objection raised: the test ends at time 0.', 'item_done() is missing: the sequence hangs after the first item.', 'new() instead of type_id::create(): factory overrides do nothing.', 'The interface is set after run_test(): get() fails.'] },
  ] },
  { id: 'timing', title: 'Timing and SDC', about: 'The two checks, how to fix them, and the constraints.', course: 'sta', blocks: [
    { h: 'The two checks', rows: [['Setup', 'Tcq + Tlogic(max) + Tsetup ≤ Tclk + Tskew'], ['Hold', 'Tcq + Tlogic(min) ≥ Thold + Tskew'], ['Tskew', 'capture clock arrival minus launch clock arrival'], ['Slack', 'required minus arrival (setup), arrival minus required (hold)'], ['fmax', '1 / (Tcq + Tlogic(max) + Tsetup - Tskew)']] },
    { h: 'Worked example', list: ['Tclk 5 ns, Tcq 0.5, logic 0.1 to 3.2, setup 0.3, hold 0.2, no skew', 'Setup slack = 5 - (0.5 + 3.2 + 0.3) = 1.0 ns, passes', 'Hold slack = 0.5 + 0.1 - 0.2 = 0.4 ns, passes', 'fmax = 1 / 4.0 ns = 250 MHz'] },
    { h: 'Fix a setup violation', list: ['Less logic between flip-flops: pipeline, retime, restructure', 'Stronger or lower-Vt cells on the critical path', 'Shorter wires: better placement, buffers on long nets', 'Useful skew: let the capture clock arrive later', 'A slower clock, as the last way out'] },
    { h: 'Fix a hold violation', list: ['Add delay cells or buffers on the short path', 'Use slower cells there, such as high-Vt', 'Reduce the skew', 'A slower clock does not help. A chip with a hold violation is broken at any frequency.'] },
    { h: 'Clocks', code: `create_clock -name clk -period 5 [get_ports clk]
create_generated_clock -name clk_div2 -divide_by 2 \\
    -source [get_ports clk] [get_pins div_reg/Q]
set_clock_uncertainty -setup 0.15 [get_clocks clk]
set_clock_uncertainty -hold  0.05 [get_clocks clk]
set_clock_latency 0.8 [get_clocks clk]` },
    { h: 'Inputs and outputs', code: `set_input_delay  -max 1.5 -clock clk [get_ports din*]
set_input_delay  -min 0.3 -clock clk [get_ports din*]
set_output_delay -max 1.2 -clock clk [get_ports dout*]
set_load 0.05 [get_ports dout*]` },
    { h: 'Exceptions', code: `set_false_path -from [get_ports test_mode]
set_clock_groups -asynchronous \\
    -group [get_clocks clk_a] -group [get_clocks clk_b]
# result is used every second clock
set_multicycle_path 2 -setup -from [get_pins a_reg*/CK]
set_multicycle_path 1 -hold  -from [get_pins a_reg*/CK]` },
    { h: 'Words in a report', rows: [['WNS', 'worst negative slack: the single worst path'], ['TNS', 'total negative slack: all failing endpoints added up'], ['Startpoint', 'clock pin of a flip-flop, or an input port'], ['Endpoint', 'data pin of a flip-flop, or an output port'], ['OCV', 'on-chip variation: cells on one die differ'], ['CRPR', 'removes pessimism on the shared clock path']] },
    { h: 'Crossing clock domains', rows: [['1 bit', 'two flip-flops in the receiving clock'], ['Pulse', 'toggle, synchronise, detect the edge'], ['Counter', 'Gray code, then two flip-flops'], ['Data bus', 'handshake, or an asynchronous FIFO']] },
  ] },
  { id: 'cmos', title: 'CMOS and digital logic', about: 'The formulas and facts interviews start with.', course: 'cmos-basics', blocks: [
    { h: 'MOSFET regions (NMOS)', rows: [['Off', 'Vgs < Vt'], ['Linear', 'Vds < Vgs - Vt'], ['Saturation', 'Vds ≥ Vgs - Vt'], ['I linear', 'k [(Vgs - Vt) Vds - Vds²/2]'], ['I saturation', '(k/2) (Vgs - Vt)² (1 + λ Vds)'], ['k', 'μ Cox W/L']] },
    { h: 'Vt goes up when', list: ['the source sits above the body (body effect)', 'the oxide is thicker', 'the channel doping is higher', 'the chip gets colder'] },
    { h: 'Power', rows: [['Switching', 'α C VDD² f'], ['Short circuit', 'both networks conduct during an edge'], ['Leakage', 'VDD × Ileak, grows quickly with temperature and low Vt'], ['Energy per 0 to 1', 'C VDD² from the supply, half is stored']] },
    { h: 'Delay', rows: [['RC step', '0.69 R C'], ['Elmore', 'sum of each C × the resistance shared with the path'], ['Gate', 'd = g h + p (logical effort × fanout + parasitic)'], ['Best stage effort', 'about 4 (FO4)'], ['Wire', 'grows with length²; repeaters make it linear']] },
    { h: 'Logical effort', rows: [['Inverter', '1'], ['NAND2 / NAND3', '4/3 / 5/3'], ['NOR2 / NOR3', '5/3 / 7/3'], ['Why NAND', 'NOR has slow PMOS in series']] },
    { h: 'Boolean algebra', rows: [['De Morgan', "(AB)' = A' + B'    (A + B)' = A'B'"], ['Absorption', "A + AB = A    A + A'B = A + B"], ['Consensus', "AB + A'C + BC = AB + A'C"], ['XOR', "A ⊕ B = A'B + AB'"], ['Any function', 'only NAND, or only NOR, is enough']] },
    { h: 'Flip-flops', rows: [['D', 'Q⁺ = D'], ['T', 'Q⁺ = T ⊕ Q'], ['JK', "Q⁺ = JQ' + K'Q"], ['Latch', 'follows D while enabled'], ['Flip-flop', 'takes D at the edge']] },
    { h: 'Numbers', rows: [['n bits, unsigned', '0 to 2ⁿ - 1'], ["n bits, two's complement", '-2ⁿ⁻¹ to 2ⁿ⁻¹ - 1'], ['Negate', 'invert and add 1'], ['Overflow', 'equal signs in, other sign out'], ['Binary to Gray', 'g = b ^ (b >> 1)'], ['Power of two?', 'x != 0 and (x & (x - 1)) == 0']] },
    { h: 'Counters', rows: [['Ring, n flip-flops', 'n states'], ['Johnson, n flip-flops', '2n states'], ['Binary, n flip-flops', '2ⁿ states'], ['LFSR, n flip-flops', 'up to 2ⁿ - 1 states'], ['Mod-N', '⌈log₂ N⌉ flip-flops']] },
    { h: 'SRAM and friends', rows: [['SRAM', '6 transistors, no refresh'], ['DRAM', '1 transistor + 1 capacitor, needs refresh'], ['Latch-up', 'parasitic PNP and NPN; avoid with well taps and guard rings'], ['Antenna', 'long metal charges a gate; fix with jumpers or a diode']] },
  ] },
  { id: 'linux', title: 'Linux, Vim and Tcl', about: 'What you use all day on a chip project.', blocks: [
    { h: 'Files', rows: [['ls -lrt', 'newest file at the bottom'], ['cp -r a b', 'copy a folder'], ['find . -name "*.v"', 'all Verilog files below here'], ['du -sh *', 'size of each folder'], ['tar -xzf a.tar.gz', 'unpack'], ['chmod +x run.sh', 'make it executable'], ['ln -s /big/disk work', 'link to another place']] },
    { h: 'Search and logs', rows: [['grep -rn "fifo" rtl/', 'with file name and line'], ['grep -i error run.log', 'any upper or lower case'], ['grep -c PASS run.log', 'count matching lines'], ['grep -v Info run.log', 'lines without it'], ['less run.log', '/ search, n next, G end, q quit'], ['tail -f run.log', 'follow while it grows'], ['zgrep Warn run.log.gz', 'search in a packed file']] },
    { h: 'Text tools', code: `awk '{print $2}' rep.txt           # second column
awk '$3 < 0' slack.rpt             # rows with negative slack
sed -i 's/old/new/g' top.v         # replace in the file
sort -k3 -n slack.rpt | head       # smallest first
sort names | uniq -c               # count repeats
diff -u a.v b.v                    # what changed` },
    { h: 'Jobs', rows: [['run.sh > log 2>&1 &', 'in the background, all output to log'], ['nohup … &', 'keeps running after you log out'], ['jobs   fg   Ctrl+Z', 'list, bring back, pause'], ['ps -u $USER', 'your processes'], ['kill 1234', 'stop one; -9 only if that fails']] },
    { h: 'Vim', rows: [['i  Esc  :wq  :q!', 'type, stop typing, save and quit, quit without saving'], ['dd  yy  p  u', 'cut line, copy line, paste, undo'], ['/name  n  *', 'search, next, word under the cursor'], [':%s/a/b/gc', 'replace everywhere, ask each time'], ['gg  G  :120', 'top, bottom, line 120'], ['Ctrl+V  I  Esc', 'type in front of many lines'], ['%', 'jump to the matching bracket'], ['Ctrl+W V', 'split the window']] },
    { h: 'Tcl', code: `set period 5.0
puts "Clock: [expr {1000.0 / $period}] MHz"
foreach f [glob rtl/*.v] { read_verilog $f }
if {$slack < 0} { puts "violated" }
proc mhz {ns} { return [expr {1000.0 / $ns}] }
set corners {ss tt ff}
puts [llength $corners]           ;# 3
puts [lindex $corners 0]          ;# ss
if {[catch {open $f r} err]} { puts $err }` },
    { h: 'Git', rows: [['git status', 'what changed'], ['git switch -c fix-fifo', 'new branch'], ['git add -p', 'choose changes piece by piece'], ['git commit -m "…"', 'save them'], ['git log --oneline -10', 'last ten commits'], ['git blame top.v', 'who wrote each line'], ['git stash / stash pop', 'put changes away, get them back']] },
    { h: 'Open-source tools', code: `iverilog -g2012 -o sim tb.v dut.v && vvp sim
gtkwave dump.vcd &
verilator --lint-only -Wall dut.v
yosys -p "read_verilog dut.v; synth; stat"` },
  ] },
]
