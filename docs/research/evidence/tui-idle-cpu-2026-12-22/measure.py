#!/usr/bin/env python3
"""Measure an idle `devweft tui` under a real PTY (tui-idle-no-repaint).

Starts `devweft serve` against a temp DEVWEFT_HOME (as cli/tui-learn-pty.test.ts
does), forks `devweft tui` on a genuine pseudo-terminal, lets it settle, then
records bytes written to the PTY and the TUI process CPU time
(/proc/<pid>/stat utime+stime) over an idle window. No keystrokes are sent.

Usage: python3 measure.py [--idle 20] [--warmup 6] [--rows 44] [--cols 160]
                          [--reduced-motion]
Run from anywhere; needs Node 24 on PATH. Linux only (/proc).
"""
import argparse, fcntl, json, os, pty, select, shutil, signal, struct, subprocess, sys, tempfile, termios, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../..'))
MAIN = os.path.join(ROOT, 'packages/devweft/src/main.ts')
TICK = os.sysconf('SC_CLK_TCK')


def cpu_ticks(pid):
    # Sum the TUI process and its descendants is overkill; the TUI is one node process.
    with open(f'/proc/{pid}/stat') as f:
        fields = f.read().rsplit(')', 1)[1].split()
    return int(fields[11]) + int(fields[12])  # utime + stime


def drain(fd, until):
    n = 0
    while True:
        left = until - time.monotonic()
        if left <= 0:
            return n
        r, _, _ = select.select([fd], [], [], left)
        if fd in r:
            try:
                chunk = os.read(fd, 65536)
            except OSError:
                return n
            if not chunk:
                return n
            n += len(chunk)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--idle', type=float, default=20.0)
    ap.add_argument('--warmup', type=float, default=6.0)
    ap.add_argument('--rows', type=int, default=44)
    ap.add_argument('--cols', type=int, default=160)
    ap.add_argument('--reduced-motion', action='store_true')
    a = ap.parse_args()
    node = shutil.which('node') or sys.exit('node not on PATH')
    home = tempfile.mkdtemp(prefix='devweft-tui-idle-')
    env = {**os.environ, 'DEVWEFT_HOME': home, 'TERM': 'xterm-256color', 'CI': 'false', 'CONTINUOUS_INTEGRATION': 'false'}
    env.pop('NO_COLOR', None)
    if a.reduced_motion:
        env['DEVWEFT_TUI_REDUCED_MOTION'] = '1'
    serve = subprocess.Popen([node, MAIN, 'serve'], cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pid = None
    try:
        live = os.path.join(home, 'data', 'livedata.json')
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline and not os.path.exists(live):
            time.sleep(0.1)
        if not os.path.exists(live):
            sys.exit('serve did not publish livedata.json')
        time.sleep(0.5)
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(ROOT)
            os.execve(node, [node, MAIN, 'tui'], env)
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', a.rows, a.cols, 0, 0))
        warm = drain(fd, time.monotonic() + a.warmup)
        c0, t0 = cpu_ticks(pid), time.monotonic()
        idle_bytes = drain(fd, t0 + a.idle)
        c1, t1 = cpu_ticks(pid), time.monotonic()
        secs = t1 - t0
        cpu_s = (c1 - c0) / TICK
        print(json.dumps({
            'rows': a.rows, 'cols': a.cols, 'reduced_motion': a.reduced_motion,
            'warmup_s': a.warmup, 'warmup_bytes': warm,
            'idle_s': round(secs, 2), 'idle_bytes': idle_bytes,
            'bytes_per_s': round(idle_bytes / secs, 1),
            'cpu_s': round(cpu_s, 3), 'cpu_pct': round(100 * cpu_s / secs, 2),
        }))
    finally:
        if pid:
            try:
                os.kill(pid, signal.SIGTERM); os.waitpid(pid, 0)
            except OSError:
                pass
        serve.terminate()
        try:
            serve.wait(5)
        except subprocess.TimeoutExpired:
            serve.kill()
        shutil.rmtree(home, ignore_errors=True)


if __name__ == '__main__':
    main()
