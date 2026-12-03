"""Generates art.png, the test illustration the suites drop into art frames.

Plain Pillow, no randomness, so it comes out the same every time. Several clearly
separate colour regions (sky, sun, two ridges, a pale frame line) give the palette
extractor something to find. Only re-run this if you want to change the picture:

    python build/fixtures/make_art.py
"""
import pathlib
from PIL import Image, ImageDraw

W, H, S = 1200, 1800, 2  # 2:3 like the PEACH art frame; drawn at 2x then shrunk, for smooth edges
OUT = pathlib.Path(__file__).resolve().parent / 'art.png'
SKY = [(0.00, (20, 18, 58)), (0.45, (178, 51, 95)), (0.78, (242, 153, 74))]  # navy -> magenta -> orange


def sky(t):
    for (t0, c0), (t1, c1) in zip(SKY, SKY[1:]):
        if t <= t1:
            k = max(0.0, (t - t0) / (t1 - t0))
            return tuple(round(a + (b - a) * k) for a, b in zip(c0, c1))
    return SKY[-1][1]


def ridge(w, y0, amp, steps):
    """Polygon for a hill line: a few fixed bumps across the width, closed at the bottom."""
    pts = [(0, y0)]
    for i in range(1, steps):
        pts.append((w * i / steps, y0 - amp * (1 if i % 2 else -0.35) * (0.6 + 0.4 * ((i * 7) % 5) / 4)))
    pts += [(w, y0), (w, H * S), (0, H * S)]
    return pts


img = Image.new('RGB', (W * S, H * S))
d = ImageDraw.Draw(img)
for y in range(H * S):
    d.line([(0, y), (W * S, y)], fill=sky(y / (H * S - 1)))
cx, cy, r = int(W * S * 0.62), int(H * S * 0.50), 280 * S
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 224, 160))
d.polygon(ridge(W * S, int(H * S * 0.74), 150 * S, 6), fill=(30, 111, 115))   # far ridge, teal
d.polygon(ridge(W * S, int(H * S * 0.86), 120 * S, 5), fill=(43, 27, 77))     # near ridge, plum
m = 60 * S
d.rectangle([m, m, W * S - m, H * S - m], outline=(250, 244, 232), width=6 * S)  # frame line, so crops and zooms are easy to see
img.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
print(OUT, OUT.stat().st_size, 'bytes')
