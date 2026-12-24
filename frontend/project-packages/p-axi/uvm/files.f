// Run from the uvm folder. Questa:
//   vlog -sv -f files.f
//   vsim -c tb_top +UVM_TESTNAME=axil_full_test -do "run -all; quit"
// VCS:
//   vcs -full64 -sverilog -ntb_opts uvm-1.2 -f files.f -o simv && ./simv +UVM_TESTNAME=axil_full_test
+incdir+.
../rtl/axi_lite_slave.v
axil_if.sv
axil_pkg.sv
tb_top.sv
