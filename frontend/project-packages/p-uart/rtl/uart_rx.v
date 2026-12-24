// Finds the start bit, then samples every bit in its middle using the 16x tick.
module uart_rx (
    input  wire       clk,
    input  wire       rst,
    input  wire       tick16,
    input  wire       rx,           // asynchronous input
    output reg  [7:0] data,
    output reg        valid,        // one clock when a good byte arrives
    output reg        frame_error   // one clock when the stop bit was 0
);
    localparam IDLE = 2'd0, START = 2'd1, DATA = 2'd2, STOP = 2'd3;
    reg [1:0] state;
    reg [3:0] ticks;
    reg [2:0] index;
    reg [7:0] shift;
    reg       s1, s2;               // synchronizer

    always @(posedge clk)
        if (rst) begin
            s1 <= 1'b1; s2 <= 1'b1;
        end else begin
            s1 <= rx; s2 <= s1;
        end

    always @(posedge clk)
        if (rst) begin
            state <= IDLE; ticks <= 4'd0; index <= 3'd0; shift <= 8'd0;
            data <= 8'd0; valid <= 1'b0; frame_error <= 1'b0;
        end else begin
            valid <= 1'b0; frame_error <= 1'b0;
            if (tick16)
                case (state)
                    IDLE: begin
                        ticks <= 4'd0;
                        if (!s2) state <= START;
                    end
                    START: begin
                        ticks <= ticks + 4'd1;
                        if (ticks == 4'd7) begin            // middle of the start bit
                            ticks <= 4'd0; index <= 3'd0;
                            state <= s2 ? IDLE : DATA;      // back to 1: it was only noise
                        end
                    end
                    DATA: begin
                        ticks <= ticks + 4'd1;
                        if (ticks == 4'd15) begin
                            shift <= {s2, shift[7:1]};      // lowest bit arrives first
                            index <= index + 3'd1;
                            if (index == 3'd7) state <= STOP;
                        end
                    end
                    STOP: begin
                        ticks <= ticks + 4'd1;
                        if (ticks == 4'd15) begin
                            data        <= shift;
                            valid       <= s2;
                            frame_error <= !s2;
                            state       <= IDLE;
                        end
                    end
                endcase
        end
endmodule
