// Basys 3: sw[7:0] = data. BTNU pushes one word, BTND removes the oldest word, BTNC resets.
// Display: left two digits = data on the switches, right two = oldest word (off while empty).
// LEDs 4:0 = number of words, LED 13 = almost full, LED 14 = full, LED 15 = empty.
module top_fifo (
    input  wire        clk,
    input  wire [7:0]  sw,
    input  wire        btnC, btnU, btnD,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    wire push, pop, lu, ld, full, empty, afull;
    wire [7:0] head;
    wire [4:0] count;
    reg  [7:0] s1, s2;

    always @(posedge clk) begin s1 <= sw; s2 <= s1; end

    debounce u_push (.clk(clk), .rst(btnC), .btn(btnU), .level(lu), .pressed(push));
    debounce u_pop  (.clk(clk), .rst(btnC), .btn(btnD), .level(ld), .pressed(pop));
    sync_fifo #(.WIDTH(8), .AW(4), .AFULL(2)) u_fifo (.clk(clk), .rst(btnC), .wr_en(push), .wr_data(s2), .rd_en(pop),
        .rd_data(head), .full(full), .empty(empty), .almost_full(afull), .count(count));
    sevenseg u_seg (.clk(clk), .value({s2, head}), .blank({2'b00, empty, empty}), .seg(seg), .an(an));
    assign led = {empty, full, afull, 8'd0, count};
endmodule
