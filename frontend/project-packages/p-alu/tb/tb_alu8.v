`timescale 1ns/1ps
// Self-checking testbench: corner cases for every operation, then random tests.
// The reference model uses wide integer arithmetic, not a copy of the RTL.
module tb_alu8;
    reg  [7:0] a, b;
    reg  [3:0] op;
    wire [7:0] y;
    wire       zero, negative, carry, overflow;
    integer    i, j, k, errors, tests, seed;

    alu8 dut (.a(a), .b(b), .op(op), .y(y), .zero(zero), .negative(negative), .carry(carry), .overflow(overflow));

    reg [7:0] ey;
    reg       ec, ev;
    integer   ua, ub, sa, sb, r;

    task check;
        begin
            #1;
            ua = a; ub = b;
            sa = a[7] ? ua - 256 : ua;
            sb = b[7] ? ub - 256 : ub;
            ec = 0; ev = 0; ey = 0;
            case (op)
                0: begin ey = ua + ub; ec = (ua + ub) > 255; r = sa + sb; ev = (r > 127) || (r < -128); end
                1: begin ey = ua - ub; ec = ua < ub;         r = sa - sb; ev = (r > 127) || (r < -128); end
                2: ey = a & b;
                3: ey = a | b;
                4: ey = a ^ b;
                5: ey = ua * (1 << (ub % 8));
                6: ey = ua / (1 << (ub % 8));
                7: begin                                    // divide, rounding toward minus infinity
                       r = 1 << (ub % 8);
                       ey = (sa >= 0) ? sa / r : -((-sa + r - 1) / r);
                   end
                8: ey = (sa < sb) ? 1 : 0;
                9: ey = (ua < ub) ? 1 : 0;
                default: ey = 0;
            endcase
            tests = tests + 1;
            if (y !== ey || carry !== ec || overflow !== ev || zero !== (ey == 0) || negative !== ey[7]) begin
                errors = errors + 1;
                if (errors <= 10)
                    $display("FAIL op=%0d a=%h b=%h  y=%h (want %h) c=%b (%b) v=%b (%b)", op, a, b, y, ey, carry, ec, overflow, ev);
            end
        end
    endtask

    function [7:0] corner(input integer n);
        case (n)
            0: corner = 8'h00;  1: corner = 8'h01;  2: corner = 8'h7F;
            3: corner = 8'h80;  4: corner = 8'hFF;  default: corner = 8'h55;
        endcase
    endfunction

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_alu8);
        errors = 0; tests = 0; seed = 42;
        for (k = 0; k < 16; k = k + 1)
            for (i = 0; i < 6; i = i + 1)
                for (j = 0; j < 6; j = j + 1) begin
                    op = k; a = corner(i); b = corner(j); check;
                end
        for (i = 0; i < 5000; i = i + 1) begin
            op = $random(seed); a = $random(seed); b = $random(seed); check;
        end
        if (errors == 0) $display("PASS: %0d tests, 0 errors", tests);
        else             $display("FAILED: %0d of %0d tests", errors, tests);
        $finish;
    end
endmodule
