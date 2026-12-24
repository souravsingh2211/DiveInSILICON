// Basys 3 with a 24LC02B EEPROM on Pmod JB. sw[15:8] = address, sw[7:0] = data.
// BTNU writes the data, BTND reads the address, BTNC resets.
// Display: left two digits = address, right two = last byte read. LED 15 = no answer, LED 14 = busy.
module top_i2c (
    input  wire        clk,
    input  wire [15:0] sw,
    input  wire        btnC, btnU, btnD,
    inout  wire        i2c_scl,             // JB1
    inout  wire        i2c_sda,             // JB2
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    wire wr, rd, lu, ld, busy, done, nack, scl_low, sda_low;
    wire [7:0] rdata;
    reg  [15:0] s1, s2;

    always @(posedge clk) begin s1 <= sw; s2 <= s1; end

    assign i2c_scl = scl_low ? 1'b0 : 1'bz;     // open drain
    assign i2c_sda = sda_low ? 1'b0 : 1'bz;

    debounce u_wr (.clk(clk), .rst(btnC), .btn(btnU), .level(lu), .pressed(wr));
    debounce u_rd (.clk(clk), .rst(btnC), .btn(btnD), .level(ld), .pressed(rd));
    i2c_master #(.QUARTER(250)) u_i2c (.clk(clk), .rst(btnC), .start(wr | rd), .rw(rd), .dev_addr(7'h50),
        .reg_addr(s2[15:8]), .wdata(s2[7:0]), .rdata(rdata), .busy(busy), .done(done), .ack_error(nack),
        .scl_in(i2c_scl), .sda_in(i2c_sda), .scl_low(scl_low), .sda_low(sda_low));
    sevenseg u_seg (.clk(clk), .value({s2[15:8], rdata}), .blank(4'b0000), .seg(seg), .an(an));
    assign led = {nack, busy, 6'd0, s2[7:0]};
endmodule
