// RV32I arithmetic unit. op = {instruction bit 30, funct3}.
module rv32_alu (
    input  wire [31:0] a,
    input  wire [31:0] b,
    input  wire [3:0]  op,
    output reg  [31:0] y
);
    wire [31:0] sra = $signed(a) >>> b[4:0];

    always @(*)
        case (op)
            4'b0000: y = a + b;
            4'b1000: y = a - b;
            4'b0001: y = a << b[4:0];
            4'b0010: y = {31'd0, $signed(a) < $signed(b)};
            4'b0011: y = {31'd0, a < b};
            4'b0100: y = a ^ b;
            4'b0101: y = a >> b[4:0];
            4'b1101: y = sra;
            4'b0110: y = a | b;
            4'b0111: y = a & b;
            default: y = 32'd0;
        endcase
endmodule
