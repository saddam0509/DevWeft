"""TUI gate harness: runs a client in a pseudo-terminal against the ADR-018 gate server,
posts a burst of events, resizes the terminal, and reports metrics. usage: harness.py <client-cmd...>"""
import fcntl, http.client, json, os, pty, secrets, select, signal, struct, subprocess, sys, tempfile, termios, time

GATE = os.environ.get('IPC_GATE') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ipc_gate.mjs')
N = int(os.environ.get('N', '2000'))

def free_port():
    import socket
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

def winsize(fd, rows, cols):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))

def main(cmd):
    tmp = tempfile.mkdtemp(prefix='dw-tui-')
    port, token = free_port(), secrets.token_urlsafe(32)
    srv = subprocess.Popen(['node', '--no-warnings', GATE, 'serve', os.path.join(tmp, 'dw.db'), str(port), token, secrets.token_urlsafe(32)], stdout=subprocess.PIPE)
    srv.stdout.readline()
    metrics = os.path.join(tmp, 'metrics.json')
    env = dict(os.environ, PORT=str(port), TOKEN=token, TARGET=str(N), METRICS=metrics, TERM='xterm-256color', FORCE_COLOR='1')
    t_start = time.monotonic()
    pid, fd = pty.fork()
    if pid == 0:
        os.execvpe(cmd[0], cmd, env)
    winsize(fd, 40, 120)
    out = bytearray()
    def pump(seconds, until=None):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            r, _, _ = select.select([fd], [], [], 0.05)
            if r:
                try: out.extend(os.read(fd, 65536))
                except OSError: return False
            if until and until(): return True
        return False
    ok_conn = pump(10, lambda: b'connected 200' in out)
    t_connected = time.monotonic() - t_start
    conn = http.client.HTTPConnection('127.0.0.1', port)
    t0 = time.monotonic()
    for i in range(N):
        conn.request('POST', '/api/events', body=json.dumps({'kind': 'log', 'line': f'event {i} ' + 'x' * 60}), headers={'authorization': f'Bearer {token}'})
        conn.getresponse().read()
        if i % 50 == 0: pump(0)
    post_s = time.monotonic() - t0
    pump(30, lambda: os.path.exists(metrics))
    time.sleep(0.3); pump(0.2)
    before_resize = len(out)
    winsize(fd, 30, 60)
    pump(1.5)
    after = bytes(out[before_resize:]).decode('utf8', 'replace')
    os.kill(pid, signal.SIGTERM); pump(0.5)
    try: os.waitpid(pid, 0)
    except ChildProcessError: pass
    srv.kill()
    m = json.load(open(metrics)) if os.path.exists(metrics) else {}
    text = bytes(out).decode('utf8', 'replace')
    report = {
        'client': ' '.join(os.path.basename(c) for c in cmd), 'connected': ok_conn, 'connectWallMs': round(t_connected * 1000),
        'postBurstS': round(post_s, 2), **m,
        'burstCpuMs': (m.get('cpuAtDoneMs', 0) - m.get('cpuAtConnectMs', 0)) if m else None,
        'lastEventShown': f'event {N-1} ' in text, 'outputKB': round(len(out) / 1024),
        'resizeRerender': ('cols=60' in after) if 'tui' in cmd[-1] else None,
    }
    print(json.dumps(report))

main(sys.argv[1:])
