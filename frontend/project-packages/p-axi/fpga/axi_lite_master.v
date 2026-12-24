// Sends one read or one write when "start" is high and "busy" is low.
module axi_lite_master (
    input  wire        clk,
    input  wire        resetn,
    input  wire        start,
    input  wire        write,
    input  wire [7:0]  addr,
    input  wire [31:0] wdata,
    output wire        busy,
    output reg  [31:0] rdata,       // result of the last read
    output reg  [1:0]  resp,        // response of the last transfer
    output reg  [7:0]  m_addr,      // drives both address channels
    output reg  [31:0] m_wdata,
    output reg         m_awvalid,
    input  wire        m_awready,
    output reg         m_wvalid,
    input  wire        m_wready,
    input  wire [1:0]  m_bresp,
    input  wire        m_bvalid,
    output reg         m_bready,
    output reg         m_arvalid,
    input  wire        m_arready,
    input  wire [31:0] m_rdata,
    input  wire [1:0]  m_rresp,
    input  wire        m_rvalid,
    output reg         m_rready
);
    assign busy = m_bready || m_rready;             // waiting for a response

    always @(posedge clk)
        if (!resetn) begin
            m_awvalid <= 1'b0; m_wvalid <= 1'b0; m_bready <= 1'b0; m_arvalid <= 1'b0; m_rready <= 1'b0;
            m_addr <= 8'd0; m_wdata <= 32'd0; rdata <= 32'd0; resp <= 2'd0;
        end else if (!busy) begin
            if (start) begin
                m_addr    <= addr;   m_wdata  <= wdata;
                m_awvalid <= write;  m_wvalid <= write;  m_bready <= write;
                m_arvalid <= !write; m_rready <= !write;
            end
        end else begin
            if (m_awready) m_awvalid <= 1'b0;       // every valid stays high until its ready
            if (m_wready)  m_wvalid  <= 1'b0;
            if (m_arready) m_arvalid <= 1'b0;
            if (m_bready && m_bvalid) begin m_bready <= 1'b0; resp <= m_bresp; end
            if (m_rready && m_rvalid) begin m_rready <= 1'b0; resp <= m_rresp; rdata <= m_rdata; end
        end
endmodule
