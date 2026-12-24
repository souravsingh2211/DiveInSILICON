// AXI4-Lite slave with four 32-bit registers and one read-only ID register.
//   0x00 0x04 0x08 0x0C  read and write, byte strobes supported
//   0x10                 read only, value ID. A write gets SLVERR and changes nothing
//   other addresses      SLVERR, reads return 0
// Address bits 1:0 are ignored. Write address and write data may arrive in any order.
module axi_lite_slave #(
    parameter ADDR_W = 8,
    parameter ID     = 32'hD151_0001
) (
    input  wire              aclk,
    input  wire              aresetn,           // synchronous, active low
    // write address
    input  wire [ADDR_W-1:0] s_awaddr,
    input  wire              s_awvalid,
    output wire              s_awready,
    // write data
    input  wire [31:0]       s_wdata,
    input  wire [3:0]        s_wstrb,
    input  wire              s_wvalid,
    output wire              s_wready,
    // write response
    output reg  [1:0]        s_bresp,
    output reg               s_bvalid,
    input  wire              s_bready,
    // read address
    input  wire [ADDR_W-1:0] s_araddr,
    input  wire              s_arvalid,
    output wire              s_arready,
    // read data
    output reg  [31:0]       s_rdata,
    output reg  [1:0]        s_rresp,
    output reg               s_rvalid,
    input  wire              s_rready
);
    localparam OKAY = 2'b00, SLVERR = 2'b10;
    localparam ID_INDEX = 4;

    reg [31:0] regs [0:3];
    integer i;

    // ---- write: hold the address and the data until both are here
    reg              have_addr, have_data;
    reg [ADDR_W-1:0] waddr;
    reg [31:0]       wdata;
    reg [3:0]        wstrb;

    assign s_awready = !have_addr;
    assign s_wready  = !have_data;

    wire              do_write = have_addr && have_data && (!s_bvalid || s_bready);
    wire [ADDR_W-3:0] windex   = waddr[ADDR_W-1:2];

    always @(posedge aclk)
        if (!aresetn) begin
            have_addr <= 1'b0; have_data <= 1'b0; s_bvalid <= 1'b0; s_bresp <= OKAY;
            waddr <= {ADDR_W{1'b0}}; wdata <= 32'd0; wstrb <= 4'd0;
            for (i = 0; i < 4; i = i + 1) regs[i] <= 32'd0;
        end else begin
            if (s_awvalid && s_awready) begin have_addr <= 1'b1; waddr <= s_awaddr; end
            if (s_wvalid  && s_wready)  begin have_data <= 1'b1; wdata <= s_wdata; wstrb <= s_wstrb; end
            if (s_bvalid && s_bready) s_bvalid <= 1'b0;
            if (do_write) begin
                have_addr <= 1'b0; have_data <= 1'b0;
                s_bvalid  <= 1'b1;                              // stays high until the master is ready
                s_bresp   <= (windex < 4) ? OKAY : SLVERR;
                if (windex < 4)
                    for (i = 0; i < 4; i = i + 1)
                        if (wstrb[i]) regs[windex[1:0]][8*i +: 8] <= wdata[8*i +: 8];
            end
        end

    // ---- read: a new address is accepted when the data register is free or is being emptied
    wire [ADDR_W-3:0] rindex = s_araddr[ADDR_W-1:2];
    assign s_arready = !s_rvalid || s_rready;

    always @(posedge aclk)
        if (!aresetn) begin
            s_rvalid <= 1'b0; s_rresp <= OKAY; s_rdata <= 32'd0;
        end else if (s_arready) begin
            s_rvalid <= s_arvalid;
            if (s_arvalid) begin
                s_rresp <= (rindex <= ID_INDEX) ? OKAY : SLVERR;
                s_rdata <= (rindex < 4) ? regs[rindex[1:0]] : (rindex == ID_INDEX) ? ID : 32'd0;
            end
        end
endmodule
