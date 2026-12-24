`timescale 1ns/1ps
// Class-based testbench: constrained random stimulus, queue scoreboard, functional coverage and assertions.
// Needs a simulator with full SystemVerilog support (Questa, VCS, Xcelium, Riviera-PRO). Icarus cannot run this file.
interface fifo_if #(parameter WIDTH = 8, AW = 3) (input logic clk);
    logic rst, wr_en, rd_en, full, empty, almost_full;
    logic [WIDTH-1:0] wr_data, rd_data;
    logic [AW:0] count;

    clocking drv @(posedge clk);
        default input #1step output #1;
        output rst, wr_en, rd_en, wr_data;
    endclocking
    clocking mon @(posedge clk);
        default input #1step;
        input rst, wr_en, rd_en, wr_data, rd_data, full, empty, almost_full, count;
    endclocking
endinterface

package fifo_tb_pkg;
    class fifo_item;
        rand bit       wr, rd;
        rand bit [7:0] data;
        int unsigned   wr_weight = 50, rd_weight = 50;      // set by the test phase
        constraint c_rate { wr dist {1 := wr_weight, 0 := 100 - wr_weight};
                            rd dist {1 := rd_weight, 0 := 100 - rd_weight}; }
        constraint c_data { data dist {8'h00 := 1, 8'hFF := 1, [8'h01:8'hFE] :/ 8}; }
    endclass

    class driver;
        virtual fifo_if vif;
        function new(virtual fifo_if vif); this.vif = vif; endfunction

        task reset();
            vif.drv.rst <= 1; vif.drv.wr_en <= 0; vif.drv.rd_en <= 0; vif.drv.wr_data <= 0;
            repeat (3) @(vif.drv);
            vif.drv.rst <= 0;
        endtask

        task run(int cycles, int unsigned wr_weight, int unsigned rd_weight);
            fifo_item it = new();
            it.wr_weight = wr_weight; it.rd_weight = rd_weight;
            repeat (cycles) begin
                if (!it.randomize()) $fatal(1, "randomize failed");
                vif.drv.wr_en <= it.wr; vif.drv.rd_en <= it.rd; vif.drv.wr_data <= it.data;
                @(vif.drv);
            end
            vif.drv.wr_en <= 0; vif.drv.rd_en <= 0;
        endtask
    endclass

    class scoreboard;
        virtual fifo_if vif;
        bit [7:0] model[$];
        int checks, errors, depth;

        covergroup cg;
            cp_level: coverpoint model.size() { bins empty = {0}; bins one = {1}; bins middle = {[2:5]};
                                                bins almost = {[6:7]}; bins full = {8}; }
            cp_wr: coverpoint vif.mon.wr_en;
            cp_rd: coverpoint vif.mon.rd_en;
            level_x_ops: cross cp_level, cp_wr, cp_rd;       // includes write while full and read while empty
        endgroup

        function new(virtual fifo_if vif, int depth);
            this.vif = vif; this.depth = depth; cg = new();
        endfunction

        task run();
            bit wr_ok, rd_ok;
            forever begin
                @(vif.mon);
                if (vif.mon.rst !== 1'b0) begin model.delete(); continue; end
                cg.sample();
                checks++;
                if (vif.mon.count != model.size() || vif.mon.empty != (model.size() == 0) || vif.mon.full != (model.size() == depth)) begin
                    errors++; $error("flags: count=%0d full=%b empty=%b, model holds %0d", vif.mon.count, vif.mon.full, vif.mon.empty, model.size());
                end
                if (model.size() > 0 && vif.mon.rd_data !== model[0]) begin
                    errors++; $error("data: got %h, want %h", vif.mon.rd_data, model[0]);
                end
                wr_ok = vif.mon.wr_en && model.size() < depth;
                rd_ok = vif.mon.rd_en && model.size() > 0;
                if (rd_ok) void'(model.pop_front());
                if (wr_ok) model.push_back(vif.mon.wr_data);
            end
        endtask
    endclass
endpackage

// Bound inside the FIFO, so it can also see the pointers.
module fifo_sva #(parameter AW = 3) (
    input logic clk, rst, wr_en, rd_en, full, empty,
    input logic [AW:0] wptr, rptr, count
);
    default clocking cb @(posedge clk); endclocking
    default disable iff (rst);
    a_not_both:  assert property (!(full && empty));
    a_no_over:   assert property (full && wr_en |=> $stable(wptr));
    a_no_under:  assert property (empty && rd_en |=> $stable(rptr));
    a_range:     assert property (count <= (1 << AW));
    a_step:      assert property (##1 count == $past(count) || count == $past(count) + 1'b1 || count == $past(count) - 1'b1);
    c_full_both: cover property (full && wr_en && rd_en);
endmodule

module tb_fifo_class;
    import fifo_tb_pkg::*;
    logic clk = 0;
    always #5 clk = ~clk;

    fifo_if #(.WIDTH(8), .AW(3)) vif (clk);
    sync_fifo #(.WIDTH(8), .AW(3)) dut (.clk(clk), .rst(vif.rst), .wr_en(vif.wr_en), .wr_data(vif.wr_data), .rd_en(vif.rd_en),
        .rd_data(vif.rd_data), .full(vif.full), .empty(vif.empty), .almost_full(vif.almost_full), .count(vif.count));
    bind sync_fifo fifo_sva #(.AW(AW)) u_sva (.clk, .rst, .wr_en, .rd_en, .full, .empty, .wptr, .rptr, .count);

    initial begin
        automatic driver     drv = new(vif);
        automatic scoreboard sb  = new(vif, 8);
        fork sb.run(); join_none
        drv.reset();
        drv.run(500, 90, 20);       // fill up
        drv.run(500, 20, 90);       // drain
        drv.run(2000, 50, 50);
        drv.run(500, 100, 100);     // back to back
        repeat (3) @(posedge clk);
        $display("%s: %0d cycles, %0d errors, coverage %0.1f %%", sb.errors ? "FAILED" : "PASS", sb.checks, sb.errors, sb.cg.get_coverage());
        $finish;
    end
endmodule
