// Five-stage RV32I pipeline: fetch (IF), decode (ID), execute (EX), memory (MEM), write-back (WB).
// - Results are forwarded from MEM and WB to EX, so most instructions never wait.
// - An instruction that needs the value of the load right before it waits one clock.
// - Branches and jumps are decided in EX. The two younger instructions are thrown away.
module rv32i_core (
    input  wire        clk,
    input  wire        rst,             // synchronous, active high
    output wire [31:0] imem_addr,
    input  wire [31:0] imem_data,       // same clock as the address
    output wire [31:0] dmem_addr,
    output wire [31:0] dmem_wdata,
    output wire [3:0]  dmem_wstrb,      // one write enable per byte
    output wire        dmem_re,
    input  wire [31:0] dmem_rdata,      // same clock as the address
    output reg         halted,
    output wire        retired          // one instruction finished in this clock
);
    // ---------------------------------------------------------------- IF
    reg  [31:0] pc;
    reg         stopping;               // ECALL or EBREAK seen: fetch nothing more
    wire        stall, redirect, ex_halt;
    wire [31:0] target;

    reg         d_valid;
    reg  [31:0] d_pc, d_instr;

    assign imem_addr = pc;

    always @(posedge clk)
        if (rst) begin
            pc <= 32'd0; stopping <= 1'b0;
            d_valid <= 1'b0; d_pc <= 32'd0; d_instr <= 32'd0;
        end else begin
            if (ex_halt) stopping <= 1'b1;
            if (redirect)    pc <= target;
            else if (!stall) pc <= pc + 32'd4;

            if (redirect || ex_halt || stopping) d_valid <= 1'b0;
            else if (!stall) begin
                d_valid <= 1'b1; d_pc <= pc; d_instr <= imem_data;
            end
        end

    // ---------------------------------------------------------------- ID
    wire [31:0] imm, rv1, rv2;
    wire [3:0]  alu_op;
    wire [1:0]  a_sel;
    wire        b_imm, rd_we, load, store, branch, jal, jalr, halt, uses_rs1, uses_rs2;
    wire [4:0]  rs1 = d_instr[19:15], rs2 = d_instr[24:20];

    reg         w_we;                   // write-back signals, used by the register file
    reg  [4:0]  w_rd;
    reg  [31:0] w_data;

    rv32_decode u_decode (
        .instr(d_instr), .imm(imm), .alu_op(alu_op), .a_sel(a_sel), .b_imm(b_imm), .rd_we(rd_we), .load(load), .store(store),
        .branch(branch), .jal(jal), .jalr(jalr), .halt(halt), .uses_rs1(uses_rs1), .uses_rs2(uses_rs2));
    rv32_regfile u_regs (
        .clk(clk), .we(w_we), .rd(w_rd), .wdata(w_data), .rs1(rs1), .rs2(rs2), .rdata1(rv1), .rdata2(rv2));

    reg         x_valid, x_we, x_load, x_store, x_branch, x_jal, x_jalr, x_halt, x_b_imm;
    reg  [1:0]  x_a_sel;
    reg  [2:0]  x_f3;
    reg  [3:0]  x_alu_op;
    reg  [4:0]  x_rs1, x_rs2, x_rd;
    reg  [31:0] x_pc, x_v1, x_v2, x_imm;

    // load-use hazard: the value is still in memory, so decode waits one clock
    assign stall = d_valid && x_load && x_rd != 5'd0 &&
                   ((uses_rs1 && rs1 == x_rd) || (uses_rs2 && rs2 == x_rd));
    wire issue = d_valid && !stall && !redirect && !ex_halt;

    always @(posedge clk) begin
        x_valid  <= !rst && issue;      // everything that has an effect is off in a bubble
        x_we     <= !rst && issue && rd_we;
        x_load   <= !rst && issue && load;
        x_store  <= !rst && issue && store;
        x_branch <= !rst && issue && branch;
        x_jal    <= !rst && issue && jal;
        x_jalr   <= !rst && issue && jalr;
        x_halt   <= !rst && issue && halt;
        x_b_imm  <= b_imm;  x_a_sel <= a_sel;  x_alu_op <= alu_op;  x_f3 <= d_instr[14:12];
        x_rs1    <= rs1;    x_rs2   <= rs2;    x_rd     <= d_instr[11:7];
        x_pc     <= d_pc;   x_v1    <= rv1;    x_v2     <= rv2;     x_imm <= imm;
    end

    // ---------------------------------------------------------------- EX
    reg         m_valid, m_we, m_load, m_store, m_halt;
    reg  [2:0]  m_f3;
    reg  [4:0]  m_rd;
    reg  [31:0] m_result, m_store_data;

    // forwarding: the youngest older result wins, so MEM is checked before WB
    wire [31:0] v1 = (m_we && m_rd != 5'd0 && m_rd == x_rs1) ? m_result :
                     (w_we && w_rd != 5'd0 && w_rd == x_rs1) ? w_data   : x_v1;
    wire [31:0] v2 = (m_we && m_rd != 5'd0 && m_rd == x_rs2) ? m_result :
                     (w_we && w_rd != 5'd0 && w_rd == x_rs2) ? w_data   : x_v2;

    wire [31:0] alu_a = (x_a_sel == 2'd0) ? v1 : (x_a_sel == 2'd1) ? x_pc : 32'd0;
    wire [31:0] alu_y;
    rv32_alu u_alu (.a(alu_a), .b(x_b_imm ? x_imm : v2), .op(x_alu_op), .y(alu_y));

    reg taken;
    always @(*)
        case (x_f3)
            3'b000:  taken = (v1 == v2);                            // BEQ
            3'b001:  taken = (v1 != v2);                            // BNE
            3'b100:  taken = ($signed(v1) <  $signed(v2));          // BLT
            3'b101:  taken = ($signed(v1) >= $signed(v2));          // BGE
            3'b110:  taken = (v1 <  v2);                            // BLTU
            3'b111:  taken = (v1 >= v2);                            // BGEU
            default: taken = 1'b0;
        endcase

    wire [31:0] sum = (x_jalr ? v1 : x_pc) + x_imm;
    assign target   = {sum[31:1], 1'b0};
    assign redirect = x_jal || x_jalr || (x_branch && taken);
    assign ex_halt  = x_halt;

    always @(posedge clk) begin
        m_valid <= !rst && x_valid;
        m_we    <= !rst && x_we;
        m_load  <= !rst && x_load;
        m_store <= !rst && x_store;
        m_halt  <= !rst && x_halt;
        m_f3    <= x_f3;  m_rd <= x_rd;
        m_result     <= (x_jal || x_jalr) ? x_pc + 32'd4 : alu_y;
        m_store_data <= v2;
    end

    // ---------------------------------------------------------------- MEM
    wire [1:0] lane = m_result[1:0];
    assign dmem_addr  = {m_result[31:2], 2'b00};
    assign dmem_re    = m_load;
    assign dmem_wdata = (m_f3[1:0] == 2'b00) ? {4{m_store_data[7:0]}} :
                        (m_f3[1:0] == 2'b01) ? {2{m_store_data[15:0]}} : m_store_data;
    assign dmem_wstrb = !m_store             ? 4'b0000 :
                        (m_f3[1:0] == 2'b00) ? (4'b0001 << lane) :
                        (m_f3[1:0] == 2'b01) ? (lane[1] ? 4'b1100 : 4'b0011) : 4'b1111;

    wire [31:0] shifted = dmem_rdata >> {lane, 3'b000};
    reg  [31:0] load_data;
    always @(*)
        case (m_f3)
            3'b000:  load_data = {{24{shifted[7]}},  shifted[7:0]};    // LB
            3'b001:  load_data = {{16{shifted[15]}}, shifted[15:0]};   // LH
            3'b100:  load_data = {24'd0, shifted[7:0]};                // LBU
            3'b101:  load_data = {16'd0, shifted[15:0]};               // LHU
            default: load_data = dmem_rdata;                           // LW
        endcase

    // ---------------------------------------------------------------- WB
    reg w_valid;
    always @(posedge clk) begin
        w_valid <= !rst && m_valid;
        w_we    <= !rst && m_we;
        w_rd    <= m_rd;
        w_data  <= m_load ? load_data : m_result;
        halted  <= !rst && (halted || m_halt);
    end
    assign retired = w_valid;
endmodule
