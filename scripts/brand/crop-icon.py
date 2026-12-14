#!/usr/bin/env python3
"""Crop the ICON (woven D) band of the supplied DevWeft logo into
square app-icon / favicon exports (R-H20 webui-brand-polish).

The source artwork (`DevWeft Logo.png`, 1254x1254 RGBA) is never
modified, recoloured, retouched, or given additional glow. This
script only crops its top band — the icon part — onto a transparent
square canvas with ~4% optical padding (tighter, ~2%, for the 16px
favicon) and downsamples with LANCZOS.

The band is measured from the alpha channel at runtime and asserted
to land near the known artwork geometry (rows ~148-774, cols
228-997); if the measured box drifts outside tolerance the script
fails loudly instead of silently cropping the wrong region.

Usage: python3 scripts/brand/crop-icon.py [source.png] [outdir]
Defaults resolve from the repo root (this file's grandparent dir).
"""
import os
import sys

from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_SRC = os.path.join(REPO_ROOT, "DevWeft Logo.png")
DEFAULT_OUT = os.path.join(REPO_ROOT, "packages", "web", "public", "brand")

# Known artwork geometry (task-measured 2026-12-14); tolerance absorbs
# anti-aliasing fringe differences between Pillow versions.
EXPECTED = {"top": 148, "bottom": 774, "left": 228, "right": 997}
TOLERANCE = 24

EXPORTS = [
    ("devweft-icon-512.png", 512, 0.04),
    ("devweft-icon-256.png", 256, 0.04),
    ("devweft-icon-128.png", 128, 0.04),
    ("devweft-icon-64.png", 64, 0.04),
    ("devweft-icon-32.png", 32, 0.04),
    ("favicon-32.png", 32, 0.04),
    ("favicon-16.png", 16, 0.02),  # tighter: legibility at 16px
]


ALPHA_FLOOR = 16  # ignore glow fringe at/below this alpha (task bbox measures >16)


def measure_icon_band(img: Image.Image) -> tuple[int, int, int, int]:
    """Alpha bbox of the icon band, measured above the alpha floor.

    The supplied artwork carries a faint glow fringe (alpha <=3) well
    above the woven D, so a naive bbox>0 starts at row 45. The task's
    measured band (rows 148-774, cols 228-997) uses a substantive
    alpha threshold; rows are scanned for the first/last row holding
    any pixel above the floor, then columns within those rows.
    """
    alpha = img.getchannel("A")
    w, h = img.size
    px = alpha.load()
    rows = [
        y for y in range(h)
        if any(px[x, y] > ALPHA_FLOOR for x in range(0, w, 2))
    ]
    if not rows:
        raise SystemExit("crop-icon: source has no visible (alpha>floor) content")
    # First contiguous run = the icon (wordmark bands follow below).
    top = rows[0]
    bottom = top
    row_set = set(rows)
    while bottom + 1 in row_set:
        bottom += 1
    cols = [
        x for x in range(w)
        if any(px[x, y] > ALPHA_FLOOR for y in range(top, bottom + 1, 2))
    ]
    if not cols:
        raise SystemExit("crop-icon: icon band has no visible columns")
    return min(cols), top, max(cols) + 1, bottom + 1


def check_tolerance(box: tuple[int, int, int, int]) -> None:
    left, top, right, bottom = box
    measured = {"top": top, "bottom": bottom, "left": left, "right": right}
    for key, expected in EXPECTED.items():
        got = measured[key]
        if abs(got - expected) > TOLERANCE:
            raise SystemExit(
                f"crop-icon: measured {key}={got} is outside tolerance "
                f"of expected {expected}±{TOLERANCE}; refusing to crop "
                "the wrong region. Inspect the source artwork."
            )


def pad_to_square(crop: Image.Image, pad_fraction: float) -> Image.Image:
    """Place crop centred on a transparent square canvas.

    pad_fraction is padding as a fraction of the longer side, applied
    on every side (so 0.04 => artwork occupies ~92.6% of the canvas).
    """
    w, h = crop.size
    side = max(w, h)
    pad = round(side * pad_fraction)
    canvas_side = side + 2 * pad
    canvas = Image.new("RGBA", (canvas_side, canvas_side), (0, 0, 0, 0))
    x = (canvas_side - w) // 2
    y = (canvas_side - h) // 2
    canvas.alpha_composite(crop, (x, y))
    return canvas


def main() -> int:
    src = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_SRC
    out_dir = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_OUT
    if not os.path.isfile(src):
        raise SystemExit(f"crop-icon: source not found: {src}")

    before = open(src, "rb").read()
    img = Image.open(src).convert("RGBA")
    box = measure_icon_band(img)
    check_tolerance(box)
    icon = img.crop(box)

    os.makedirs(out_dir, exist_ok=True)
    for name, size, pad in EXPORTS:
        canvas = pad_to_square(icon, pad)
        resized = canvas.resize((size, size), Image.LANCZOS)
        path = os.path.join(out_dir, name)
        resized.save(path, "PNG")
        print(f"crop-icon: {path} ({size}x{size}, pad={pad:.0%})")

    after = open(src, "rb").read()
    if before != after:
        raise SystemExit("crop-icon: ERROR — source file bytes changed during crop!")
    print(f"crop-icon: icon band {box}; source untouched ({len(before)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
