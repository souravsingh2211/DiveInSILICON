`timescale 1ns/1ps
// Plays input.hex into the filter and compares every output with golden.hex from the Python model.
// Run 1 sends a sample on every clock, run 2 leaves random gaps.
module tb_fir16;
    localparam N = 256;
    reg clk = 0, rst = 1, in_valid = 0;
    reg  signed [15:0] in_data = 0;
    wire out_valid;
    wire signed [15:0] out_data;
    reg  signed [15:0] stim [0:N-1], gold [0:N-1];
    integer errors = 0, got = 0, total = 0, clipped = 0, i, run, t_in, cycle = 0, latency = 0;

    fir16 dut (.clk(clk), .rst(rst), .in_valid(in_valid), .in_data(in_data), .out_valid(out_valid), .out_data(out_data));
    always #5 clk = ~clk;
    always @(posedge clk) cycle = cycle + 1;

    always @(negedge clk) if (!rst && out_valid) begin
        if (got == 0) latency = cycle - t_in;
        if (got >= N || out_data !== gold[got]) begin
            errors = errors + 1;
            if (errors <= 10) $display("mismatch: run %0d sample %0d  got %0d, want %0d", run, got, out_data, gold[got]);
        end
        if (out_data == 16'sh7FFF || out_data == 16'sh8000) clipped = clipped + 1;
        got = got + 1; total = total + 1;
    end

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_fir16);
        $readmemh("input.hex", stim); $readmemh("golden.hex", gold);
        for (run = 1; run <= 2; run = run + 1) begin
            rst = 1; in_valid = 0; repeat (3) @(negedge clk); rst = 0; got = 0;
            t_in = cycle;
            for (i = 0; i < N; i = i + 1) begin
                if (run == 2 && i > 0) repeat ({$random} % 4) begin in_valid = 0; in_data = $random; @(negedge clk); end
                in_valid = 1; in_data = stim[i]; @(negedge clk);
            end
            in_valid = 0; repeat (12) @(negedge clk);
            if (got != N) begin errors = errors + 1; $display("run %0d: %0d outputs, want %0d", run, got, N); end
            if (latency != 7) begin errors = errors + 1; $display("run %0d: latency %0d clocks, want 7", run, latency); end
        end
        if (clipped == 0) begin errors = errors + 1; $display("saturation was never tested"); end
        if (errors == 0) $display("PASS: %0d samples match the model, 0 errors", total);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
