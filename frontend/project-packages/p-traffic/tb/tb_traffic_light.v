`timescale 1ns/1ps
// Checks the order and length of every state, that both roads are never open together,
// and that a pedestrian request is always served.
module tb_traffic_light;
    reg clk = 0, rst = 1, tick = 0, ped_req = 0;
    wire [2:0] ns, ew;
    wire walk, ped_wait;
    integer errors = 0, checks = 0, i, wait_ticks;

    traffic_light #(.GREEN(8), .YELLOW(3), .ALLRED(1), .WALK(5)) dut (
        .clk(clk), .rst(rst), .tick(tick), .ped_req(ped_req),
        .ns_light(ns), .ew_light(ew), .walk(walk), .ped_wait(ped_wait));

    always #5 clk = ~clk;

    task one_tick;                              // three idle clocks, then one tick
        begin
            repeat (3) @(negedge clk);
            tick = 1; @(negedge clk); tick = 0;
        end
    endtask

    task expect_for(input integer n, input [2:0] ens, input [2:0] eew, input ewalk);
        integer k;
        for (k = 0; k < n; k = k + 1) begin
            checks = checks + 1;
            if (ns !== ens || ew !== eew || walk !== ewalk) begin
                errors = errors + 1;
                $display("FAIL at %0t: ns=%b ew=%b walk=%b, want %b %b %b", $time, ns, ew, walk, ens, eew, ewalk);
            end
            one_tick;
        end
    endtask

    // safety: a road may leave red only while the other road is red and nobody is crossing
    always @(posedge clk) if (!rst) begin
        if ((ns != 3'b100 && ew != 3'b100) || (walk && (ns != 3'b100 || ew != 3'b100))) begin
            errors = errors + 1; $display("UNSAFE at %0t: ns=%b ew=%b walk=%b", $time, ns, ew, walk);
        end
    end

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_traffic_light);
        repeat (3) @(negedge clk); rst = 0;
        expect_for(1, 3'b100, 3'b100, 0);       // all red after reset
        expect_for(8, 3'b001, 3'b100, 0);       // north-south green
        expect_for(3, 3'b010, 3'b100, 0);
        expect_for(1, 3'b100, 3'b100, 0);
        expect_for(8, 3'b100, 3'b001, 0);       // east-west green
        ped_req = 1; @(negedge clk); ped_req = 0;
        expect_for(3, 3'b100, 3'b010, 0);
        expect_for(1, 3'b100, 3'b100, 0);
        expect_for(5, 3'b100, 3'b100, 1);       // walk
        expect_for(8, 3'b001, 3'b100, 0);       // then north-south again
        for (i = 0; i < 40; i = i + 1) begin    // requests at random moments
            repeat ($random & 31) one_tick;
            ped_req = 1; @(negedge clk); ped_req = 0;
            wait_ticks = 0;
            while (ped_wait && wait_ticks < 100) begin one_tick; wait_ticks = wait_ticks + 1; end
            checks = checks + 1;
            if (!walk || wait_ticks >= 100) begin errors = errors + 1; $display("FAIL: request %0d not served", i); end
        end
        if (errors == 0) $display("PASS: %0d checks, 0 errors", checks);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
