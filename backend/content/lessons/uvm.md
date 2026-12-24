## UVM architecture

A testbench without a common structure works for one engineer and one block. UVM is an agreement: everybody builds the same shape, so a testbench for one block can be reused in the next project by another team.

### The tree

```text
uvm_test_top            (your test)
  env
    agent
      sequencer
      driver
      monitor
    scoreboard
    coverage
```

Every component has a parent and a full name such as `uvm_test_top.env.agent.driver`. You use these names to configure a part and to find it in the log.

### A complete minimal environment

UVM needs Questa, VCS or Xcelium. You can run it for free on EDA Playground. Icarus Verilog does not support UVM.

```text
import uvm_pkg::*;
`include "uvm_macros.svh"

class my_env extends uvm_env;
  `uvm_component_utils(my_env)
  my_agent agent;
  my_scoreboard sb;
  function new(string name, uvm_component parent); super.new(name, parent); endfunction
  function void build_phase(uvm_phase phase);
    super.build_phase(phase);
    agent = my_agent::type_id::create("agent", this);
    sb    = my_scoreboard::type_id::create("sb", this);
  endfunction
  function void connect_phase(uvm_phase phase);
    agent.mon.ap.connect(sb.imp);
  endfunction
endclass

class my_test extends uvm_test;
  `uvm_component_utils(my_test)
  my_env env;
  function new(string name, uvm_component parent); super.new(name, parent); endfunction
  function void build_phase(uvm_phase phase);
    env = my_env::type_id::create("env", this);
  endfunction
  task run_phase(uvm_phase phase);
    my_seq seq = my_seq::type_id::create("seq");
    phase.raise_objection(this);
    seq.start(env.agent.sqr);
    phase.drop_objection(this);
  endtask
endclass
```

### Why build goes down and connect goes up

`build_phase` runs from the top to the bottom, because a parent must exist before it creates its children. `connect_phase` runs from the bottom to the top, when everything exists. Only `run_phase` and its sub-phases are tasks that use time.

### Objections

The run phase ends when nobody has an objection. If no component raises one, the test ends at time zero and reports success. This is the most common beginner problem: "My test passes, but nothing happens."

### Common mistakes

- Using `new` in place of `type_id::create`. Factory overrides then have no effect.
- A name in `create("...")` that differs from the variable name, so the paths in the log confuse everybody.
- Raising an objection in the driver for each item. It is slow. Do it in the test.

### Check yourself

1. Which phase creates components, and in what direction does it run?
2. The test ends at time 0. What do you check first?
3. What is the difference between `uvm_object` and `uvm_component`?

### Answers

1. `build_phase`, from top to bottom.
2. Whether an objection was raised.
3. A component has a place in the tree and lives for the whole test. An object is created and thrown away, like a transaction.

## Transactions and sequences

The driver knows *how* to send a transfer. The sequence decides *what* to send. If you keep this border clean, one driver works for a hundred tests.

### Item and sequence

Needs a UVM simulator such as Questa, VCS or Xcelium.

```text
class bus_item extends uvm_sequence_item;
  rand bit        write;
  rand bit [7:0]  addr;
  rand bit [31:0] data;
       bit        error;                      // filled in by the driver, so not rand
  constraint c_align { addr[1:0] == 0; }
  `uvm_object_utils(bus_item)
  function new(string name = "bus_item"); super.new(name); endfunction
  function string convert2string();
    return $sformatf("%s addr=%h data=%h err=%b", write ? "WR" : "RD", addr, data, error);
  endfunction
endclass

class write_read_seq extends uvm_sequence #(bus_item);
  `uvm_object_utils(write_read_seq)
  function new(string name = "write_read_seq"); super.new(name); endfunction
  task body();
    bus_item it;
    repeat (20) begin
      bit [7:0] a;
      it = bus_item::type_id::create("it");
      start_item(it);
      if (!it.randomize() with { write == 1; }) `uvm_error("SEQ", "randomize failed")
      finish_item(it);
      a = it.addr;
      it = bus_item::type_id::create("it");   // a new object, not the old one
      start_item(it);
      if (!it.randomize() with { write == 0; addr == a; }) `uvm_error("SEQ", "randomize failed")
      finish_item(it);
    end
  endtask
endclass
```

### The handshake, step by step

1. `start_item` waits until the sequencer chooses this sequence.
2. The item is randomised *now*. This is called late randomisation. The newest state can be used.
3. `finish_item` gives the item to the driver and waits.
4. The driver calls `get_next_item`, drives the pins, then calls `item_done`.
5. `finish_item` returns.

If the driver forgets `item_done`, everything stops here and the test hangs.

### Virtual sequences

A system test needs traffic on several interfaces: "start a DMA over the CPU bus, and send network packets at the same time". A **virtual sequence** has handles to several sequencers and starts one sequence on each, with `fork ... join`.

### Inline constraint trap

`randomize() with { addr == addr; }` compares the item's `addr` with itself. If your local variable has the same name, write `local::addr` or use another name, as in the example above.

### Common mistakes

- Randomising before `start_item`. It works, but the values are old by the time they are sent.
- `$urandom` in a sequence in place of `rand` fields. Constraints and overrides do not touch it.
- Pin delays inside a sequence. They belong to the driver, controlled by a field like `delay`.

### Check yourself

1. Which call by the driver unblocks `finish_item`?
2. Why create a new item in every loop?
3. When do you need a virtual sequence?

### Answers

1. `item_done`.
2. The scoreboard may still hold the old handle. Changing that object would change the stored data.
3. When stimulus on more than one sequencer must be coordinated.

## Agents

One agent per protocol, one agent instance per interface. A chip with four UARTs has four instances of the same UART agent.

### Driver and monitor

Needs a UVM simulator such as Questa, VCS or Xcelium.

```text
class bus_driver extends uvm_driver #(bus_item);
  `uvm_component_utils(bus_driver)
  virtual bus_if vif;
  function new(string name, uvm_component parent); super.new(name, parent); endfunction
  task run_phase(uvm_phase phase);
    vif.cb.valid <= 0;
    @(negedge vif.rst);
    forever begin
      seq_item_port.get_next_item(req);
      vif.cb.valid <= 1; vif.cb.write <= req.write; vif.cb.addr <= req.addr; vif.cb.wdata <= req.data;
      do @(vif.cb); while (!vif.cb.ready);
      vif.cb.valid <= 0;
      seq_item_port.item_done();
    end
  endtask
endclass

class bus_monitor extends uvm_monitor;
  `uvm_component_utils(bus_monitor)
  virtual bus_if vif;
  uvm_analysis_port #(bus_item) ap;
  function new(string name, uvm_component parent); super.new(name, parent); ap = new("ap", this); endfunction
  task run_phase(uvm_phase phase);
    forever begin
      @(vif.mon_cb);
      if (vif.mon_cb.valid && vif.mon_cb.ready) begin
        bus_item it = bus_item::type_id::create("it");
        it.write = vif.mon_cb.write; it.addr = vif.mon_cb.addr;
        it.data  = it.write ? vif.mon_cb.wdata : vif.mon_cb.rdata;
        ap.write(it);
      end
    end
  endtask
endclass
```

### The monitor must be independent

It is tempting to let the driver send its item directly to the scoreboard. Do not. If the driver has a bug and sends address 8 in place of 4, the scoreboard would still believe 4. The monitor reports what was really on the wires.

### Active and passive

In a block test the agent is active: it plays the CPU. Later, in the chip test, the real CPU drives that bus. The same agent is then built as passive, with only a monitor:

```text
if (get_is_active() == UVM_ACTIVE) begin
  sqr = uvm_sequencer#(bus_item)::type_id::create("sqr", this);
  drv = bus_driver::type_id::create("drv", this);
end
```

The scoreboard and coverage from the block test then work in the chip test without a change. This is **vertical reuse**.

### Protocol checks

Rules like "address stays stable while waiting" belong in the interface as assertions. They work in every test, even with a passive agent.

### Common mistakes

- The monitor uses `req` from the driver.
- One item object created outside the loop, so all scoreboard entries become the same.
- The driver ignores reset in the middle of a transfer.

### Check yourself

1. Which parts does a passive agent have?
2. Why sample through a clocking block?
3. A slave device needs an agent too. What is different?

### Answers

1. Only the monitor, and perhaps coverage.
2. To see the values before the clock edge, without a race.
3. It reacts: it waits for a request and then sends a response. This is a responder agent.

## Scoreboards and checking

A scoreboard answers one question for every output: "is this what the specification says?" So the expected value must come from the specification, not from the design.

### Three kinds

1. **In order**: outputs come in the same order as inputs. One queue is enough.
2. **Out of order**: each transfer has an ID or address. Use an associative array of queues.
3. **State based**: memories and registers. Keep a model of the state and compare each read.

### A memory scoreboard

Needs a UVM simulator such as Questa, VCS or Xcelium.

```text
class mem_scoreboard extends uvm_scoreboard;
  `uvm_component_utils(mem_scoreboard)
  uvm_analysis_imp #(bus_item, mem_scoreboard) imp;
  bit [31:0] model [bit [7:0]];               // associative array: only written places exist
  int checked, failed;
  function new(string name, uvm_component parent); super.new(name, parent); imp = new("imp", this); endfunction

  function void write(bus_item it);            // called by the monitor's ap.write()
    if (it.write) begin model[it.addr] = it.data; return; end
    checked++;
    if (!model.exists(it.addr)) begin
      `uvm_warning("SB", $sformatf("read of unwritten address %h", it.addr)) return;
    end
    if (it.data !== model[it.addr]) begin
      failed++;
      `uvm_error("SB", $sformatf("addr %h: got %h, want %h", it.addr, it.data, model[it.addr]))
    end
  endfunction

  function void check_phase(uvm_phase phase);
    if (checked == 0) `uvm_error("SB", "nothing was compared")
  endfunction
  function void report_phase(uvm_phase phase);
    `uvm_info("SB", $sformatf("%0d reads checked, %0d failed", checked, failed), UVM_LOW)
  endfunction
endclass
```

### The most important line

`if (checked == 0) error`. A scoreboard that is not connected finds no errors. A quiet scoreboard must be a failure.

At the end, also check that the queues are empty. Entries that are left mean that the design lost data.

### Predictor and comparator

For a data-processing block, split the job. A **predictor** receives input items and calculates the expected outputs, often with a C or Python model through DPI. A **comparator** receives expected and actual items and only compares.

### Common mistakes

- `!=` in place of `!==`. If the design outputs `x`, the comparison is unknown and the error is not reported.
- A model with the same clock-by-clock structure as the RTL. It is hard to maintain and copies the same mistakes. Model the *results*.
- Hundreds of errors after the first mismatch. For ordered streams, stop or resynchronise.

### Check yourself

1. Which data structure fits out-of-order responses with IDs?
2. What must a scoreboard check at the end of a test?
3. Who should write the reference model: the designer or the verification engineer?

### Answers

1. An associative array indexed by the ID, with a queue in each entry.
2. That something was compared, and that nothing is left waiting.
3. The verification engineer, from the specification. Two independent readings find misunderstandings.

## Configuration and reuse

Suppose a UART agent is used in three projects with different baud rates. If you edit the agent for each project, you soon have three agents. Configuration keeps one.

### The configuration object

Needs a UVM simulator such as Questa, VCS or Xcelium.

```text
class uart_cfg extends uvm_object;
  `uvm_object_utils(uart_cfg)
  virtual uart_if vif;
  uvm_active_passive_enum is_active = UVM_ACTIVE;
  int unsigned baud = 115200;
  bit parity_on = 0;
  function new(string name = "uart_cfg"); super.new(name); endfunction
endclass

// in the test
cfg = uart_cfg::type_id::create("cfg");
cfg.baud = 9600;
uvm_config_db #(uart_cfg)::set(this, "env.uart0*", "cfg", cfg);

// in the agent
if (!uvm_config_db #(uart_cfg)::get(this, "", "cfg", cfg))
  `uvm_fatal("CFG", "no configuration for this agent")
```

One object in place of ten single settings: only one `get` can fail, and the reader sees all settings in one class.

### How the lookup works

`set(context, path, name, value)` stores the value for the full name `context.path`. `get(this, "", name, var)` searches with the full name of `this`. The three parts that must match are the **type**, the **path** and the **name**. If one is different, `get` returns 0 and says nothing. This is why the `uvm_fatal` is needed.

For debugging, run with `+UVM_CONFIG_DB_TRACE`.

### Factory overrides

```text
// every bus_item in this test becomes an error_item
bus_item::type_id::set_type_override(error_item::get_type());

// only in one agent
bus_item::type_id::set_inst_override(error_item::get_type(), "env.agent0.*", this);
```

The environment code does not change. This is the reason for `type_id::create`. The override must be set *before* the object is created, so do it at the start of `build_phase` in the test.

### Which method for which job?

- A number or a mode: configuration object.
- Different behaviour or an additional field: factory override.
- Different stimulus: another sequence.

### Common mistakes

- Type mismatch: `set` with `virtual bus_if` and `get` with `virtual bus_if.master`.
- `"*"` as the path everywhere. It works until there are two agents.
- Calling `get` again and again in `run_phase`. It is slow. Read it once in `build_phase`.

### Check yourself

1. `get` returns 0. Name the three things to compare.
2. Why does an override not work for objects made with `new`?
3. Where should overrides be written?

### Answers

1. Type, path and field name.
2. Only the factory knows about overrides, and `new` does not use the factory.
3. In the test, before the environment is built.

## Register model (RAL)

A chip can have thousands of registers. Without a model, tests are full of magic numbers such as `write(32'h4000_0010, 32'h3)`. When the address map changes, every test breaks. With a register model you write `regs.ctrl.write(status, 3)`.

### Three values for each field

This is the point that confuses most people:

- **Desired**: what you want the register to become. Changed by `set()`.
- **Mirrored**: what the model believes is in the hardware now.
- **Actual**: what is really in the RTL.

```text
regs.ctrl.enable.set(1);      desired = 1, nothing on the bus yet
regs.ctrl.update(status);     writes only if desired differs from mirrored
regs.ctrl.mirror(status, UVM_CHECK);   reads the RTL and compares with the mirror
```

### A small model

Needs a UVM simulator such as Questa, VCS or Xcelium.

```text
class ctrl_reg extends uvm_reg;
  `uvm_object_utils(ctrl_reg)
  rand uvm_reg_field enable, mode;
  function new(string name = "ctrl_reg"); super.new(name, 32, UVM_NO_COVERAGE); endfunction
  virtual function void build();
    enable = uvm_reg_field::type_id::create("enable");
    mode   = uvm_reg_field::type_id::create("mode");
    //               parent size lsb access volatile reset has_reset rand individually
    enable.configure(this,  1,   0,  "RW",  0,       0,    1,        1,   0);
    mode.configure  (this,  2,   4,  "RW",  0,       2,    1,        1,   0);
  endfunction
endclass
```

In real projects, nobody writes this by hand. It is generated from IP-XACT, SystemRDL or a spreadsheet, and the RTL and the C header come from the same source.

### The adapter

`uvm_reg_adapter` has two functions. `reg2bus` changes a register operation into your `bus_item`. `bus2reg` changes it back. So the same model works with APB, AXI or I2C.

### Front door or back door

- **Front door**: real bus transfers. Tests the decoder and the bus logic. Takes time.
- **Back door**: direct access to the RTL signal, in zero time. Good for loading a memory or checking a value without disturbing the bus.

A strong test: write through the front door and read through the back door. If both used the front door, a write and a read with the same wrong address would hide each other.

### Free tests

UVM has ready-made sequences: `uvm_reg_hw_reset_seq` checks reset values, and `uvm_reg_bit_bash_seq` writes every bit. They find many bugs on the first day.

### Common mistakes

- Marking a status bit as non-volatile, so the mirror check fails when the hardware changes it.
- Forgetting the predictor when other masters also write registers.
- Wrong byte or word addressing in the address map.

### Check yourself

1. `set()` was called. Has the hardware changed?
2. Why combine front-door write and back-door read?
3. Which access type is "write 1 to clear"?

### Answers

1. No. Only the desired value. `update()` does the bus access.
2. To find address decoder errors that cancel out in a front-door pair.
3. `W1C`.

## Hands-on lab: trace one UVM transaction

Take one write: address 0x10, data 0xCAFE. You will follow it through the whole testbench. If you can tell this story without notes, you understand UVM.

### The journey

```text
time    who          what happens
 0      test         raises an objection, starts the sequence on the sequencer
 0      sequence     create, start_item: waits for permission
 0      driver       is already waiting in get_next_item
 0      sequencer    gives permission, start_item returns
 0      sequence     randomizes: WR addr=10 data=CAFE, then finish_item
 0      driver       receives the item
15      driver       puts valid, addr, data on the pins at a clock edge
25      DUT          ready = 1: the transfer happens
25      monitor      sees valid and ready, makes a NEW item, calls ap.write
25      scoreboard   write(): model[10] = CAFE
25      coverage     sample(): bin "write, low address" is hit
25      driver       item_done
25      sequence     finish_item returns, next item
```

### Your task

Take a sheet of paper and answer for each row: which class, which phase, and which object handle?

Then answer: how many `bus_item` objects exist for this one write? Two. The sequence made one and the monitor made another. They never meet. The scoreboard compares the DUT's later read data with what the *monitor* saw.

### Break it in your mind

What would you see in the log in these cases?

1. The driver never calls `item_done`.
2. The monitor's analysis port is not connected.
3. The virtual interface was never set.
4. `drop_objection` is missing.

### Solutions

1. The test hangs after the first transfer. With a global timeout you get a fatal message. The time stays the same if the driver blocks without a clock.
2. The test passes with zero comparisons, unless your scoreboard checks for this.
3. A null pointer error in the driver at the first pin access, or your own `uvm_fatal` in the build phase, which is much clearer.
4. All traffic is finished, but the clock runs until the timeout.

### Look at it in a real log

Useful switches: `+UVM_VERBOSITY=UVM_HIGH`, `+UVM_OBJECTION_TRACE`, and a call to `uvm_top.print_topology()` in `end_of_elaboration_phase`. The [AXI-lite project](/projects/p-axi) has a complete environment to practise with.

### Common mistakes

- Thinking the sequence is part of the component tree. It is an object that runs *on* a sequencer.
- Looking for the bug in the DUT first. In a new testbench, the first ten bugs are usually in the testbench.

### Check yourself

1. Who decides pass or fail?
2. Which component would you change to insert random wait states?
3. The item in the scoreboard shows the wrong address, but the waveform is right. Where is the bug?

### Answers

1. The scoreboard and the assertions. Never the driver or the sequence.
2. The driver, controlled by a delay field in the item.
3. In the monitor.
