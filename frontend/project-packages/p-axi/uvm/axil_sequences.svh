// Fully random traffic.
class axil_random_seq extends uvm_sequence #(axil_item);
    `uvm_object_utils(axil_random_seq)
    rand int unsigned count;
    constraint c_count { soft count == 500; }

    function new(string name = "axil_random_seq"); super.new(name); endfunction

    task body();
        repeat (count) `uvm_do(req)
    endtask
endclass

// Writes every register with every strobe pattern and reads it back.
class axil_strobe_seq extends uvm_sequence #(axil_item);
    `uvm_object_utils(axil_strobe_seq)
    function new(string name = "axil_strobe_seq"); super.new(name); endfunction

    task body();
        for (int r = 0; r < 4; r++)
            for (int s = 0; s < 16; s++) begin
                `uvm_do_with(req, { write; addr == 4 * r; strb == s; })
                `uvm_do_with(req, { !write; addr == 4 * r; })
            end
    endtask
endclass

// Writes to the read-only register and to unused addresses, then checks that nothing changed.
class axil_error_seq extends uvm_sequence #(axil_item);
    `uvm_object_utils(axil_error_seq)
    function new(string name = "axil_error_seq"); super.new(name); endfunction

    task body();
        repeat (30) `uvm_do_with(req, { write; addr >= 8'h10; })
        repeat (30) `uvm_do_with(req, { !write; addr >= 8'h14; })
        for (int r = 0; r < 5; r++) `uvm_do_with(req, { !write; addr == 4 * r; })
    endtask
endclass

// No delays at all: transfers follow each other as fast as the driver allows.
class axil_back_to_back_seq extends uvm_sequence #(axil_item);
    `uvm_object_utils(axil_back_to_back_seq)
    function new(string name = "axil_back_to_back_seq"); super.new(name); endfunction

    task body();
        repeat (100) `uvm_do_with(req, { addr < 8'h14; addr_delay == 0; data_delay == 0; resp_delay == 0; })
    endtask
endclass
