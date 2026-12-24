// The core with 2 KB of program memory, 2 KB of data memory and three device registers.
// Program and data have separate address spaces, both starting at 0.
//   0x80000000  write: 16-bit value for the seven-segment display
//   0x80000004  read:  switches
//   0x80000008  write: LEDs
module rv32i_soc #(
    parameter PROGRAM = "demo.hex"
) (
    input  wire        clk,
    input  wire        rst,
    input  wire [15:0] switches,
    output reg  [15:0] display,
    output reg  [15:0] leds,
    output wire        halted,
    output wire        retired
);
    localparam WORDS = 512;
    reg [31:0] imem [0:WORDS-1];
    reg [31:0] dmem [0:WORDS-1];
    integer i;
    initial begin
        for (i = 0; i < WORDS; i = i + 1) begin
            imem[i] = 32'h00100073;                 // unused program memory holds EBREAK
            dmem[i] = 32'd0;
        end
        $readmemh(PROGRAM, imem);
    end

    wire [31:0] iaddr, daddr, wdata;
    wire [3:0]  wstrb;
    wire        re;
    wire        device = daddr[31];
    wire [31:0] rdata  = device ? ((daddr[3:2] == 2'd1) ? {16'd0, switches} : 32'd0) : dmem[daddr[10:2]];

    rv32i_core u_core (
        .clk(clk), .rst(rst), .imem_addr(iaddr), .imem_data(imem[iaddr[10:2]]),
        .dmem_addr(daddr), .dmem_wdata(wdata), .dmem_wstrb(wstrb), .dmem_re(re), .dmem_rdata(rdata),
        .halted(halted), .retired(retired));

    always @(posedge clk) if (!device) begin        // each byte has its own write enable
        if (wstrb[0]) dmem[daddr[10:2]][7:0]   <= wdata[7:0];
        if (wstrb[1]) dmem[daddr[10:2]][15:8]  <= wdata[15:8];
        if (wstrb[2]) dmem[daddr[10:2]][23:16] <= wdata[23:16];
        if (wstrb[3]) dmem[daddr[10:2]][31:24] <= wdata[31:24];
    end

    always @(posedge clk)
        if (rst) begin
            display <= 16'd0; leds <= 16'd0;
        end else if (device && wstrb == 4'b1111) begin
            if (daddr[3:2] == 2'd0) display <= wdata[15:0];
            if (daddr[3:2] == 2'd2) leds    <= wdata[15:0];
        end
endmodule
