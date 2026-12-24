// I2C master for devices with 7-bit addresses and 8-bit register (word) addresses.
//   write: START, device+W, register, data, STOP
//   read:  START, device+W, register, repeated START, device+R, data (NACK), STOP
// Both lines are open drain: the master only pulls low or lets go. scl_low / sda_low = 1 means "pull low".
// Every bit has four quarters: SCL is low in quarters 3 and 0, high in 1 and 2.
module i2c_master #(
    parameter QUARTER = 250                 // clocks in a quarter bit: 100 MHz / (4 * 100 kHz) = 250
) (
    input  wire       clk,
    input  wire       rst,
    input  wire       start,                // accepted only while busy is low
    input  wire       rw,                   // 1 = read, 0 = write
    input  wire [6:0] dev_addr,
    input  wire [7:0] reg_addr,
    input  wire [7:0] wdata,
    output reg  [7:0] rdata,
    output wire       busy,
    output reg        done,                 // one clock at the end, also after an error
    output reg        ack_error,            // the device did not answer; stays until the next start
    input  wire       scl_in,
    input  wire       sda_in,
    output reg        scl_low,
    output reg        sda_low
);
    localparam IDLE = 4'd0, START_A = 4'd1, START_B = 4'd2, SEND = 4'd3, GET_ACK = 4'd4,
               READ = 4'd5, SEND_NACK = 4'd6, STOP_A = 4'd7, STOP_B = 4'd8;

    reg [3:0]  state;
    reg [15:0] count;
    reg [1:0]  quarter;
    reg [2:0]  bit_no;                      // 7 down to 0
    reg [1:0]  step;                        // 0: device+W, 1: register, 2: data or device+R
    reg [7:0]  shift;
    reg        rw_r;
    reg [6:0]  dev_r;
    reg [7:0]  reg_r, data_r;
    reg        scl_m, scl_s, sda_m, sda_s;  // synchronizers

    assign busy = (state != IDLE);

    // A slow device may hold SCL low (clock stretching). Quarter 1 waits until the line is really high.
    wire stretch = (quarter == 2'd1) && !scl_s;
    wire q_end   = (count == QUARTER - 1) && !stretch;
    wire bit_end = q_end && (quarter == 2'd3);
    wire sample  = q_end && (quarter == 2'd2);

    always @(posedge clk) begin
        scl_m <= scl_in; scl_s <= scl_m;
        sda_m <= sda_in; sda_s <= sda_m;
    end

    // quarter counter; it stands still while the clock is stretched, so the high time is never cut short
    always @(posedge clk)
        if (rst || state == IDLE) begin
            count <= 16'd0; quarter <= 2'd0;
        end else if (q_end) begin
            count <= 16'd0; quarter <= quarter + 2'd1;
        end else if (!stretch) begin
            count <= count + 16'd1;
        end

    // state machine
    always @(posedge clk)
        if (rst) begin
            state <= IDLE; bit_no <= 3'd7; step <= 2'd0; shift <= 8'd0; rdata <= 8'd0;
            done <= 1'b0; ack_error <= 1'b0; rw_r <= 1'b0; dev_r <= 7'd0; reg_r <= 8'd0; data_r <= 8'd0;
        end else begin
            done <= 1'b0;
            case (state)
                IDLE: if (start) begin
                    rw_r <= rw; dev_r <= dev_addr; reg_r <= reg_addr; data_r <= wdata;
                    shift <= {dev_addr, 1'b0};
                    step <= 2'd0; bit_no <= 3'd7; ack_error <= 1'b0;
                    state <= START_A;
                end
                START_A: if (bit_end) state <= START_B;
                START_B: if (bit_end) state <= SEND;
                SEND: if (bit_end) begin
                    shift  <= {shift[6:0], 1'b0};
                    bit_no <= bit_no - 3'd1;            // wraps back to 7 after the last bit
                    if (bit_no == 3'd0) state <= GET_ACK;
                end
                GET_ACK: begin
                    if (sample && sda_s) ack_error <= 1'b1;
                    if (bit_end) begin
                        step <= step + 2'd1;
                        if (ack_error)                 state <= STOP_A;
                        else if (step == 2'd0)         begin shift <= reg_r;         state <= SEND; end
                        else if (step == 2'd1 && rw_r) begin shift <= {dev_r, 1'b1}; state <= START_A; end
                        else if (step == 2'd1)         begin shift <= data_r;        state <= SEND; end
                        else                           state <= rw_r ? READ : STOP_A;
                    end
                end
                READ: begin
                    if (sample) shift <= {shift[6:0], sda_s};
                    if (bit_end) begin
                        bit_no <= bit_no - 3'd1;
                        if (bit_no == 3'd0) begin rdata <= shift; state <= SEND_NACK; end
                    end
                end
                SEND_NACK: if (bit_end) state <= STOP_A;     // NACK tells the device to stop sending
                STOP_A:    if (bit_end) state <= STOP_B;
                STOP_B:    if (bit_end) begin state <= IDLE; done <= 1'b1; end
                default:   state <= IDLE;
            endcase
        end

    // line drivers, registered so that no glitch can reach the bus
    always @(posedge clk)
        if (rst) begin
            scl_low <= 1'b0; sda_low <= 1'b0;
        end else
            case (state)
                START_A: begin                              // let both lines go high (needed for a repeated start)
                    sda_low <= 1'b0;
                    if (quarter != 2'd0) scl_low <= 1'b0;
                end
                START_B: begin sda_low <= 1'b1; scl_low <= quarter[1]; end      // SDA falls while SCL is high
                SEND:    begin sda_low <= !shift[7]; scl_low <= (quarter == 2'd0) || (quarter == 2'd3); end
                GET_ACK, READ, SEND_NACK:
                         begin sda_low <= 1'b0; scl_low <= (quarter == 2'd0) || (quarter == 2'd3); end
                STOP_A:  begin sda_low <= (quarter != 2'd3); scl_low <= (quarter == 2'd0); end   // SDA rises while SCL is high
                default: begin sda_low <= 1'b0; scl_low <= 1'b0; end
            endcase
endmodule
