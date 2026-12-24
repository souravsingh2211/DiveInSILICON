"""RV32I instruction-set simulator. It runs one instruction at a time, with no pipeline, so it is
the reference that the Verilog core is compared with. Standard library only.

Run:  python rvsim.py sort.hex                 prints the registers
      python rvsim.py sort.hex -o sort.exp.hex writes 32 registers, then 512 data words
"""
import sys
from pathlib import Path

WORDS, MASK = 512, 0xFFFFFFFF


def sx(value, bits):
    """Reads the low bits as a signed number."""
    value &= (1 << bits) - 1
    return value - (1 << bits) if value >> (bits - 1) else value


def run(program, limit=200_000, switches=0):
    """Runs until ECALL or EBREAK. Returns (registers, data memory as words, instruction count, device writes)."""
    imem = list(program) + [0x00100073] * (WORDS - len(program))
    x, mem, pc, count, writes = [0] * 32, bytearray(4 * WORDS), 0, 0, []
    while count < limit:
        if pc & 3 or not 0 <= pc < 4 * WORDS:
            raise RuntimeError(f"jump to a bad address {pc:#x}")
        w = imem[pc >> 2]
        count += 1
        op, rd, f3, f7 = w & 127, w >> 7 & 31, w >> 12 & 7, w >> 25
        a, b = x[w >> 15 & 31], x[w >> 20 & 31]
        nxt, result = pc + 4, None
        if op in (0x13, 0x33):
            v = b if op == 0x33 else sx(w >> 20, 12) & MASK
            alt = f7 == 32 and (op == 0x33 or f3 == 5)
            sh = v & 31
            result = [a - v if alt else a + v, a << sh, int(sx(a, 32) < sx(v, 32)), int(a < v), a ^ v, sx(a, 32) >> sh if alt else a >> sh, a | v, a & v][f3]
        elif op == 0x37:
            result = w & 0xFFFFF000
        elif op == 0x17:
            result = pc + (w & 0xFFFFF000)
        elif op == 0x6F:
            off = sx((w >> 31) << 20 | (w >> 12 & 255) << 12 | (w >> 20 & 1) << 11 | (w >> 21 & 1023) << 1, 21)
            result, nxt = pc + 4, (pc + off) & MASK
        elif op == 0x67:
            result, nxt = pc + 4, (a + sx(w >> 20, 12)) & 0xFFFFFFFE
        elif op == 0x63:
            off = sx((w >> 31) << 12 | (w >> 7 & 1) << 11 | (w >> 25 & 63) << 5 | (w >> 8 & 15) << 1, 13)
            sa, sb = sx(a, 32), sx(b, 32)
            if [a == b, a != b, False, False, sa < sb, sa >= sb, a < b, a >= b][f3]:
                nxt = (pc + off) & MASK
        elif op in (0x03, 0x23):
            size = 1 << (f3 & 3)
            off = sx(w >> 20, 12) if op == 0x03 else sx(f7 << 5 | rd, 12)
            addr = (a + off) & MASK
            if addr % size:
                raise RuntimeError(f"address {addr:#x} is not aligned at pc {pc:#x}")
            if addr >> 31:                                  # device registers
                if op == 0x23:
                    writes.append((addr, b))
                else:
                    result = switches if addr == 0x80000004 else 0
            elif addr >= 4 * WORDS:
                raise RuntimeError(f"address {addr:#x} is outside the data memory at pc {pc:#x}")
            elif op == 0x23:
                mem[addr:addr + size] = (b & ((1 << 8 * size) - 1)).to_bytes(size, "little")
            else:
                v = int.from_bytes(mem[addr:addr + size], "little")
                result = v if f3 & 4 else sx(v, 8 * size)
        elif op == 0x73:
            break
        if result is not None and rd:
            x[rd] = result & MASK
        pc = nxt
    else:
        raise RuntimeError(f"no ECALL or EBREAK after {limit} instructions")
    return x, [int.from_bytes(mem[i:i + 4], "little") for i in range(0, 4 * WORDS, 4)], count, writes


def expected(x, mem):
    return "".join(f"{v:08x}\n" for v in x + mem)


if __name__ == "__main__":
    if len(sys.argv) not in (2, 4) or (len(sys.argv) == 4 and sys.argv[2] != "-o"):
        sys.exit(__doc__)
    regs, data, n, _ = run([int(v, 16) for v in Path(sys.argv[1]).read_text().split()])
    if len(sys.argv) == 4:
        Path(sys.argv[3]).write_text(expected(regs, data), encoding="ascii")
        print(f"{sys.argv[3]}: result after {n} instructions")
    else:
        for i in range(0, 32, 4):
            print("  ".join(f"x{j:<2} {regs[j]:08x}" for j in range(i, i + 4)))
        print(f"{n} instructions")
