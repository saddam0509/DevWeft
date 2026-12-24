import os, pty, sys, time, select, json, importlib.util
spec = importlib.util.spec_from_file_location("h", os.path.join(os.path.dirname(os.path.abspath(__file__)), "h.py")); h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
class T:
    def __init__(self, home, out, rows=30, cols=120, args=()):
        h.ROWS, h.COLS = rows, cols
        self.out = out; os.makedirs(out + "/screens", exist_ok=True)
        env = dict(os.environ, DEVWEFT_HOME=home, TERM=os.environ.get("XTERM","xterm-256color"), COLUMNS=str(cols), LINES=str(rows)); env.update({"FORCE_COLOR": os.environ.get("FC","3"), "COLORTERM": "truecolor"} if os.environ.get("FC","3")=="3" else {"FORCE_COLOR": os.environ.get("FC")})
        env.pop("NO_COLOR", None)
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.execve("/home/sadi/.local/bin/devweft", ["devweft", "tui", *args], env)
        import fcntl, termios, struct
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
        self.s = h.Screen(rows, cols); self.raw = bytearray(); self.n = 0
        self.pump(want="palette", t=20)
    def pump(self, want=None, t=6.0, quiet=0.8):
        st = time.monotonic(); qs = st
        while True:
            now = time.monotonic()
            if want and want in self.s.text() and now - st > 0.3: return True
            if not want and now - qs > quiet: return True
            if now - st > t: return False
            r, _, _ = select.select([self.fd], [], [], 0.05)
            if r:
                try: c = os.read(self.fd, 65536)
                except OSError: return False
                self.raw.extend(c); self.s.feed(c); qs = time.monotonic()
    def key(self, k, want=None, t=4.0, quiet=0.6):
        os.write(self.fd, k.encode()); return self.pump(want, t, quiet)
    def type(self, txt, **kw):
        for ch in txt: os.write(self.fd, ch.encode()); time.sleep(0.05)
        return self.pump(**kw)
    def snap(self, name):
        self.n += 1; nm = f"{self.n:02d}-{name}"
        open(f"{self.out}/screens/{nm}.txt", "w").write(self.s.text())
        open(f"{self.out}/screens/{nm}.html", "w").write(self.s.html())
        return self.s.text()
    def text(self): return self.s.text()
    def quit(self):
        os.write(self.fd, b"q"); time.sleep(1)
        try: os.kill(self.pid, 9); os.waitpid(self.pid, 0)
        except Exception: pass
        open(f"{self.out}/raw.log", "wb").write(bytes(self.raw))
