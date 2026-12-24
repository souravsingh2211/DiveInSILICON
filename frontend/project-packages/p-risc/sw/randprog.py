"""Writes a random program that is full of hazards: few registers, loads right before their use,
taken and untaken branches, short loops, calls, and bytes, halves and words in the same memory area.

Run:  python randprog.py 7 random.s     (7 is the seed: the same seed gives the same program)
"""
import random
import sys
from pathlib import Path

ALU = ["add", "sub", "sll", "slt", "sltu", "xor", "srl", "sra", "or", "and"]
IMM = ["addi", "slti", "sltiu", "xori", "ori", "andi"]


def make(seed, blocks=45):
    r = random.Random(seed)
    any_reg = lambda: f"x{r.choice([0, 1, 1, 2, 2, 3, 3, 4, 5, 6, 7])}"     # x0 is a target too: its writes must vanish
    out = [f"# random program, seed {seed}"] + [f"    li   x{i}, {r.choice([r.randrange(-2048, 2048), r.randrange(1 << 32), 0x80000000, 0x7FFFFFFF])}" for i in range(1, 8)] + ["    li   x8, 128"]
    label = 0

    def one():
        k = r.random()
        if k < 0.38:
            return [f"    {r.choice(ALU)} {any_reg()}, {any_reg()}, {any_reg()}"]
        if k < 0.52:
            return [f"    {r.choice(IMM)} {any_reg()}, {any_reg()}, {r.randrange(-2048, 2048)}"]
        if k < 0.60:
            return [f"    {r.choice(['slli', 'srli', 'srai'])} {any_reg()}, {any_reg()}, {r.randrange(32)}"]
        if k < 0.65:
            return [f"    {r.choice(['lui', 'auipc'])} {any_reg()}, {r.randrange(1 << 20)}"]
        base = "x8"
        pre = []
        if r.random() < 0.35:                               # an address that was calculated just now
            pre, base = [f"    andi x9, {any_reg()}, 60"], "x9"
        if r.random() < 0.5:
            op = r.choice(["sb", "sh", "sw"])
        else:
            op = r.choice(["lb", "lbu", "lh", "lhu", "lw"])
        size = {"b": 1, "h": 2, "w": 4}[op[1]]
        target = any_reg()
        pre.append(f"    {op} {target}, {r.randrange(0, 64, size)}({base})")
        if op[0] == "l" and r.random() < 0.6:               # load-use
            pre.append(f"    {r.choice(ALU)} {any_reg()}, {target}, {any_reg()}")
        return pre

    for _ in range(blocks):
        k = r.random()
        label += 1
        if k < 0.45:
            for _ in range(r.randrange(1, 4)):
                out += one()
        elif k < 0.75:                                      # forward branch over a few instructions
            out += one() + [f"    {r.choice(['beq', 'bne', 'blt', 'bge', 'bltu', 'bgeu'])} {any_reg()}, {any_reg()}, L{label}"]
            for _ in range(r.randrange(0, 4)):
                out += one()
            out.append(f"L{label}:")
        elif k < 0.88:                                      # short loop
            out += [f"    li   x10, {r.randrange(1, 5)}", f"L{label}:"]
            for _ in range(r.randrange(1, 4)):
                out += one()
            out += ["    addi x10, x10, -1", f"    bnez x10, L{label}"]
        elif k < 0.95:
            out += [f"    jal  {any_reg()}, L{label}"] + one() + [f"L{label}:"]
        else:                                               # jump to an address in a register
            out += ["    auipc x11, 0", "    addi x11, x11, 16", f"    jalr {r.choice(['x0', 'x1', 'x11', 'x12'])}, 0(x11)", "    addi x1, x1, 99"]
    return "\n".join(out + ["    ebreak", ""])


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    Path(sys.argv[2]).write_text(make(int(sys.argv[1])), encoding="utf-8")
