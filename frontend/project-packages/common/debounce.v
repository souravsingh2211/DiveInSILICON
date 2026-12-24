// Cleans a push button and gives a one-clock pulse for each press.
module debounce #(
    parameter STABLE = 1_000_000            // clocks the input must stay stable (10 ms at 100 MHz)
) (
    input  wire clk,
    input  wire rst,
    input  wire btn,                        // raw button, asynchronous to clk
    output reg  level,                      // debounced level
    output reg  pressed                     // high for one clock when the button goes down
);
    reg        s1, s2;                      // two-flop synchronizer
    reg [23:0] count;

    always @(posedge clk) begin
        s1      <= btn;
        s2      <= s1;
        pressed <= 1'b0;
        if (rst) begin
            count <= 24'd0;
            level <= 1'b0;
        end else if (s2 == level) begin
            count <= 24'd0;
        end else if (count == STABLE - 1) begin
            count   <= 24'd0;
            level   <= s2;
            pressed <= s2;
        end else begin
            count <= count + 24'd1;
        end
    end
endmodule
