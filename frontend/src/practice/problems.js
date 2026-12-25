// Statement, hints, testbench and model solution for every problem in list.js, keyed by id.
//   d      what to build            hints   opened one at a time
//   head   module header; the starter is this plus an empty body, unless `starter` is given (find-the-bug problems)
//   body   model solution           note    shown under the solution
//   tb     self-checking testbench, prints PASS or FAILED
//   wave   { clk, in: {name: '0101'}, out: {...} }: drawn on the page; the testbench replays the same values first
const tb = (decl, body) => `\`timescale 1ns/1ps
module tb;
${decl}
    integer i, errors = 0;
    task check(input ok);
        if (ok !== 1'b1) begin errors = errors + 1; if (errors <= 5) $display("wrong at %0d ns", $time); end
    endtask
    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
${body}
        if (errors == 0) $display("PASS"); else $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
`
const CLK = '    always #5 clk = ~clk;'

// ---------- waveform problems: the picture and the first part of the testbench come from the same data ----------
const bits = s => [...s]
function replay(w, outs) {
  const names = Object.keys(w.in), n = w.in[names[0]].length
  let t = ''
  for (let k = 0; k < n; k++) {
    t += `        ${names.map(x => `${x} = 1'b${bits(w.in[x])[k]};`).join(' ')} ${w.clk ? '@(negedge clk);' : '#10;'} ${outs.map(o => {
      const v = w.out[o].split ? bits(w.out[o])[k] : w.out[o][k]
      return `check(${o} === ${v});`
    }).join(' ')}\n`
  }
  return t.trimEnd()
}

const wGate = { in: { a: '00001111', b: '00110011', c: '01010101' }, out: { y: '00010111' } }
const wToggle = { clk: true, in: { rst: '1000000000', t: '0110111001' }, out: { q: '0100101110' } }
const wCount = { clk: true, in: { rst: '100000000000', en: '011111101111' }, out: { q: [0, 1, 2, 3, 4, 5, 0, 0, 1, 2, 3, 4] } }
const wPulse = { clk: true, in: { rst: '100000000000', d: '011100101100' }, out: { p: '000010010010' } }

export const BODY = {
  gates: {
    d: 'Drive three outputs from two inputs: `y_and` is a AND b, `y_nor` is a NOR b, and `y_xor` is a XOR b.',
    hints: ['Use one `assign` for each output.', 'The operators are `&`, `|` and `^`. A `~` in front of a bracket inverts the result.'],
    head: `module gates (
    input  wire a, b,
    output wire y_and, y_nor, y_xor
);`,
    body: `    assign y_and = a & b;
    assign y_nor = ~(a | b);
    assign y_xor = a ^ b;`,
    note: 'Each assign is a piece of hardware that is always active. Their order in the file does not matter.',
    tb: tb(`    reg a, b; wire y_and, y_nor, y_xor;
    gates dut (.a(a), .b(b), .y_and(y_and), .y_nor(y_nor), .y_xor(y_xor));`, `        for (i = 0; i < 4; i = i + 1) begin
            {a, b} = i; #10;
            check(y_and === (a && b)); check(y_nor === (!a && !b)); check(y_xor === (a != b));
        end`),
  },
  mux4: {
    d: 'Pick one of four 8-bit inputs. `sel` 0 gives `a`, 1 gives `b`, 2 gives `c` and 3 gives `d`.',
    hints: ['A `case` on `sel` inside `always @(*)` is the clearest way.', 'If you use a case, `y` has to be declared as `reg`. The header already does that.'],
    head: `module mux4 (
    input  wire [7:0] a, b, c, d,
    input  wire [1:0] sel,
    output reg  [7:0] y
);`,
    body: `    always @(*)
        case (sel)
            2'd0:    y = a;
            2'd1:    y = b;
            2'd2:    y = c;
            default: y = d;
        endcase`,
    note: 'The default branch gives y a value in every case, so no latch can appear.',
    tb: tb(`    reg [7:0] a, b, c, d; reg [1:0] sel; wire [7:0] y;
    mux4 dut (.a(a), .b(b), .c(c), .d(d), .sel(sel), .y(y));`, `        for (i = 0; i < 200; i = i + 1) begin
            {a, b, c, d} = $random; sel = i; #10;
            check(y === (sel == 0 ? a : sel == 1 ? b : sel == 2 ? c : d));
        end`),
  },
  decoder: {
    d: 'Turn the 3-bit number `a` into a one-hot output: bit `a` of `y` is 1 and the rest are 0. When `en` is 0, all of `y` is 0.',
    hints: ['Shifting a single 1 to the left by `a` places gives the right bit.', 'Make the constant 8 bits wide: `8\'d1`.'],
    head: `module decoder (
    input  wire       en,
    input  wire [2:0] a,
    output wire [7:0] y
);`,
    body: `    assign y = en ? (8'd1 << a) : 8'd0;`,
    note: 'Address decoders in front of memories and register files are this circuit, only wider.',
    tb: tb(`    reg en; reg [2:0] a; wire [7:0] y; reg [7:0] want;
    decoder dut (.en(en), .a(a), .y(y));`, `        for (i = 0; i < 16; i = i + 1) begin
            {en, a} = i; #10; want = 0; if (en) want[a] = 1'b1; check(y === want);
        end`),
  },
  'byte-swap': {
    d: 'Reverse the order of the four bytes in a 32-bit word. `32\'h11223344` becomes `32\'h44332211`. The bits inside each byte keep their order.',
    hints: ['Curly braces join signals into a wider one: `{a, b}`.', 'The lowest byte of `in` is `in[7:0]`. It has to come first in the braces.'],
    head: `module byte_swap (
    input  wire [31:0] in,
    output wire [31:0] out
);`,
    body: `    assign out = {in[7:0], in[15:8], in[23:16], in[31:24]};`,
    note: 'This converts between little endian and big endian. It costs no gates at all, only wires.',
    tb: tb(`    reg [31:0] in; wire [31:0] out; integer k;
    byte_swap dut (.in(in), .out(out));`, `        for (i = 0; i < 100; i = i + 1) begin
            in = (i == 0) ? 32'h11223344 : $random; #10;
            for (k = 0; k < 4; k = k + 1) check(out[8*k +: 8] === in[8*(3-k) +: 8]);
        end`),
  },
  'priority-encoder': {
    d: 'Give the number of the highest bit of `req` that is 1. `valid` says whether any bit is set. When none is, `idx` must be 0.',
    hints: ['Start with `idx = 0` and go through the bits in a `for` loop.', 'In a loop from 0 up to 7, the last bit that matches wins. That is the highest one.'],
    head: `module prio_enc (
    input  wire [7:0] req,
    output reg  [2:0] idx,
    output wire       valid
);`,
    body: `    integer k;
    always @(*) begin
        idx = 3'd0;
        for (k = 0; k < 8; k = k + 1)
            if (req[k]) idx = k[2:0];      // a later match replaces an earlier one
    end
    assign valid = |req;`,
    note: 'The loop does not run over time. Synthesis unrolls it into a chain of multiplexers.',
    tb: tb(`    reg [7:0] req; wire [2:0] idx; wire valid; reg [2:0] want; integer k;
    prio_enc dut (.req(req), .idx(idx), .valid(valid));`, `        for (i = 0; i < 256; i = i + 1) begin
            req = i; #10; want = 0; for (k = 7; k >= 0; k = k - 1) if (req[k] && want == 0) want = k;
            check(valid === (i != 0)); check(idx === want);
        end`),
  },
  popcount: {
    d: 'Count how many bits of the 16-bit input are 1. The answer goes from 0 to 16, so it needs 5 bits.',
    hints: ['Add the bits one by one in a `for` loop.', 'Set `count` to 0 before the loop, in the same `always @(*)` block.'],
    head: `module popcount (
    input  wire [15:0] in,
    output reg  [4:0]  count
);`,
    body: `    integer k;
    always @(*) begin
        count = 5'd0;
        for (k = 0; k < 16; k = k + 1)
            count = count + {4'd0, in[k]};
    end`,
    note: 'Blocking assignments are right here, because each addition uses the result of the one before. A tool usually rebuilds this chain as a tree of adders.',
    tb: tb(`    reg [15:0] in; wire [4:0] count; reg [4:0] want; integer k;
    popcount dut (.in(in), .count(count));`, `        for (i = 0; i < 500; i = i + 1) begin
            in = (i == 0) ? 16'hFFFF : (i == 1) ? 16'h0 : $random; #10;
            want = 0; for (k = 0; k < 16; k = k + 1) if (in[k]) want = want + 1;
            check(count === want);
        end`),
  },
  gray: {
    d: 'Build both directions. `gray` is the Gray code of `bin_in`. `bin_out` is the binary value of `gray_in`. In Gray code, two neighbouring numbers differ in one bit only.',
    hints: ['To Gray: XOR the number with itself shifted right by one.', 'Back to binary: the top bit is the same. Every other binary bit is the Gray bit XOR the binary bit above it.', 'That means `bin_out[k]` is the XOR of all Gray bits from k up to 7: `^(gray_in >> k)`.'],
    head: `module gray_conv (
    input  wire [7:0] bin_in,
    output wire [7:0] gray,
    input  wire [7:0] gray_in,
    output reg  [7:0] bin_out
);`,
    body: `    assign gray = bin_in ^ (bin_in >> 1);

    integer k;
    always @(*)
        for (k = 0; k < 8; k = k + 1)
            bin_out[k] = ^(gray_in >> k);`,
    note: 'Asynchronous FIFOs send their pointers across clocks in Gray code: with one bit changing at a time, a late sample gives the old or the new pointer, never a wrong one.',
    tb: tb(`    reg [7:0] bin_in, gray_in; wire [7:0] gray, bin_out; reg [7:0] b;
    gray_conv dut (.bin_in(bin_in), .gray(gray), .gray_in(gray_in), .bin_out(bin_out));`, `        for (i = 0; i < 256; i = i + 1) begin
            b = i; bin_in = b; gray_in = {b[7], b[7:1] ^ b[6:0]}; #10;
            check(gray === {b[7], b[7:1] ^ b[6:0]}); check(bin_out === b);
        end`),
  },
  'one-hot': {
    d: '`ok` is 1 when exactly one bit of the 8-bit input is 1. All zeros and two or more ones give 0. Try to do it without counting.',
    hints: ['What happens to the lowest 1 of a number when you subtract 1?', '`x & (x - 1)` clears the lowest 1. If nothing is left, there was at most one.'],
    head: `module onehot (
    input  wire [7:0] x,
    output wire       ok
);`,
    body: `    assign ok = (x != 8'd0) && ((x & (x - 8'd1)) == 8'd0);`,
    note: 'A favourite interview question. The same trick checks whether a number is a power of two.',
    tb: tb(`    reg [7:0] x; wire ok; integer k, n;
    onehot dut (.x(x), .ok(ok));`, `        for (i = 0; i < 256; i = i + 1) begin
            x = i; #10; n = 0; for (k = 0; k < 8; k = k + 1) n = n + x[k];
            check(ok === (n == 1));
        end`),
  },
  'leading-zeros': {
    d: 'Count the zeros above the highest 1 of a 16-bit number. `16\'h8000` gives 0, `16\'h0001` gives 15 and `16\'h0000` gives 16.',
    hints: ['Give the output the all-zero answer first: 16.', 'Loop from bit 0 to bit 15. When bit k is 1, the answer so far is `15 - k`, and higher bits overwrite it.'],
    head: `module clz16 (
    input  wire [15:0] in,
    output reg  [4:0]  zeros
);`,
    body: `    integer k;
    always @(*) begin
        zeros = 5'd16;
        for (k = 0; k < 16; k = k + 1)
            if (in[k]) zeros = 5'd15 - k[4:0];
    end`,
    note: 'Floating-point units use this after a subtraction, to know how far the result has to shift left.',
    tb: tb(`    reg [15:0] in; wire [4:0] zeros; reg [4:0] want; integer k;
    clz16 dut (.in(in), .zeros(zeros));`, `        for (i = 0; i < 600; i = i + 1) begin
            in = $random; in = in >> (i % 17); #10;
            want = 0; for (k = 15; k >= 0 && !in[k]; k = k - 1) want = want + 1;
            check(zeros === want);
        end`),
  },
  'add-overflow': {
    d: 'Add two signed 8-bit numbers. `sum` is the lower 8 bits. `ovf` is 1 when the true result does not fit in a signed 8-bit number, which is -128 to 127.',
    hints: ['Adding a positive and a negative number can never overflow.', 'Overflow means: both inputs have the same sign, and the sum has the other one.'],
    head: `module add_ovf (
    input  wire signed [7:0] a, b,
    output wire signed [7:0] sum,
    output wire              ovf
);`,
    body: `    assign sum = a + b;
    assign ovf = (a[7] == b[7]) && (sum[7] != a[7]);`,
    note: 'Do not mix this up with the carry out, which signals overflow for unsigned numbers.',
    tb: tb(`    reg signed [7:0] a, b; wire signed [7:0] sum; wire ovf; integer t; reg [7:0] low;
    add_ovf dut (.a(a), .b(b), .sum(sum), .ovf(ovf));`, `        for (i = 0; i < 2000; i = i + 1) begin
            a = $random; b = $random; #10; t = a + b; low = t;
            check(sum === low); check(ovf === (t > 127 || t < -128));
        end`),
  },
  compare: {
    d: 'Compare the same two 8-bit inputs in two ways. `lt_u` is 1 when a < b as unsigned numbers. `lt_s` is 1 when a < b as signed numbers.',
    hints: ['The inputs are plain vectors, so `<` compares them as unsigned.', '`$signed(a)` tells Verilog to read the bits as a signed number. Both sides need it.'],
    head: `module compare (
    input  wire [7:0] a, b,
    output wire       lt_u, lt_s
);`,
    body: `    assign lt_u = a < b;
    assign lt_s = $signed(a) < $signed(b);`,
    note: 'If one side of a comparison is unsigned, Verilog treats both as unsigned, without a warning. RISC-V has both versions as SLTU and SLT.',
    tb: tb(`    reg [7:0] a, b; wire lt_u, lt_s; integer sa, sb;
    compare dut (.a(a), .b(b), .lt_u(lt_u), .lt_s(lt_s));`, `        for (i = 0; i < 2000; i = i + 1) begin
            a = $random; b = (i % 10 == 0) ? a : $random; #10;
            sa = a[7] ? a - 256 : a; sb = b[7] ? b - 256 : b;
            check(lt_u === ({1'b0, a} < {1'b0, b})); check(lt_s === (sa < sb));
        end`),
  },
  rotate: {
    d: 'Rotate an 8-bit value left by 0 to 7 places. Bits that leave at the top come back at the bottom. `8\'b1000_0001` rotated by 1 is `8\'b0000_0011`.',
    hints: ['Put two copies of the input next to each other and shift the pair.', 'After shifting `{in, in}` left, the answer is in the upper 8 bits.'],
    head: `module rotl8 (
    input  wire [7:0] in,
    input  wire [2:0] n,
    output wire [7:0] out
);`,
    body: `    wire [15:0] twice = {in, in} << n;
    assign out = twice[15:8];`,
    note: 'In gates this is a barrel shifter: three rows of 2:1 multiplexers that move by 4, 2 and 1.',
    tb: tb(`    reg [7:0] in; reg [2:0] n; wire [7:0] out; integer k;
    rotl8 dut (.in(in), .n(n), .out(out));`, `        for (i = 0; i < 400; i = i + 1) begin
            in = $random; n = i; #10;
            for (k = 0; k < 8; k = k + 1) check(out[(k + n) % 8] === in[k]);
        end`),
  },
  saturate: {
    d: 'Add two signed 8-bit numbers, but clip the result instead of letting it wrap. Results above 127 become 127, and results below -128 become -128.',
    hints: ['Do the addition with 9 bits, so nothing is lost.', 'If the top two bits of the 9-bit sum differ, the result does not fit in 8 bits.', 'The top bit of the 9-bit sum is the true sign. It tells you which limit to use.'],
    head: `module sat_add (
    input  wire signed [7:0] a, b,
    output wire signed [7:0] y
);`,
    body: `    wire signed [8:0] s = a + b;           // 9 bits: always the true result
    assign y = (s[8] == s[7]) ? s[7:0]
             : s[8] ? 8'sh80 : 8'sh7F;      // too small : too big`,
    note: 'Audio and signal processing use this: a clipped peak sounds far better than one that jumps from the top to the bottom.',
    tb: tb(`    reg signed [7:0] a, b; wire signed [7:0] y; integer t; reg [7:0] want;
    sat_add dut (.a(a), .b(b), .y(y));`, `        for (i = 0; i < 2000; i = i + 1) begin
            a = $random; b = $random; #10; t = a + b; if (t > 127) t = 127; if (t < -128) t = -128;
            want = t; check(y === want);
        end`),
  },
  multiplier: {
    d: 'Multiply two unsigned 8-bit numbers without the `*` operator, one bit per clock. When `start` is 1 and the block is not busy, take `a` and `b`. When the product is ready, `done` goes high for one clock and `p` is valid in that clock. The answer must come within 20 clocks.',
    hints: ['Pen-and-paper method: for each bit of b that is 1, add a, shifted by the position of that bit.', 'Keep a shifted left by one more place every clock, and b shifted right. Then you only ever look at `b[0]`.', 'A counter from 0 to 7 tells you when the last bit has been handled.'],
    head: `module mult8 (
    input  wire        clk, rst,
    input  wire        start,
    input  wire [7:0]  a, b,
    output reg  [15:0] p,
    output reg         done
);`,
    body: `    reg        busy;
    reg [2:0]  count;
    reg [15:0] x;               // a, moved left one place per clock
    reg [7:0]  y;               // b, moved right one place per clock

    always @(posedge clk)
        if (rst) begin
            busy <= 1'b0; done <= 1'b0; p <= 16'd0; count <= 3'd0; x <= 16'd0; y <= 8'd0;
        end else begin
            done <= 1'b0;
            if (!busy) begin
                if (start) begin
                    busy <= 1'b1; count <= 3'd0; p <= 16'd0;
                    x <= {8'd0, a}; y <= b;
                end
            end else begin
                if (y[0]) p <= p + x;
                x <= x << 1;
                y <= y >> 1;
                count <= count + 3'd1;
                if (count == 3'd7) begin busy <= 1'b0; done <= 1'b1; end
            end
        end`,
    note: 'One adder used eight times instead of eight adders used once: less area, more clocks. That trade is behind many interview follow-up questions.',
    tb: tb(`    reg clk = 0, rst = 1, start = 0; reg [7:0] a = 0, b = 0; wire [15:0] p; wire done; integer n; reg [15:0] want;
    mult8 dut (.clk(clk), .rst(rst), .start(start), .a(a), .b(b), .p(p), .done(done));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 200; i = i + 1) begin
            a = (i == 0) ? 255 : $random; b = (i == 0) ? 255 : (i == 1) ? 0 : $random; want = a * b;
            start = 1; @(negedge clk); start = 0; a = $random; b = $random;
            n = 1; while (done !== 1'b1 && n < 20) begin @(negedge clk); n = n + 1; end
            check(done === 1'b1); check(p === want);
            @(negedge clk); check(done === 1'b0);
        end`),
  },
  divider: {
    d: 'Divide an unsigned 8-bit number by another, one bit per clock, without `/` and `%`. When `start` is 1 and the block is idle, take `n` and `d`. `done` goes high for one clock when `q` (quotient) and `r` (remainder) are valid, within 20 clocks. `d` is never 0.',
    hints: ['Long division in binary: bring down the next bit of n, then check whether d fits.', 'If the partial remainder is at least d, subtract d and write a 1 into the quotient. Otherwise write a 0.', 'The partial remainder needs 9 bits for the moment after a new bit has come in.'],
    head: `module div8 (
    input  wire       clk, rst,
    input  wire       start,
    input  wire [7:0] n, d,
    output reg  [7:0] q, r,
    output reg        done
);`,
    body: `    reg       busy;
    reg [2:0] count;
    reg [7:0] dv;                       // divisor
    // q starts as n: its top bit moves out into the remainder while quotient bits come in below
    wire [8:0] part = {r, q[7]};        // remainder with the next bit of n
    wire       fits = part >= {1'b0, dv};
    wire [8:0] rest = part - {1'b0, dv};

    always @(posedge clk)
        if (rst) begin
            busy <= 1'b0; done <= 1'b0; q <= 8'd0; r <= 8'd0; dv <= 8'd0; count <= 3'd0;
        end else begin
            done <= 1'b0;
            if (!busy) begin
                if (start) begin busy <= 1'b1; count <= 3'd0; q <= n; r <= 8'd0; dv <= d; end
            end else begin
                r <= fits ? rest[7:0] : part[7:0];
                q <= {q[6:0], fits};
                count <= count + 3'd1;
                if (count == 3'd7) begin busy <= 1'b0; done <= 1'b1; end
            end
        end`,
    note: 'Sharing one register for the rest of n and the quotient saves 8 flip-flops, because one shrinks exactly as fast as the other grows.',
    tb: tb(`    reg clk = 0, rst = 1, start = 0; reg [7:0] n = 0, d = 1; wire [7:0] q, r; wire done; integer k; reg [7:0] wq, wr;
    div8 dut (.clk(clk), .rst(rst), .start(start), .n(n), .d(d), .q(q), .r(r), .done(done));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 300; i = i + 1) begin
            n = (i == 0) ? 255 : $random; d = $random; if (i % 3 == 0) d = d & 15; if (i == 1) d = 255; if (d == 0) d = 1;
            wq = n / d; wr = n % d;
            start = 1; @(negedge clk); start = 0; n = $random; d = $random;
            k = 1; while (done !== 1'b1 && k < 20) begin @(negedge clk); k = k + 1; end
            check(done === 1'b1); check(q === wq); check(r === wr);
            @(negedge clk); check(done === 1'b0);
        end`),
  },
  'dff-async': {
    d: 'An 8-bit register. `rst_n` is an active-low asynchronous reset: when it goes to 0, `q` becomes 0 at once, without waiting for the clock. On a rising clock edge, `q` takes `d` only if `en` is 1.',
    hints: ['Asynchronous means the reset is in the sensitivity list: `@(posedge clk or negedge rst_n)`.', 'Check the reset first with `if (!rst_n)`, then `else if (en)`.'],
    head: `module dff_en (
    input  wire       clk, rst_n, en,
    input  wire [7:0] d,
    output reg  [7:0] q
);`,
    body: `    always @(posedge clk or negedge rst_n)
        if (!rst_n)  q <= 8'd0;
        else if (en) q <= d;`,
    note: 'There is no else for en = 0. In a clocked block that is fine: the flip-flop holds its value.',
    tb: tb(`    reg clk = 0, rst_n = 0, en = 0; reg [7:0] d = 0, want = 0; wire [7:0] q;
    dff_en dut (.clk(clk), .rst_n(rst_n), .en(en), .d(d), .q(q));
${CLK}`, `        #12 rst_n = 1; @(negedge clk);
        for (i = 0; i < 400; i = i + 1) begin
            en = $random; d = $random;
            if (i % 23 == 5) begin rst_n = 0; #2 want = 0; check(q === 8'd0); if (i % 2) begin @(negedge clk); check(q === 8'd0); end rst_n = 1; end
            if (en) want = d;
            @(negedge clk); check(q === want);
        end`),
  },
  edges: {
    d: '`rise` is 1 for one clock after `in` went from 0 to 1. `fall` does the same for 1 to 0. Both come from registers: they are set by the clock edge that first sees the new value of `in`.',
    hints: ['Store the value of `in` from the clock before.', '`rise <= in & ~last;` with `last` being the stored value.'],
    head: `module edges (
    input  wire clk, rst, in,
    output reg  rise, fall
);`,
    body: `    reg last;
    always @(posedge clk)
        if (rst) begin
            last <= 1'b0; rise <= 1'b0; fall <= 1'b0;
        end else begin
            last <= in;
            rise <= in & ~last;
            fall <= ~in & last;
        end`,
    note: 'If in comes from a button or another clock, put a two-flop synchroniser in front of this block.',
    tb: tb(`    reg clk = 0, rst = 1, in = 0, last = 0; wire rise, fall;
    edges dut (.clk(clk), .rst(rst), .in(in), .rise(rise), .fall(fall));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 400; i = i + 1) begin
            in = $random; @(negedge clk);
            check(rise === (in && !last)); check(fall === (!in && last)); last = in;
        end`),
  },
  tick: {
    d: 'Make `tick` high for one clock out of every `N` clocks. After reset is released, the first tick comes in the N-th clock. N is a parameter with any value from 2 to 1000.',
    hints: ['Count from 0 to N-1 and start again.', '`tick` is 1 while the counter is N-1. That can be a plain `assign`.'],
    head: `module tick_gen #(parameter N = 10) (
    input  wire clk, rst,
    output wire tick
);`,
    body: `    reg [9:0] count;
    assign tick = (count == N - 1);
    always @(posedge clk)
        if (rst || tick) count <= 10'd0;
        else             count <= count + 10'd1;`,
    note: 'Use a tick like this as an enable for slow logic, instead of dividing the clock. Everything then stays on one clock, and timing analysis stays simple.',
    tb: tb(`    reg clk = 0, rst = 1; wire t10, t3; integer c = 0;
    tick_gen #(.N(10)) dut (.clk(clk), .rst(rst), .tick(t10));
    tick_gen #(.N(3)) dut3 (.clk(clk), .rst(rst), .tick(t3));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 300; i = i + 1) begin
            #1 check(t10 === (c % 10 == 9)); check(t3 === (c % 3 == 2));
            if (i == 154) begin rst = 1; @(negedge clk); rst = 0; c = 0; end else begin @(negedge clk); c = c + 1; end
        end`),
  },
  updown: {
    d: 'A 4-bit counter. It goes up by one when `up` is 1 and down by one when `down` is 1. If both or neither are 1, it holds. It stops at 15 and at 0 instead of wrapping around.',
    hints: ['Write the two conditions in full: `if (up && !down && q != 15)`.', 'Everything else is a hold, which needs no code in a clocked block.'],
    head: `module updown (
    input  wire       clk, rst, up, down,
    output reg  [3:0] q
);`,
    body: `    always @(posedge clk)
        if (rst)                              q <= 4'd0;
        else if (up && !down && q != 4'd15)   q <= q + 4'd1;
        else if (down && !up && q != 4'd0)    q <= q - 4'd1;`,
    note: 'With 2 bits, this is the saturating counter that simple branch predictors use.',
    tb: tb(`    reg clk = 0, rst = 1, up = 0, down = 0; wire [3:0] q; integer want = 0;
    updown dut (.clk(clk), .rst(rst), .up(up), .down(down), .q(q));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 800; i = i + 1) begin
            up = ((i / 60) % 2) ? $random : ($random & 3) != 0; down = ((i / 60) % 2) ? ($random & 3) != 0 : $random;
            if (up && !down && want < 15) want = want + 1; else if (down && !up && want > 0) want = want - 1;
            @(negedge clk); check(q === want[3:0]);
        end`),
  },
  sipo: {
    d: 'Collect serial bits into a byte. On each clock with `en` = 1, `in` enters at bit 0 and the older bits move up by one. When `en` is 0, nothing changes.',
    hints: ['The new value is made of the lower 7 old bits and the new bit.', '`q <= {q[6:0], in};`'],
    head: `module sipo (
    input  wire       clk, rst, en, in,
    output reg  [7:0] q
);`,
    body: `    always @(posedge clk)
        if (rst)     q <= 8'd0;
        else if (en) q <= {q[6:0], in};`,
    note: 'With the first bit entering here and moving up, this receives the highest bit first, like most SPI devices. UART sends the lowest bit first and needs the other direction.',
    tb: tb(`    reg clk = 0, rst = 1, en = 0, in = 0; wire [7:0] q; reg [7:0] want = 0;
    sipo dut (.clk(clk), .rst(rst), .en(en), .in(in), .q(q));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 400; i = i + 1) begin
            en = $random; in = $random; if (en) want = want * 2 + in;
            @(negedge clk); check(q === want);
        end`),
  },
  lfsr: {
    d: 'Build an 8-bit linear feedback shift register. On every clock, shift `q` left by one. The new bit 0 is the XOR of bits 7, 5, 4 and 3 of the old value. Reset loads `8\'h01`.',
    hints: ['First write the feedback bit as a wire.', 'Then it is an ordinary shift register: `{q[6:0], feedback}`.'],
    head: `module lfsr8 (
    input  wire       clk, rst,
    output reg  [7:0] q
);`,
    body: `    wire feedback = q[7] ^ q[5] ^ q[4] ^ q[3];
    always @(posedge clk)
        if (rst) q <= 8'h01;
        else     q <= {q[6:0], feedback};`,
    note: 'These taps go through all 255 values except 0 before repeating. From 0 it could never leave, which is why the reset value is not 0. Chips use LFSRs to make test patterns for themselves (BIST).',
    tb: tb(`    reg clk = 0, rst = 1; wire [7:0] q; reg [7:0] w = 1;
    lfsr8 dut (.clk(clk), .rst(rst), .q(q));
${CLK}`, `        repeat (2) @(negedge clk); check(q === 8'h01); rst = 0;
        for (i = 1; i <= 255; i = i + 1) begin
            w = {w[6:0], w[7] ^ w[5] ^ w[4] ^ w[3]};
            @(negedge clk); check(q === w); if (i < 255) check(q !== 8'h01);
        end
        check(q === 8'h01);`),
  },
  pwm: {
    d: 'A free-running 8-bit counter starts at 0 after reset and goes up on every clock. `out` is 1 while the counter is smaller than `duty`. So duty 0 is always off, and duty 128 is on half of the time.',
    hints: ['You need one counter and one comparison.', 'Let the counter wrap by itself from 255 to 0.'],
    head: `module pwm8 (
    input  wire       clk, rst,
    input  wire [7:0] duty,
    output wire       out
);`,
    body: `    reg [7:0] count;
    always @(posedge clk)
        if (rst) count <= 8'd0;
        else     count <= count + 8'd1;
    assign out = count < duty;`,
    note: 'Out comes straight from a comparator, so it can glitch. For a real pin, put a flip-flop behind it.',
    tb: tb(`    reg clk = 0, rst = 1; reg [7:0] duty = 0; wire out; integer c = 0;
    pwm8 dut (.clk(clk), .rst(rst), .duty(duty), .out(out));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 2048; i = i + 1) begin
            if (i % 256 == 0) duty = (i == 0) ? 0 : (i == 256) ? 128 : (i == 512) ? 255 : $random;
            #1 check(out === ((c % 256) < duty)); @(negedge clk); c = c + 1;
        end`),
  },
  debounce: {
    d: 'A button bounces for a while before it settles. `out` may change only after `in` has been different from `out` for 4 clock edges in a row. If `in` goes back earlier, start counting again. `in` is already synchronised, and reset sets `out` to 0.',
    hints: ['Count the clocks in which `in != out`. Clear the counter when they are equal.', 'When the counter has seen 3 of them and this is the 4th, copy `in` to `out` and clear the counter.'],
    head: `module debounce (
    input  wire clk, rst, in,
    output reg  out
);`,
    body: `    reg [1:0] count;
    always @(posedge clk)
        if (rst) begin
            out <= 1'b0; count <= 2'd0;
        end else if (in == out)
            count <= 2'd0;
        else if (count == 2'd3) begin
            out <= in; count <= 2'd0;
        end else
            count <= count + 2'd1;`,
    note: 'On a board you would wait about 10 ms: at 100 MHz that is a counter to 1,000,000. The structure stays the same.',
    tb: tb(`    reg clk = 0, rst = 1, in = 0; wire out; reg want = 0; integer n = 0;
    debounce dut (.clk(clk), .rst(rst), .in(in), .out(out));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 1500; i = i + 1) begin
            if (($random & 7) < ((i / 100) % 2 ? 1 : 3)) in = ~in;
            if (in == want) n = 0; else begin n = n + 1; if (n == 4) begin want = in; n = 0; end end
            @(negedge clk); check(out === want);
        end`),
  },
  'seq-0110': {
    d: '`found` is high for one clock after the bits 0, 1, 1, 0 have arrived one after the other. Matches may not share bits: after a match, start looking from scratch. So 0110110 has one match, not two.',
    hints: ['Name the states after what you have seen: nothing, 0, 01, 011 and found.', 'From "01", a 0 does not send you back to the start: that 0 can be the first bit of a new match.', 'After a match the last 0 is used up. The found state must behave like the start state.'],
    head: `module seq0110 (
    input  wire clk, rst, in,
    output wire found
);`,
    body: `    localparam START = 3'd0, S0 = 3'd1, S01 = 3'd2, S011 = 3'd3, FOUND = 3'd4;
    reg [2:0] state;
    always @(posedge clk)
        if (rst) state <= START;
        else case (state)
            S0:      state <= in ? S01   : S0;
            S01:     state <= in ? S011  : S0;
            S011:    state <= in ? START : FOUND;
            default: state <= in ? START : S0;      // START and FOUND: from scratch
        endcase
    assign found = (state == FOUND);`,
    note: 'Always ask the interviewer whether overlapping matches count. Only the arrows out of the last state change.',
    tb: tb(`    reg clk = 0, rst = 1, in = 0; wire found; integer have = 0; reg [3:0] last = 0; reg want;
    seq0110 dut (.clk(clk), .rst(rst), .in(in), .found(found));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 1500; i = i + 1) begin
            in = (i < 7) ? 7'b0110110 >> i : $random; last = {last[2:0], in}; have = have + 1;
            want = (have >= 4) && (last == 4'b0110); if (want) have = 0;
            @(negedge clk); check(found === want);
        end`),
  },
  vending: {
    d: 'A drink costs 15. In each clock, at most one coin comes in: `five` or `ten`. When the total reaches 15 or more, `drink` is high for one clock after that coin. `change` is high in the same clock if 5 has to go back. Then the next customer starts at 0. A coin can also arrive in the clock in which `drink` is high.',
    hints: ['The state is the money so far: 0, 5 or 10.', 'Make `drink` and `change` registers that are 0 by default and set by the coin that reaches 15.', 'Only 10 + ten gives change.'],
    head: `module vending (
    input  wire clk, rst, five, ten,
    output reg  drink, change
);`,
    body: `    reg [1:0] money;                    // 0, 1 or 2 times five
    always @(posedge clk)
        if (rst) begin
            money <= 2'd0; drink <= 1'b0; change <= 1'b0;
        end else begin
            drink <= 1'b0; change <= 1'b0;
            if (ten && money != 2'd0) begin             // 5 + 10 or 10 + 10
                money <= 2'd0; drink <= 1'b1; change <= (money == 2'd2);
            end else if (five && money == 2'd2) begin   // 10 + 5
                money <= 2'd0; drink <= 1'b1;
            end else if (ten)  money <= 2'd2;
            else if (five)     money <= money + 2'd1;
        end`,
    note: 'The outputs are registered, so they are clean and need no extra states. A Moore version with separate states for drink and drink with change also works.',
    tb: tb(`    reg clk = 0, rst = 1, five = 0, ten = 0; wire drink, change; integer m = 0, k; reg wd, wc;
    vending dut (.clk(clk), .rst(rst), .five(five), .ten(ten), .drink(drink), .change(change));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 1000; i = i + 1) begin
            k = $random & 3; five = (k == 1); ten = (k == 2);
            m = m + (five ? 5 : 0) + (ten ? 10 : 0); wd = (m >= 15); wc = (m == 20); if (wd) m = 0;
            @(negedge clk); check(drink === wd); check(change === wc);
        end`),
  },
  stretch: {
    d: 'A one-clock pulse on `go` is too short for a slow device. After a clock edge that sees `go` = 1, `out` must be 1 for exactly 4 clocks. A new `go` during that time starts the 4 clocks again.',
    hints: ['Use a counter that holds how many clocks are left.', '`go` loads 4. Otherwise the counter goes down until it is 0. `out` is "counter is not 0".'],
    head: `module stretch (
    input  wire clk, rst, go,
    output wire out
);`,
    body: `    reg [2:0] left;
    always @(posedge clk)
        if (rst)               left <= 3'd0;
        else if (go)           left <= 3'd4;
        else if (left != 3'd0) left <= left - 3'd1;
    assign out = (left != 3'd0);`,
    note: 'Counting down to 0 is handy: the end test is the same for every length.',
    tb: tb(`    reg clk = 0, rst = 1, go = 0; wire out; integer n = 0;
    stretch dut (.clk(clk), .rst(rst), .go(go), .out(out));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 800; i = i + 1) begin
            go = ($random & 7) == 0; if (go) n = 4; else if (n > 0) n = n - 1;
            @(negedge clk); check(out === (n > 0));
        end`),
  },
  'serial-rx': {
    d: 'Receive bytes from a line that carries one bit per clock. The line rests at 1. A frame is a start bit 0, then 8 data bits with the lowest first, then a stop bit 1. `valid` is high for one clock after a good stop bit, with the byte on `data`. If the stop bit is 0, drop the byte and wait until the line is 1 again. The next start bit may follow right after a stop bit.',
    hints: ['Four states are enough: idle, data, stop and wait.', 'With the lowest bit first, new bits enter at the top: `{in, data[7:1]}`.', 'Count the data bits from 0 to 7 with a 3-bit counter.'],
    head: `module serial_rx (
    input  wire       clk, rst, in,
    output reg  [7:0] data,
    output reg        valid
);`,
    body: `    localparam IDLE = 2'd0, DATA = 2'd1, STOP = 2'd2, WAIT = 2'd3;
    reg [1:0] state;
    reg [2:0] count;
    always @(posedge clk)
        if (rst) begin
            state <= IDLE; count <= 3'd0; valid <= 1'b0; data <= 8'd0;
        end else begin
            valid <= 1'b0;
            case (state)
                IDLE: if (!in) begin state <= DATA; count <= 3'd0; end
                DATA: begin
                    data  <= {in, data[7:1]};
                    count <= count + 3'd1;
                    if (count == 3'd7) state <= STOP;
                end
                STOP: if (in) begin state <= IDLE; valid <= 1'b1; end
                      else    state <= WAIT;
                WAIT: if (in) state <= IDLE;
            endcase
        end`,
    note: 'A real UART is this plus a baud-rate counter that finds the middle of each bit. The UART project builds the full version.',
    tb: tb(`    reg clk = 0, rst = 1, in = 1; wire [7:0] data; wire valid; reg [7:0] b; integer k, gap; reg good;
    serial_rx dut (.clk(clk), .rst(rst), .in(in), .data(data), .valid(valid));
${CLK}
    task send(input v); begin in = v; @(negedge clk); end endtask`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 200; i = i + 1) begin
            b = $random; good = ($random & 7) != 0; gap = $random & 3;
            for (k = 0; k < gap; k = k + 1) begin send(1); check(valid === 1'b0); end
            send(0); check(valid === 1'b0);
            for (k = 0; k < 8; k = k + 1) begin send(b[k]); check(valid === 1'b0); end
            send(good); check(valid === good); if (good) check(data === b);
            if (!good) begin send(0); check(valid === 1'b0); send(0); check(valid === 1'b0); send(1); check(valid === 1'b0); end
        end`),
  },
  ram: {
    d: 'A RAM with 16 words of 8 bits. When `we` is 1, the clock edge writes `din` to `addr`. On every clock edge, `dout` takes the word that was at `addr` before that edge. So a write shows the old word on `dout`.',
    hints: ['Declare the memory as `reg [7:0] mem [0:15];`.', 'With nonblocking assignments in one clocked block, the read sees the old word by itself.'],
    head: `module ram16x8 (
    input  wire       clk, we,
    input  wire [3:0] addr,
    input  wire [7:0] din,
    output reg  [7:0] dout
);`,
    body: `    reg [7:0] mem [0:15];
    always @(posedge clk) begin
        if (we) mem[addr] <= din;
        dout <= mem[addr];
    end`,
    note: 'This style is called read-first. Because the read is registered, FPGA tools can put it in block RAM. An asynchronous read would use up lookup tables.',
    tb: tb(`    reg clk = 0, we = 0; reg [3:0] addr = 0; reg [7:0] din = 0, want; wire [7:0] dout; reg [7:0] m [0:15];
    ram16x8 dut (.clk(clk), .we(we), .addr(addr), .din(din), .dout(dout));
${CLK}`, `        @(negedge clk); we = 1;
        for (i = 0; i < 16; i = i + 1) begin addr = i; din = $random; m[i] = din; @(negedge clk); end
        for (i = 0; i < 600; i = i + 1) begin
            we = $random; addr = $random; din = $random; want = m[addr]; if (we) m[addr] = din;
            @(negedge clk); check(dout === want);
        end`),
  },
  regfile: {
    d: 'A register file with 32 registers of 32 bits, two read ports and one write port. Reads are combinational. Register 0 always reads 0. If a register is written and read in the same clock, the read port must already show the new value (bypass).',
    hints: ['Writing to register 0 may simply be ignored.', 'Each read port picks one of three: 0 for register 0, `wd` when the write goes to the same register, otherwise the memory.', 'The bypass must check `we` too, not only the addresses.'],
    head: `module regfile (
    input  wire        clk, we,
    input  wire [4:0]  ra1, ra2, wa,
    input  wire [31:0] wd,
    output wire [31:0] rd1, rd2
);`,
    body: `    reg [31:0] r [0:31];
    always @(posedge clk)
        if (we && wa != 5'd0) r[wa] <= wd;

    assign rd1 = (ra1 == 5'd0) ? 32'd0 : (we && wa == ra1) ? wd : r[ra1];
    assign rd2 = (ra2 == 5'd0) ? 32'd0 : (we && wa == ra2) ? wd : r[ra2];`,
    note: 'In a five-stage pipeline, this bypass lets an instruction read a register in the clock in which an older one writes it back.',
    tb: tb(`    reg clk = 0, we = 0; reg [4:0] ra1 = 0, ra2 = 0, wa = 0; reg [31:0] wd = 0; wire [31:0] rd1, rd2; reg [31:0] m [0:31];
    regfile dut (.clk(clk), .we(we), .ra1(ra1), .ra2(ra2), .wa(wa), .wd(wd), .rd1(rd1), .rd2(rd2));
${CLK}`, `        @(negedge clk); we = 1; m[0] = 0;
        for (i = 0; i < 32; i = i + 1) begin wa = i; wd = $random; if (i) m[i] = wd; @(negedge clk); end
        for (i = 0; i < 1500; i = i + 1) begin
            we = $random; wa = $random; wd = $random; ra1 = (i % 3 == 0) ? wa : $random; ra2 = (i % 5 == 0) ? wa : $random;
            if (i % 11 == 0) begin wa = 0; ra1 = 0; end
            if (we && wa != 0) m[wa] = wd;
            #1; if (we || ra1 != wa) check(rd1 === m[ra1]); if (we || ra2 != wa) check(rd2 === m[ra2]);
            if (!we) begin check(rd1 === m[ra1]); check(rd2 === m[ra2]); end
            @(negedge clk);
        end`),
  },
  stack: {
    d: 'A stack (last in, first out) with 8 places of 8 bits. `push` puts `din` on top and `pop` removes the top word. `top` shows the top word while `empty` is 0. A push when full and a pop when empty do nothing. `push` and `pop` are never 1 together.',
    hints: ['Keep the number of stored words in a 4-bit register, from 0 to 8.', 'A push writes to `mem[count]`. The top word is at `mem[count - 1]`.'],
    head: `module stack8 (
    input  wire       clk, rst, push, pop,
    input  wire [7:0] din,
    output wire [7:0] top,
    output wire       full, empty
);`,
    body: `    reg [7:0] mem [0:7];
    reg [3:0] count;                        // 0 to 8 words
    wire [2:0] last = count[2:0] - 3'd1;    // place of the top word
    assign empty = (count == 4'd0);
    assign full  = (count == 4'd8);
    assign top   = mem[last];
    always @(posedge clk)
        if (rst)                 count <= 4'd0;
        else if (push && !full)  begin mem[count[2:0]] <= din; count <= count + 4'd1; end
        else if (pop && !empty)  count <= count - 4'd1;`,
    note: 'One pointer is enough for a stack, while a FIFO needs two. The word itself is never erased, only the count moves.',
    tb: tb(`    reg clk = 0, rst = 1, push = 0, pop = 0; reg [7:0] din = 0; wire [7:0] top; wire full, empty; reg [7:0] m [0:7]; integer n = 0, k;
    stack8 dut (.clk(clk), .rst(rst), .push(push), .pop(pop), .din(din), .top(top), .full(full), .empty(empty));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 2000; i = i + 1) begin
            k = $random & 7; push = (i / 50) % 2 ? k < 2 : k < 5; pop = !push && k < 7; din = $random; #1;
            check(empty === (n == 0)); check(full === (n == 8)); if (n > 0) check(top === m[n-1]);
            if (push && n < 8) begin m[n] = din; n = n + 1; end else if (pop && n > 0) n = n - 1;
            @(negedge clk);
        end`),
  },
  'pipe-reg': {
    d: 'One pipeline stage with valid/ready flow control on both sides. A word moves when valid and ready are both 1 at the clock edge. Keep a stored word stable until the next stage takes it. The stage must reach full speed: when `out_ready` stays 1, it takes a new word on every clock.',
    hints: ['You need one data register and one valid bit.', 'The stage can take a word when it is empty, or when its word leaves in this clock: `in_ready = !out_valid || out_ready`.', 'When `in_ready` is 1, load both the data and `in_valid`.'],
    head: `module pipe_reg (
    input  wire       clk, rst,
    input  wire       in_valid,
    output wire       in_ready,
    input  wire [7:0] in_data,
    output reg        out_valid,
    input  wire       out_ready,
    output reg  [7:0] out_data
);`,
    body: `    assign in_ready = !out_valid || out_ready;
    always @(posedge clk)
        if (rst)           out_valid <= 1'b0;
        else if (in_ready) out_valid <= in_valid;
    always @(posedge clk)
        if (in_ready && in_valid) out_data <= in_data;`,
    note: 'Ready passes through this stage as a combinational path. In a long pipeline that path gets slow. The skid buffer problem breaks it.',
    tb: tb(`    reg clk = 0, rst = 1, in_valid = 0, out_ready = 0; reg [7:0] in_data = 0; wire in_ready, out_valid; wire [7:0] out_data;
    reg [7:0] m [0:4095]; integer w = 0, r = 0;
    pipe_reg dut (.clk(clk), .rst(rst), .in_valid(in_valid), .in_ready(in_ready), .in_data(in_data), .out_valid(out_valid), .out_ready(out_ready), .out_data(out_data));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0; #1 check(out_valid === 1'b0);
        for (i = 0; i < 2000; i = i + 1) begin
            in_valid = (i / 100) % 3 == 0 ? 1 : $random; out_ready = (i / 100) % 2 == 0 ? 1 : $random; in_data = $random; #1;
            check(out_valid === (w > r)); check(in_ready === (w == r || out_ready));
            if (w > r) check(out_data === m[r]);
            if (out_valid && out_ready) r = r + 1;
            if (in_valid && in_ready) begin m[w] = in_data; w = w + 1; end
            @(negedge clk);
        end
        check(r > 700);`),
  },
  skid: {
    d: 'Build a valid/ready stage in which `in_ready` comes from a register, so no combinational path runs from `out_ready` to `in_ready`. No word may be lost, doubled or reordered, a waiting output word must stay stable, and with `out_ready` = 1 it must take one word on every clock.',
    hints: ['When the output stops, one more word is already on its way in. You need a second place to keep it.', 'So: an output register and a spare register. `in_ready` is simply "the spare is empty".', 'If the output can move, refill it from the spare first, and only then from the input.'],
    head: `module skid (
    input  wire       clk, rst,
    input  wire       in_valid,
    output wire       in_ready,
    input  wire [7:0] in_data,
    output reg        out_valid,
    input  wire       out_ready,
    output reg  [7:0] out_data
);`,
    body: `    reg       spare_valid;
    reg [7:0] spare;
    assign in_ready = !spare_valid;                 // straight from a register

    wire move = !out_valid || out_ready;            // the output register is free after this clock
    always @(posedge clk)
        if (rst) begin
            out_valid <= 1'b0; spare_valid <= 1'b0; out_data <= 8'd0; spare <= 8'd0;
        end else if (move) begin
            out_valid   <= spare_valid || in_valid;
            out_data    <= spare_valid ? spare : in_data;
            spare_valid <= 1'b0;
        end else if (in_valid && in_ready) begin    // output blocked: put the word aside
            spare       <= in_data;
            spare_valid <= 1'b1;
        end`,
    note: 'It costs one extra word of storage and makes the ready path short again. AXI designs call this a register slice.',
    tb: tb(`    reg clk = 0, rst = 1, in_valid = 0, out_ready = 0; reg [7:0] in_data = 0; wire in_ready, out_valid; wire [7:0] out_data;
    reg [7:0] m [0:4095]; integer w = 0, r = 0; reg rdy0, held = 0; reg [7:0] kept = 0;
    skid dut (.clk(clk), .rst(rst), .in_valid(in_valid), .in_ready(in_ready), .in_data(in_data), .out_valid(out_valid), .out_ready(out_ready), .out_data(out_data));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0; #1 check(out_valid === 1'b0); check(in_ready === 1'b1);
        for (i = 0; i < 2000; i = i + 1) begin
            in_valid = (i / 100) % 3 == 0 ? 1 : $random; in_data = $random;
            out_ready = 0; #1 rdy0 = in_ready; out_ready = 1; #1 check(in_ready === rdy0);   // must not depend on out_ready
            out_ready = (i / 100) % 2 == 0 ? 1 : $random; #1;
            if (held) begin check(out_valid === 1'b1); check(out_data === kept); end
            if ((i / 100) % 2 == 0 && i % 100 > 3) check(in_ready === 1'b1);
            if (out_valid === 1'b1) begin check(w > r); check(out_data === m[r]); end
            held = out_valid && !out_ready; kept = out_data;
            if (out_valid && out_ready) r = r + 1;
            if (in_valid && in_ready) begin m[w] = in_data; w = w + 1; end
            @(negedge clk);
        end
        check(r > 700); in_valid = 0; out_ready = 1; repeat (4) begin #1 if (out_valid === 1'b1) begin check(out_data === m[r]); r = r + 1; end @(negedge clk); end check(r == w);`),
  },
  sync2: {
    d: '`async_in` comes from another clock or from a pin. Pass it through two flip-flops in a row and give the second one out as `sync_out`. The output follows the input two clock edges later.',
    hints: ['Declare one extra register for the first stage.', 'Use nonblocking assignments, so the second stage gets the old value of the first.'],
    head: `module sync2 (
    input  wire clk,
    input  wire async_in,
    output reg  sync_out
);`,
    body: `    reg meta;                   // may go metastable; nothing else may use it
    always @(posedge clk) begin
        meta     <= async_in;
        sync_out <= meta;
    end`,
    note: 'The first flip-flop may hang between 0 and 1 for a moment. It gets a whole clock to settle before the second one looks. Never synchronise a multi-bit number this way: its bits can arrive in different clocks.',
    tb: tb(`    reg clk = 0, async_in = 0; wire sync_out; reg [1:0] h = 0;
    sync2 dut (.clk(clk), .async_in(async_in), .sync_out(sync_out));
${CLK}`, `        repeat (3) @(negedge clk);
        for (i = 0; i < 400; i = i + 1) begin
            async_in = $random; h = {h[0], async_in}; @(negedge clk); check(sync_out === h[1]);
        end`),
  },
  'reset-sync': {
    d: 'Make a reset that starts at once and ends in step with the clock. When `arst_n` goes to 0, `rst_n` becomes 0 immediately. After `arst_n` goes back to 1, `rst_n` returns to 1 on the second rising clock edge.',
    hints: ['Use two flip-flops with `arst_n` as their asynchronous reset.', 'The data input of the first one is the constant 1. It moves through both stages after the reset ends.'],
    head: `module reset_sync (
    input  wire clk, arst_n,
    output reg  rst_n
);`,
    body: `    reg first;
    always @(posedge clk or negedge arst_n)
        if (!arst_n) begin
            first <= 1'b0; rst_n <= 1'b0;
        end else begin
            first <= 1'b1; rst_n <= first;
        end`,
    note: 'If a reset ended right at a clock edge, some flip-flops would leave it one clock before others. This circuit prevents that. Every clock domain needs its own copy.',
    tb: tb(`    reg clk = 0, arst_n = 1; wire rst_n;
    reset_sync dut (.clk(clk), .arst_n(arst_n), .rst_n(rst_n));
${CLK}`, `        for (i = 0; i < 40; i = i + 1) begin
            @(posedge clk); #(1 + i % 8) arst_n = 0; #1 check(rst_n === 1'b0);
            repeat (i % 3) @(negedge clk); check(rst_n === 1'b0);
            @(posedge clk); #(1 + (i * 3) % 8) arst_n = 1; #1 check(rst_n === 1'b0);
            @(posedge clk); #1 check(rst_n === 1'b0);
            @(posedge clk); #1 check(rst_n === 1'b1);
            repeat (3) @(negedge clk); check(rst_n === 1'b1);
        end`),
  },
  'pulse-cross': {
    d: '`pulse_a` is 1 for one clock of `clk_a`. For every such pulse, make exactly one pulse on `pulse_b`, one clock of `clk_b` long. Either clock can be the faster one. Pulses on the a side are far enough apart. The reset is active high and used on both sides.',
    hints: ['A short pulse can fall between two edges of a slower clock. A level that stays cannot.', 'On the a side, flip a bit for each pulse. On the b side, synchronise that bit with two flip-flops.', 'Every change of the synchronised bit is one pulse: XOR it with its value from the clock before.'],
    head: `module pulse_cross (
    input  wire clk_a, clk_b, rst,
    input  wire pulse_a,
    output wire pulse_b
);`,
    body: `    reg flip;                           // changes once per pulse
    always @(posedge clk_a or posedge rst)
        if (rst)          flip <= 1'b0;
        else if (pulse_a) flip <= ~flip;

    reg [2:0] s;                        // two flops to synchronise, one to remember
    always @(posedge clk_b or posedge rst)
        if (rst) s <= 3'd0;
        else     s <= {s[1:0], flip};
    assign pulse_b = s[2] ^ s[1];`,
    note: 'Called a toggle synchroniser. If pulses can come close together, add an acknowledge back to the a side, or use an asynchronous FIFO.',
    tb: `\`timescale 1ns/1ps
module tb;
    reg clk_a = 0, clk_b = 0, rst = 1, pulse_a = 0; wire pulse_b;
    integer half_b = 17, sent = 0, got = 0, i, errors = 0;
    pulse_cross dut (.clk_a(clk_a), .clk_b(clk_b), .rst(rst), .pulse_a(pulse_a), .pulse_b(pulse_b));
    always #5 clk_a = ~clk_a;
    always #(half_b) clk_b = ~clk_b;
    always @(negedge clk_b) if (!rst && pulse_b === 1'b1) got = got + 1;
    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb);
        #60 @(negedge clk_a); rst = 0;
        for (i = 0; i < 60; i = i + 1) begin
            if (i == 30) half_b = 2;            // now clk_b is the faster one
            @(negedge clk_a); pulse_a = 1; @(negedge clk_a); pulse_a = 0; sent = sent + 1;
            repeat (22 + i % 5) @(negedge clk_a);
            if (got != sent) begin
                errors = errors + 1; if (errors <= 5) $display("%0d pulses sent, %0d received, at %0d ns", sent, got, $time); got = sent;
            end
        end
        if (errors == 0) $display("PASS"); else $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
`,
  },
  'bug-latch': {
    d: '`y` should be `a` for op 0, `b` for op 1, `a & b` for op 2, and 0 for op 3. In simulation, op 3 shows whatever was there before, and synthesis reports a latch. Fix it.',
    hints: ['What is `y` told to do when `op` is 3?', 'In a combinational block, every path must give the output a value.'],
    starter: `module pick (
    input  wire [7:0] a, b,
    input  wire [1:0] op,
    output reg  [7:0] y
);
    always @(*)
        case (op)
            2'd0: y = a;
            2'd1: y = b;
            2'd2: y = a & b;
        endcase
endmodule
`,
    solution: `module pick (
    input  wire [7:0] a, b,
    input  wire [1:0] op,
    output reg  [7:0] y
);
    always @(*)
        case (op)
            2'd0:    y = a;
            2'd1:    y = b;
            2'd2:    y = a & b;
            default: y = 8'd0;      // was missing
        endcase
endmodule
`,
    note: 'When a path gives no value, y has to keep the old one, and only a latch can do that. A default value at the top of the block works too. SystemVerilog\'s always_comb lets tools warn you.',
    tb: tb(`    reg [7:0] a, b; reg [1:0] op; wire [7:0] y;
    pick dut (.a(a), .b(b), .op(op), .y(y));`, `        for (i = 0; i < 200; i = i + 1) begin
            a = $random; b = $random; op = i; #10;
            check(y === (op == 0 ? a : op == 1 ? b : op == 2 ? (a & b) : 8'd0));
        end`),
  },
  'bug-shift': {
    d: '`out` should be `in`, delayed by three clocks. The simulation shows a delay of only one clock. Fix it.',
    hints: ['Read the three lines as a program that runs from top to bottom. What does `s2` get?', 'Nonblocking assignments read all old values first and write afterwards.'],
    starter: `module delay3 (
    input  wire       clk,
    input  wire [7:0] in,
    output reg  [7:0] out
);
    reg [7:0] s1, s2;
    always @(posedge clk) begin
        s1  = in;
        s2  = s1;
        out = s2;
    end
endmodule
`,
    solution: `module delay3 (
    input  wire       clk,
    input  wire [7:0] in,
    output reg  [7:0] out
);
    reg [7:0] s1, s2;
    always @(posedge clk) begin
        s1  <= in;              // <= instead of =
        s2  <= s1;
        out <= s2;
    end
endmodule
`,
    note: 'With =, the new value runs through all three lines in the same clock. The rule: <= in clocked blocks, = in combinational blocks.',
    tb: tb(`    reg clk = 0; reg [7:0] in = 0; wire [7:0] out; reg [7:0] h1 = 0, h2 = 0, h3 = 0;
    delay3 dut (.clk(clk), .in(in), .out(out));
${CLK}`, `        repeat (4) @(negedge clk);
        for (i = 0; i < 200; i = i + 1) begin
            in = $random; h3 = h2; h2 = h1; h1 = in; @(negedge clk); check(out === h3);
        end`),
  },
  'bug-average': {
    d: '`avg` should be the average of two unsigned 8-bit numbers, rounded down. For 200 and 100 it gives 22 instead of 150. Fix it.',
    hints: ['200 + 100 is 300. How many bits does that need?', 'Verilog adds with the width of the widest operand or the target, here 8 bits. Make one operand 9 bits wide.'],
    starter: `module average (
    input  wire [7:0] a, b,
    output wire [7:0] avg
);
    assign avg = (a + b) >> 1;
endmodule
`,
    solution: `module average (
    input  wire [7:0] a, b,
    output wire [7:0] avg
);
    wire [8:0] sum = a + b;     // the 9-bit target keeps the carry
    assign avg = sum[8:1];
endmodule
`,
    note: 'The carry was lost before the shift. Whenever you add, ask where the carry goes. 300 - 256 = 44, and half of that is the 22 from the question.',
    tb: tb(`    reg [7:0] a, b; wire [7:0] avg; integer t;
    average dut (.a(a), .b(b), .avg(avg));`, `        for (i = 0; i < 1000; i = i + 1) begin
            a = (i == 0) ? 200 : $random; b = (i == 0) ? 100 : $random; #10; t = a; t = (t + b) / 2; check(avg === t[7:0]);
        end`),
  },
  'bug-signed': {
    d: '`y` should be the larger of two signed 8-bit numbers. For -1 and 1 it returns -1. Fix it without changing the ports.',
    hints: ['The ports are unsigned. What is `8\'b1111_1111` as an unsigned number?', 'Wrap both operands of the comparison in `$signed()`.'],
    starter: `module max_s (
    input  wire [7:0] a, b,     // signed numbers
    output wire [7:0] y
);
    assign y = (a > b) ? a : b;
endmodule
`,
    solution: `module max_s (
    input  wire [7:0] a, b,     // signed numbers
    output wire [7:0] y
);
    assign y = ($signed(a) > $signed(b)) ? a : b;
endmodule
`,
    note: 'Bits have no sign of their own: the operator decides, from the declared types. A comment does not change the type.',
    tb: tb(`    reg [7:0] a, b; wire [7:0] y; integer sa, sb;
    max_s dut (.a(a), .b(b), .y(y));`, `        for (i = 0; i < 1000; i = i + 1) begin
            a = (i == 0) ? 8'hFF : $random; b = (i == 0) ? 8'h01 : $random; #10;
            sa = a[7] ? a - 256 : a; sb = b[7] ? b - 256 : b; check(y === (sa > sb ? a : b));
        end`),
  },
  'bug-fifo': {
    d: 'This 4-word FIFO works until it is written while full. Then words disappear. There are two mistakes. Fix both, and keep `full` and `empty` as they are defined: a write when full and a read when empty must do nothing.',
    hints: ['Look at what guards the write. What happens to `wp` when a fifth word arrives?', 'The second mistake is of the same kind, on the read side.'],
    starter: `module fifo4 (
    input  wire       clk, rst, wr, rd,
    input  wire [7:0] din,
    output wire [7:0] dout,
    output wire       full, empty
);
    reg [7:0] mem [0:3];
    reg [2:0] wp, rp;
    assign empty = (wp == rp);
    assign full  = (wp[2] != rp[2]) && (wp[1:0] == rp[1:0]);
    assign dout  = mem[rp[1:0]];
    always @(posedge clk)
        if (rst) begin
            wp <= 3'd0; rp <= 3'd0;
        end else begin
            if (wr) begin mem[wp[1:0]] <= din; wp <= wp + 3'd1; end
            if (rd) rp <= rp + 3'd1;
        end
endmodule
`,
    solution: `module fifo4 (
    input  wire       clk, rst, wr, rd,
    input  wire [7:0] din,
    output wire [7:0] dout,
    output wire       full, empty
);
    reg [7:0] mem [0:3];
    reg [2:0] wp, rp;
    assign empty = (wp == rp);
    assign full  = (wp[2] != rp[2]) && (wp[1:0] == rp[1:0]);
    assign dout  = mem[rp[1:0]];
    always @(posedge clk)
        if (rst) begin
            wp <= 3'd0; rp <= 3'd0;
        end else begin
            if (wr && !full)  begin mem[wp[1:0]] <= din; wp <= wp + 3'd1; end
            if (rd && !empty) rp <= rp + 3'd1;
        end
endmodule
`,
    note: 'A FIFO should protect itself, even if the block that writes promises to look at full. In real projects, assertions on "write while full" find the block that broke the promise.',
    tb: tb(`    reg clk = 0, rst = 1, wr = 0, rd = 0; reg [7:0] din = 0; wire [7:0] dout; wire full, empty; reg [7:0] m [0:4095]; integer w = 0, r = 0, n;
    fifo4 dut (.clk(clk), .rst(rst), .wr(wr), .rd(rd), .din(din), .dout(dout), .full(full), .empty(empty));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 2000; i = i + 1) begin
            wr = ($random & 3) > ((i / 50) % 3); rd = ($random & 3) > (2 - (i / 50) % 3); din = $random; #1;
            n = w - r; check(empty === (n == 0)); check(full === (n == 4)); if (n > 0) check(dout === m[r]);
            if (wr && n < 4) begin m[w] = din; w = w + 1; end
            if (rd && n > 0) r = r + 1;
            @(negedge clk);
        end`),
  },
  'bug-fsm': {
    d: 'A request/acknowledge handshake: raise `req` after `start`, hold it until `ack` is 1, then lower it, wait until `ack` is 0 again, and make `done` 1 for one clock. The first transfer works, but every later one hangs. Fix it.',
    hints: ['Follow the states after the first `done`. Which state comes next?', 'A state that nothing leaves is a trap. `FINISH` should last one clock only.'],
    starter: `module handshake (
    input  wire clk, rst, start, ack,
    output wire req, done
);
    localparam IDLE = 2'd0, ASK = 2'd1, RELEASE = 2'd2, FINISH = 2'd3;
    reg [1:0] state;
    always @(posedge clk)
        if (rst) state <= IDLE;
        else case (state)
            IDLE:    if (start) state <= ASK;
            ASK:     if (ack)   state <= RELEASE;
            RELEASE: if (!ack)  state <= FINISH;
            FINISH:  if (rst)   state <= IDLE;
        endcase
    assign req  = (state == ASK);
    assign done = (state == FINISH);
endmodule
`,
    solution: `module handshake (
    input  wire clk, rst, start, ack,
    output wire req, done
);
    localparam IDLE = 2'd0, ASK = 2'd1, RELEASE = 2'd2, FINISH = 2'd3;
    reg [1:0] state;
    always @(posedge clk)
        if (rst) state <= IDLE;
        else case (state)
            IDLE:    if (start) state <= ASK;
            ASK:     if (ack)   state <= RELEASE;
            RELEASE: if (!ack)  state <= FINISH;
            FINISH:             state <= IDLE;      // always leave after one clock
        endcase
    assign req  = (state == ASK);
    assign done = (state == FINISH);
endmodule
`,
    note: 'The inner if (rst) could never be true, because the outer if already handles reset. Draw the state diagram: a state without an arrow going out is easy to see there.',
    tb: tb(`    reg clk = 0, rst = 1, start = 0, ack = 0; wire req, done; integer k;
    handshake dut (.clk(clk), .rst(rst), .start(start), .ack(ack), .req(req), .done(done));
${CLK}`, `        repeat (2) @(negedge clk); rst = 0;
        for (i = 0; i < 50; i = i + 1) begin
            repeat (i % 3) begin @(negedge clk); check(req === 1'b0); check(done === 1'b0); end
            start = 1; @(negedge clk); start = 0; check(req === 1'b1);
            repeat (i % 4) begin @(negedge clk); check(req === 1'b1); check(done === 1'b0); end
            ack = 1; @(negedge clk); check(req === 1'b0); check(done === 1'b0);
            repeat (i % 2) begin @(negedge clk); check(req === 1'b0); check(done === 1'b0); end
            ack = 0; @(negedge clk); check(done === 1'b1); check(req === 1'b0);
            @(negedge clk); check(done === 1'b0);
        end`),
  },
  'wave-gate': {
    d: 'This circuit has no clock. Find the rule from the waveform and build it.', wave: wGate,
    hints: ['Write down the four input combinations where `y` is 1.', 'Count how many inputs are 1 in those four.'],
    head: `module wave_gate (
    input  wire a, b, c,
    output wire y
);`,
    body: `    assign y = (a & b) | (a & c) | (b & c);`,
    note: 'This is the majority function: y is 1 when at least two inputs are 1. It is also the carry out of a full adder.',
    tb: tb(`    reg a = 0, b = 0, c = 0; wire y;
    wave_gate dut (.a(a), .b(b), .c(c), .y(y));`, `        // the waveform from the question
${replay(wGate, ['y'])}`),
  },
  'wave-toggle': {
    d: '`q` changes only at rising clock edges, and `rst` is a synchronous reset. Find out what `t` does, then build the circuit.', wave: wToggle,
    hints: ['Look at the clock edges where `t` is 0. What does `q` do?', 'When `t` is 1, compare `q` before and after the edge.'],
    head: `module wave_toggle (
    input  wire clk, rst, t,
    output reg  q
);`,
    body: `    always @(posedge clk)
        if (rst)    q <= 1'b0;
        else if (t) q <= ~q;`,
    note: 'A T flip-flop: t = 1 inverts q, t = 0 holds it. With t always 1, it divides the clock by two.',
    tb: tb(`    reg clk = 0, rst = 1, t = 0, want; wire q;
    wave_toggle dut (.clk(clk), .rst(rst), .t(t), .q(q));
${CLK}`, `        @(negedge clk);
        // the waveform from the question
${replay(wToggle, ['q'])}
        // and then random values
        want = q;
        for (i = 0; i < 200; i = i + 1) begin t = $random; rst = ($random & 15) == 0; want = rst ? 1'b0 : want ^ t; @(negedge clk); check(q === want); end`),
  },
  'wave-count': {
    d: 'A 3-bit counter with a synchronous reset. Find out what `en` does and where the counter starts again.', wave: wCount,
    hints: ['Which value comes after 5?', 'In one clock, `en` is 0. Look at `q` before and after that edge.'],
    head: `module wave_count (
    input  wire       clk, rst, en,
    output reg  [2:0] q
);`,
    body: `    always @(posedge clk)
        if (rst)     q <= 3'd0;
        else if (en) q <= (q == 3'd5) ? 3'd0 : q + 3'd1;`,
    note: 'It counts 0 to 5, which is six states. Pairs like this and a decade counter show seconds and minutes on a digital clock.',
    tb: tb(`    reg clk = 0, rst = 1, en = 0; wire [2:0] q; integer want;
    wave_count dut (.clk(clk), .rst(rst), .en(en), .q(q));
${CLK}`, `        @(negedge clk);
        // the waveform from the question
${replay(wCount, ['q'])}
        // and then random values
        want = q;
        for (i = 0; i < 300; i = i + 1) begin en = $random; rst = ($random & 31) == 0; want = rst ? 0 : en ? (want + 1) % 6 : want; @(negedge clk); check(q === want[2:0]); end`),
  },
  'wave-pulse': {
    d: '`p` is a registered output, and `rst` is a synchronous reset. Find out which event on `d` makes the pulse.', wave: wPulse,
    hints: ['`p` never rises while `d` is 1.', 'Compare `d` at the edge that starts the pulse with `d` at the edge before.'],
    head: `module wave_pulse (
    input  wire clk, rst, d,
    output reg  p
);`,
    body: `    reg last;
    always @(posedge clk)
        if (rst) begin last <= 1'b0; p <= 1'b0; end
        else     begin last <= d;    p <= last & ~d; end`,
    note: 'A falling-edge detector: d was 1 at the last clock edge and is 0 now. Swap the inversion and it finds rising edges.',
    tb: tb(`    reg clk = 0, rst = 1, d = 0, last; wire p;
    wave_pulse dut (.clk(clk), .rst(rst), .d(d), .p(p));
${CLK}`, `        @(negedge clk);
        // the waveform from the question
${replay(wPulse, ['p'])}
        // and then random values
        last = d;
        for (i = 0; i < 300; i = i + 1) begin d = $random; @(negedge clk); check(p === (last && !d)); last = d; end`),
  },
}

for (const b of Object.values(BODY)) {
  if (b.head) {
    b.starter = `${b.head}\n    // write your code here\n\nendmodule\n`
    b.solution = `${b.head}\n${b.body}\nendmodule\n`
  }
}
