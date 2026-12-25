#!/usr/bin/env python3
"""Capture `devweft tui` raw terminal output per key step (for tui-render.mjs).

Usage: DEVWEFT_HOME=<demo home> python3 scripts/demo/tui-capture.py <devweft-binary> <project> <out-dir> [keys...]
Each step writes <out-dir>/step-NN.bin with every byte received so far.
"""
import fcntl, os, pty, select, struct, sys, termios, time

binary, project, out = sys.argv[1], sys.argv[2], sys.argv[3]
keys = sys.argv[4:] or ["", "j", "j", "]", "2", "3", "4"]
ROWS, COLS = 40, 140
os.makedirs(out, exist_ok=True)
pid, fd = pty.fork()
if pid == 0:
    os.environ.update({"TERM": "xterm-256color", "COLORTERM": "truecolor", "COLUMNS": str(COLS), "LINES": str(ROWS)})
    os.execv(binary, [binary, "tui", "--project", project])
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
buf = bytearray()

def pump(seconds):
    end = time.time() + seconds
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.1)
        if r:
            try:
                data = os.read(fd, 65536)
            except OSError:
                return
            if not data:
                return
            buf.extend(data)

pump(4)
for i, k in enumerate(keys):
    if k:
        os.write(fd, k.encode())
    pump(2.5)
    with open(os.path.join(out, f"step-{i:02d}.bin"), "wb") as f:
        f.write(bytes(buf))
os.write(fd, b"q")
pump(1)
try:
    os.kill(pid, 15)
except ProcessLookupError:
    pass
print(f"{len(keys)} steps, {len(buf)} bytes")
