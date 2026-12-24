`timescale 1ns/1ps
// Runs five programs on the core. After each one, all 32 registers and the whole data memory must
// match the results of the reference simulator (sw/rvsim.py). Then it runs the board demo.
module tb_rv32i;
    reg clk = 0, rst = 1;
    reg  [15:0] switches = 16'd0;
    wire [15:0] display, leds;
    wire halted, retired;
    integer errors = 0, programs = 0, cycles, instructions, i;
    reg [31:0] want [0:543];                    // 32 registers, then 512 data words

    rv32i_soc #(.PROGRAM("demo.hex")) dut (
        .clk(clk), .rst(rst), .switches(switches), .display(display), .leds(leds), .halted(halted), .retired(retired));

    always #5 clk = ~clk;
    always @(posedge clk) if (!rst) begin
        cycles = cycles + 1;
        if (retired) instructions = instructions + 1;
    end

    task clear;
        for (i = 0; i < 512; i = i + 1) begin
            dut.imem[i] = 32'h00100073; dut.dmem[i] = 32'd0;
            if (i < 32) dut.u_core.u_regs.regs[i] = 32'd0;
        end
    endtask

    task run(input [8*8-1:0] name);             // the program is already loaded
        integer bad;
        begin
            bad = 0; cycles = 0; instructions = 0;
            repeat (3) @(negedge clk);
            rst = 0;
            while (!halted && cycles < 20000) @(negedge clk);
            @(negedge clk);
            if (!halted) begin bad = bad + 1; $display("%0s: did not stop", name); end
            for (i = 0; i < 544; i = i + 1)
                if ((i < 32 ? dut.u_core.u_regs.regs[i] : dut.dmem[i - 32]) !== want[i]) begin
                    bad = bad + 1;
                    if (bad <= 5 && i < 32) $display("%0s: x%0d = %h, want %h", name, i, dut.u_core.u_regs.regs[i], want[i]);
                    if (bad <= 5 && i >= 32) $display("%0s: mem[%0d] = %h, want %h", name, 4 * (i - 32), dut.dmem[i - 32], want[i]);
                end
            errors = errors + bad; programs = programs + 1;
            $display("%8s: %5d instructions, %5d clocks, CPI %0d.%02d", name, instructions, cycles,
                     cycles / instructions, (cycles * 100 / instructions) % 100);
            rst = 1; @(negedge clk);
        end
    endtask

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(1, dut.u_core);
        @(negedge clk); clear; $readmemh("alltest.hex", dut.imem); $readmemh("alltest.exp.hex", want); run("alltest");
        clear; $readmemh("hazards.hex", dut.imem); $readmemh("hazards.exp.hex", want); run("hazards");
        clear; $readmemh("fib.hex",     dut.imem); $readmemh("fib.exp.hex",     want); run("fib");
        clear; $readmemh("random.hex",  dut.imem); $readmemh("random.exp.hex",  want); run("random");
        $dumpoff;                                // the long programs would make the waveform file large
        clear; $readmemh("sort.hex",    dut.imem); $readmemh("sort.exp.hex",    want); run("sort");

        clear; $readmemh("demo.hex", dut.imem); switches = 16'd20;
        repeat (3) @(negedge clk); rst = 0;
        repeat (600) @(negedge clk);
        programs = programs + 1;
        if (display !== 16'd6765) begin errors = errors + 1; $display("demo: display = %0d, want 6765", display); end

        if (errors == 0) $display("PASS: %0d programs, 0 errors", programs);
        else             $display("FAILED: %0d errors in %0d programs", errors, programs);
        $finish;
    end
endmodule
