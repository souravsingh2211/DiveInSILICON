`timescale 1ns/1ps
// Self-checking testbench that runs in Icarus Verilog. A software queue is the reference model.
// Four kinds of random traffic (mostly write, mostly read, even, all at once) make sure the FIFO fills and drains.
module tb_fifo;
    localparam WIDTH = 8, AW = 3, DEPTH = 1 << AW;
    reg clk = 0, rst = 1, wr = 0, rd = 0;
    reg  [WIDTH-1:0] din = 0;
    wire [WIDTH-1:0] dout;
    wire full, empty, afull;
    wire [AW:0] count;

    sync_fifo #(.WIDTH(WIDTH), .AW(AW), .AFULL(2)) dut (.clk(clk), .rst(rst), .wr_en(wr), .wr_data(din), .rd_en(rd),
        .rd_data(dout), .full(full), .empty(empty), .almost_full(afull), .count(count));
    always #5 clk = ~clk;

    // reference queue
    reg [WIDTH-1:0] q [0:DEPTH-1];
    integer head = 0, n = 0, errors = 0, checks = 0, i, mode, pw, pr;
    integer full_wr = 0, empty_rd = 0, both = 0, full_both = 0;      // interesting cases that were hit

    task fail(input [8*20:1] what);
        begin errors = errors + 1; if (errors <= 10) $display("mismatch in %0s at %0t (model holds %0d)", what, $time, n); end
    endtask

    task check;                                     // outputs must match the model in every cycle
        begin
            checks = checks + 1;
            if (count !== n)                 fail("count");
            if (full  !== (n == DEPTH))      fail("full");
            if (empty !== (n == 0))          fail("empty");
            if (afull !== (n >= DEPTH - 2))  fail("almost_full");
            if (n > 0 && dout !== q[head])   fail("rd_data");
        end
    endtask

    task cycle(input w, input r, input [WIDTH-1:0] d);
        reg w_ok, r_ok;
        begin
            wr = w; rd = r; din = d; #1 check;
            w_ok = w && n < DEPTH; r_ok = r && n > 0;
            if (w && n == DEPTH) full_wr = full_wr + 1;
            if (r && n == 0)     empty_rd = empty_rd + 1;
            if (w_ok && r_ok)    both = both + 1;
            if (w && r && n == DEPTH) full_both = full_both + 1;
            @(negedge clk);
            if (w_ok) q[(head + n) % DEPTH] = d;
            if (r_ok) head = (head + 1) % DEPTH;
            if (w_ok) n = n + 1;
            if (r_ok) n = n - 1;
        end
    endtask

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_fifo);
        repeat (3) @(negedge clk); rst = 0;
        for (i = 0; i < DEPTH + 2; i = i + 1) cycle(1, 0, 8'h10 + i);    // fill, then two writes too many
        for (i = 0; i < DEPTH + 2; i = i + 1) cycle(0, 1, 0);            // drain, then two reads too many
        for (i = 0; i < 6000; i = i + 1) begin
            if (i % 50 == 0) begin
                mode = $random & 3;
                pw = (mode == 0) ? 90 : (mode == 1) ? 20 : (mode == 2) ? 50 : 100;
                pr = (mode == 0) ? 20 : (mode == 1) ? 90 : (mode == 2) ? 50 : 100;
            end
            cycle(({$random} % 100) < pw, ({$random} % 100) < pr, $random);
        end
        rst = 1; wr = 0; rd = 0; @(negedge clk); rst = 0; n = 0; head = 0;   // reset while in use
        #1 check;
        if (full_wr == 0 || empty_rd == 0 || both == 0 || full_both == 0) begin
            errors = errors + 1; $display("a corner case was never reached");
        end
        if (errors == 0) $display("PASS: %0d cycles checked, 0 errors", checks);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
