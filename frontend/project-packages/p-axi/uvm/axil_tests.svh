// The base test builds the environment. Each test only chooses which sequences to run.
class axil_base_test extends uvm_test;
    `uvm_component_utils(axil_base_test)
    axil_env env;

    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    function void build_phase(uvm_phase phase);
        super.build_phase(phase);
        env = axil_env::type_id::create("env", this);
    endfunction

    function void end_of_elaboration_phase(uvm_phase phase);
        uvm_root::get().print_topology();
    endfunction

    virtual task run_sequences();
    endtask

    task run_phase(uvm_phase phase);
        phase.raise_objection(this);
        run_sequences();
        #100ns;
        phase.drop_objection(this);
    endtask

    function void report_phase(uvm_phase phase);
        uvm_report_server server = uvm_report_server::get_server();
        if (server.get_severity_count(UVM_ERROR) + server.get_severity_count(UVM_FATAL) == 0)
            `uvm_info("RESULT", "TEST PASSED", UVM_NONE)
        else
            `uvm_info("RESULT", "TEST FAILED", UVM_NONE)
    endfunction
endclass

class axil_random_test extends axil_base_test;
    `uvm_component_utils(axil_random_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    task run_sequences();
        axil_random_seq seq = axil_random_seq::type_id::create("seq");
        if (!seq.randomize() with { count == 2000; }) `uvm_fatal("RAND", "randomize failed")
        seq.start(env.agent.sequencer);
    endtask
endclass

class axil_strobe_test extends axil_base_test;
    `uvm_component_utils(axil_strobe_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    task run_sequences();
        axil_strobe_seq seq = axil_strobe_seq::type_id::create("seq");
        seq.start(env.agent.sequencer);
    endtask
endclass

// All sequences one after the other. Use this one for the coverage report.
class axil_full_test extends axil_base_test;
    `uvm_component_utils(axil_full_test)
    function new(string name, uvm_component parent); super.new(name, parent); endfunction

    task run_sequences();
        axil_strobe_seq       strobes = axil_strobe_seq::type_id::create("strobes");
        axil_error_seq        bad     = axil_error_seq::type_id::create("bad");
        axil_back_to_back_seq fast    = axil_back_to_back_seq::type_id::create("fast");
        axil_random_seq       rnd     = axil_random_seq::type_id::create("rnd");
        strobes.start(env.agent.sequencer);
        bad.start(env.agent.sequencer);
        fast.start(env.agent.sequencer);
        if (!rnd.randomize()) `uvm_fatal("RAND", "randomize failed")
        rnd.start(env.agent.sequencer);
    endtask
endclass
