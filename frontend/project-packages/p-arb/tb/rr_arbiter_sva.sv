// Assertions for the arbiter. Needs a simulator or formal tool with full SVA support
// (Questa, VCS, Xcelium, JasperGold); Icarus Verilog does not run these.
module rr_arbiter_sva #(parameter int N = 4) (
    input logic clk, rst, accept,
    input logic [N-1:0] req, grant
);
    default clocking cb @(posedge clk); endclocking
    default disable iff (rst);

    a_onehot:    assert property ($onehot0(grant));
    a_requested: assert property ((grant & ~req) == '0);
    a_no_idle:   assert property (|req |-> |grant);

    // losses[i] counts how often requester i lost while it kept asking
    int unsigned losses [N];
    always_ff @(posedge clk)
        for (int i = 0; i < N; i++)
            if (rst || !req[i] || (grant[i] && accept)) losses[i] <= 0;
            else if (accept)                            losses[i] <= losses[i] + 1;

    for (genvar i = 0; i < N; i++) begin : g_each
        a_fair:  assert property (losses[i] < N);       // nobody starves
        c_grant: cover  property (grant[i] && accept);
        c_worst: cover  property (losses[i] == N - 1);  // the longest legal wait really happens
    end
endmodule

bind rr_arbiter rr_arbiter_sva #(.N(N)) u_sva (.*);
