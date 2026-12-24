`timescale 1ns/1ps
// AXI4-Lite signals, clocking blocks for the driver and the monitor, and protocol assertions.
interface axil_if #(parameter ADDR_W = 8) (input logic aclk, input logic aresetn);
    logic [ADDR_W-1:0] awaddr, araddr;
    logic [31:0]       wdata, rdata;
    logic [3:0]        wstrb;
    logic [1:0]        bresp, rresp;
    logic awvalid, awready, wvalid, wready, bvalid, bready, arvalid, arready, rvalid, rready;

    clocking drv_cb @(posedge aclk);
        default input #1step output #1;
        output awaddr, awvalid, wdata, wstrb, wvalid, bready, araddr, arvalid, rready;
        input  awready, wready, bresp, bvalid, arready, rdata, rresp, rvalid;
    endclocking

    clocking mon_cb @(posedge aclk);
        default input #1step;
        input awaddr, awvalid, awready, wdata, wstrb, wvalid, wready, bresp, bvalid, bready;
        input araddr, arvalid, arready, rdata, rresp, rvalid, rready;
    endclocking

    // A valid must stay high, with the same payload, until the matching ready.
    property p_hold(valid, ready, payload);
        @(posedge aclk) disable iff (!aresetn) (valid && !ready) |=> (valid && $stable(payload));
    endproperty
    a_aw: assert property (p_hold(awvalid, awready, awaddr));
    a_w:  assert property (p_hold(wvalid,  wready,  {wdata, wstrb}));
    a_b:  assert property (p_hold(bvalid,  bready,  bresp));
    a_ar: assert property (p_hold(arvalid, arready, araddr));
    a_r:  assert property (p_hold(rvalid,  rready,  {rdata, rresp}));

    // No response without a request.
    int aw_open, w_open, ar_open;
    always_ff @(posedge aclk or negedge aresetn)
        if (!aresetn) begin
            aw_open <= 0; w_open <= 0; ar_open <= 0;
        end else begin
            aw_open <= aw_open + int'(awvalid && awready) - int'(bvalid && bready);
            w_open  <= w_open  + int'(wvalid  && wready)  - int'(bvalid && bready);
            ar_open <= ar_open + int'(arvalid && arready) - int'(rvalid && rready);
        end
    a_b_needs_request: assert property (@(posedge aclk) disable iff (!aresetn) bvalid |-> (aw_open > 0 && w_open > 0));
    a_r_needs_request: assert property (@(posedge aclk) disable iff (!aresetn) rvalid |-> ar_open > 0);

    // Valids are low during reset.
    a_reset: assert property (@(posedge aclk) !aresetn ##1 !aresetn |-> (!bvalid && !rvalid));
endinterface
