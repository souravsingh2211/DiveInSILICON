// Turns items into signal activity. It handles one item at a time.
class axil_driver extends uvm_driver #(axil_item);
    `uvm_component_utils(axil_driver)
    virtual axil_if vif;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        if (!uvm_config_db #(virtual axil_if)::get(this, "", "vif", vif))
            `uvm_fatal("NOVIF", "no virtual interface was set for the driver")
    endfunction

    task run_phase(uvm_phase phase);
        idle();
        wait (vif.aresetn === 1'b1);
        @(vif.drv_cb);
        forever begin
            seq_item_port.get_next_item(req);
            if (req.write) drive_write(req);
            else           drive_read(req);
            seq_item_port.item_done();
        end
    endtask

    task idle();
        vif.drv_cb.awvalid <= 0; vif.drv_cb.wvalid <= 0; vif.drv_cb.bready <= 0;
        vif.drv_cb.arvalid <= 0; vif.drv_cb.rready <= 0;
    endtask

    task drive_write(axil_item it);
        fork
            begin
                repeat (it.addr_delay) @(vif.drv_cb);
                vif.drv_cb.awaddr <= it.addr; vif.drv_cb.awvalid <= 1;
                do @(vif.drv_cb); while (!vif.drv_cb.awready);
                vif.drv_cb.awvalid <= 0;
            end
            begin
                repeat (it.data_delay) @(vif.drv_cb);
                vif.drv_cb.wdata <= it.data; vif.drv_cb.wstrb <= it.strb; vif.drv_cb.wvalid <= 1;
                do @(vif.drv_cb); while (!vif.drv_cb.wready);
                vif.drv_cb.wvalid <= 0;
            end
            begin
                repeat (it.resp_delay) @(vif.drv_cb);
                vif.drv_cb.bready <= 1;
                do @(vif.drv_cb); while (!vif.drv_cb.bvalid);
                it.resp = vif.drv_cb.bresp;
                vif.drv_cb.bready <= 0;
            end
        join
    endtask

    task drive_read(axil_item it);
        fork
            begin
                repeat (it.addr_delay) @(vif.drv_cb);
                vif.drv_cb.araddr <= it.addr; vif.drv_cb.arvalid <= 1;
                do @(vif.drv_cb); while (!vif.drv_cb.arready);
                vif.drv_cb.arvalid <= 0;
            end
            begin
                repeat (it.resp_delay) @(vif.drv_cb);
                vif.drv_cb.rready <= 1;
                do @(vif.drv_cb); while (!vif.drv_cb.rvalid);
                it.data = vif.drv_cb.rdata; it.resp = vif.drv_cb.rresp;
                vif.drv_cb.rready <= 0;
            end
        join
    endtask
endclass
