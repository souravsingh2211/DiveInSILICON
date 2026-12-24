`timescale 1ns/1ps
// Loopback test with random bytes, then a noise pulse, a broken stop bit and a sender with a 2 % clock error.
module tb_uart;
    localparam DIV = 4, BIT = 16 * DIV * 10;        // bit time in ns with a 100 MHz clock
    reg clk = 0, rst = 1, start = 0, loop = 1, line = 1;
    reg  [7:0] din = 0, last;
    wire [7:0] dout;
    wire tick16, tx, busy, valid, ferr;
    wire rx = loop ? tx : line;
    integer errors = 0, got = 0, ferrs = 0, i, count0;

    baud_gen #(.DIV(DIV)) u_baud (.clk(clk), .rst(rst), .tick16(tick16));
    uart_tx u_tx (.clk(clk), .rst(rst), .tick16(tick16), .start(start), .data(din), .tx(tx), .busy(busy));
    uart_rx u_rx (.clk(clk), .rst(rst), .tick16(tick16), .rx(rx), .data(dout), .valid(valid), .frame_error(ferr));

    always #5 clk = ~clk;
    always @(posedge clk) begin
        if (valid) begin got = got + 1; last = dout; end
        if (ferr)  ferrs = ferrs + 1;
    end

    task send_line(input [7:0] b, input stop, input integer t);   // drives the line by hand
        integer k;
        begin
            line = 0; #(t);
            for (k = 0; k < 8; k = k + 1) begin line = b[k]; #(t); end
            line = stop; #(t); line = 1; #(2 * t);
        end
    endtask

    task check(input ok, input [8*24:1] what);
        if (!ok) begin errors = errors + 1; $display("FAIL: %0s at %0t", what, $time); end
    endtask

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_uart);
        repeat (4) @(negedge clk); rst = 0;
        for (i = 0; i < 200; i = i + 1) begin
            @(negedge clk);
            din = (i == 0) ? 8'h00 : (i == 1) ? 8'hFF : $random;
            count0 = got; start = 1; @(negedge clk); start = 0;
            wait (!busy); #(BIT);
            if (i == 8) $dumpoff;                   // keep the waveform file small
            check(got == count0 + 1 && last === din, "loopback byte");
        end
        $dumpon;
        loop = 0; #(2 * BIT);
        count0 = got;
        line = 0; #(BIT / 4); line = 1; #(12 * BIT);
        check(got == count0, "noise pulse ignored");
        send_line(8'hA5, 1'b0, BIT);
        check(ferrs == 1 && got == count0, "frame error found");
        #(12 * BIT);
        send_line(8'h3C, 1'b1, BIT * 102 / 100);
        check(got == count0 + 1 && last === 8'h3C, "2 percent slow sender");
        send_line(8'hC3, 1'b1, BIT * 98 / 100);
        check(got == count0 + 2 && last === 8'hC3, "2 percent fast sender");
        if (errors == 0) $display("PASS: %0d bytes received, 0 errors", got);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
