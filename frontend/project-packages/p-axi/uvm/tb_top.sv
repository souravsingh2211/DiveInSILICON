`timescale 1ns/1ps
// Clock, reset, the slave, and the start of UVM. Choose the test with +UVM_TESTNAME=axil_full_test
module tb_top;
    import uvm_pkg::*;
    import axil_pkg::*;
    `include "uvm_macros.svh"

    logic aclk = 0, aresetn = 0;
    always #5 aclk = ~aclk;
    initial begin
        repeat (5) @(posedge aclk);
        #1 aresetn = 1;
    end

    axil_if vif (.aclk(aclk), .aresetn(aresetn));

    axi_lite_slave #(.ADDR_W(8)) dut (
        .aclk(aclk), .aresetn(aresetn),
        .s_awaddr(vif.awaddr), .s_awvalid(vif.awvalid), .s_awready(vif.awready),
        .s_wdata(vif.wdata), .s_wstrb(vif.wstrb), .s_wvalid(vif.wvalid), .s_wready(vif.wready),
        .s_bresp(vif.bresp), .s_bvalid(vif.bvalid), .s_bready(vif.bready),
        .s_araddr(vif.araddr), .s_arvalid(vif.arvalid), .s_arready(vif.arready),
        .s_rdata(vif.rdata), .s_rresp(vif.rresp), .s_rvalid(vif.rvalid), .s_rready(vif.rready));

    initial begin
        uvm_config_db #(virtual axil_if)::set(null, "uvm_test_top.env.agent*", "vif", vif);
        run_test("axil_full_test");
    end

    initial begin
        #5ms;
        `uvm_fatal("TIMEOUT", "the test did not finish in 5 ms")
    end
endmodule
