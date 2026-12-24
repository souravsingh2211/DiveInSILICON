// Makes the 16x oversampling tick. DIV = clock / (16 * baud), rounded.
// 100 MHz and 115200 baud: 100_000_000 / (16 * 115200) = 54.25, so DIV = 54 (0.47 % fast, well inside the limit).
module baud_gen #(
    parameter DIV = 54
) (
    input  wire clk,
    input  wire rst,
    output reg  tick16
);
    reg [15:0] count;
    always @(posedge clk)
        if (rst) begin
            count <= 16'd0; tick16 <= 1'b0;
        end else begin
            tick16 <= (count == DIV - 1);
            count  <= (count == DIV - 1) ? 16'd0 : count + 16'd1;
        end
endmodule
