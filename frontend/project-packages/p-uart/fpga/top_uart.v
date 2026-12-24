// Basys 3: every byte from the PC is sent back and shown in hex. LED 15 = frame error since reset.
// Use a serial terminal at 115200 baud, 8 data bits, no parity, 1 stop bit.
module top_uart (
    input  wire        clk,
    input  wire        btnC,
    input  wire        RsRx,
    output wire        RsTx,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    wire tick16, valid, ferr, busy;
    wire [7:0] rx_data;
    reg  [7:0] held;
    reg        pending, error;

    baud_gen u_baud (.clk(clk), .rst(btnC), .tick16(tick16));
    uart_rx  u_rx   (.clk(clk), .rst(btnC), .tick16(tick16), .rx(RsRx), .data(rx_data), .valid(valid), .frame_error(ferr));
    uart_tx  u_tx   (.clk(clk), .rst(btnC), .tick16(tick16), .start(pending), .data(held), .tx(RsTx), .busy(busy));

    always @(posedge clk)
        if (btnC) begin
            held <= 8'd0; pending <= 1'b0; error <= 1'b0;
        end else begin
            if (valid)                 begin held <= rx_data; pending <= 1'b1; end
            else if (pending && !busy) pending <= 1'b0;     // the transmitter takes it on this clock
            if (ferr) error <= 1'b1;
        end

    sevenseg u_seg (.clk(clk), .value({8'd0, held}), .blank(4'b1100), .seg(seg), .an(an));
    assign led = {error, 7'd0, held};
endmodule
