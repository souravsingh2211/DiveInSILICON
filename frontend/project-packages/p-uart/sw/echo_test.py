"""Sends random bytes to the board and checks that the same bytes come back.

Install once:  pip install pyserial
Run:           python echo_test.py COM5          (Windows)
               python echo_test.py /dev/ttyUSB1  (Linux)
"""
import os
import sys

import serial

if len(sys.argv) != 2:
    sys.exit(__doc__)

with serial.Serial(sys.argv[1], 115200, timeout=1) as port:
    port.reset_input_buffer()
    bad = 0
    for sent in os.urandom(500):
        port.write(bytes([sent]))
        back = port.read(1)
        if back != bytes([sent]):
            bad += 1
            print(f"sent {sent:02x}, got {back.hex() or 'nothing'}")
print("PASS: 500 bytes" if not bad else f"FAILED: {bad} of 500 bytes")
