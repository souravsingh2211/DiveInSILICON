# Stores the first 20 Fibonacci numbers in data memory, then adds them up in a0.
    li   t0, 0              # F(n)
    li   t1, 1              # F(n+1)
    li   t2, 0              # address
    li   t3, 20             # numbers left
next:
    sw   t0, 0(t2)
    add  t4, t0, t1
    mv   t0, t1
    mv   t1, t4
    addi t2, t2, 4
    addi t3, t3, -1
    bnez t3, next

    li   a0, 0
sum:
    addi t2, t2, -4
    lw   t5, 0(t2)
    add  a0, a0, t5         # needs the load right before it: one stall
    bnez t2, sum
    ebreak                  # a0 = 10945
