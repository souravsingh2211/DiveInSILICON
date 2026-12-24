# random program, seed 7
    li   x1, 2147483647
    li   x2, 2147483648
    li   x3, -1573
    li   x4, 1796035739
    li   x5, -1305
    li   x6, -1034
    li   x7, 949539216
    li   x8, 128
    srai x2, x5, 11
    auipc x1, 131678
    srai x2, x4, 27
    lh x2, 30(x8)
    and x2, x5, x4
    blt x4, x2, L3
L3:
    xor x1, x4, x3
    sub x5, x6, x3
    srai x4, x1, 5
    lb x2, 57(x8)
    srl x7, x2, x3
    and x1, x4, x0
    sltu x1, x2, x3
    sra x3, x5, x2
    lh x3, 44(x8)
    sll x1, x2, x7
    andi x9, x2, 60
    sh x5, 46(x9)
    auipc x1, 113231
    lw x3, 48(x8)
    sub x4, x3, x7
    bge x0, x2, L10
L10:
    auipc x11, 0
    addi x11, x11, 16
    jalr x12, 0(x11)
    addi x1, x1, 99
    lui x0, 317225
    srli x6, x0, 4
    li   x10, 4
L13:
    auipc x6, 763706
    addi x10, x10, -1
    bnez x10, L13
    sra x4, x4, x4
    blt x1, x1, L14
L14:
    lw x0, 24(x8)
    bltu x3, x1, L15
L15:
    li   x10, 3
L16:
    sh x1, 44(x8)
    lh x7, 28(x8)
    sb x3, 29(x8)
    addi x10, x10, -1
    bnez x10, L16
    add x0, x2, x4
    and x3, x4, x3
    auipc x11, 0
    addi x11, x11, 16
    jalr x11, 0(x11)
    addi x1, x1, 99
    slt x3, x2, x4
    sw x3, 8(x8)
    bgeu x1, x3, L20
    slti x3, x7, 675
L20:
    xori x1, x1, -656
    andi x9, x6, 60
    lbu x6, 60(x9)
    or x5, x1, x0
    lui x3, 408536
    andi x9, x2, 60
    sw x2, 40(x9)
    srl x1, x0, x3
    jal  x7, L23
    srai x3, x5, 8
L23:
    slli x4, x1, 0
    bne x1, x1, L24
    lui x5, 129510
    or x5, x5, x4
    andi x9, x5, 60
    sb x2, 5(x9)
L24:
    li   x10, 4
L25:
    sub x4, x3, x6
    sh x4, 60(x8)
    slti x5, x2, -389
    addi x10, x10, -1
    bnez x10, L25
    li   x10, 2
L26:
    sra x3, x1, x7
    sub x2, x7, x2
    addi x10, x10, -1
    bnez x10, L26
    li   x10, 2
L27:
    auipc x1, 530805
    sb x3, 62(x8)
    slt x1, x3, x5
    addi x10, x10, -1
    bnez x10, L27
    xor x1, x3, x0
    sra x4, x0, x3
    sub x1, x2, x1
    sltu x0, x1, x2
    lh x3, 18(x8)
    or x6, x3, x4
    add x1, x3, x1
    blt x0, x7, L30
L30:
    li   x10, 1
L31:
    andi x9, x1, 60
    sh x5, 52(x9)
    andi x9, x1, 60
    sw x2, 12(x9)
    andi x9, x1, 60
    sh x7, 38(x9)
    addi x10, x10, -1
    bnez x10, L31
    sra x5, x7, x1
    blt x3, x0, L32
    add x5, x5, x2
    slti x4, x1, 1492
L32:
    srli x5, x2, 13
    bne x3, x2, L33
    sltiu x0, x1, -1932
L33:
    sw x3, 36(x8)
    srai x2, x0, 29
    sltu x4, x0, x2
    sh x2, 44(x8)
    xor x3, x1, x4
    or x0, x1, x2
    andi x9, x6, 60
    sb x2, 38(x9)
    lui x6, 325587
    sh x4, 18(x8)
    blt x6, x7, L37
    or x7, x3, x5
L37:
    lb x7, 29(x8)
    add x1, x7, x7
    sub x3, x4, x5
    add x7, x5, x7
    sub x5, x5, x1
    andi x9, x4, 60
    sb x2, 30(x9)
    sra x4, x3, x1
    bge x7, x2, L40
L40:
    lui x6, 309172
    blt x2, x7, L41
    lui x0, 1011709
    sltu x7, x1, x2
L41:
    or x2, x4, x4
    bge x1, x5, L42
    sub x4, x0, x2
L42:
    sh x3, 26(x8)
    bne x1, x6, L43
L43:
    xor x1, x6, x7
    addi x3, x2, 2030
    sb x4, 57(x8)
    xor x3, x3, x1
    andi x9, x3, 60
    lb x2, 1(x9)
    xor x1, x3, x3
    ebreak
