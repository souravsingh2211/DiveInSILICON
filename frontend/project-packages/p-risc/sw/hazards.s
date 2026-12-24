# Each group makes one pipeline hazard. The comment gives the correct result.
    li   x1, 5
    addi x2, x1, 1          # forward from MEM: 6
    add  x3, x1, x2         # MEM and WB at once: 11
    add  x4, x1, x3         # register file write-through and MEM: 16

    li   x5, 1              # the youngest value must win
    li   x5, 2
    li   x5, 3
    add  x6, x5, x5         # 6

    li   x0, 77             # writes to x0 vanish, also through forwarding
    add  x7, x0, x0         # 0

    sw   x4, 0(x0)
    lw   x8, 0(x0)
    add  x9, x8, x8         # load-use on both operands: 32
    lw   x10, 0(x0)
    sw   x10, 4(x0)         # loaded value stored right away
    lw   x11, 4(x0)         # 16
    sw   x11, 8(x11)        # loaded value is address and data: mem[24] = 16

    lw   x12, 0(x0)
    beq  x12, x4, good1     # load-use into a branch, taken
    li   x13, 999           # must be flushed
    li   x14, 999           # must be flushed
good1:
    li   x15, 1
    bne  x15, x15, bad      # not taken: nothing is lost
    addi x15, x15, 1        # 2

    jal  x16, over          # x16 = return address
    sw   x1, 100(x0)        # must be flushed, memory stays 0
over:
    addi x17, x16, 0        # forwarded return address
    beq  x0, x0, last       # two taken branches in a row
    beq  x0, x0, bad
last:
    lw   x18, 0(x0)
    jal  x19, end           # the flushed instruction below must not cause a stall
    add  x20, x18, x18
bad:
    li   x21, 999
end:
    ebreak
