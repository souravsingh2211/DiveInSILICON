// Watches the bus and publishes one item for every finished transfer. It never drives a signal.
class axil_monitor extends uvm_monitor;
    `uvm_component_utils(axil_monitor)
    virtual axil_if vif;
    uvm_analysis_port #(axil_item) ap;

    typedef struct { bit [7:0] addr; int cycle; } addr_t;
    typedef struct { bit [31:0] data; bit [3:0] strb; int cycle; } data_t;
    addr_t aw_q[$], ar_q[$];
    data_t w_q[$];
    int cycle, last_done, b_wait, r_wait;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        ap = new("ap", this);
        if (!uvm_config_db #(virtual axil_if)::get(this, "", "vif", vif))
            `uvm_fatal("NOVIF", "no virtual interface was set for the monitor")
    endfunction

    task run_phase(uvm_phase phase);
        forever begin
            @(vif.mon_cb);
            cycle++;
            if (vif.aresetn !== 1'b1) begin
                aw_q.delete(); w_q.delete(); ar_q.delete(); b_wait = 0; r_wait = 0;
                continue;
            end
            // Responses first: they belong to requests from earlier clocks.
            if (vif.mon_cb.bvalid) begin
                if (vif.mon_cb.bready) finish_write(); else b_wait++;
            end
            if (vif.mon_cb.rvalid) begin
                if (vif.mon_cb.rready) finish_read(); else r_wait++;
            end
            if (vif.mon_cb.awvalid && vif.mon_cb.awready) aw_q.push_back('{vif.mon_cb.awaddr, cycle});
            if (vif.mon_cb.wvalid  && vif.mon_cb.wready)  w_q.push_back('{vif.mon_cb.wdata, vif.mon_cb.wstrb, cycle});
            if (vif.mon_cb.arvalid && vif.mon_cb.arready) ar_q.push_back('{vif.mon_cb.araddr, cycle});
        end
    endtask

    function void finish_write();
        axil_item it;
        addr_t a;
        data_t d;
        if (aw_q.size() == 0 || w_q.size() == 0) begin
            `uvm_error("PROTOCOL", "write response without a complete write")
            return;
        end
        a = aw_q.pop_front(); d = w_q.pop_front();
        it = axil_item::type_id::create("it");
        it.write = 1; it.addr = a.addr; it.data = d.data; it.strb = d.strb; it.resp = vif.mon_cb.bresp;
        it.order = a.cycle - d.cycle; it.stall = b_wait;
        it.gap = ((a.cycle < d.cycle) ? a.cycle : d.cycle) - last_done;
        last_done = cycle; b_wait = 0;
        ap.write(it);
    endfunction

    function void finish_read();
        axil_item it;
        addr_t a;
        if (ar_q.size() == 0) begin
            `uvm_error("PROTOCOL", "read data without an address")
            return;
        end
        a = ar_q.pop_front();
        it = axil_item::type_id::create("it");
        it.write = 0; it.addr = a.addr; it.data = vif.mon_cb.rdata; it.resp = vif.mon_cb.rresp;
        it.stall = r_wait; it.gap = a.cycle - last_done;
        last_done = cycle; r_wait = 0;
        ap.write(it);
    endfunction
endclass
