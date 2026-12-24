// Basys 3: write and read the slave by hand.
// BTNL and BTNR choose the register (digit 3 shows its number, 0 to 5; 4 is the ID, 5 does not exist).
// BTNU writes the 12-bit value of sw[11:0], BTND reads it back to digits 2 to 0. LEDs 1:0 = last response. BTNC = reset.
module top_axi (
    input  wire        clk,
    input  wire        btnC, btnU, btnL, btnR, btnD,
    input  wire [11:0] sw,
    output wire [15:0] led,
    output wire [6:0]  seg,
    output wire [3:0]  an
);
    reg [1:0]  rst_sync = 2'b11;
    reg [11:0] sw1, sw2;
    wire       rst = rst_sync[1];
    always @(posedge clk) begin
        rst_sync <= {rst_sync[0], btnC};
        sw1 <= sw; sw2 <= sw1;
    end

    wire lu, ld, ll, lr, go_write, go_read, left, right, busy;
    debounce u_u (.clk(clk), .rst(rst), .btn(btnU), .level(lu), .pressed(go_write));
    debounce u_d (.clk(clk), .rst(rst), .btn(btnD), .level(ld), .pressed(go_read));
    debounce u_l (.clk(clk), .rst(rst), .btn(btnL), .level(ll), .pressed(left));
    debounce u_r (.clk(clk), .rst(rst), .btn(btnR), .level(lr), .pressed(right));

    reg [2:0] index;
    always @(posedge clk)
        if (rst)                       index <= 3'd0;
        else if (right && index != 5)  index <= index + 3'd1;
        else if (left  && index != 0)  index <= index - 3'd1;

    wire [7:0]  a;
    wire [31:0] wd, rd, rdata;
    wire [1:0]  bresp, rresp, resp;
    wire awv, awr, wv, wr, bv, br, arv, arr, rv, rr;

    axi_lite_master u_master (
        .clk(clk), .resetn(!rst), .start(go_write || go_read), .write(go_write), .addr({3'd0, index, 2'b00}), .wdata({20'd0, sw2}),
        .busy(busy), .rdata(rdata), .resp(resp), .m_addr(a), .m_wdata(wd),
        .m_awvalid(awv), .m_awready(awr), .m_wvalid(wv), .m_wready(wr), .m_bresp(bresp), .m_bvalid(bv), .m_bready(br),
        .m_arvalid(arv), .m_arready(arr), .m_rdata(rd), .m_rresp(rresp), .m_rvalid(rv), .m_rready(rr));

    axi_lite_slave #(.ADDR_W(8)) u_slave (
        .aclk(clk), .aresetn(!rst), .s_awaddr(a), .s_awvalid(awv), .s_awready(awr),
        .s_wdata(wd), .s_wstrb(4'hF), .s_wvalid(wv), .s_wready(wr), .s_bresp(bresp), .s_bvalid(bv), .s_bready(br),
        .s_araddr(a), .s_arvalid(arv), .s_arready(arr), .s_rdata(rd), .s_rresp(rresp), .s_rvalid(rv), .s_rready(rr));

    sevenseg u_seg (.clk(clk), .value({1'b0, index, rdata[11:0]}), .blank(4'b0000), .seg(seg), .an(an));
    assign led = {13'd0, busy, resp};
endmodule
