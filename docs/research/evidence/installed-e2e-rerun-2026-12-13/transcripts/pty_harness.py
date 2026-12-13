#!/usr/bin/env python3
"""Real-PTY harness for `devweft tui` (IMPL-TUI-PTY, 2026-12-13).

Drives the packaged SEA binary under a genuine pseudo-terminal (pty.fork,
40 rows x 120 cols), sends scripted keystrokes the way a human would,
records the raw byte stream plus per-step clean-screen snapshots, and
verifies the process exits cleanly on `q`.

Usage:
  python3 pty_harness.py <binary> <devweft_home> <out_dir> [steps_json]

R-I01 adaptation (docs/research/evidence/tui-mission-control-2026-12-13/):
terminal size is parameterised via the optional env vars PTY_ROWS /
PTY_COLS (defaulting to the original 40x120) and --project <id> is added
to the launched `tui` command when PTY_PROJECT is set. Everything else
matches the IMPL-TUI-PTY harness byte-for-byte, including the raw
transcript + per-step clean-screen snapshots + clean-exit check.

Steps are read from steps_json when given, else the default j/k/Tab/
Enter/palette/setup/q script below. Each step: {"wait_for": <literal in
clean screen>, "send": <bytes as a JSON string with \\uXXXX escapes>,
"name": <label>}. Every screen dump also lands as screens/<name>.txt.

Screen model: minimal VT interpreter (CSI cursor moves, erase, CR/LF,
scroll) sufficient for Ink's redraws. This is evidence tooling, not a
terminal emulator; the raw transcript is the primary artifact and the
screens are derived from it.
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
        self.r = self.c = 0

    def _scroll(self):
        self.grid.pop(0)
        self.grid.append([" "] * self.cols)

    def put(self, ch):
        if self.c >= self.cols:
            self.c = 0
            self.r += 1
            if self.r >= self.rows:
                self._scroll()
                self.r = self.rows - 1
        if 0 <= self.r < self.rows and 0 <= self.c < self.cols:
            self.grid[self.r][self.c] = ch
        self.c += 1

    def newline(self):
        self.r += 1
        if self.r >= self.rows:
            self._scroll()
            self.r = self.rows - 1

    def feed(self, data: bytes):
        text = data.decode("utf-8", "replace")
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
            mode = nums[0] if nums else 0
            if mode == 2 or mode == 3:
                self.grid = [[" "] * self.cols for _ in range(self.rows)]
            elif mode == 0:
                self._erase_line_from_cursor()
                for rr in range(self.r + 1, self.rows):
                    self.grid[rr] = [" "] * self.cols
        elif final == "K":
            mode = nums[0] if nums else 0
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

    def text(self):
        lines = ["".join(row).rstrip() for row in self.grid]
        while lines and lines[-1] == "":
            lines.pop()
        return "\n".join(lines) + ("\n" if lines else "")


# Selection-marker assertions: the clean screen must contain the marker
# on the expected task row. `expect_contains`/`expect_not_contains` are
# checked against the screen AFTER the step settles; `wait_for` is the
# early-exit literal (with a >=0.8 s minimum read so already-visible
# literals cannot short-circuit the repaint). Markers are the TUI's own:
# `▸ ○ <id>` = selected board row, `○ <id>  [ready]` = detail-column
# header for the selected task, `live log — <id>` = log pane header.
#
# FINDING (run3): j/k/↓/↑ did not move the `▸` selection off the first
# task. Root cause in foundation source (verified by reading, not yet
# fixed — this is an evidence task): `tuiActionForKey` maps j/k and the
# arrow keys to `scroll` (model.ts:371-372, asserted in model.test.ts),
# so the `action.type === 'none'` gate on the board-cursor block in
# app.ts:652 is unreachable for j/k; arrows scroll the event pane by
# design. The footer (`↑/k ↓/j move`, model.ts:2101) and the help overlay
# (`↑↓ / hjkl scroll`) advertise movement. The steps below therefore
# assert the DOCUMENTED behaviour (selection moves a→b→c→b) and record
# the failure honestly; Enter detail still opens, on the first task.
DEFAULT_STEPS = [
    {"name": "01-initial", "wait_for": "pty-a", "send": "",
     "expect_contains": ["▸ ○ pty-a", "○ pty-a  [ready]", "live log — pty-a"]},
    {"name": "02-down-j", "wait_for": "○ pty-b  [ready]", "send": "j",
     "expect_contains": ["▸ ○ pty-b", "○ pty-b  [ready]", "live log — pty-b"],
     "expect_not_contains": ["▸ ○ pty-a"]},
    {"name": "03-down-j-again", "wait_for": "○ pty-c  [ready]", "send": "j",
     "expect_contains": ["▸ ○ pty-c", "○ pty-c  [ready]", "live log — pty-c"],
     "expect_not_contains": ["▸ ○ pty-b"]},
    {"name": "04-up-k", "wait_for": "○ pty-b  [ready]", "send": "k",
     "expect_contains": ["▸ ○ pty-b", "○ pty-b  [ready]"],
     "expect_not_contains": ["▸ ○ pty-c"]},
    {"name": "05-down-arrow-scroll", "wait_for": "pty-b", "send": "\u001b[B",
     "expect_contains": ["▸ ○ pty-b", "○ pty-b  [ready]"]},
    {"name": "06-tab-cycle-1", "wait_for": "[detail]", "send": "\t",
     "expect_contains": ["[detail]"]},
    {"name": "07-tab-cycle-2", "wait_for": "[log]", "send": "\t",
     "expect_contains": ["[log]"]},
    {"name": "08-tab-cycle-3", "wait_for": "[events]", "send": "\t",
     "expect_contains": ["[events]"]},
    {"name": "09-tab-back-to-tasks", "wait_for": "[tasks]", "send": "\t",
     "expect_contains": ["[tasks]", "▸ ○ pty-b"]},
    {"name": "10-enter-detail", "wait_for": "task: pty-a", "send": "\r",
     "expect_contains": ["task: pty-a", "○ pty-a  [ready]",
                         "branch task/pty-a-pty"]},
    {"name": "11-escape-close-detail", "wait_for": "[tasks]", "send": "\u001b",
     "expect_contains": ["[tasks]", "▸ ○ pty-a"]},
    {"name": "12-help-open", "wait_for": "command palette", "send": "?",
     "expect_contains": ["Help — DevWeft mission control",
                         ": / Ctrl-K  command palette"]},
    {"name": "13-escape-close-help", "wait_for": "▸ ○ pty-a", "send": "\u001b",
     "expect_contains": ["▸ ○ pty-a"],
     "expect_not_contains": ["Help — DevWeft mission control"]},
    {"name": "14-palette-open", "wait_for": "Setup wizard", "send": ":",
     "expect_contains": ["palette:", "Setup wizard (setup)", "▸ Approve task"]},
    {"name": "15-palette-type-setup", "wait_for": "▸ Setup wizard", "send": "setup",
     "expect_contains": ["palette: setup", "▸ Setup wizard (setup)"],
     "expect_not_contains": ["Approve task"]},
    {"name": "16-palette-enter-setup", "wait_for": "Discovery", "send": "\r",
     "expect_contains": ["Discovery: 4 agent(s) installed",
                         "Key vault:", "Recipes:"]},
    {"name": "17-quit-q", "wait_for": "", "send": "q"},
]


def winsize(fd):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))


def pump(fd, screen, raw, buf, quiet_s=1.5, want=None, timeout_s=12.0,
         min_read_s=0.8):
    """Read PTY output, then settle.

    Returns True when `want` is present in the clean screen (checked only
    after at least `min_read_s` of reading, so literals already on screen
    from the previous step cannot short-circuit a pending repaint).

    With `want`, success is the literal appearing; the loop exits as soon
    as it does, but at least `min_read_s` after the send. Without `want`
    (the final quit step), success is a `quiet_s`-long gap with no output
    (the 1 Hz clock/ticker repaint means quiet needs a >1 s window).

    `buf` collects the bytes read during this window.
    """
    start = time.monotonic()
    quiet_since = time.monotonic()
    read_anything = False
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
            read_anything = True


def main():
    binary, home, out_dir = sys.argv[1], sys.argv[2], sys.argv[3]
    steps = DEFAULT_STEPS
    if len(sys.argv) > 4:
        steps = json.load(open(sys.argv[4]))
    os.makedirs(os.path.join(out_dir, "screens"), exist_ok=True)
    env = dict(os.environ)
    env.update({
        "DEVWEFT_HOME": home,
        "TERM": "xterm-256color",
        "FORCE_COLOR": "1",
        "COLUMNS": str(COLS),
        "LINES": str(ROWS),
    })
    env.pop("NO_COLOR", None)
    env.pop("DEVWEFT_TUI_REDUCED_MOTION", None)

    t0 = time.monotonic()
    pid, fd = pty.fork()
    if pid == 0:
        # R-I01: running from source — PTY_BINARY may be a node command line
        # (`node .../main.ts`) which needs a shell to execve; a plain path
        # keeps the original behaviour.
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
        return txt

    # Initial render: wait until the header/help line is on screen
    # (quiet window 1.5 s > the 1 Hz clock repaint; timeout 20 s).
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
            os.write(fd, send.encode("utf-8"))
            time.sleep(0.15)
        want = step.get("wait_for") or None
        ok = pump(fd, screen, raw, buf, quiet_s=1.5, want=want, timeout_s=12.0)
        txt = snapshot(name)
        contains = step.get("expect_contains") or []
        not_contains = step.get("expect_not_contains") or []
        checks = {
            "contains_ok": all(c in txt for c in contains),
            "not_contains_ok": all(c not in txt for c in not_contains),
            "missing": [c for c in contains if c not in txt],
            "unexpectedly_present": [c for c in not_contains if c in txt],
        }
        results.append({"step": name, "wait_ok": ok, "want": want,
                        "screen_has_want": (want in txt) if want else None,
                        "bytes_since_send": len(buf), **checks})
        print(f"STEP {name}: wait_ok={ok} want={want!r} bytes={len(buf)} "
              f"contains_ok={checks['contains_ok']} missing={checks['missing']}")

    # Wait for clean exit (the final `q` step).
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
    with open(os.path.join(out_dir, "raw.bin"), "wb") as fh:
        fh.write(bytes(raw))
    with open(os.path.join(out_dir, "raw.log"), "wb") as fh:
        fh.write(bytes(raw))
    summary = {
        "binary": binary,
        "home": home,
        "argv": [binary, "tui"] + (["--project", os.environ["PTY_PROJECT"]] if os.environ.get("PTY_PROJECT") else []),
        "rows": ROWS,
        "cols": COLS,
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
