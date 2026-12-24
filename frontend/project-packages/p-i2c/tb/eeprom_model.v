`timescale 1ns/1ps
// Simulation model of a 24LC02B: 256 bytes, device address 1010xxx, and no answer while it stores a byte.
// Not for synthesis.
module eeprom_model #(
    parameter WRITE_TIME = 20000            // ns; the real chip needs up to 5 ms
) (
    inout wire scl,
    inout wire sda,
    input wire [15:0] stretch               // ns to hold SCL low after each byte, 0 = off
);
    localparam NONE = 3'd0, DEV = 3'd1, WORD = 3'd2, WDATA = 3'd3, RDATA = 3'd4;
    reg [7:0] mem [0:255];
    reg [7:0] shift = 0, ptr = 0;
    reg [2:0] phase = NONE;
    reg       sda_low = 0, scl_low = 0, writing = 0, wrote = 0, master_ack = 0;
    integer   n = 0, i;                     // SCL pulses seen in this byte, 0 to 9

    assign sda = sda_low ? 1'b0 : 1'bz;
    assign scl = scl_low ? 1'b0 : 1'bz;
    initial for (i = 0; i < 256; i = i + 1) mem[i] = 8'hFF;

    always @(negedge sda) if (scl === 1'b1) begin phase = DEV; n = 0; wrote = 0; end            // START
    always @(posedge sda) if (scl === 1'b1) begin                                               // STOP
        phase = NONE;
        if (wrote) begin writing <= 1; writing <= #(WRITE_TIME) 0; wrote = 0; end
    end

    always @(posedge scl) if (phase != NONE) begin
        if (n < 8 && phase != RDATA) shift = {shift[6:0], sda !== 1'b0};
        if (n == 8 && phase == RDATA) master_ack = (sda === 1'b0);
        n = n + 1;
    end

    always @(negedge scl) if (phase != NONE) begin
        if (n == 9) begin                                       // the acknowledge pulse is over
            n = 0; sda_low = 0;
            case (phase)
                DEV:   phase = shift[0] ? RDATA : WORD;
                WORD:  phase = WDATA;
                RDATA: begin ptr = ptr + 1; if (!master_ack) phase = NONE; end
                default: ;
            endcase
        end else if (n == 8) begin
            sda_low = 0;
            case (phase)
                DEV:   if (shift[7:4] == 4'b1010 && !writing) sda_low = 1; else phase = NONE;
                WORD:  begin ptr = shift; sda_low = 1; end
                WDATA: begin mem[ptr] = shift; ptr = ptr + 1; wrote = 1; sda_low = 1; end
                default: ;
            endcase
        end
        if (phase == RDATA && n < 8) sda_low = !mem[ptr][7 - n];
    end

    always @(negedge scl) if (stretch != 0 && phase != NONE && n == 8 && !scl_low) begin
        scl_low = 1; #(stretch) scl_low = 0;
    end
endmodule
