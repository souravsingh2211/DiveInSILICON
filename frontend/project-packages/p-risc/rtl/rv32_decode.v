// Turns one instruction into the immediate and the control signals for the later stages.
module rv32_decode (
    input  wire [31:0] instr,
    output reg  [31:0] imm,
    output reg  [3:0]  alu_op,
    output reg  [1:0]  a_sel,       // first ALU input: 0 = rs1, 1 = pc, 2 = zero
    output reg         b_imm,       // second ALU input: 1 = immediate, 0 = rs2
    output reg         rd_we,
    output reg         load,
    output reg         store,
    output reg         branch,
    output reg         jal,
    output reg         jalr,
    output reg         halt,        // ECALL or EBREAK: this core stops
    output reg         uses_rs1,
    output reg         uses_rs2
);
    localparam LUI = 7'b0110111, AUIPC = 7'b0010111, JAL = 7'b1101111, JALR = 7'b1100111, BRANCH = 7'b1100011,
               LOAD = 7'b0000011, STORE = 7'b0100011, OPIMM = 7'b0010011, OP = 7'b0110011, SYSTEM = 7'b1110011;

    wire [2:0]  f3    = instr[14:12];
    wire [31:0] imm_i = {{20{instr[31]}}, instr[31:20]};
    wire [31:0] imm_s = {{20{instr[31]}}, instr[31:25], instr[11:7]};
    wire [31:0] imm_b = {{19{instr[31]}}, instr[31], instr[7], instr[30:25], instr[11:8], 1'b0};
    wire [31:0] imm_u = {instr[31:12], 12'd0};
    wire [31:0] imm_j = {{11{instr[31]}}, instr[31], instr[19:12], instr[20], instr[30:21], 1'b0};

    always @(*) begin
        imm = imm_i; alu_op = 4'b0000; a_sel = 2'd0; b_imm = 1'b1;
        rd_we = 1'b0; load = 1'b0; store = 1'b0; branch = 1'b0; jal = 1'b0; jalr = 1'b0; halt = 1'b0;
        uses_rs1 = 1'b0; uses_rs2 = 1'b0;
        case (instr[6:0])
            LUI:    begin rd_we = 1'b1; imm = imm_u; a_sel = 2'd2; end
            AUIPC:  begin rd_we = 1'b1; imm = imm_u; a_sel = 2'd1; end
            JAL:    begin rd_we = 1'b1; imm = imm_j; jal = 1'b1; end
            JALR:   begin rd_we = 1'b1; jalr = 1'b1; uses_rs1 = 1'b1; end
            BRANCH: begin imm = imm_b; branch = 1'b1; uses_rs1 = 1'b1; uses_rs2 = 1'b1; end
            LOAD:   begin rd_we = 1'b1; load = 1'b1; uses_rs1 = 1'b1; end
            STORE:  begin imm = imm_s; store = 1'b1; uses_rs1 = 1'b1; uses_rs2 = 1'b1; end
            OPIMM:  begin                                   // bit 30 matters only for SRAI
                        rd_we = 1'b1; uses_rs1 = 1'b1;
                        alu_op = {(f3 == 3'b101) && instr[30], f3};
                    end
            OP:     begin rd_we = 1'b1; b_imm = 1'b0; uses_rs1 = 1'b1; uses_rs2 = 1'b1; alu_op = {instr[30], f3}; end
            SYSTEM: halt = 1'b1;
            default: ;                                      // FENCE and unknown opcodes do nothing
        endcase
    end
endmodule
