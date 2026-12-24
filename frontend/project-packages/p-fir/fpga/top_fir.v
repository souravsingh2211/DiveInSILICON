// Basys 3 self-test. After reset the board plays input.hex through the filter at 100 million samples per second
// and compares every result with golden.hex. LED 0 = passed, LED 1 = failed, LED 15 = finished. BTNC runs it again.
// sw[7:0] picks a sample: the display shows the filter output (sw[15] = 0) or the input (sw[15] = 1) in hex.
module top_fir (
    input  wire        clk,
    input  wire [15:0] sw,
    input  wire        btnC,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    reg [15:0] stim [0:255], gold [0:255], result [0:255];
    initial begin $readmemh("input.hex", stim); $readmemh("golden.hex", gold); end

    reg        r1 = 1'b1, rst = 1'b1;           // reset at power-up and from BTNC
    reg [8:0]  feed = 9'd0;                     // bit 8 = all samples sent
    reg [8:0]  got  = 9'd0;                     // bit 8 = all results received
    reg        in_valid = 1'b0, failed = 1'b0;
    reg [15:0] in_data = 16'd0, want = 16'd0, shown_in = 16'd0, shown_out = 16'd0;
    reg [15:0] out_d = 16'd0, s1 = 16'd0, s2 = 16'd0;
    reg        out_v = 1'b0;
    wire       out_valid;
    wire [15:0] out_data;

    fir16 u_fir (.clk(clk), .rst(rst), .in_valid(in_valid), .in_data(in_data), .out_valid(out_valid), .out_data(out_data));

    always @(posedge clk) begin
        r1 <= btnC; rst <= r1;
        s1 <= sw;   s2  <= s1;
        // send
        in_data  <= stim[feed[7:0]];
        in_valid <= !rst && !feed[8];
        if (rst)           feed <= 9'd0;
        else if (!feed[8]) feed <= feed + 9'd1;
        // compare: one clock to read the expected value, one to look at it
        want  <= gold[got[7:0]];
        out_d <= out_data;
        out_v <= out_valid && !rst;
        if (out_valid) result[got[7:0]] <= out_data;
        if (rst)                            got <= 9'd0;
        else if (out_valid && !got[8])      got <= got + 9'd1;
        if (rst)                            failed <= 1'b0;
        else if (out_v && out_d != want)    failed <= 1'b1;
        shown_in  <= stim[s2[7:0]];
        shown_out <= result[s2[7:0]];
    end

    wire finished = got[8] && !out_v;
    sevenseg u_seg (.clk(clk), .value(s2[15] ? shown_in : shown_out), .blank(4'b0000), .seg(seg), .an(an));
    assign led = {finished, 13'd0, failed, finished && !failed};
endmodule
