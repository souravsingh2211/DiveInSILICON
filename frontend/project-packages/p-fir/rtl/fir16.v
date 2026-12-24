// 16-tap FIR filter, 16-bit signed input and output, Q1.15 coefficients.
// Fully pipelined: takes a new sample on every clock. The result comes 7 clocks after its sample.
//   stage 1: delay line    2: multipliers    3 to 6: adder tree 16-8-4-2-1    7: round and saturate
module fir16 (
    input  wire               clk,
    input  wire               rst,
    input  wire               in_valid,
    input  wire signed [15:0] in_data,
    output reg                out_valid,
    output reg  signed [15:0] out_data
);
    `include "fir_coeffs.vh"

    reg signed [15:0] x  [0:15];
    reg signed [31:0] p  [0:15];
    reg signed [32:0] a  [0:7];             // each adder level needs one more bit
    reg signed [33:0] b  [0:3];
    reg signed [34:0] c  [0:1];
    reg signed [35:0] d;
    reg        [5:0]  valid;

    genvar g;
    generate
        for (g = 0; g < 16; g = g + 1) begin : g_tap
            wire signed [15:0] k = coeff(g);
            always @(posedge clk) begin
                if (rst)           x[g] <= 16'sd0;
                else if (in_valid) x[g] <= (g == 0) ? in_data : x[(g == 0) ? 0 : g - 1];
                p[g] <= x[g] * k;
            end
        end
        for (g = 0; g < 8; g = g + 1) begin : g_a
            always @(posedge clk) a[g] <= p[2*g] + p[2*g+1];
        end
        for (g = 0; g < 4; g = g + 1) begin : g_b
            always @(posedge clk) b[g] <= a[2*g] + a[2*g+1];
        end
        for (g = 0; g < 2; g = g + 1) begin : g_c
            always @(posedge clk) c[g] <= b[2*g] + b[2*g+1];
        end
    endgenerate

    // Q2.30 sum back to Q1.15: add half a step, drop 15 bits, clip to the 16-bit range
    wire signed [35:0] rounded = d + 36'sd16384;
    wire signed [20:0] scaled  = rounded[35:15];

    always @(posedge clk) begin
        d <= c[0] + c[1];
        if (scaled > 21'sd32767)       out_data <= 16'sh7FFF;
        else if (scaled < -21'sd32768) out_data <= 16'sh8000;
        else                           out_data <= scaled[15:0];
        if (rst) {out_valid, valid} <= 7'd0;
        else     {out_valid, valid} <= {valid, in_valid};
    end
endmodule
