// Fixed priority: the lowest requesting index always wins. Simple, but high indexes can starve.
module fixed_arbiter #(
    parameter N = 4
) (
    input  wire [N-1:0] req,
    output wire [N-1:0] grant
);
    assign grant = req & (~req + 1'b1);     // keeps only the lowest 1
endmodule
