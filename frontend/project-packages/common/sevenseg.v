// Shows four hex digits on the Basys 3 display. Segments and anodes are active low.
module sevenseg (
    input  wire        clk,                 // 100 MHz
    input  wire [15:0] value,               // {digit3, digit2, digit1, digit0}
    input  wire [3:0]  blank,               // 1 = digit off
    output reg  [6:0]  seg,                 // {g, f, e, d, c, b, a}
    output reg  [3:0]  an
);
    reg  [17:0] refresh = 18'd0;            // the top two bits pick the digit, about 380 Hz per scan
    wire [1:0]  sel = refresh[17:16];
    reg  [3:0]  digit;

    always @(posedge clk) refresh <= refresh + 18'd1;

    always @(*) begin
        case (sel)
            2'd0:    digit = value[3:0];
            2'd1:    digit = value[7:4];
            2'd2:    digit = value[11:8];
            default: digit = value[15:12];
        endcase
        an = 4'b1111;
        an[sel] = blank[sel];
        case (digit)
            4'h0: seg = 7'b1000000;
            4'h1: seg = 7'b1111001;
            4'h2: seg = 7'b0100100;
            4'h3: seg = 7'b0110000;
            4'h4: seg = 7'b0011001;
            4'h5: seg = 7'b0010010;
            4'h6: seg = 7'b0000010;
            4'h7: seg = 7'b1111000;
            4'h8: seg = 7'b0000000;
            4'h9: seg = 7'b0010000;
            4'hA: seg = 7'b0001000;
            4'hB: seg = 7'b0000011;
            4'hC: seg = 7'b1000110;
            4'hD: seg = 7'b0100001;
            4'hE: seg = 7'b0000110;
            default: seg = 7'b0001110;
        endcase
    end
endmodule
