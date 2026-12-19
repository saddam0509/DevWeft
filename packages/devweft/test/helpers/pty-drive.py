#!/usr/bin/env python3
"""Drive a command under a real PTY and run scripted keyboard steps.

Used by `packages/devweft/src/cli/tui-learn-pty.test.ts`. It forks a genuine
pseudo-terminal (`pty.fork`), sets the terminal size, sends keystrokes, keeps
a minimal VT screen for assertions, and writes a JSON summary to `--out`.

Adapted from the evidence harness at
`docs/research/evidence/tui-mission-control-2026-12-13/transcripts/pty_harness.py`
(clean-screen model + per-step waits), trimmed to a test helper.
"""
import argparse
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

CSI = re.compile(r"\x1b\[([0-9;?]*)([A-Za-z@~])")
OSC = re.compile(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)")


class Screen:
    def __init__(self, rows, cols):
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
            elif ord(ch) >= 0x20 and ch != "\x07":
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
        elif final in "Hf":
            row = nums[0] if len(nums) > 0 and nums[0] else 1
            col = nums[1] if len(nums) > 1 and nums[1] else 1
            self.r, self.c = min(self.rows - 1, row - 1), min(self.cols - 1, col - 1)
        elif final == "J":
            mode = nums[0] if nums else 0
            if mode in (2, 3):
                self.grid = [[" "] * self.cols for _ in range(self.rows)]
            elif mode == 0:
                for cc in range(self.c, self.cols):
                    self.grid[self.r][cc] = " "
                for rr in range(self.r + 1, self.rows):
                    self.grid[rr] = [" "] * self.cols
        elif final == "K":
            mode = nums[0] if nums else 0
            if mode == 0:
                for cc in range(self.c, self.cols):
                    self.grid[self.r][cc] = " "
            elif mode == 1:
                for cc in range(0, min(self.c + 1, self.cols)):
                    self.grid[self.r][cc] = " "
            elif mode == 2:
                self.grid[self.r] = [" "] * self.cols

    def text(self):
        lines = ["".join(row).rstrip() for row in self.grid]
        while lines and lines[-1] == "":
            lines.pop()
        return "\n".join(lines) + ("\n" if lines else "")


def winsize(fd, rows, cols):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))


def pump(fd, screen, raw, quiet_s=1.2, want=None, timeout_s=12.0, min_read_s=0.7):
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
                return want is None
            if not chunk:
                # EOF: a clean quit with no wait target has settled.
                return want is None
            raw.extend(chunk)
            screen.feed(chunk)
            quiet_since = time.monotonic()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rows", type=int, default=70)
    parser.add_argument("--cols", type=int, default=160)
    parser.add_argument("--cwd", default=os.getcwd())
    parser.add_argument("--steps", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--ready", default="DevWeft")
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    steps = json.load(open(args.steps, encoding="utf-8"))

    env = dict(os.environ)
    env.setdefault("TERM", "xterm-256color")
    env["COLUMNS"] = str(args.cols)
    env["LINES"] = str(args.rows)

    t0 = time.monotonic()
    pid, fd = pty.fork()
    if pid == 0:
        try:
            os.chdir(args.cwd)
            os.execvpe(command[0], command, env)
        except BaseException as exc:  # pragma: no cover - child failure path
            os.write(2, f"pty child exec failed: {exc}\n".encode())
            os._exit(127)

    winsize(fd, args.rows, args.cols)
    screen = Screen(args.rows, args.cols)
    raw = bytearray()
    results = []
    failure = None

    def snapshot():
        return screen.text()

    ready_ok = pump(fd, screen, raw, want=args.ready, timeout_s=20.0)
    if not ready_ok:
        failure = f"initial screen never showed {args.ready!r}"

    if failure is None:
        for step in steps:
            name = step.get("name", "step")
            send = step.get("send", "")
            if send:
                os.write(fd, send.encode("utf-8"))
                time.sleep(0.15)
            want = step.get("wait_for") or None
            ok = pump(fd, screen, raw, want=want, timeout_s=float(step.get("timeout_s", 15.0)))
            txt = snapshot()
            contains = step.get("expect_contains") or []
            not_contains = step.get("expect_not_contains") or []
            missing = [c for c in contains if c not in txt]
            present = [c for c in not_contains if c in txt]
            entry = {
                "name": name,
                "send": send,
                "want": want,
                "wait_ok": ok,
                "missing": missing,
                "unexpectedly_present": present,
                "screen": txt,
            }
            results.append(entry)
            if not ok or missing or present:
                failure = f"step {name} failed (wait_ok={ok}, missing={missing}, unexpectedly_present={present})"
                break

    # Quit cleanly when all steps passed (the last step sends `q`).
    exit_status = None
    killed = False
    if failure is None:
        deadline = time.monotonic() + 10.0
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
        if exit_status is None:
            killed = True
            try:
                os.kill(pid, signal.SIGKILL)
                os.waitpid(pid, 0)
            except (ProcessLookupError, ChildProcessError):
                pass
        if exit_status != 0 or killed:
            failure = f"TUI did not exit cleanly (exit_status={exit_status}, killed={killed})"
    else:
        killed = True
        try:
            os.kill(pid, signal.SIGKILL)
            os.waitpid(pid, 0)
        except (ProcessLookupError, ChildProcessError):
            pass

    summary = {
        "argv": command,
        "rows": args.rows,
        "cols": args.cols,
        "ready_ok": ready_ok,
        "exit_status": exit_status,
        "killed": killed,
        "failure": failure,
        "ok": failure is None,
        "steps": results,
        "final_screen": snapshot(),
        "wall_s": round(time.monotonic() - t0, 2),
    }
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)
    sys.exit(0 if summary["ok"] else 1)


if __name__ == "__main__":
    main()
