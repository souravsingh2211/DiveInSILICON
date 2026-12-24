// Basys 3 demo. sw[7:0] = A, sw[15:8] = B. BTNU and BTND step through the operations, BTNC resets.
// Display: digit 3 = operation number, digits 1 and 0 = result. LEDs 3:0 = overflow, carry, negative, zero.
module top_alu (
    input  wire        clk,
    input  wire [15:0] sw,
    input  wire        btnC, btnU, btnD,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    wire up, down, lu, ld;
    wire [7:0] y;
    wire       z, n, c, v;
    reg  [3:0] op = 4'd0;

    debounce u_up   (.clk(clk), .rst(btnC), .btn(btnU), .level(lu), .pressed(up));
    debounce u_down (.clk(clk), .rst(btnC), .btn(btnD), .level(ld), .pressed(down));

    always @(posedge clk)
        if (btnC)      op <= 4'd0;
        else if (up)   op <= (op == 4'd9) ? 4'd0 : op + 4'd1;
        else if (down) op <= (op == 4'd0) ? 4'd9 : op - 4'd1;

    alu8 u_alu (.a(sw[7:0]), .b(sw[15:8]), .op(op), .y(y), .zero(z), .negative(n), .carry(c), .overflow(v));
    sevenseg u_seg (.clk(clk), .value({op, 4'd0, y}), .blank(4'b0100), .seg(seg), .an(an));
    assign led = {y, 4'd0, v, c, n, z};
endmodule
