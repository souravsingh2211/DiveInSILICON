// Synchronous FIFO, first-word fall-through: rd_data already shows the oldest word while empty is 0.
// Pointers have one extra bit, so full and empty can be told apart without a separate counter.
module sync_fifo #(
    parameter WIDTH  = 8,
    parameter AW     = 4,                   // depth = 2**AW words
    parameter AFULL  = 2                    // almost_full when this many places or fewer are left
) (
    input  wire             clk,
    input  wire             rst,            // synchronous, active high
    input  wire             wr_en,          // ignored while full
    input  wire [WIDTH-1:0] wr_data,
    input  wire             rd_en,          // ignored while empty
    output wire [WIDTH-1:0] rd_data,
    output wire             full,
    output wire             empty,
    output wire             almost_full,
    output wire [AW:0]      count           // words stored, 0 to 2**AW
);
    localparam DEPTH = 1 << AW;

    reg  [WIDTH-1:0] mem [0:DEPTH-1];
    reg  [AW:0]      wptr, rptr;
    wire             do_write = wr_en && !full;
    wire             do_read  = rd_en && !empty;

    assign count       = wptr - rptr;       // works across the wrap because of the extra bit
    assign empty       = (wptr == rptr);
    assign full        = (count == DEPTH);
    assign almost_full = (count >= DEPTH - AFULL);
    assign rd_data     = mem[rptr[AW-1:0]];

    always @(posedge clk)
        if (do_write) mem[wptr[AW-1:0]] <= wr_data;

    always @(posedge clk)
        if (rst) begin
            wptr <= {(AW+1){1'b0}};
            rptr <= {(AW+1){1'b0}};
        end else begin
            if (do_write) wptr <= wptr + 1'b1;
            if (do_read)  rptr <= rptr + 1'b1;
        end
endmodule
