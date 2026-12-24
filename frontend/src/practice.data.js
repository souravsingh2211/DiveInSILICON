// Coding questions with a starter, a testbench that checks the answer, and a model solution.
// Keyed by interview item id; the order matches STEPS in details.data.js. The testbench prints PASS or FAILED.
const tb = (decl, body) => `\`timescale 1ns/1ps
module tb;
${decl}
    integer i, errors = 0;
    task check(input ok);
        if (ok !== 1'b1) begin errors = errors + 1; if (errors <= 5) $display("wrong at %0t", $time); end
    endtask
    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
${body}
        if (errors == 0) $display("PASS"); else $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
`
const q = (head, body, note, bench) => ({ starter: `${head}\n    // write your code here\n\nendmodule\n`, solution: `${head}\n${body}\nendmodule\n`, note, tb: bench })

export const PRACTICE = {
  'i-code': [
    q(`module mod10 (
    input  wire       clk, rst, en,
    output reg  [3:0] q
);`, `    always @(posedge clk)
        if (rst)     q <= 4'd0;
        else if (en) q <= (q == 4'd9) ? 4'd0 : q + 4'd1;`,
    'Reset has priority over enable. The common mistake is comparing with 10, which gives eleven states.',
    tb(`    reg clk = 0, rst = 1, en = 0; wire [3:0] q; reg [3:0] want = 0;
    mod10 dut (.clk(clk), .rst(rst), .en(en), .q(q));
    always #5 clk = ~clk;`, `        repeat (2) @(negedge clk);
        for (i = 0; i < 300; i = i + 1) begin
            rst = (i == 0) || (($random & 31) == 0); en = $random;
            want = rst ? 0 : en ? (want + 1) % 10 : want;
            @(negedge clk); check(q === want);
        end`)),
    q(`module seq1011 (
    input  wire clk, rst, in,
    output wire found          // high for one clock after 1011 is complete
);`, `    localparam S0 = 3'd0, S1 = 3'd1, S10 = 3'd2, S101 = 3'd3, S1011 = 3'd4;
    reg [2:0] state;
    always @(posedge clk)
        if (rst) state <= S0;
        else case (state)
            S0:      state <= in ? S1    : S0;
            S1:      state <= in ? S1    : S10;
            S10:     state <= in ? S101  : S0;
            S101:    state <= in ? S1011 : S10;
            default: state <= in ? S1    : S10;   // the last 1 can start a new match
        endcase
    assign found = (state == S1011);`,
    'Name each state after what has been seen so far. For overlapping matches, ask which part of the finished pattern can start the next one: the final 1.',
    tb(`    reg clk = 0, rst = 1, in = 0; wire found; reg [3:0] last = 0;
    seq1011 dut (.clk(clk), .rst(rst), .in(in), .found(found));
    always #5 clk = ~clk;`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 1000; i = i + 1) begin
            in = $random; last = {last[2:0], in};
            @(negedge clk); check(found === (last == 4'b1011));
        end`)),
    q(`module fifo8 (
    input  wire       clk, rst, wr, rd,
    input  wire [7:0] din,
    output wire [7:0] dout,     // oldest word, valid while empty is low
    output wire       full, empty
);`, `    reg [7:0] mem [0:7];
    reg [3:0] wp, rp;           // one extra bit tells full from empty
    assign empty = (wp == rp);
    assign full  = (wp[3] != rp[3]) && (wp[2:0] == rp[2:0]);
    assign dout  = mem[rp[2:0]];
    always @(posedge clk)
        if (rst) begin
            wp <= 4'd0; rp <= 4'd0;
        end else begin
            if (wr && !full)  begin mem[wp[2:0]] <= din; wp <= wp + 4'd1; end
            if (rd && !empty) rp <= rp + 4'd1;
        end`,
    'The two if statements are separate on purpose, so a read and a write in the same clock both happen. The extra pointer bit lets all 8 places be used.',
    tb(`    reg clk = 0, rst = 1, wr = 0, rd = 0; reg [7:0] din = 0; wire [7:0] dout; wire full, empty;
    reg [7:0] model [0:4095]; integer w = 0, r = 0, n;
    fifo8 dut (.clk(clk), .rst(rst), .wr(wr), .rd(rd), .din(din), .dout(dout), .full(full), .empty(empty));
    always #5 clk = ~clk;`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 3000; i = i + 1) begin
            wr = ($random & 3) > ((i / 100) % 3); rd = ($random & 3) > (2 - (i / 100) % 3); din = $random; #1;
            check(empty === (w == r)); check(full === (w - r == 8));
            if (w != r) check(dout === model[r]);
            n = w - r;
            if (wr && n < 8) begin model[w] = din; w = w + 1; end
            if (rd && n > 0) r = r + 1;
            @(negedge clk);
        end`)),
    q(`module rr4 (
    input  wire       clk, rst,
    input  wire [3:0] req,
    output reg  [3:0] grant     // same clock as req, one-hot
);`, `    reg [1:0] first;            // index with the highest priority now
    integer k;
    reg [1:0] idx;
    always @(*) begin
        grant = 4'd0; idx = first;
        for (k = 3; k >= 0; k = k - 1)          // the last match wins, so k = 0 is strongest
            if (req[(first + k) & 3]) begin
                idx   = first + k;
                grant = 4'd1 << idx;
            end
    end
    always @(posedge clk)
        if (rst)       first <= 2'd0;
        else if (|req) first <= idx + 2'd1;`,
    'After a grant, the next search starts one place after the winner. See the Round-robin arbiter project for a version that scales to many requesters.',
    tb(`    reg clk = 0, rst = 1; reg [3:0] req = 0, want; wire [3:0] grant; integer first = 0, k, win;
    rr4 dut (.clk(clk), .rst(rst), .req(req), .grant(grant));
    always #5 clk = ~clk;`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 1000; i = i + 1) begin
            req = (i < 20) ? 4'hF : $random; win = -1;
            for (k = 0; k < 4; k = k + 1) if (win < 0 && req[(first + k) % 4]) win = (first + k) % 4;
            want = (win < 0) ? 0 : 1 << win; #1; check(grant === want);
            if (win >= 0) first = (win + 1) % 4;
            @(negedge clk);
        end`)),
    q(`module div3 (
    input  wire clk, rst,
    output wire out             // clk / 3 with a 50 % duty cycle
);`, `    reg [1:0] count;
    reg       a, b;
    always @(posedge clk)
        if (rst) begin count <= 2'd0; a <= 1'b0; end
        else begin
            count <= (count == 2'd2) ? 2'd0 : count + 2'd1;
            a     <= (count == 2'd0);          // high for one clock of three
        end
    always @(negedge clk) b <= rst ? 1'b0 : a; // the same pulse, half a clock later
    assign out = a | b;                        // 1 + 0.5 = 1.5 clocks high`,
    'Three is odd, so one edge alone can only give 1/3 or 2/3. The negative-edge copy adds the missing half clock. On a real chip or FPGA, use a PLL or a dedicated divider cell for clocks.',
    tb(`    reg clk = 0, rst = 1; wire out; time up, down;
    div3 dut (.clk(clk), .rst(rst), .out(out));
    always #5 clk = ~clk;
    initial begin #20000 $display("FAILED: the output does not toggle"); $finish; end`, `        repeat (3) @(negedge clk); rst = 0;
        repeat (3) @(posedge out);
        for (i = 0; i < 50; i = i + 1) begin
            up = $time; @(negedge out); down = $time; @(posedge out);
            check(down - up == 15); check($time - up == 30);
        end`)),
  ],
  'i-puzzles': [
    q(`module mux_nand (
    input  wire a, b, sel,
    output wire y               // sel ? b : a, using only nand gates
);`, `    wire n, x, z;
    nand g1 (n, sel, sel);      // inverter
    nand g2 (x, a, n);
    nand g3 (z, b, sel);
    nand g4 (y, x, z);`,
    'Four gates. Write y = a·sel\' + b·sel and apply De Morgan: a sum of products becomes NAND of NANDs, plus one NAND used as an inverter.',
    tb(`    reg a, b, sel; wire y;
    mux_nand dut (.a(a), .b(b), .sel(sel), .y(y));`, `        for (i = 0; i < 8; i = i + 1) begin {a, b, sel} = i; #10; check(y === (sel ? b : a)); end`)),
    q(`module xor_mux (
    input  wire a, b,
    output wire y               // a ^ b, using one 2:1 mux
);`, `    assign y = a ? ~b : b;      // a selects between b and its inverse`,
    'When a is 0 the output is b; when a is 1 it is the inverse of b. Count the inverter too if the interviewer asks for the total cost.',
    tb(`    reg a, b; wire y;
    xor_mux dut (.a(a), .b(b), .y(y));`, `        for (i = 0; i < 4; i = i + 1) begin {a, b} = i; #10; check(y === (a ^ b)); end`)),
    q(`module div_by_3 (
    input  wire clk, rst, in,   // highest bit first
    output wire yes             // high when the bits so far form a multiple of 3
);`, `    reg [1:0] r;                // remainder so far
    always @(posedge clk)
        if (rst) r <= 2'd0;
        else case (r)
            2'd0:    r <= in ? 2'd1 : 2'd0;     // (2*0 + in) mod 3
            2'd1:    r <= in ? 2'd0 : 2'd2;     // (2*1 + in) mod 3
            default: r <= in ? 2'd2 : 2'd1;     // (2*2 + in) mod 3
        endcase
    assign yes = (r == 2'd0);`,
    'A new bit doubles the number and adds the bit, so the new remainder is (2r + in) mod 3. Only the remainder has to be stored, not the number.',
    tb(`    reg clk = 0, rst = 1, in = 0; wire yes; integer rem = 0;
    div_by_3 dut (.clk(clk), .rst(rst), .in(in), .yes(yes));
    always #5 clk = ~clk;`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 500; i = i + 1) begin
            in = $random; rem = (2 * rem + in) % 3;
            @(negedge clk); check(yes === (rem == 0));
        end`)),
    q(`module count_ones (
    input  wire [7:0] x,
    output wire [3:0] n
);`, `    wire [1:0] a = x[0] + x[1], b = x[2] + x[3], c = x[4] + x[5], d = x[6] + x[7];
    wire [2:0] e = a + b, f = c + d;
    assign n = e + f;`,
    'Three adder levels: 8 bits, then 4 sums, 2 sums, 1 sum. A sequential version needs one small adder and 8 clocks: less area, more time.',
    tb(`    reg [7:0] x; wire [3:0] n;
    count_ones dut (.x(x), .n(n));`, `        for (i = 0; i < 256; i = i + 1) begin x = i; #10; check(n === x[0]+x[1]+x[2]+x[3]+x[4]+x[5]+x[6]+x[7]+4'd0); end`)),
    q(`module swap (
    input  wire       clk, load, go,
    input  wire [7:0] a_in, b_in,
    output reg  [7:0] a, b      // go swaps a and b
);`, `    always @(posedge clk)
        if (load)    begin a <= a_in; b <= b_in; end
        else if (go) begin a <= b;    b <= a;    end   // both right sides are read first`,
    'Non-blocking assignments read every right-hand side before changing any register, so no temporary is needed. In software the XOR trick is a = a ^ b; b = a ^ b; a = a ^ b.',
    tb(`    reg clk = 0, load = 0, go = 0; reg [7:0] a_in, b_in, x, y; wire [7:0] a, b;
    swap dut (.clk(clk), .load(load), .go(go), .a_in(a_in), .b_in(b_in), .a(a), .b(b));
    always #5 clk = ~clk;`, `        @(negedge clk);
        for (i = 0; i < 100; i = i + 1) begin
            a_in = $random; b_in = $random; load = 1; go = 0; @(negedge clk); check(a === a_in && b === b_in);
            load = 0; go = 1; @(negedge clk); check(a === b_in && b === a_in);
            go = 0; @(negedge clk); check(a === b_in && b === a_in);
        end`)),
  ],
}
