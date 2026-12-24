"""Golden model of the FIR filter. Uses only the Python standard library.

Run from the project folder:  python model/fir_model.py
It writes rtl/fir_coeffs.vh, data/input.hex and data/golden.hex, and prints the quantisation error.
Change CUTOFF or the test signal and run it again. Keep TAPS at 16 unless you also change the adder tree.
"""
import math
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TAPS = 16
CUTOFF = 0.10          # as a fraction of the sample rate: 4.8 kHz at 48 kHz
SAMPLES = 256


def design():
    """Windowed-sinc low-pass filter with a gain of 1 at 0 Hz."""
    mid = (TAPS - 1) / 2
    h = []
    for n in range(TAPS):
        x = n - mid                                    # never 0 because TAPS is even
        sinc = math.sin(2 * math.pi * CUTOFF * x) / (math.pi * x)
        window = 0.54 - 0.46 * math.cos(2 * math.pi * n / (TAPS - 1))
        h.append(sinc * window)
    total = sum(h)
    return [v / total for v in h]


def saturate(v):
    return max(-32768, min(32767, v))


def signal():
    """Wanted low tone plus unwanted high tone, a step, a worst case for overflow, then noise."""
    out = []
    for n in range(SAMPLES):
        if n < 112:
            v = 12000 * math.sin(2 * math.pi * 0.02 * n) + 9000 * math.sin(2 * math.pi * 0.35 * n)
        elif n < 144:
            v = 0 if n < 120 else 20000
        elif n < 176:                                  # largest input with the sign of each coefficient
            v = 32767 if Q[(175 - n) % TAPS] >= 0 else -32768
        elif n < 208:
            v = -32768 if Q[(207 - n) % TAPS] >= 0 else 32767
        else:
            v = random.randint(-32768, 32767)
        out.append(saturate(round(v)))
    return out


def fir_int(x):
    """Exactly what the RTL does: Q1.15 products, full-width sum, round half up, saturate."""
    out = []
    for n in range(len(x)):
        acc = sum(Q[k] * (x[n - k] if n >= k else 0) for k in range(TAPS))
        out.append(saturate((acc + (1 << 14)) >> 15))
    return out


def fir_float(x):
    return [max(-32768.0, min(32767.0, sum(H[k] * (x[n - k] if n >= k else 0) for k in range(TAPS)))) for n in range(len(x))]


def write(path, text):
    path.parent.mkdir(exist_ok=True)
    path.write_text(text, encoding="ascii", newline="\n")
    print("wrote", path.relative_to(ROOT))


random.seed(1)
H = design()
Q = [round(v * 32768) for v in H]                      # Q1.15: 1 sign bit, 15 fraction bits
x = signal()
y = fir_int(x)

rows = "\n".join(f"        {k}: coeff = {'-' if c < 0 else ''}16'sd{abs(c)};" for k, c in enumerate(Q[:-1]))
write(ROOT / "rtl" / "fir_coeffs.vh",
      "// Made by model/fir_model.py. Q1.15 coefficients of the low-pass filter.\n"
      "function signed [15:0] coeff(input integer k);\n    case (k)\n" + rows +
      f"\n        default: coeff = {'-' if Q[-1] < 0 else ''}16'sd{abs(Q[-1])};\n    endcase\nendfunction\n")
write(ROOT / "data" / "input.hex", "\n".join(f"{v & 0xFFFF:04x}" for v in x) + "\n")
write(ROOT / "data" / "golden.hex", "\n".join(f"{v & 0xFFFF:04x}" for v in y) + "\n")

worst = max(abs(a - b) for a, b in zip(y, fir_float(x)))
print("coefficients:", Q, "sum", sum(Q))
print(f"largest error against floating point: {worst:.2f} steps of 16 bits")
print("saturated outputs:", sum(v in (-32768, 32767) for v in y))
