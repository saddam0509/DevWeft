"""Render a short replay of DevWeft Mission Control from the real PTY captures
in docs/research/evidence/tui-mission-control-v2-2026-12-15 (demo data).

Frames are drawn with PIL using DejaVu Sans Mono (the font of the original
capture). Box-drawing and block characters are drawn as shapes so the grid
stays seamless. Output: PNG frames + poster; ffmpeg builds the MP4.
"""
import os, re, sys
from PIL import Image, ImageDraw, ImageFont

EV = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT + "/frames", exist_ok=True)

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
FONTB = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
S = 2
SIZE = 20 * S
CW, CH = 12 * S, 25 * S
COLS, ROWS = 160, 44
PADX, PADY = 22 * S, 14 * S
BAR = 40 * S
W = COLS * CW + PADX * 2
H = ROWS * CH + PADY * 2 + BAR
W += W % 2
H += H % 2
FPS = 10

f_reg = ImageFont.truetype(FONT, SIZE)
f_bold = ImageFont.truetype(FONTB, SIZE)
f_ui = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 17 * S)
f_uib = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18 * S)

C = {
    "bg": (9, 14, 28), "chrome": (14, 21, 38), "chromeline": (30, 41, 64),
    "border": (36, 48, 73), "head": (128, 178, 255), "white": (241, 245, 255),
    "text": (178, 190, 212), "muted": (133, 151, 181), "dim": (98, 112, 138),
    "blue": (96, 165, 250), "violet": (196, 181, 253), "amber": (251, 191, 36),
    "pink": (253, 164, 175), "green": (52, 211, 153), "cyan": (34, 211, 238),
    "tabbg": (24, 36, 59), "tabfg": (103, 232, 249), "shade": (44, 58, 86),
}


def load(name):
    with open(os.path.join(EV, name), encoding="utf-8") as fh:
        lines = fh.read().split("\n")
    lines = [l.rstrip("\n") for l in lines][:ROWS]
    return lines


overview = load("mission-control-160x44.txt")
files = load("mission-control-160x44-files.txt")
# The overview text capture stops after row 34; the PNG of the same run shows
# the rest. Rows 34-44 match the Files capture except the VIEWS list and the
# footer counter, so rebuild them from there with the overview's values.
tail = files[33:44]
fix = []
for l in tail:
    l = l.replace("1 Overview  2 Tasks  3 Agents   ", "[1 Overview]  2 Tasks  3 Agents ")
    l = l.replace("[7 Files]  ", "7 Files    ")
    l = l.replace("received 369", "received 362")
    fix.append(l)
overview = overview[:33] + fix
assert len(overview) == ROWS, len(overview)
# The legend swatch glyphs render as stray boxes in the capture; drop them.
overview = [l.replace("\u25a2", " ") for l in overview]
files = [l.replace("\u25a2", " ") for l in files]


def pad(l):
    return (l + " " * COLS)[:COLS]


overview = [pad(l) for l in overview]
files = [pad(l) for l in files]

BOX = set("─│┌┐└┘├┤┬┴┼")


def classify(lines):
    """Return per-cell (colour, bold, bg) for every row."""
    out = []
    for r, line in enumerate(lines):
        col = ["text"] * COLS
        bold = [False] * COLS
        bg = [None] * COLS

        def paint(a, b, c, bo=None):
            for i in range(max(0, a), min(COLS, b)):
                col[i] = c
                if bo is not None:
                    bold[i] = bo

        def rx(pat, c, bo=None, grp=0):
            for m in re.finditer(pat, line):
                paint(m.start(grp), m.end(grp), c, bo)

        if r == 0:
            paint(0, COLS, "muted")
            rx(r"◆", "cyan")
            rx(r"DevWeft", "white", True)
            rx(r"all projects", "white", True)
            rx(r"◐ \d+ running", "blue")
            rx(r"◐", "blue")
            rx(r"(◐ )(\d+)", "white", True, 2)
            rx(r"◆ \d+ review", "violet")
            rx(r"(◆ )(\d+)", "white", True, 2)
            rx(r"● \d+ done", "green")
            rx(r"(● )(\d+)", "white", True, 2)
            rx(r"✖ \d+ failed", "pink")
            rx(r"(✖ )(\d+)", "white", True, 2)
            rx(r"● connected", "green")
            out.append((col, bold, bg))
            continue
        if r == 1:
            paint(0, COLS, "text")
            rx(r"/  search.*$", "muted")
            rx(r"(\d) ([A-Z][a-z]+)( \d+)?", "text")
            for m in re.finditer(r"\d [A-Z][a-z]+(?: \d+)?", line):
                seg = m.group(0)
                cnt = re.search(r" (\d+)$", seg)
                if cnt and seg.count(" ") == 2:
                    paint(m.start() + cnt.start(1), m.end(), "muted")
            out.append((col, bold, bg))
            continue
        # body
        rx(r"\b[A-Z][A-Z0-9][A-Z0-9 /\-·]*[A-Z0-9]\b", "head", True)
        rx(r"\b(alpha|beta|gamma)-\d\d\b", "white", True)
        rx(r"\b\d+h\b", "muted")
        rx(r"\breview\b", "violet")
        rx(r"\brunning\b", "blue")
        rx(r"signed in", "green")
        rx(r"\bpaused\b", "amber")
        rx(r"\bunknown\b", "muted")
        rx(r"free-only", "muted")
        rx(r"(│)(?:PROJECT TREE\s+)(all projects)", "muted", False, 2)
        rx(r"attached · steer with Enter", "muted")
        rx(r"00:00 — 12:15 · live", "muted")
        rx(r"\d open", "muted")
        rx(r"demo-(alpha|beta|gamma)( · demo-[a-z]+)*( · demo-g…)?", "text")
        rx(r"◆", "violet")
        rx(r"(\? )(?=(alpha|beta|gamma)-)", "violet", True)
        rx(r"\? (Waiting)", "violet", True)
        rx(r"(> )(?=(beta|gamma|Workers))", "blue", True)
        rx(r"v Archived", "green", True)
        rx(r"\[dependency\]", "amber", True)
        rx(r"✖", "pink")
        rx(r"·\s*\d\d:\d\d ×\d", "muted")
        rx(r"conversation unavailable", "dim")
        rx(r"○", "dim")
        rx(r"● demo-free|● demo-standby", "green")
        rx(r"● demo-quota", "amber")
        rx(r"(○|●) (demo-[a-z]+)", "white", True, 2)
        rx(r"▸ Open 5 ready reviews", "white")
        rx(r"▸ README\.md", "white", True)
        rx(r"\b(Search relevance tuning|Ledger reconciliation|Credit note flow|Theme token bridge|Vector export)\b", "text")
        rx(r"(free|paid) (0)", "white", True, 2)
        rx(r"\b\d+%", "white")
        rx(r"load [\d.]+|[\d.]+G / [\d.]+G|[\d.]+G free|launch policy: ok|Temp --", "muted")
        rx(r"0s ago", "white")
        rx(r"event #\d+", "muted")
        rx(r"\b\d KiB\b", "muted")
        rx(r"Enter previews the selected file", "muted")
        rx(r"(│)(Files)( — project files)", "head", True, 2)
        rx(r"\[1 Overview\]|\[7 Files\]", "tabfg", True)
        rx(r"▰+", "blue")
        rx(r"▱+", "shade")
        rx(r"\d/3\b", "muted")
        # bars and legends
        if "Worker ·" in line:
            rx(r"█+", "blue")
            rx(r"Worker · ", "muted")
        rx(r"█ Running", "blue")
        rx(r"█ Review", "violet")
        rx(r"█ Waiting", "amber")
        rx(r"█ Verified", "green")
        rx(r"█ Failed", "pink")
        rx(r"░ Idle / unknown", "muted")
        rx(r"(?:cpu|mem|disk)\s+(█+)", "green", None, 1)
        rx(r"░", "shade")
        rx(r"events (▁+█)", "blue", None, 1)
        rx(r"(\d\d:\d\d  ){3,}\d\d:\d\d", "muted")
        if r in (3, 4, 5):
            bars = [i for i, ch in enumerate(line) if ch == "│"]
            tones = ["blue", "violet", "amber", "pink", "green", "cyan", "muted"]
            for k in range(len(bars) - 1):
                a, b = bars[k] + 1, bars[k + 1]
                if r == 3:
                    paint(a, b, "muted", False)
                elif r == 4:
                    paint(a, b, tones[k], True)
                else:
                    paint(a, b, "text", False)
            if r == 5:
                rx(r"\b(alpha|beta|gamma)-\d\d\b", "white", True)
                rx(r"▲ \d+", "green", True)
                rx(r"\b\dh\b", "white", True)
        # command line and footer
        if r == ROWS - 2:
            paint(0, COLS, "muted")
            rx(r"›", "blue", True)
        if r == ROWS - 1:
            paint(0, COLS, "muted")
            rx(r"(?:^|· )(Tab|/|:|n|r|Enter|\?|q)(?= )", "head", True, 1)
        for i, ch in enumerate(line):
            if ch in BOX:
                col[i] = "border"
        out.append((col, bold, bg))
    return out


def tabs_bg(lines, active):
    """Cells of the raised active tab in row 1."""
    m = re.search(re.escape(active), lines[1])
    return (m.start() - 1, m.end() + 1) if m else None


def draw_box(d, ch, x, y, color):
    cx, cy = x + CW // 2, y + CH // 2
    t = 2 * S
    L, R, U, D = (ch in "─┐┘┤┬┴┼"), (ch in "─┌└├┬┴┼"), (ch in "│└┘├┤┴┼"), (ch in "│┌┐├┤┬┼")
    if L:
        d.rectangle([x, cy - S, cx, cy - S + t - 1], fill=color)
    if R:
        d.rectangle([cx, cy - S, x + CW - 1, cy - S + t - 1], fill=color)
    if U:
        d.rectangle([cx - S, y, cx - S + t - 1, cy], fill=color)
    if D:
        d.rectangle([cx - S, cy, cx - S + t - 1, y + CH - 1], fill=color)


def draw_screen(img, lines, cls, active_tab, clock=None, cpu=None, select=None, rows_shown=ROWS):
    d = ImageDraw.Draw(img)
    ox, oy = PADX, BAR + PADY
    if active_tab:
        span = tabs_bg(lines, active_tab)
        if span:
            a, b = span
            d.rectangle([ox + a * CW, oy + 1 * CH + 2 * S, ox + b * CW - 1, oy + 2 * CH - 2 * S], fill=C["tabbg"])
    for r in range(min(rows_shown, ROWS)):
        line = lines[r]
        col, bold, _ = cls[r]
        if r == 1 and active_tab:
            m = re.search(re.escape(active_tab), line)
            if m:
                for i in range(m.start(), m.end()):
                    col[i] = "tabfg"
                    bold[i] = True
        y = oy + r * CH
        for i, ch in enumerate(line):
            if ch == " ":
                continue
            x = ox + i * CW
            color = C[col[i]]
            if ch in BOX:
                draw_box(d, ch, x, y, color)
            elif ch == "█":
                d.rectangle([x, y + 3 * S, x + CW - 1, y + CH - 4 * S], fill=color)
            elif ch == "░":
                for yy in range(y + 4 * S, y + CH - 4 * S, 3 * S):
                    for xx in range(x + ((yy // (3 * S)) % 2) * S, x + CW, 3 * S):
                        d.rectangle([xx, yy, xx + S - 1, yy + S - 1], fill=color)
            elif ch == "▁":
                d.rectangle([x, y + CH - 7 * S, x + CW - 1, y + CH - 4 * S], fill=color)
            else:
                d.text((x, y + 2 * S), ch, font=f_bold if bold[i] else f_reg, fill=color)
    return d



# ---------------------------------------------------------------- v2 tail
# Base frames are drawn at 2x; a virtual camera crops and scales them to the
# output size, so zoomed views stay sharp. Captions and key badges are drawn
# on the output frame.
OW = 1920
OH = int(round(OW * H / W)); OH -= OH % 2
f_cap = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
f_key = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 28)
f_kl = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26)


def chrome(img, title):
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, BAR], fill=C["chrome"])
    d.line([0, BAR, W, BAR], fill=C["chromeline"], width=S)
    for k, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        x = (18 + k * 22) * S
        d.ellipse([x, BAR // 2 - 6 * S, x + 12 * S, BAR // 2 + 6 * S], fill=c)
    tw = d.textlength(title, font=f_ui)
    d.text(((W - tw) / 2, BAR // 2 - 10 * S), title, font=f_ui, fill=C["muted"])


cls_over = classify(overview)


def with_clock(lines, t):
    out = list(lines)
    out[0] = re.sub(r"\d\d:\d\d:\d\d PM", t, out[0])
    return out


def with_select(lines, idx):
    out = list(lines)
    rows = [r for r in range(9, 21) if re.search(r"│(▸ | {2})[\w./-]+  \d KiB", out[r])]
    for r in rows:
        out[r] = out[r].replace("│▸ ", "│  ", 1)
    r = rows[idx]
    out[r] = out[r].replace("│  ", "│▸ ", 1)
    return out


_cache = {}


def base_overview(clock, rows_shown=ROWS):
    key = ("o", clock, rows_shown)
    if key not in _cache:
        img = Image.new("RGB", (W, H), C["bg"])
        chrome(img, "Terminal: dw tui")
        lines = with_clock(overview, clock)
        draw_screen(img, lines, classify(lines), "1 Overview", rows_shown=rows_shown)
        _cache[key] = img
    return _cache[key]


def base_files(clock, sel):
    key = ("f", clock, sel)
    if key not in _cache:
        img = Image.new("RGB", (W, H), C["bg"])
        chrome(img, "Terminal: dw tui")
        lines = with_select(with_clock(files, clock), sel)
        cl = classify(lines)
        for r in range(9, 21):
            if "│▸ " in lines[r]:
                c, b, _ = cl[r]
                m = re.search(r"▸ ([\w./-]+)", lines[r])
                for i in range(m.start(), m.end()):
                    c[i] = "white"
                    b[i] = True
        draw_screen(img, lines, cl, "7 Files 11")
        _cache[key] = img
    return _cache[key]


def base_shell(typed):
    img = Image.new("RGB", (W, H), C["bg"])
    chrome(img, "Terminal: ~/devweft-demo")
    d = ImageDraw.Draw(img)
    ox, oy = PADX, BAR + PADY
    d.text((ox, oy + 2 * S), "# a demo home seeded with sample projects and tasks", font=f_reg, fill=C["dim"])
    y = oy + 2 * CH
    d.text((ox, y + 2 * S), "$ ", font=f_bold, fill=C["green"])
    d.text((ox + 2 * CW, y + 2 * S), typed, font=f_reg, fill=C["white"])
    x = ox + (2 + len(typed)) * CW
    d.rectangle([x, y + 3 * S, x + CW - 2 * S, y + CH - 3 * S], fill=C["text"])
    return img


def cell(col, row):
    return PADX + col * CW, BAR + PADY + row * CH


def view(col, row, z):
    """Camera centred on a cell, zoom z (1 = whole screen)."""
    x, y = cell(col, row)
    return (x, y, z)


FULL = (W / 2, H / 2, 1.0)


def shoot(img, cam):
    cx, cy, z = cam
    cw, ch = W / z, H / z
    x0 = min(max(cx - cw / 2, 0), W - cw)
    y0 = min(max(cy - ch / 2, 0), H - ch)
    return img.resize((OW, OH), Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch))


def ease(t):
    return 4 * t * t * t if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2


def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def caption(out, text):
    d = ImageDraw.Draw(out)
    tw = d.textlength(text, font=f_cap)
    bw, bh = tw + 56, 64
    x1, y1 = 36, OH - bh - 36
    d.rounded_rectangle([x1, y1, x1 + bw, y1 + bh], 14, fill=(14, 22, 40), outline=(70, 96, 140), width=2)
    d.ellipse([x1 + 22, y1 + bh / 2 - 5, x1 + 32, y1 + bh / 2 + 5], fill=(34, 211, 238))
    d.text((x1 + 44, y1 + 15), text, font=f_cap, fill=(241, 245, 255))


def key_badge(out, key, label):
    d = ImageDraw.Draw(out)
    kw = max(44, int(d.textlength(key, font=f_key)) + 24)
    lw = int(d.textlength(label, font=f_kl))
    bw, bh = kw + lw + 40, 60
    x1, y1 = OW - bw - 36, OH - bh - 36
    d.rounded_rectangle([x1, y1, x1 + bw, y1 + bh], 14, fill=(20, 30, 52), outline=(70, 96, 140), width=2)
    d.rounded_rectangle([x1 + 10, y1 + 10, x1 + 10 + kw, y1 + bh - 10], 8, fill=(36, 88, 204))
    d.text((x1 + 10 + (kw - d.textlength(key, font=f_key)) / 2, y1 + 14), key, font=f_key, fill=(255, 255, 255))
    d.text((x1 + kw + 26, y1 + 16), label, font=f_kl, fill=(241, 245, 255))


frames = []


def add(img, cam=FULL, n=1, cap=None, badge=None):
    out = shoot(img, cam)
    if cap:
        caption(out, cap)
    if badge:
        key_badge(out, *badge)
    for _ in range(n):
        frames.append(out)


def move(clock_of, a, b, n, cap=None):
    for k in range(n):
        t = ease((k + 1) / n)
        add(base_overview(clock_of(len(frames))), lerp(a, b, t), cap=cap)


def clock_at(i):
    # Overview starts at 12:15:23 and ticks once a second.
    return f"12:15:{min(23 + max(0, i - 9) // FPS, 29)} PM"


# Whole terminal in view the entire time: no zoom, no captions.
# 0.0 - 0.6 s: start it from a shell
add(base_shell("dw tui"), n=6, badge=("Enter", "open Mission Control"))
# 0.6 - 0.9 s: the screen paints
for rows in (15, 30, 44):
    add(base_overview("12:15:23 PM", rows_shown=rows))
# about 6 s on the full Overview, clock ticking
for _ in range(60):
    add(base_overview(clock_at(len(frames))))
for _ in range(4):
    add(base_overview(clock_at(len(frames))), badge=("7", "Files view"))
# Files view
add(base_files("12:15:31 PM", 0), n=9, badge=("7", "Files view"))
add(base_files("12:15:32 PM", 1), n=7, badge=("j", "move down"))
add(base_files("12:15:33 PM", 2), n=12, badge=("j", "move down"))

print("frames", len(frames), "seconds", len(frames) / FPS, "out", OW, OH, "base", W, H)
for i, im in enumerate(frames):
    im.save(f"{OUT}/frames/{i:04d}.png")
shoot(base_overview("12:15:23 PM"), FULL).save(f"{OUT}/poster.png")
