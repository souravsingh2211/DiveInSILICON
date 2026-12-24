# Uses every RV32I instruction at least once.
    lui   x1, 0x80000
    addi  x2, x0, -1
    auipc x3, 1
    add   x4, x1, x2
    sub   x5, x1, x2
    sll   x6, x2, x2        # only the low 5 bits count: shift by 31
    slt   x7, x1, x2        # signed: 1
    sltu  x8, x2, x1        # unsigned: 0
    xor   x9, x1, x2
    srl   x10, x1, x2
    sra   x11, x1, x2
    or    x12, x1, x2
    and   x13, x1, x2
    slti  x14, x1, 0
    sltiu x15, x0, -1       # the immediate is sign-extended, then compared unsigned: 1
    xori  x16, x2, 0x555
    ori   x17, x0, -2048
    andi  x18, x2, 0x7F
    slli  x19, x18, 7
    srli  x20, x1, 4
    srai  x21, x1, 4
    li    x22, 0x8091A2B3
    sw    x22, 16(x0)
    sb    x22, 21(x0)
    sh    x22, 26(x0)
    lb    x23, 19(x0)
    lbu   x24, 19(x0)
    lh    x25, 18(x0)
    lhu   x26, 18(x0)
    lw    x27, 24(x0)
    fence
    li    x31, 0
    beq   x1, x1, b1
    j     fail
b1: bne   x1, x2, b2
    j     fail
b2: blt   x1, x2, b3
    j     fail
b3: bge   x2, x1, b4
    j     fail
b4: bltu  x1, x2, b5
    j     fail
b5: bgeu  x2, x1, b6
    j     fail
b6: beq   x1, x2, fail
    bne   x1, x1, fail
    blt   x2, x1, fail
    bge   x1, x2, fail
    bltu  x2, x1, fail
    bgeu  x1, x2, fail
    auipc x28, 0
    jalr  x29, 13(x28)      # the lowest bit of the target is cleared: goes 12 bytes on
    j     fail
    addi  x30, x0, 1
    ecall
fail:
    li    x31, 1
    ecall
