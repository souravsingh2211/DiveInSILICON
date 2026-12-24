`timescale 1ns/1ps
// Compares the arbiter with a simple loop model and checks one-hot grants, fairness and waiting time.
module tb_rr_arbiter;
    localparam N = 4;
    reg clk = 0, rst = 1, accept = 0;
    reg  [N-1:0] req = 0;
    wire [N-1:0] grant;
    integer errors = 0, checks = 0, i, k, last, want;
    integer waited [0:N-1];
    integer wins   [0:N-1];

    rr_arbiter #(.N(N)) dut (.clk(clk), .rst(rst), .req(req), .accept(accept), .grant(grant));
    always #5 clk = ~clk;

    task check;                             // called just before a rising edge
        begin
            checks = checks + 1;
            want = -1;
            for (k = 1; k <= N; k = k + 1)
                if (want < 0 && req[(last + k) % N]) want = (last + k) % N;
            if (grant !== ((want < 0) ? 0 : (1 << want))) begin
                errors = errors + 1;
                $display("FAIL at %0t: req=%b grant=%b, want index %0d", $time, req, grant, want);
            end
            if ((grant & ~req) != 0 || (grant & (grant - 1)) != 0) begin
                errors = errors + 1; $display("FAIL at %0t: grant=%b is not one-hot or has no request", $time, grant);
            end
            for (k = 0; k < N; k = k + 1)
                if (!req[k] || (grant[k] && accept)) waited[k] = 0;
                else if (accept) begin
                    waited[k] = waited[k] + 1;
                    if (waited[k] >= N) begin errors = errors + 1; $display("FAIL: requester %0d starved", k); end
                end
            if (accept && want >= 0) begin last = want; wins[want] = wins[want] + 1; end
        end
    endtask

    initial begin
        $dumpfile("dump.vcd"); $dumpvars(0, tb_rr_arbiter);
        for (k = 0; k < N; k = k + 1) begin waited[k] = 0; wins[k] = 0; end
        last = N - 1;                       // so the first search starts at index 0
        repeat (3) @(negedge clk); rst = 0;
        accept = 1; req = {N{1'b1}};        // everybody asks: the wins must be equal
        for (i = 0; i < 400; i = i + 1) begin #4 check; @(negedge clk); end
        for (k = 0; k < N; k = k + 1)
            if (wins[k] != 100) begin errors = errors + 1; $display("FAIL: requester %0d won %0d of 400", k, wins[k]); end
        for (i = 0; i < 5000; i = i + 1) begin
            req = $random; accept = ($random & 3) != 0;
            #4 check; @(negedge clk);
        end
        if (errors == 0) $display("PASS: %0d checks, 0 errors", checks);
        else             $display("FAILED: %0d errors", errors);
        $finish;
    end
endmodule
