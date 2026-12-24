"""Small two-pass RV32I assembler. Standard library only.

Run:  python asm.py sort.s              writes sort.hex: 512 words, one per line
      python asm.py sort.s -o out.hex

Supports every RV32I instruction, labels, x0-x31 and ABI register names, decimal, 0x and 0b numbers,
comments with # or //, and these shortcuts: nop, li, mv, not, neg, seqz, snez, j, jr, ret, call,
beqz, bnez, bltz, bgez, blez, bgtz, bgt, ble, bgtu, bleu.
"""
import re
import sys
from pathlib import Path

ABI = "zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6".split()
REGS = {f"x{i}": i for i in range(32)} | {name: i for i, name in enumerate(ABI)} | {"fp": 8}

R = {"add": (0, 0), "sub": (0, 32), "sll": (1, 0), "slt": (2, 0), "sltu": (3, 0), "xor": (4, 0), "srl": (5, 0), "sra": (5, 32), "or": (6, 0), "and": (7, 0)}
I = {"addi": 0, "slti": 2, "sltiu": 3, "xori": 4, "ori": 6, "andi": 7}
SHIFT = {"slli": (1, 0), "srli": (5, 0), "srai": (5, 32)}
LOAD = {"lb": 0, "lh": 1, "lw": 2, "lbu": 4, "lhu": 5}
STORE = {"sb": 0, "sh": 1, "sw": 2}
BRANCH = {"beq": 0, "bne": 1, "blt": 4, "bge": 5, "bltu": 6, "bgeu": 7}


class AsmError(Exception):
    pass


def number(text, labels=None):
    if labels and text in labels:
        return labels[text]
    try:
        return int(text, 0)
    except ValueError:
        raise AsmError(f"unknown number or label '{text}'") from None


def reg(text):
    if text not in REGS:
        raise AsmError(f"unknown register '{text}'")
    return REGS[text]


def signed(value, bits, what):
    if not -(1 << (bits - 1)) <= value < (1 << (bits - 1)):
        raise AsmError(f"{what} {value} does not fit in {bits} signed bits")
    return value & ((1 << bits) - 1)


def expand(op, a):
    """Turns a shortcut into one or two real instructions."""
    swap = {"bgt": "blt", "ble": "bge", "bgtu": "bltu", "bleu": "bgeu"}
    zero = {"beqz": "beq", "bnez": "bne", "bltz": "blt", "bgez": "bge"}
    if op == "nop":
        return [("addi", ["x0", "x0", "0"])]
    if op == "li":
        v = number(a[1])
        if not -(1 << 31) <= v < (1 << 32):
            raise AsmError(f"{v} does not fit in 32 bits")
        v &= 0xFFFFFFFF
        s = v - (1 << 32) if v >> 31 else v
        if -2048 <= s < 2048:
            return [("addi", [a[0], "x0", str(s)])]
        low = ((v & 0xFFF) ^ 0x800) - 0x800
        out = [("lui", [a[0], str(((v - low) >> 12) & 0xFFFFF)])]
        return out + ([("addi", [a[0], a[0], str(low)])] if low else [])
    if op in swap:
        return [(swap[op], [a[1], a[0], a[2]])]
    if op in zero:
        return [(zero[op], [a[0], "x0", a[1]])]
    if op == "blez":
        return [("bge", ["x0", a[0], a[1]])]
    if op == "bgtz":
        return [("blt", ["x0", a[0], a[1]])]
    simple = {
        "mv": lambda: ("addi", [a[0], a[1], "0"]), "not": lambda: ("xori", [a[0], a[1], "-1"]), "neg": lambda: ("sub", [a[0], "x0", a[1]]),
        "seqz": lambda: ("sltiu", [a[0], a[1], "1"]), "snez": lambda: ("sltu", [a[0], "x0", a[1]]), "j": lambda: ("jal", ["x0", a[0]]),
        "jr": lambda: ("jalr", ["x0", a[0], "0"]), "ret": lambda: ("jalr", ["x0", "ra", "0"]), "call": lambda: ("jal", ["ra", a[0]]),
    }
    return [simple[op]()] if op in simple else [(op, a)]


def encode(op, a, pc, labels):
    if op in R:
        f3, f7 = R[op]
        return f7 << 25 | reg(a[2]) << 20 | reg(a[1]) << 15 | f3 << 12 | reg(a[0]) << 7 | 0x33
    if op in I:
        return signed(number(a[2]), 12, "immediate") << 20 | reg(a[1]) << 15 | I[op] << 12 | reg(a[0]) << 7 | 0x13
    if op in SHIFT:
        f3, f7 = SHIFT[op]
        n = number(a[2])
        if not 0 <= n < 32:
            raise AsmError("shift amount must be 0 to 31")
        return f7 << 25 | n << 20 | reg(a[1]) << 15 | f3 << 12 | reg(a[0]) << 7 | 0x13
    if op in LOAD or op in STORE or (op == "jalr" and len(a) == 2 and "(" in a[1]):
        m = re.fullmatch(r"([^()]*)\(\s*(\w+)\s*\)", a[1])
        if not m:
            raise AsmError("write the address as offset(register)")
        off, base = signed(number(m[1].strip() or "0"), 12, "offset"), reg(m[2])
        if op in STORE:
            return (off >> 5) << 25 | reg(a[0]) << 20 | base << 15 | STORE[op] << 12 | (off & 31) << 7 | 0x23
        return off << 20 | base << 15 | LOAD.get(op, 0) << 12 | reg(a[0]) << 7 | (0x03 if op in LOAD else 0x67)
    if op == "jalr":
        a = ["ra", a[0], "0"] if len(a) == 1 else a
        return signed(number(a[2]), 12, "offset") << 20 | reg(a[1]) << 15 | reg(a[0]) << 7 | 0x67
    if op in BRANCH:
        off = number(a[2], labels) - (pc if a[2] in labels else 0)
        if off & 1:
            raise AsmError("branch offset must be even")
        v = signed(off, 13, "branch distance")
        return (v >> 12) << 31 | (v >> 5 & 63) << 25 | reg(a[1]) << 20 | reg(a[0]) << 15 | BRANCH[op] << 12 | (v >> 1 & 15) << 8 | (v >> 11 & 1) << 7 | 0x63
    if op == "jal":
        a = ["ra", a[0]] if len(a) == 1 else a
        off = number(a[1], labels) - (pc if a[1] in labels else 0)
        if off & 1:
            raise AsmError("jump offset must be even")
        v = signed(off, 21, "jump distance")
        return (v >> 20) << 31 | (v >> 1 & 1023) << 21 | (v >> 11 & 1) << 20 | (v >> 12 & 255) << 12 | reg(a[0]) << 7 | 0x6F
    if op in ("lui", "auipc"):
        v = number(a[1])
        if not 0 <= v < 1 << 20:
            raise AsmError("upper immediate must be 0 to 0xFFFFF")
        return v << 12 | reg(a[0]) << 7 | (0x37 if op == "lui" else 0x17)
    fixed = {"fence": 0x0FF0000F, "ecall": 0x00000073, "ebreak": 0x00100073}
    if op in fixed:
        return fixed[op]
    raise AsmError(f"unknown instruction '{op}'")


def assemble(source):
    """Returns the program as a list of 32-bit words."""
    labels, lines = {}, []
    for n, raw in enumerate(source.splitlines(), 1):
        text = re.split(r"#|//", raw)[0].strip()
        try:
            while m := re.match(r"([A-Za-z_.][\w.]*)\s*:\s*", text):
                if m[1] in labels:
                    raise AsmError(f"label '{m[1]}' is used twice")
                labels[m[1]] = 4 * len(lines)
                text = text[m.end():]
            if text:
                op, _, rest = text.partition(" ")
                args = [x.strip() for x in rest.split(",")] if rest.strip() else []
                lines += [(n, o, a) for o, a in expand(op.lower(), args)]
        except (AsmError, IndexError) as e:
            sys.exit(f"line {n}: {e if isinstance(e, AsmError) else 'missing operand'}: {raw.strip()}")
    words = []
    for i, (n, op, a) in enumerate(lines):
        try:
            words.append(encode(op, a, 4 * i, labels))
        except (AsmError, IndexError) as e:
            sys.exit(f"line {n}: {e if isinstance(e, AsmError) else 'missing operand'}")
    return words


if __name__ == "__main__":
    if len(sys.argv) not in (2, 4) or (len(sys.argv) == 4 and sys.argv[2] != "-o"):
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    out = Path(sys.argv[3]) if len(sys.argv) == 4 else src.with_suffix(".hex")
    program = assemble(src.read_text(encoding="utf-8"))
    if len(program) > 512:
        sys.exit(f"{len(program)} instructions do not fit in the 512-word program memory")
    padded = program + [0x00100073] * (512 - len(program))      # EBREAK fills the rest of the memory
    out.write_text("".join(f"{w:08x}\n" for w in padded), encoding="ascii")
    print(f"{out}: {len(program)} instructions")
