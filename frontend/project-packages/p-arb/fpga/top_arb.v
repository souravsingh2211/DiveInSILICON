// Basys 3: sw[3:0] are the four requests, LEDs 3:0 show the grant. The grant moves about 3 times a second.
// Turn sw[15] on to see fixed priority instead: with all requests on, only LED 0 stays lit.
module top_arb (
    input  wire        clk,
    input  wire        btnC,
    input  wire [15:0] sw,
    output wire [15:0] led
);
    reg [24:0] count = 25'd0;
    reg [15:0] s1, s2;
    wire       step = (count == 25'd0);
    wire [3:0] rr, fixed;

    always @(posedge clk) begin
        count <= count + 25'd1;
        s1 <= sw; s2 <= s1;
    end

    rr_arbiter    #(.N(4)) u_rr  (.clk(clk), .rst(btnC), .req(s2[3:0]), .accept(step), .grant(rr));
    fixed_arbiter #(.N(4)) u_fix (.req(s2[3:0]), .grant(fixed));
    assign led = {s2[15], 7'd0, s2[3:0], s2[15] ? fixed : rr};
endmodule
