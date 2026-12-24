// Basys 3: LEDs on the board plus seven LEDs on Pmod JA. BTNC = reset, BTNU = pedestrian request.
module top_traffic (
    input  wire       clk,
    input  wire       btnC, btnU,
    output wire [7:0] led,
    output wire [6:0] JA           // {walk, ew_red, ew_yellow, ew_green, ns_red, ns_yellow, ns_green}
);
    reg [26:0] count = 27'd0;
    reg        tick  = 1'b0;
    wire       level, ped, walk, ped_wait;
    wire [2:0] ns, ew;

    always @(posedge clk) begin                     // 100 MHz down to 1 Hz
        tick  <= (count == 27'd99_999_999);
        count <= (count == 27'd99_999_999) ? 27'd0 : count + 27'd1;
    end

    debounce u_ped (.clk(clk), .rst(btnC), .btn(btnU), .level(level), .pressed(ped));
    traffic_light u_fsm (.clk(clk), .rst(btnC), .tick(tick), .ped_req(ped),
                         .ns_light(ns), .ew_light(ew), .walk(walk), .ped_wait(ped_wait));
    assign JA  = {walk, ew, ns};
    assign led = {ped_wait, walk, ew, ns};
endmodule
