// Two-road traffic light with a pedestrian request.
// Lights change on "tick" (1 Hz on the board, faster in simulation).
module traffic_light #(
    parameter GREEN = 8, YELLOW = 3, ALLRED = 1, WALK = 5      // ticks in each state, 1 to 255
) (
    input  wire       clk,
    input  wire       rst,          // synchronous, active high
    input  wire       tick,         // one-clock pulse
    input  wire       ped_req,      // one-clock pulse or level
    output reg  [2:0] ns_light,     // {red, yellow, green}
    output reg  [2:0] ew_light,
    output reg        walk,
    output reg        ped_wait      // request stored, waiting for the walk state
);
    localparam NS_GO = 3'd0, NS_SLOW = 3'd1, EW_GO = 3'd2, EW_SLOW = 3'd3, STOP = 3'd4, CROSS = 3'd5;
    localparam RED = 3'b100, YEL = 3'b010, GRN = 3'b001;

    reg [2:0] state, next;
    reg [7:0] count, limit;
    reg       turn_ew;              // which road goes after the all-red state
    wire      last = (count == limit - 8'd1);

    // 1. how long each state lasts
    always @(*)
        case (state)
            NS_GO, EW_GO:     limit = GREEN;
            NS_SLOW, EW_SLOW: limit = YELLOW;
            CROSS:            limit = WALK;
            default:          limit = ALLRED;
        endcase

    // 2. next state
    always @(*) begin
        next = state;
        if (tick && last)
            case (state)
                NS_GO:   next = NS_SLOW;
                NS_SLOW: next = STOP;
                EW_GO:   next = EW_SLOW;
                EW_SLOW: next = STOP;
                STOP:    next = ped_wait ? CROSS : (turn_ew ? EW_GO : NS_GO);
                CROSS:   next = turn_ew ? EW_GO : NS_GO;
                default: next = STOP;
            endcase
    end

    // 3. registers
    always @(posedge clk)
        if (rst) begin
            state <= STOP; count <= 8'd0; turn_ew <= 1'b0; ped_wait <= 1'b0;
        end else begin
            state <= next;
            if (tick) count <= last ? 8'd0 : count + 8'd1;
            if (state == NS_GO) turn_ew <= 1'b1;
            if (state == EW_GO) turn_ew <= 1'b0;
            if (ped_req)                               ped_wait <= 1'b1;
            else if (state != CROSS && next == CROSS)  ped_wait <= 1'b0;
        end

    // 4. outputs depend only on the state (Moore machine)
    always @(*) begin
        ns_light = RED; ew_light = RED; walk = 1'b0;
        case (state)
            NS_GO:   ns_light = GRN;
            NS_SLOW: ns_light = YEL;
            EW_GO:   ew_light = GRN;
            EW_SLOW: ew_light = YEL;
            CROSS:   walk = 1'b1;
            default: ;
        endcase
    end
endmodule
