// Round-robin arbiter. After a grant, the search starts from the next index, so nobody starves.
// grant is combinational; the pointer moves on a clock edge when "accept" is high.
module rr_arbiter #(
    parameter N = 4
) (
    input  wire         clk,
    input  wire         rst,
    input  wire [N-1:0] req,
    input  wire         accept,             // the shared resource took this grant
    output wire [N-1:0] grant
);
    reg  [N-1:0] mask;                      // 1 for the indexes above the last winner
    wire [N-1:0] high_grant, low_grant;

    fixed_arbiter #(.N(N)) u_high (.req(req & mask), .grant(high_grant));
    fixed_arbiter #(.N(N)) u_low  (.req(req),        .grant(low_grant));

    assign grant = (|(req & mask)) ? high_grant : low_grant;

    always @(posedge clk)
        if (rst)                    mask <= {N{1'b0}};
        else if (accept && |grant)  mask <= ~(grant | (grant - 1'b1));   // ones above the winner
endmodule
