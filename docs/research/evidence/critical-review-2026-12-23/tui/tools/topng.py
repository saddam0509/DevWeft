import sys, re, html
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", 14)
FB = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 14)
CW, CH = 8.5, 17
DEFBG = "#1e1e2e"
def render(src, dst):
    s = open(src).read().split("<pre", 1)[1].split(">", 1)[1].rsplit("</pre>", 1)[0]
    lines = s.split("\n")
    rows = len(lines); cols = max(len(re.findall(r"<span", l)) for l in lines)
    im = Image.new("RGB", (int(cols * CW) + 16, rows * CH + 16), DEFBG); d = ImageDraw.Draw(im)
    for r, ln in enumerate(lines):
        for c, (st, ch) in enumerate(re.findall(r'<span style="([^"]*)">([^<]*)</span>', ln)):
            ch = html.unescape(ch)
            fg = re.search(r"color:(#[0-9a-f]+)", st); bg = re.search(r"background:(#[0-9a-f]+)", st)
            x, y = 8 + c * CW, 8 + r * CH
            if bg: d.rectangle([x, y, x + CW, y + CH], fill=bg.group(1) if len(bg.group(1)) in (4, 7) else DEFBG)
            if ch.strip(): d.text((x, y), ch, font=FB if "bold" in st else F, fill=fg.group(1) if fg else "#ddd")
    im.save(dst)
for p in sys.argv[1:]: render(p, p.replace(".html", ".png"))
