`timescale 1ns/1ps
// Writes and reads an EEPROM model, then tests a wrong address, a busy device and clock stretching.
// A bus monitor counts START and STOP and checks the clock.
module tb_i2c;
    localparam QUARTER = 10;                // short bits keep the simulation small
    reg clk = 0, rst = 1, start = 0, rw = 0;
    reg  [6:0] dev = 7'h50;
    reg  [7:0] addr = 0, wdata = 0;
    reg  [15:0] stretch = 0;
    wire [7:0] rdata;
    wire busy, done, nack, scl_low, sda_low, scl, sda;
    integer errors = 0, checks = 0, starts = 0, stops = 0, i, tries;
    reg [7:0] ref_mem [0:255];
    reg [7:0] used [0:39];
    time fell = 0, rose = 0;

    pullup (scl); pullup (sda);             // the two 4.7k resistors
    assign scl = scl_low ? 1'b0 : 1'bz;
    assign sda = sda_low ? 1'b0 : 1'bz;

    i2c_master #(.QUARTER(QUARTER)) dut (.clk(clk), .rst(rst), .start(start), .rw(rw), .dev_addr(dev), .reg_addr(addr),
        .wdata(wdata), .rdata(rdata), .busy(busy), .done(done), .ack_error(nack),
        .scl_in(scl), .sda_in(sda), .scl_low(scl_low), .sda_low(sda_low));
    eeprom_model #(.WRITE_TIME(20000)) u_mem (.scl(scl), .sda(sda), .stretch(stretch));

    always #5 clk = ~clk;

    // bus monitor
    always @(negedge sda) if (!rst && scl === 1'b1) starts = starts + 1;
    always @(posedge sda) if (!rst && scl === 1'b1) stops = stops + 1;
    always @(posedge scl) begin
        if (fell != 0 && $time - fell < 2 * QUARTER * 10 - 20) begin errors = errors + 1; $display("SCL low too short at %0t", $time); end
        rose = $time;
    end
    always @(negedge scl) begin
        if (rose != 0 && $time - rose < 2 * QUARTER * 10 - 20) begin errors = errors + 1; $display("SCL high too short at %0t", $time); end
        fell = $time;
    end

    task check(input ok, input [8*28:1] what);
        begin
            checks = checks + 1;
            if (!ok) begin errors = errors + 1; $display("mismatch: %0s at %0t (addr %h, wrote %h, read %h)", what, $time, addr, wdata, rdata); end
        end
    endtask

    task transfer(input do_read, input [6:0] d, input [7:0] a, input [7:0] w);
        integer guard;
        begin
            @(negedge clk); rw = do_read; dev = d; addr = a; wdata = w; starts = 0; stops = 0; start = 1;
            @(negedge clk); start = 0; guard = 0;
            while (!done && guard < 20000) begin @(negedge clk); guard = guard + 1; end
            check(guard < 20000, "transfer finished");
            check(stops == 1 && starts == ((do_read && !nack) ? 2 : 1), "START and STOP count");
            check(scl === 1'b1 && sda === 1'b1, "bus free afterwards");
        end
    endtask

    task write_byte(input [7:0] a, input [7:0] w);          // write, then ask again until the chip answers
        begin
            transfer(0, 7'h50, a, w); check(!nack, "write accepted");
            ref_mem[a] = w;
            tries = 0; transfer(1, 7'h50, a, 8'h00);
            check(nack, "no answer while storing");
            while (nack && tries < 20) begin transfer(1, 7'h50, a, 8'h00); tries = tries + 1; end
            check(!nack && rdata === w, "read back");
        end
    endtask

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_i2c);
        repeat (5) @(negedge clk); rst = 0;
        repeat (5) @(negedge clk);
        for (i = 0; i < 40; i = i + 1) begin
            if (i == 4) $dumpoff;                           // four writes are enough to look at
            stretch = (i % 4 == 3) ? 700 : 0;
            used[i] = $random;
            write_byte(used[i], (i == 0) ? 8'h00 : (i == 1) ? 8'hFF : $random);
        end
        for (i = 0; i < 40; i = i + 1) begin                // read everything again: nothing was overwritten
            transfer(1, 7'h50, used[i], 0); check(!nack && rdata === ref_mem[used[i]], "second read");
        end
        $dumpon;
        transfer(0, 7'h3C, 8'h10, 8'h55); check(nack, "wrong address, write");
        transfer(1, 7'h3C, 8'h10, 8'h00); check(nack, "wrong address, read");
        transfer(1, 7'h50, used[0], 0);   check(!nack && rdata === ref_mem[used[0]], "works after an error");
        if (errors == 0) $display("PASS: %0d checks, 0 errors", checks);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
