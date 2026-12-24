# Fills an array with pseudo-random signed numbers and sorts it with a function call (bubble sort).
    li   sp, 2048
    li   s0, 16             # number of values
    li   t0, 0
    li   t1, 0x12345678
fill:                       # xorshift generator
    slli t2, t1, 13
    xor  t1, t1, t2
    srli t2, t1, 17
    xor  t1, t1, t2
    slli t2, t1, 5
    xor  t1, t1, t2
    slli t3, t0, 2
    sw   t1, 256(t3)
    addi t0, t0, 1
    blt  t0, s0, fill

    li   a0, 256
    mv   a1, s0
    call sort

    li   a2, 1              # check: a2 stays 1 if the order is right
    li   t0, 256
    li   t1, 316            # address of the last value
check:
    lw   t2, 0(t0)
    lw   t3, 4(t0)
    ble  t2, t3, fine
    li   a2, 0
fine:
    addi t0, t0, 4
    blt  t0, t1, check
    ebreak

# sort(a0 = address, a1 = count)
sort:
    addi sp, sp, -4
    sw   ra, 0(sp)
outer:
    addi a1, a1, -1
    blez a1, done
    mv   t0, a0
    mv   t1, a1
inner:
    lw   t2, 0(t0)
    lw   t3, 4(t0)
    ble  t2, t3, keep
    sw   t3, 0(t0)
    sw   t2, 4(t0)
keep:
    addi t0, t0, 4
    addi t1, t1, -1
    bnez t1, inner
    j    outer
done:
    lw   ra, 0(sp)
    addi sp, sp, 4
    ret
