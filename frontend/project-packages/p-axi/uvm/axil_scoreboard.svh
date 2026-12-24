// Keeps its own copy of the registers and predicts every response and every read value.
class axil_scoreboard extends uvm_subscriber #(axil_item);
    `uvm_component_utils(axil_scoreboard)
    bit [31:0] regs [4];
    int writes, reads, mismatches;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    function void write(axil_item t);           // called by the monitor for every transfer
        bit [1:0]  want_resp;
        bit [31:0] want_data;
        int index = t.addr[7:2];
        if (t.write) begin
            writes++;
            want_resp = (index < 4) ? OKAY : SLVERR;
            if (index < 4)
                foreach (t.strb[i]) if (t.strb[i]) regs[index][8*i +: 8] = t.data[8*i +: 8];
        end else begin
            reads++;
            want_resp = (index <= 4) ? OKAY : SLVERR;
            want_data = (index < 4) ? regs[index] : (index == 4) ? ID_VALUE : 32'd0;
            if (t.data !== want_data) begin
                mismatches++;
                `uvm_error("DATA", $sformatf("%s, want data %08h", t.convert2string(), want_data))
            end
        end
        if (t.resp !== want_resp) begin
            mismatches++;
            `uvm_error("RESP", $sformatf("%s, want resp %02b", t.convert2string(), want_resp))
        end
    endfunction

    function void check_phase(uvm_phase phase);
        super.check_phase(phase);
        if (writes + reads == 0) `uvm_error("EMPTY", "the scoreboard saw no transfer")
    endfunction

    function void report_phase(uvm_phase phase);
        `uvm_info("SCORE", $sformatf("%0d writes, %0d reads, %0d mismatches", writes, reads, mismatches), UVM_LOW)
    endfunction
endclass
