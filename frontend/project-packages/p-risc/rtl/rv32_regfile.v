// 32 registers of 32 bits, two read ports, one write port. x0 always reads as 0.
// A value written in this clock is already visible on the read ports. That covers the case
// where one instruction is in write-back while a later one that needs its result is in decode.
module rv32_regfile (
    input  wire        clk,
    input  wire        we,
    input  wire [4:0]  rd,
    input  wire [31:0] wdata,
    input  wire [4:0]  rs1,
    input  wire [4:0]  rs2,
    output wire [31:0] rdata1,
    output wire [31:0] rdata2
);
    reg [31:0] regs [0:31];
    integer i;
    initial for (i = 0; i < 32; i = i + 1) regs[i] = 32'd0;

    always @(posedge clk) if (we && rd != 5'd0) regs[rd] <= wdata;

    assign rdata1 = (rs1 == 5'd0) ? 32'd0 : (we && rd == rs1) ? wdata : regs[rs1];
    assign rdata2 = (rs2 == 5'd0) ? 32'd0 : (we && rd == rs2) ? wdata : regs[rs2];
endmodule
