// One read or one write.
class axil_item extends uvm_sequence_item;
    rand bit        write;
    rand bit [7:0]  addr;
    rand bit [31:0] data;               // write data, or the data that a read returned
    rand bit [3:0]  strb;
    rand int unsigned addr_delay, data_delay, resp_delay;      // clocks before each channel starts
    bit [1:0]       resp;

    // filled in by the monitor, used for coverage
    int order;                          // writes: below 0 = address first, 0 = same clock, above 0 = data first
    int stall;                          // clocks that the response had to wait for the master
    int gap;                            // clocks between the previous response and this request

    constraint c_align { addr[1:0] == 2'b00; }
    constraint c_addr  { addr dist { [8'h00:8'h0F] := 6, [8'h10:8'h13] := 6, [8'h14:8'hFF] := 1 }; }
    constraint c_strb  { strb dist { 4'hF := 4, [4'h0:4'hE] :/ 6 }; }
    constraint c_delay {
        addr_delay dist { 0 := 5, [1:4] :/ 5 };
        data_delay dist { 0 := 5, [1:4] :/ 5 };
        resp_delay dist { 0 := 5, [1:6] :/ 5 };
    }

    `uvm_object_utils_begin(axil_item)
        `uvm_field_int(write, UVM_DEFAULT)
        `uvm_field_int(addr,  UVM_DEFAULT)
        `uvm_field_int(data,  UVM_DEFAULT)
        `uvm_field_int(strb,  UVM_DEFAULT)
        `uvm_field_int(resp,  UVM_DEFAULT)
    `uvm_object_utils_end

    function new(string name = "axil_item");
        super.new(name);
    endfunction

    function string convert2string();
        return $sformatf("%s addr=%02h data=%08h strb=%04b resp=%02b", write ? "WRITE" : "READ ", addr, data, strb, resp);
    endfunction
endclass
