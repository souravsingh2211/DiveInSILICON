// Basys 3: runs demo.hex. Switches 4 to 0 choose n, the display shows Fibonacci(n) in hex. BTNC = reset.
// The processor runs at 25 MHz, which leaves plenty of time for its longest path.
module top_risc (
    input  wire        clk,             // 100 MHz
    input  wire        btnC,
    input  wire [15:0] sw,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    reg [1:0] div = 2'd0;
    wire      cpu_clk;
    always @(posedge clk) div <= div + 2'd1;
    BUFG u_bufg (.I(div[1]), .O(cpu_clk));

    reg [1:0]  rst_sync = 2'b11;        // synchronizers for the button and the switches
    reg [15:0] sw1, sw2;
    always @(posedge cpu_clk) begin
        rst_sync <= {rst_sync[0], btnC};
        sw1 <= sw; sw2 <= sw1;
    end

    wire [15:0] display;
    wire        halted, retired;
    rv32i_soc #(.PROGRAM("demo.hex")) u_soc (
        .clk(cpu_clk), .rst(rst_sync[1]), .switches(sw2), .display(display), .leds(led), .halted(halted), .retired(retired));
    sevenseg u_seg (.clk(cpu_clk), .value(display), .blank(4'b0000), .seg(seg), .an(an));
endmodule
