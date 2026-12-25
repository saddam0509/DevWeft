#!/usr/bin/env python3
"""Turn capture-media.mjs frames into a README GIF (Pillow only, no ffmpeg).

Usage: python3 scripts/demo/frames-to-gif.py <frames-dir> <out.gif> [width] [ms-per-frame]
"""
import glob
import sys
from PIL import Image

frames_dir, out = sys.argv[1], sys.argv[2]
width = int(sys.argv[3]) if len(sys.argv) > 3 else 960
ms = int(sys.argv[4]) if len(sys.argv) > 4 else 700
files = sorted(glob.glob(f"{frames_dir}/*.png"))
if not files:
    sys.exit("no frames")
imgs = []
for f in files:
    im = Image.open(f).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    imgs.append(im)
# One palette sampled from every frame keeps colours stable and true
# (a first-frame palette loses accents that appear later).
strip = Image.new("RGB", (width, sum(i.height for i in imgs)))
y = 0
for im in imgs:
    strip.paste(im, (0, y))
    y += im.height
base = strip.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
pal = [im.quantize(palette=base, dither=Image.Dither.NONE) for im in imgs]
pal[0].save(out, save_all=True, append_images=pal[1:], duration=ms, loop=0, optimize=True)
print(f"{out}: {len(pal)} frames")
