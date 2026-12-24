// Everything of the UVM environment, in the order in which the classes need each other.
package axil_pkg;
    import uvm_pkg::*;
    `include "uvm_macros.svh"

    localparam bit [31:0] ID_VALUE = 32'hD151_0001;
    localparam bit [1:0]  OKAY = 2'b00, SLVERR = 2'b10;

    `include "axil_item.svh"
    `include "axil_sequences.svh"
    `include "axil_driver.svh"
    `include "axil_monitor.svh"
    `include "axil_agent.svh"
    `include "axil_scoreboard.svh"
    `include "axil_coverage.svh"
    `include "axil_env.svh"
    `include "axil_tests.svh"
endpackage
