import pty, os, select, signal, time, sys
BIN="/tmp/devweft-app-e2e-sadi/bin/devweft"; HE="/tmp/devweft-app-e2e-sadi/home"
pid, fd = pty.fork()
if pid==0:
    os.environ["TERM"]="xterm-256color"; os.environ["LINES"]="30"; os.environ["COLUMNS"]="120"
    os.execv(BIN, [BIN,"--home",HE,"tui","--project","e2eproj"])
out=b""
start=time.time()
sent=False
while time.time()-start<12:
    r,_,_=select.select([fd],[],[],0.5)
    if r:
        try: data=os.read(fd,65536)
        except OSError: break
        if not data: break
        out+=data
        if not sent and len(out)>200:
            os.write(fd,b"\x1b[B"); time.sleep(0.4); os.write(fd,b"\r"); sent=True
    # check child
    wpid,status=os.waitpid(pid, os.WNOHANG)
    if wpid==pid:
        print("EXITED status=",status); break
else:
    print("TIMEOUT still running, sending q/Ctrl-C")
    try: os.write(fd,b"\x03")
    except: pass
    time.sleep(1)
    try: os.kill(pid, signal.SIGTERM)
    except: pass
try:
    wpid,status=os.waitpid(pid,0); print("final wait",status, "exitcode", os.WEXITSTATUS(status) if os.WIFEXITED(status) else status)
except Exception as e: print("wait err",e)
sys.stdout.buffer.write(out[:12000])
open("/tmp/opencode/app-e2e-2026-12-13/tui-pty.raw","wb").write(out)
print("\n---repr head---\n", repr(out[:3000]))
