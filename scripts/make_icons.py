"""Draws the app icons (no dependencies): a blood-red gothic arch with a bone-white
pointed window on near-black, matching the site theme. Run: python scripts/make_icons.py"""
import math
import struct
import zlib
from pathlib import Path

BG = (7, 6, 7)
RED = (193, 18, 31)
BONE = (233, 227, 218)
OUT = Path(__file__).resolve().parent.parent / 'icons'


def inside_arch(x, y, cx, base, half_w, height):
    """Pointed (gothic) arch: straight sides from `base` up to the spring line,
    topped by two circular arcs meeting at the apex."""
    # Each side's arc is centred on the opposite side's spring point (equilateral arch),
    # so the pointed top rises r*sin(60deg) above the spring line; `height` includes it.
    r = 2 * half_w
    spring = base - (height - r * math.sin(math.pi / 3))
    if y > base or abs(x - cx) > half_w:
        return False
    if y >= spring:
        return True
    left_c, right_c = (cx + half_w, spring), (cx - half_w, spring)
    return (math.hypot(x - left_c[0], y - left_c[1]) <= r and
            math.hypot(x - right_c[0], y - right_c[1]) <= r and
            y >= spring - r * math.sin(math.pi / 3) - 1)


def pixel(x, y, size, pad):
    s = size - 2 * pad
    u, v = x - pad, y - pad
    cx = s / 2
    if inside_arch(u, v, cx, s * 0.88, s * 0.28, s * 0.76):
        if inside_arch(u, v, cx, s * 0.88, s * 0.12, s * 0.42):
            return BONE
        return RED
    return BG


def draw(size, maskable):
    pad = round(size * 0.12) if maskable else 0
    ss = 3  # supersampling for smooth edges
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            acc = [0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = pixel(x + (sx + .5) / ss, y + (sy + .5) / ss, size, pad)
                    for i in range(3):
                        acc[i] += c[i]
            row += bytes(round(a / ss / ss) for a in acc)
        rows.append(bytes(row))
    raw = b''.join(rows)

    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) +
            chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


OUT.mkdir(exist_ok=True)
for name, size, mask in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('maskable-512.png', 512, True)]:
    (OUT / name).write_bytes(draw(size, mask))
    print('wrote', OUT / name)
