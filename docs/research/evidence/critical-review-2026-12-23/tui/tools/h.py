#!/usr/bin/env python3
"""Real-PTY harness for `devweft tui` (IMPL R-N09, 2026-12-14).

Adapted from docs/research/evidence/installed-e2e-rerun-2026-12-13/
transcripts/pty_harness.py (the IMPL-TUI-PTY / R-I01 harness): same
pty.fork + minimal VT screen model, same raw-byte transcript + per-step
clean-screen snapshots + clean-exit check. Additions for the R-N09
functional audit:

- PTY_ROWS / PTY_COLS parameterise the terminal size (default 40x120,
  as upstream); PTY_PROJECT adds `--project <id>` when set.
- PTY_NO_COLOR=1 sets NO_COLOR (the TUI must bake in no colour);
  PTY_PLAIN=1 additionally empties FORCE_COLOR and unsets CLICOLOR so
  colour libraries see a plain terminal. PTY_ASCII=1 sets
  DEVWEFT_ASCII=1 (model.ts ASCII glyphs).
- Steps are read from the steps JSON when given, else DEFAULT_STEPS.
  Each step: {"wait_for": <literal in clean screen>, "send": <string>,
  "name": <label>, "expect_contains": [...], "expect_not_contains": [...]}.
  Screen dumps land as screens/<name>.txt.

Usage:
  PTY_ROWS=48 PTY_COLS=160 PTY_PROJECT=demo \
    python3 pty_harness.py "<node> packages/devweft/src/main.ts" \
      <devweft_home> <out_dir> <steps.json>
"""
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time

ROWS = int(os.environ.get("PTY_ROWS", "40"))
COLS = int(os.environ.get("PTY_COLS", "120"))
CSI = re.compile(r"\x1b\[([0-9;?]*)([A-Za-z@~])")
OSC = re.compile(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)")


class Screen:
    def __init__(self, rows=ROWS, cols=COLS):
        self.rows, self.cols = rows, cols
        self.grid = [[" "] * cols for _ in range(rows)]
        self.colr = [[None] * cols for _ in range(rows)]
        self.fg = None; self.bg = None; self.bold = False; self.inv = False
        self.r = self.c = 0

    def _scroll(self):
        self.grid.pop(0)
        self.grid.append([" "] * self.cols)
        self.colr.pop(0); self.colr.append([None] * self.cols)
        self.scrolls = getattr(self, "scrolls", 0) + 1

    def put(self, ch):
        if self.c >= self.cols:
            self.c = 0
            self.r += 1
            if self.r >= self.rows:
                self._scroll()
                self.r = self.rows - 1
        if 0 <= self.r < self.rows and 0 <= self.c < self.cols:
            self.grid[self.r][self.c] = ch
            self.colr[self.r][self.c] = (self.fg, self.bg, self.bold, self.inv)
        self.c += 1

    def newline(self):
        self.r += 1
        if self.r >= self.rows:
            self._scroll()
            self.r = self.rows - 1

    def feed(self, data: bytes):
        if not hasattr(self, "_dec"):
            import codecs
            self._dec = codecs.getincrementaldecoder("utf-8")("replace")
            self._carry = ""
        text = self._carry + self._dec.decode(data)
        self._carry = ""
        k = text.rfind("\x1b")
        if k != -1 and len(text) - k < 40 and not CSI.match(text, k) and not OSC.match(text, k):
            tail = text[k:]
            if not re.match(r"\x1b[^\[\]]", tail) or len(tail) == 1:
                self._carry = tail; text = text[:k]
        text = OSC.sub("", text)
        i = 0
        while i < len(text):
            ch = text[i]
            if ch == "\x1b":
                m = CSI.match(text, i)
                if m:
                    self.csi(m.group(1), m.group(2))
                    i = m.end()
                    continue
                # ESC followed by a bare final byte with no intermediates
                # (keypad/DECCKM toggles ESC O P etc. partially match):
                # same handling, consume ESC + final.
                # Intermediate sequences (charset designation ESC ( B,
                # ESC ) 0, ...): consume ESC + intermediates + final.
                j = i + 1
                while j < len(text) and 0x20 <= ord(text[j]) <= 0x2F:
                    j += 1
                if j < len(text) and 0x30 <= ord(text[j]) <= 0x7E:
                    j += 1
                i = max(j, i + 2)
                continue
            if ch == "\r":
                self.c = 0
            elif ch == "\n":
                self.newline()
            elif ch == "\b":
                self.c = max(0, self.c - 1)
            elif ch == "\x07":
                pass
            elif ord(ch) < 0x20:
                pass
            else:
                self.put(ch)
            i += 1

    def csi(self, params, final):
        nums = [int(p) if p.isdigit() else 0 for p in params.split(";")] if params else []
        n = nums[0] if nums and nums[0] else 1
        if final == "m":
            ps = [int(p) if p.isdigit() else 0 for p in params.split(";")] if params else [0]
            i = 0
            base = ["#000","#c00","#0a0","#cc0","#36f","#c0c","#0cc","#ccc"]
            bright = ["#666","#f55","#5f5","#ff5","#77f","#f5f","#5ff","#fff"]
            while i < len(ps):
                p = ps[i]
                if p == 0: self.fg = self.bg = None; self.bold = self.inv = False
                elif p == 1: self.bold = True
                elif p == 22: self.bold = False
                elif p == 7: self.inv = True
                elif p == 27: self.inv = False
                elif 30 <= p <= 37: self.fg = base[p-30]
                elif 90 <= p <= 97: self.fg = bright[p-90]
                elif 40 <= p <= 47: self.bg = base[p-40]
                elif 100 <= p <= 107: self.bg = bright[p-100]
                elif p == 39: self.fg = None
                elif p == 49: self.bg = None
                elif p in (38, 48) and i + 1 < len(ps):
                    if ps[i+1] == 2 and i + 4 < len(ps):
                        c = "#%02x%02x%02x" % tuple(ps[i+2:i+5]); i += 4
                    elif ps[i+1] == 5 and i + 2 < len(ps):
                        c = "x256-%d" % ps[i+2]; i += 2
                    else: c = None
                    if p == 38: self.fg = c
                    else: self.bg = c
                i += 1
            return
        if final in "ABCD":
            if final == "A":
                self.r = max(0, self.r - n)
            elif final == "B":
                self.r = min(self.rows - 1, self.r + n)
            elif final == "C":
                self.c = min(self.cols - 1, self.c + n)
            else:
                self.c = max(0, self.c - n)
        elif final == "G":
            self.c = max(0, n - 1)
        elif final == "H" or final == "f":
            row = nums[0] if len(nums) > 0 and nums[0] else 1
            col = nums[1] if len(nums) > 1 and nums[1] else 1
            self.r, self.c = min(self.rows - 1, row - 1), min(self.cols - 1, col - 1)
        elif final == "J":
            mode = nums[0] if params and nums and nums[0] else 0
            if mode == 2 or mode == 3:
                self.grid = [[" "] * self.cols for _ in range(self.rows)]
                self.colr = [[None] * self.cols for _ in range(self.rows)]
            elif mode == 0:
                self._erase_line_from_cursor()
                for rr in range(self.r + 1, self.rows):
                    self.grid[rr] = [" "] * self.cols
        elif final == "K":
            mode = nums[0] if params and nums and nums[0] else 0
            if mode == 0:
                self._erase_line_from_cursor()
            elif mode == 1:
                for cc in range(0, min(self.c + 1, self.cols)):
                    self.grid[self.r][cc] = " "
            elif mode == 2:
                self.grid[self.r] = [" "] * self.cols

    def _erase_line_from_cursor(self):
        for cc in range(self.c, self.cols):
            self.grid[self.r][cc] = " "

    def html(self):
        import html as H
        out = []
        for r in range(self.rows):
            line = []
            for c in range(self.cols):
                a = self.colr[r][c] or (None, None, False, False)
                fg, bg, b, inv = a
                if inv: fg, bg = (bg or "#111"), (fg or "#ddd")
                fg = fg if fg and fg.startswith("#") else ("#ddd" if not fg else "#aaa")
                st = "color:%s;" % fg + ("background:%s;" % bg if bg and bg.startswith("#") else "") + ("font-weight:bold;" if b else "")
                line.append('<span style="%s">%s</span>' % (st, H.escape(self.grid[r][c])))
            out.append("".join(line))
        return '<html><body style="background:#111;margin:0"><pre style="font:13px/1.2 monospace;color:#ddd;padding:8px">' + "\n".join(out) + "</pre></body></html>"

    def text(self):
        lines = ["".join(row).rstrip() for row in self.grid]
        while lines and lines[-1] == "":
            lines.pop()
        return "\n".join(lines) + ("\n" if lines else "")


DEFAULT_STEPS = [
    {"name": "01-initial", "wait_for": "palette", "send": ""},
]


def winsize(fd):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))


def pump(fd, screen, raw, buf, quiet_s=1.5, want=None, timeout_s=12.0,
         min_read_s=0.8):
    """Read PTY output, then settle (same semantics as upstream)."""
    start = time.monotonic()
    quiet_since = time.monotonic()
    while True:
        now = time.monotonic()
        elapsed = now - start
        cur = screen.text()
        if want is not None:
            if elapsed >= min_read_s and want in cur:
                return True
        elif elapsed >= min_read_s and now - quiet_since >= quiet_s:
            return True
        if now - start >= timeout_s:
            return (want in cur) if want is not None else True
        r, _, _ = select.select([fd], [], [], 0.1)
        if r:
            try:
                chunk = os.read(fd, 65536)
            except OSError:
                return False
            if not chunk:
                return False
            buf.extend(chunk)
            raw.extend(chunk)
            screen.feed(chunk)
            quiet_since = time.monotonic()


def main():
    binary, home, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    steps = DEFAULT_STEPS
    if len(sys.argv) > 4:
        steps = json.load(open(sys.argv[4]))
    os.makedirs(os.path.join(out_dir, "screens"), exist_ok=True)
    env = dict(os.environ)
    env.update({
        **({} if home == "-" else {"DEVWEFT_HOME": home}),
        "TERM": os.environ.get("PTY_TERM", "xterm-256color"),
        "COLUMNS": str(COLS),
        "LINES": str(ROWS),
    })
    if os.environ.get("PTY_NO_COLOR"):
        env["NO_COLOR"] = "1"
    else:
        env.pop("NO_COLOR", None)
    if os.environ.get("PTY_PLAIN"):
        env.pop("FORCE_COLOR", None)
        env["CLICOLOR"] = "0"
    else:
        env["FORCE_COLOR"] = "1"
    if os.environ.get("PTY_ASCII"):
        env["DEVWEFT_ASCII"] = "1"
    env.pop("DEVWEFT_TUI_REDUCED_MOTION", None)

    t0 = time.monotonic()
    pid, fd = pty.fork()
    if pid == 0:
        # A `node …/main.ts` command line needs a shell to execve; a plain
        # path keeps the upstream behaviour.
        if " " in binary:
            proj = f" --project {os.environ['PTY_PROJECT']}" if os.environ.get("PTY_PROJECT") else ""
            os.execve("/bin/sh", ["/bin/sh", "-c", f'exec {binary} tui{proj}'], env)
        argv = [binary, "tui"]
        if os.environ.get("PTY_PROJECT"):
            argv += ["--project", os.environ["PTY_PROJECT"]]
        os.execve(binary, argv, env)
    winsize(fd)
    screen = Screen()
    raw = bytearray()
    buf = bytearray()
    results = []

    def snapshot(name):
        txt = screen.text()
        with open(os.path.join(out_dir, "screens", f"{name}.txt"), "w") as fh:
            fh.write(txt)
        with open(os.path.join(out_dir, "screens", f"{name}.html"), "w") as fh:
            fh.write(screen.html())
        return txt

    # Initial render: wait until the footer (palette hint) is on screen.
    ok = pump(fd, screen, raw, buf, quiet_s=1.5, want="palette", timeout_s=20.0)
    results.append({"step": "launch", "name": "00-launch", "wait_ok": ok,
                    "elapsed_s": round(time.monotonic() - t0, 2)})
    snapshot("00-launch")

    for step in steps:
        name = step.get("name", "step")
        send = step.get("send", "")
        if send:
            buf.clear()
            # Steps are authored in JSON with \uXXXX escapes resolved by
            # json.load; encode straight to UTF-8 bytes for the PTY.
            if step.get("raw"):
                os.write(fd, send.encode("utf-8"))
            else:
                for ch in send:
                    os.write(fd, ch.encode("utf-8")); time.sleep(0.06)
            time.sleep(0.15)
        want = step.get("wait_for") or None
        ok = pump(fd, screen, raw, buf, quiet_s=float(step.get("quiet",1.0)), want=want, timeout_s=float(step.get("timeout",8.0)))
        txt = snapshot(name)
        contains = step.get("expect_contains") or []
        not_contains = step.get("expect_not_contains") or []
        checks = {
            "contains_ok": all(c in txt for c in contains),
            "not_contains_ok": all(c not in txt for c in not_contains),
            "missing": [c for c in contains if c not in txt],
            "unexpectedly_present": [c for c in not_contains if c in txt],
        }
        results.append({"step": name, "scrolls": getattr(screen, "scrolls", 0), "wait_ok": ok, "want": want,
                        "screen_has_want": (want in txt) if want else None,
                        "bytes_since_send": len(buf), **checks})
        print(f"STEP {name}: wait_ok={ok} want={want!r} bytes={len(buf)} "
              f"contains_ok={checks['contains_ok']} missing={checks['missing']}")

    # Wait for clean exit (the final `q` step sends q, or the palette
    # quit action already left; kill only what we started, by PID).
    exit_status = None
    deadline = time.monotonic() + 15.0
    while time.monotonic() < deadline:
        done, status = os.waitpid(pid, os.WNOHANG)
        if done:
            exit_status = os.waitstatus_to_exitcode(status)
            break
        r, _, _ = select.select([fd], [], [], 0.2)
        if r:
            try:
                chunk = os.read(fd, 65536)
            except OSError:
                chunk = b""
            if chunk:
                raw.extend(chunk)
                screen.feed(chunk)
    killed = False
    if exit_status is None:
        killed = True
        try:
            os.kill(pid, signal.SIGKILL)
            os.waitpid(pid, 0)
        except (ProcessLookupError, ChildProcessError):
            pass
    snapshot("99-after-exit")
    with open(os.path.join(out_dir, "raw.log"), "wb") as fh:
        fh.write(bytes(raw))
    summary = {
        "binary": binary,
        "home": "<scratch-home>",
        "argv": [binary, "tui"] + (["--project", os.environ["PTY_PROJECT"]] if os.environ.get("PTY_PROJECT") else []),
        "rows": ROWS,
        "cols": COLS,
        "no_color": bool(os.environ.get("PTY_NO_COLOR")),
        "plain": bool(os.environ.get("PTY_PLAIN")),
        "ascii": bool(os.environ.get("PTY_ASCII")),
        "exit_status": exit_status,
        "killed": killed,
        "clean_exit": exit_status == 0 and not killed,
        "raw_bytes": len(raw),
        "wall_s": round(time.monotonic() - t0, 2),
        "steps": results,
    }
    with open(os.path.join(out_dir, "summary.json"), "w") as fh:
        json.dump(summary, fh, indent=2)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
