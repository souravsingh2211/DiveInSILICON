// Records which cases really happened on the bus.
class axil_coverage extends uvm_subscriber #(axil_item);
    `uvm_component_utils(axil_coverage)
    axil_item t;

    covergroup cg;
        option.per_instance = 1;
        cp_kind: coverpoint t.write { bins read = {0}; bins write = {1}; }
        cp_reg:  coverpoint t.addr[7:2] { bins data_reg[] = {[0:3]}; bins id = {4}; bins unused = {[5:63]}; }
        cp_resp: coverpoint t.resp { bins okay = {OKAY}; bins slverr = {SLVERR}; }
        cp_strb: coverpoint t.strb iff (t.write) { bins none = {0}; bins full = {15}; bins partial[] = {[1:14]}; }
        cp_order: coverpoint t.order iff (t.write) { bins addr_first = {[$:-1]}; bins together = {0}; bins data_first = {[1:$]}; }
        cp_stall: coverpoint t.stall { bins none = {0}; bins short_wait = {[1:2]}; bins long_wait = {[3:$]}; }
        cp_gap:   coverpoint t.gap { bins back_to_back = {[$:1]}; bins spaced = {[2:$]}; }
        x_kind_reg:   cross cp_kind, cp_reg;
        x_kind_stall: cross cp_kind, cp_stall;
    endgroup

    function new(string name, uvm_component parent);
        super.new(name, parent);
        cg = new();
    endfunction

    function void write(axil_item t);
        this.t = t;
        cg.sample();
    endfunction

    function void report_phase(uvm_phase phase);
        `uvm_info("COVER", $sformatf("functional coverage %0.1f %%", cg.get_inst_coverage()), UVM_LOW)
    endfunction
endclass
