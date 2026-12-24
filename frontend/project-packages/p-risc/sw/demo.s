# Board demo. Switches 4 to 0 choose n, the display shows Fibonacci(n) in hex (n up to 24 fits).
# The LEDs count, so you can see that the program is alive.
    li   s0, 0x80000000     # device registers
    li   s1, 0
loop:
    lw   a0, 4(s0)          # switches
    andi a0, a0, 31
    call fib
    sw   a0, 0(s0)          # display
    addi s1, s1, 1
    srli t0, s1, 12         # slow enough to see
    sw   t0, 8(s0)          # LEDs
    j    loop

fib:                        # a0 = Fibonacci(a0)
    li   t0, 0
    li   t1, 1
step:
    beqz a0, ready
    add  t2, t0, t1
    mv   t0, t1
    mv   t1, t2
    addi a0, a0, -1
    j    step
ready:
    mv   a0, t0
    ret
