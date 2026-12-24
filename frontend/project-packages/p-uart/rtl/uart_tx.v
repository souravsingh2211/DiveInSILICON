// Sends one frame: start bit (0), 8 data bits with the lowest first, stop bit (1).
module uart_tx (
    input  wire       clk,
    input  wire       rst,
    input  wire       tick16,
    input  wire       start,        // accepted only while busy is low
    input  wire [7:0] data,
    output reg        tx,
    output wire       busy
);
    reg [9:0] shift;                // {stop, data, start}
    reg [3:0] bits_left;
    reg [3:0] ticks;

    assign busy = (bits_left != 4'd0);

    always @(posedge clk)
        if (rst) begin
            tx <= 1'b1; shift <= 10'h3FF; bits_left <= 4'd0; ticks <= 4'd0;
        end else if (!busy) begin
            tx <= 1'b1;
            if (start) begin
                shift <= {1'b1, data, 1'b0};
                bits_left <= 4'd10;
                ticks <= 4'd0;
            end
        end else begin
            tx <= shift[0];
            if (tick16) begin
                ticks <= ticks + 4'd1;          // wraps after 16 ticks = one bit time
                if (ticks == 4'd15) begin
                    shift     <= {1'b1, shift[9:1]};
                    bits_left <= bits_left - 4'd1;
                end
            end
        end
endmodule
