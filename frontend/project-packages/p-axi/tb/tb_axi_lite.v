`timescale 1ns/1ps
// Plain Verilog testbench that runs in Icarus: a small bus master, a register model and protocol checks.
module tb_axi_lite;
    localparam ID = 32'hD151_0001;
    reg clk = 0, resetn = 0;
    reg  [7:0]  awaddr = 0, araddr = 0;
    reg  [31:0] wdata = 0;
    reg  [3:0]  wstrb = 0;
    reg  awvalid = 0, wvalid = 0, bready = 0, arvalid = 0, rready = 0;
    wire awready, wready, bvalid, arready, rvalid;
    wire [1:0]  bresp, rresp;
    wire [31:0] rdata;

    axi_lite_slave #(.ADDR_W(8), .ID(ID)) dut (
        .aclk(clk), .aresetn(resetn),
        .s_awaddr(awaddr), .s_awvalid(awvalid), .s_awready(awready),
        .s_wdata(wdata), .s_wstrb(wstrb), .s_wvalid(wvalid), .s_wready(wready),
        .s_bresp(bresp), .s_bvalid(bvalid), .s_bready(bready),
        .s_araddr(araddr), .s_arvalid(arvalid), .s_arready(arready),
        .s_rdata(rdata), .s_rresp(rresp), .s_rvalid(rvalid), .s_rready(rready));

    always #5 clk = ~clk;

    integer errors = 0, checks = 0, i, n;
    reg [31:0] model [0:3];

    task expect_eq(input [31:0] got, input [31:0] want, input [8*20-1:0] what);
        begin
            checks = checks + 1;
            if (got !== want) begin
                errors = errors + 1;
                if (errors <= 10) $display("FAIL at %0t: %0s = %h, want %h", $time, what, got, want);
            end
        end
    endtask

    // ---- bus master. Each channel starts after its own delay, so every order happens.
    reg [1:0]  got_bresp, got_rresp;
    reg [31:0] got_rdata;

    task bus_write(input [7:0] a, input [31:0] d, input [3:0] s, input integer da, input integer dw, input integer db);
        fork
            begin
                repeat (da) @(posedge clk);
                awaddr <= a; awvalid <= 1; @(posedge clk);
                while (!awready) @(posedge clk);
                awvalid <= 0; awaddr <= 8'hxx;
            end
            begin
                repeat (dw) @(posedge clk);
                wdata <= d; wstrb <= s; wvalid <= 1; @(posedge clk);
                while (!wready) @(posedge clk);
                wvalid <= 0; wdata <= 32'hxxxx_xxxx; wstrb <= 4'hx;
            end
            begin
                repeat (db) @(posedge clk);
                bready <= 1; @(posedge clk);
                while (!bvalid) @(posedge clk);
                got_bresp = bresp; bready <= 0;
            end
        join
    endtask

    task bus_read(input [7:0] a, input integer da, input integer dr);
        fork
            begin
                repeat (da) @(posedge clk);
                araddr <= a; arvalid <= 1; @(posedge clk);
                while (!arready) @(posedge clk);
                arvalid <= 0; araddr <= 8'hxx;
            end
            begin
                repeat (dr) @(posedge clk);
                rready <= 1; @(posedge clk);
                while (!rvalid) @(posedge clk);
                got_rdata = rdata; got_rresp = rresp; rready <= 0;
            end
        join
    endtask

    // ---- the same transfers, checked against the model
    task write_check(input [7:0] a, input [31:0] d, input [3:0] s, input integer da, input integer dw, input integer db);
        integer k;
        begin
            bus_write(a, d, s, da, dw, db);
            expect_eq(got_bresp, (a < 8'h10) ? 2'b00 : 2'b10, "bresp");
            if (a < 8'h10) for (k = 0; k < 4; k = k + 1) if (s[k]) model[a[3:2]][8*k +: 8] = d[8*k +: 8];
        end
    endtask

    task read_check(input [7:0] a, input integer da, input integer dr);
        begin
            bus_read(a, da, dr);
            expect_eq(got_rresp, (a < 8'h14) ? 2'b00 : 2'b10, "rresp");
            expect_eq(got_rdata, (a < 8'h10) ? model[a[3:2]] : (a < 8'h14) ? ID : 32'd0, "rdata");
        end
    endtask

    // ---- protocol rules for the signals that the slave drives
    reg b_wait = 0, r_wait = 0;
    reg [1:0]  b_old;
    reg [33:0] r_old;
    integer aw_count = 0, w_count = 0, b_count = 0, ar_count = 0, r_count = 0;
    always @(posedge clk) if (resetn) begin
        if (b_wait && (!bvalid || bresp !== b_old)) begin errors = errors + 1; $display("PROTOCOL at %0t: B changed before BREADY", $time); end
        if (r_wait && (!rvalid || {rresp, rdata} !== r_old)) begin errors = errors + 1; $display("PROTOCOL at %0t: R changed before RREADY", $time); end
        if (bvalid && (b_count >= aw_count || b_count >= w_count)) begin errors = errors + 1; $display("PROTOCOL at %0t: response without a complete write", $time); end
        if (rvalid && r_count >= ar_count) begin errors = errors + 1; $display("PROTOCOL at %0t: read data without an address", $time); end
        b_wait <= bvalid && !bready; b_old <= bresp;
        r_wait <= rvalid && !rready; r_old <= {rresp, rdata};
        if (awvalid && awready) aw_count = aw_count + 1;
        if (wvalid && wready)   w_count  = w_count + 1;
        if (bvalid && bready)   b_count  = b_count + 1;
        if (arvalid && arready) ar_count = ar_count + 1;
        if (rvalid && rready)   r_count  = r_count + 1;
    end

    function [7:0] some_addr(input integer r);          // mostly real registers, sometimes a bad address
        some_addr = (r[3:0] < 12) ? {3'd0, r[6:4] % 3'd5, 2'b00} : {r[9:4], 2'b00};
    endfunction

    initial #2_000_000 begin                            // a broken handshake must not hang the test
        $display("FAILED: no end after 2 ms, a handshake never finished"); $finish;
    end

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_axi_lite);
        for (i = 0; i < 4; i = i + 1) model[i] = 0;
        repeat (4) @(posedge clk);
        expect_eq({bvalid, rvalid}, 0, "valid in reset");
        resetn <= 1; @(posedge clk);

        for (i = 0; i < 6; i = i + 1) read_check(4 * i, 0, 0);              // reset values, ID, bad address
        for (i = 0; i < 4; i = i + 1) write_check(4 * i, 32'h11111111 * (i + 1), 4'hF, 0, 0, 0);
        write_check(8'h00, 32'hAABBCCDD, 4'b0101, 3, 0, 0);                 // data first, two bytes only
        write_check(8'h04, 32'hAABBCCDD, 4'b0000, 0, 3, 5);                 // address first, no byte enabled
        write_check(8'h10, 32'hFFFFFFFF, 4'hF, 0, 0, 0);                    // read-only register
        write_check(8'h40, 32'hFFFFFFFF, 4'hF, 0, 0, 0);                    // unused address
        for (i = 0; i < 6; i = i + 1) read_check(4 * i, 0, 2);

        for (n = 0; n < 1500; n = n + 1)                                    // random transfers and delays
            if ($random & 1) write_check(some_addr($random), $random, $random, $random & 3, $random & 3, $random & 7);
            else             read_check(some_addr($random), $random & 3, $random & 7);

        for (n = 0; n < 300; n = n + 1)                                     // a write and a read at the same time
            fork
                write_check({5'd0, n[0], 2'b00}, $random, $random, $random & 3, $random & 3, $random & 3);
                read_check({4'd0, 1'b1, n[1], 2'b00}, $random & 3, $random & 3);
            join

        rready <= 1; arvalid <= 1; araddr <= 8'h10; @(posedge clk);         // one read per clock, no gaps
        for (n = 0; n < 16; n = n + 1) begin
            @(posedge clk); #1 expect_eq({rvalid, rdata}, {1'b1, ID}, "streaming read");
        end
        arvalid <= 0; repeat (3) @(posedge clk); rready <= 0;

        expect_eq(b_count, aw_count, "write count");
        expect_eq(r_count, ar_count, "read count");
        if (errors == 0) $display("PASS: %0d checks, 0 errors", checks);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
