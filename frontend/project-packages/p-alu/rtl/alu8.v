// 8-bit ALU with zero, negative, carry and overflow flags. Purely combinational.
module alu8 (
    input  wire [7:0] a,
    input  wire [7:0] b,
    input  wire [3:0] op,
    output reg  [7:0] y,
    output wire       zero,
    output wire       negative,
    output reg        carry,        // ADD: carry out. SUB: 1 when a borrow happened (a < b, unsigned)
    output reg        overflow      // signed overflow of ADD and SUB
);
    localparam ADD = 4'd0, SUB = 4'd1, AND = 4'd2, OR  = 4'd3, XOR  = 4'd4,
               SLL = 4'd5, SRL = 4'd6, SRA = 4'd7, SLT = 4'd8, SLTU = 4'd9;

    wire [8:0] sum  = {1'b0, a} + {1'b0, b};    // one extra bit keeps the carry
    wire [8:0] diff = {1'b0, a} - {1'b0, b};    // bit 8 is 1 when a < b (unsigned)
    wire       sub_ov = (a[7] != b[7]) && (diff[7] != a[7]);
    wire [7:0] sra    = $signed(a) >>> b[2:0];

    always @(*) begin
        y        = 8'd0;                        // defaults: no latch on any path
        carry    = 1'b0;
        overflow = 1'b0;
        case (op)
            ADD: begin
                y        = sum[7:0];
                carry    = sum[8];
                overflow = (a[7] == b[7]) && (sum[7] != a[7]);
            end
            SUB: begin
                y        = diff[7:0];
                carry    = diff[8];
                overflow = sub_ov;
            end
            AND:     y = a & b;
            OR:      y = a | b;
            XOR:     y = a ^ b;
            SLL:     y = a << b[2:0];
            SRL:     y = a >> b[2:0];
            SRA:     y = sra;
            SLT:     y = {7'd0, diff[7] ^ sub_ov};   // signed: sign of the true difference
            SLTU:    y = {7'd0, diff[8]};            // unsigned: borrow
            default: y = 8'd0;
        endcase
    end

    assign zero     = (y == 8'd0);
    assign negative = y[7];
endmodule
