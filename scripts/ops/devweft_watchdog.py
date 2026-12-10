#!/usr/bin/env python3
"""DevWeft development watchdog: deterministic, zero-token supervision of Agent Manager workers.

Operational tooling for developing DevWeft, not a product feature. Python standard library only.

Subcommands:
  hook      Agent Manager lifecycle hook handler: appends one event line and exits (hooks.toml).
  run       Monitoring loop; must run inside an Agent Manager managed terminal (task list access).
  check     One assessment pass (--dry-run never signals, kills, messages or saves state).
  start     Type the run command into the un-nested managed terminal named devweft-watchdog.
  stop      SIGTERM the running loop (pid verified against its command line).
  pause     Maintenance mode: keep observing, cleaning up and logging, send no messages.
  resume    Leave maintenance mode.
  mode      observe | active (active enables automatic cleanup and native kills).
  status    Print the current state as JSON.
  logs      Print the action log (-n lines, -f to follow).

Machine-local state lives in $DEVWEFT_WATCHDOG_HOME or $XDG_STATE_HOME/devweft-watchdog
(default ~/.local/state/devweft-watchdog), mode 0700. Nothing there belongs in Git.
"""

from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
import os
import re
import select
import signal
import subprocess
import sys
import time
from pathlib import Path

GIB = 1024 ** 3
CLK_TCK = os.sysconf("SC_CLK_TCK")

DEFAULTS = {
    "mode": "observe",            # observe | active
    "interval_s": 120,            # full health check period
    "event_poll_s": 5,            # how often the hook event file is looked at
    "event_grace_s": 15,          # wait for a kill/dead event pair to settle
    "stall_s": 300,               # investigation threshold, not proof of failure
    "max_recoveries": 2,          # recovery notifications per task before escalation
    "mem_reduce_gib": 6.0,
    "mem_block_gib": 3.0,
    "mem_critical_gib": 1.5,
    "orphan_min_age_s": 120,
    "term_wait_s": 10,
    "accumulation_slack": 3,      # stdio servers allowed beyond live OpenCode sessions
    "lease_title": "LEASE architect",
    "roots": ["~/Projects/DevWeft", "~/Projects/DevWeft-worktrees"],
}

FAIL_STATES = {"dead", "errored"}
REST_STATES = {"idle", "finished"}


# ----------------------------------------------------------------------------- paths and state

def home() -> Path:
    env = os.environ.get("DEVWEFT_WATCHDOG_HOME")
    if env:
        return Path(env)
    base = os.environ.get("XDG_STATE_HOME") or str(Path.home() / ".local" / "state")
    return Path(base) / "devweft-watchdog"


def ensure_home() -> Path:
    h = home()
    h.mkdir(mode=0o700, parents=True, exist_ok=True)
    return h


def load_json(path: Path, default):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return default


def save_json(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(data, f, indent=1, sort_keys=True)
    os.replace(tmp, path)


def load_config() -> dict:
    cfg = dict(DEFAULTS)
    cfg.update(load_json(home() / "config.json", {}))
    cfg["roots"] = [os.path.realpath(os.path.expanduser(r)) for r in cfg["roots"]]
    return cfg


def log(event: str, **fields) -> None:
    rec = {"t": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "event": event, **fields}
    line = json.dumps(rec, separators=(",", ":"), default=str) + "\n"
    path = ensure_home() / "watchdog.log"
    if path.exists() and path.stat().st_size > 2 * 1024 * 1024:
        os.replace(path, path.with_suffix(".log.1"))
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    try:
        os.write(fd, line.encode())
    finally:
        os.close(fd)


# ----------------------------------------------------------------------------- hook handler

def cmd_hook(_args) -> int:
    """Short-lived: read one JSON line from stdin, append a compact record, exit 0 whatever happens."""
    try:
        ev = json.loads(sys.stdin.read(65536) or "{}")
        s = ev.get("session") or {}
        rec = {
            "ts": ev.get("ts"),
            "event": ev.get("event") or os.environ.get("AM_EVENT"),
            "id": s.get("id") or os.environ.get("AM_SESSION_ID"),
            "name": s.get("name"),
            "tool": s.get("tool"),
            "dir": os.environ.get("AM_CWD") or s.get("worktree") or s.get("directory"),
            "status": s.get("status"),
            "prev": s.get("previous_status"),
            "reason": ev.get("reason"),
            "spawned_by": s.get("spawned_by"),
            "seen": time.time(),
        }
        line = (json.dumps(rec, separators=(",", ":")) + "\n").encode()
        fd = os.open(ensure_home() / "events.jsonl", os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
        try:
            os.write(fd, line)  # one small O_APPEND write: atomic append
        finally:
            os.close(fd)
    except Exception:  # a hook must never fail the manager's event
        pass
    return 0


def read_new_events(state: dict) -> list[dict]:
    """Consume events appended since the last pass; rotate the file once it grows."""
    path = home() / "events.jsonl"
    offset = state.get("event_offset", 0)
    out: list[dict] = []
    if not path.exists():
        return out
    if path.stat().st_size < offset:
        offset = 0
    rotate = path.stat().st_size > 512 * 1024
    if rotate:
        old = path.with_suffix(".jsonl.1")
        os.replace(path, old)  # hooks open per event, so later appends create a new file
        path = old
    with open(path, "rb") as f:
        f.seek(offset)
        data = f.read()
    for raw in data.splitlines():
        try:
            out.append(json.loads(raw))
        except ValueError:
            continue
    state["event_offset"] = 0 if rotate else offset + len(data)
    return out


def ingest_events(state: dict, events: list[dict]) -> int:
    """Fold events into per-session history, dropping duplicates. Returns the number kept."""
    seen = state.setdefault("event_keys", [])
    seen_set = set(seen)
    hist = state.setdefault("sessions", {})
    kept = 0
    for e in events:
        key = "|".join(str(e.get(k)) for k in ("id", "event", "status", "prev", "reason", "ts"))
        if key in seen_set or not e.get("id"):
            continue
        seen.append(key)
        seen_set.add(key)
        kept += 1
        h = hist.setdefault(e["id"], {"starts": [], "fails": [], "kills": []})
        t = e.get("seen") or time.time()
        if e.get("event") == "session_start":
            h["last_start"] = t
            h["starts"] = (h["starts"] + [t])[-10:]
            h["working_since_start"] = False
            h["spawned_by"] = e.get("spawned_by")
            h["dir"] = e.get("dir")
            h["tool"] = e.get("tool")
        elif e.get("event") == "session_kill":
            h["last_kill"] = t
            h["kill_reason"] = e.get("reason")
            h["kills"] = (h.get("kills", []) + [t])[-10:]
        elif e.get("event") == "session_archive":
            h["last_archive"] = t
        elif e.get("event") == "session_state":
            if e.get("status") == "working":
                h["working_since_start"] = True
            if e.get("status") in FAIL_STATES:
                h["fails"] = (h["fails"] + [t])[-10:]
                h["last_fail"] = t
                h["last_fail_status"] = e.get("status")
    del seen[:-2000]
    return kept


def intentionally_stopped(h: dict, grace: float) -> bool:
    """A kill/archive/delete stores session_kill next to the dead state; either may arrive first."""
    kill = h.get("last_kill")
    if kill is None or kill < h.get("last_start", 0):
        return False
    fail = h.get("last_fail")
    return fail is None or kill >= fail or fail - kill <= max(grace, 60)


# ----------------------------------------------------------------------------- agent manager I/O

class AmError(RuntimeError):
    pass


def am_json(*args: str):
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:  # tests: read canned documents instead of calling the CLI
        name = {"snapshot": "snapshot.json", "task": "tasks.json"}[args[0]]
        return json.loads((Path(fixture) / name).read_text())
    try:
        out = subprocess.run(["agent-manager", *args, "--json"], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise AmError(f"agent-manager {args[0]}: {exc}") from exc
    if out.returncode != 0:
        raise AmError(f"agent-manager {' '.join(args)} exit {out.returncode}: {out.stderr.strip()[:300]}")
    return json.loads(out.stdout)


def am_send(session_id: str, text: str) -> str:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "sent.jsonl", "a") as f:
            f.write(json.dumps({"to": session_id, "text": text}) + "\n")
        return "fixture"
    out = subprocess.run(["agent-manager", "send", session_id, text, "--json"],
                         capture_output=True, text=True, timeout=30)
    if out.returncode != 0:
        raise AmError(f"send exit {out.returncode}: {out.stderr.strip()[:300]}")
    return out.stdout.strip()[:200]


def am_kill(session_id: str) -> None:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "killed.jsonl", "a") as f:
            f.write(json.dumps({"id": session_id}) + "\n")
        return
    out = subprocess.run(["agent-manager", "kill", session_id, "--json"], capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise AmError(f"kill exit {out.returncode}: {out.stderr.strip()[:300]}")


def am_screen_digest(session_id: str) -> str | None:
    """Screen text minus spinners and digits (timers, token counters), hashed."""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(fixture) / f"screen-{session_id}.txt"
        text = p.read_text() if p.exists() else ""
    else:
        try:
            out = subprocess.run(["agent-manager", "read", session_id], capture_output=True, text=True, timeout=30)
        except (OSError, subprocess.TimeoutExpired):
            return None
        if out.returncode != 0:
            return None
        text = out.stdout
    text = re.sub(r"[⠀-⣿0-9]", "", text)
    return hashlib.sha256(text.encode()).hexdigest()[:16]


# ----------------------------------------------------------------------------- /proc

def read_proc(pid: int) -> dict | None:
    try:
        stat = Path(f"/proc/{pid}/stat").read_text()
        rest = stat[stat.rindex(")") + 2:].split()  # rest[0] is field 3 (state)
        argv = [a.decode(errors="replace") for a in Path(f"/proc/{pid}/cmdline").read_bytes().split(b"\0") if a]
        uid = os.stat(f"/proc/{pid}").st_uid
        return {"pid": pid, "ppid": int(rest[1]), "cpu": int(rest[11]) + int(rest[12]),
                "start": int(rest[19]), "uid": uid, "argv": argv, "state": rest[0]}
    except (OSError, ValueError, IndexError):
        return None


def proc_env(pid: int) -> dict:
    try:
        data = Path(f"/proc/{pid}/environ").read_bytes()
    except OSError:
        return {}
    env = {}
    for item in data.split(b"\0"):
        k, _, v = item.partition(b"=")
        if k in (b"AGENT_MANAGER_SESSION_ID", b"AGENT_MANAGER_AGENT_PID"):
            env[k.decode()] = v.decode(errors="replace")
    return env


def proc_table() -> dict[int, dict]:
    procs = {}
    for d in os.listdir("/proc"):
        if d.isdigit():
            p = read_proc(int(d))
            if p:
                procs[p["pid"]] = p
    return procs


def uptime_ticks() -> float:
    return float(Path("/proc/uptime").read_text().split()[0]) * CLK_TCK


def is_opencode(argv: list[str]) -> bool:
    return bool(argv) and os.path.basename(argv[0]) == "opencode"


def is_opencode_stdio(argv: list[str]) -> bool:
    """Exactly `opencode serve --stdio ...`; `serve --service` (the shared service) never matches."""
    return is_opencode(argv) and argv[1:3] == ["serve", "--stdio"]


def descendants(procs: dict[int, dict], root: int) -> list[dict]:
    kids: dict[int, list[int]] = {}
    for p in procs.values():
        kids.setdefault(p["ppid"], []).append(p["pid"])
    out, stack = [], list(kids.get(root, []))
    while stack:
        pid = stack.pop()
        out.append(procs[pid])
        stack.extend(kids.get(pid, []))
    return out


def classify_stdio(procs: dict[int, dict], me: int, now_ticks: float, cfg: dict, env_of=proc_env) -> list[dict]:
    """Verdict per OpenCode stdio server: protected:*, unattributed (observe only) or abandoned.

    Abandoned needs all of: same uid, exact `opencode serve --stdio` argv, parent is not an OpenCode
    process, Agent Manager attribution in its environment, the agent process that started it is gone
    (or is now a different process), and at least orphan_min_age_s old. Age, RAM, reparenting or idle
    CPU alone never qualify.
    """
    out = []
    for p in procs.values():
        if p["uid"] != me or not is_opencode_stdio(p["argv"]):
            continue
        env = env_of(p["pid"])
        p = {**p, "env": env}
        parent = procs.get(p["ppid"])
        sid, apid = env.get("AGENT_MANAGER_SESSION_ID"), env.get("AGENT_MANAGER_AGENT_PID", "")
        age = (now_ticks - p["start"]) / CLK_TCK
        if parent and is_opencode(parent["argv"]):
            verdict = "protected:attached"
        elif not sid or not apid.isdigit():
            verdict = "unattributed"
        else:
            agent = procs.get(int(apid))
            if agent and agent["uid"] == me and env_of(agent["pid"]).get("AGENT_MANAGER_SESSION_ID") == sid:
                verdict = "protected:agent-alive"
            elif age < cfg["orphan_min_age_s"]:
                verdict = "protected:too-young"
            else:
                verdict = "abandoned"
        out.append({"proc": p, "verdict": verdict, "age_s": int(age), "session": sid})
    return out


def same_identity(p: dict) -> bool:
    now = read_proc(p["pid"])
    if not now or now["start"] != p["start"] or now["uid"] != p["uid"] or now["argv"] != p["argv"]:
        return False
    sid = p.get("env", {}).get("AGENT_MANAGER_SESSION_ID")
    return sid is None or proc_env(p["pid"]).get("AGENT_MANAGER_SESSION_ID") == sid


def _exited(fd: int, pid: int, timeout: float) -> bool:
    """pidfd turns readable on exit; a zombie child of ours also counts as gone."""
    end = time.time() + timeout
    while True:
        if select.select([fd], [], [], min(0.2, max(0.0, end - time.time())))[0]:
            return True
        p = read_proc(pid)
        if p is None or p["state"] == "Z":
            return True
        if time.time() >= end:
            return False


def terminate(p: dict, wait_s: float) -> str:
    """SIGTERM, then SIGKILL, through a pidfd so a reused PID can never be signalled."""
    try:
        fd = os.pidfd_open(p["pid"])
    except ProcessLookupError:
        return "gone"
    try:
        if not same_identity(p):
            return "identity-changed"
        signal.pidfd_send_signal(fd, signal.SIGTERM)
        if _exited(fd, p["pid"], wait_s):
            return "terminated"
        if not same_identity(p):
            return "identity-changed"
        signal.pidfd_send_signal(fd, signal.SIGKILL)
        return "killed" if _exited(fd, p["pid"], 5) else "kill-pending"
    except ProcessLookupError:
        return "gone"
    finally:
        os.close(fd)


# ----------------------------------------------------------------------------- assessment

def mem_available_gib() -> float:
    for line in Path("/proc/meminfo").read_text().splitlines():
        if line.startswith("MemAvailable:"):
            return int(line.split()[1]) * 1024 / GIB
    raise RuntimeError("MemAvailable missing")


def memory_level(avail: float, cfg: dict) -> str:
    if avail < cfg["mem_critical_gib"]:
        return "critical"
    if avail < cfg["mem_block_gib"]:
        return "no-launch"
    if avail < cfg["mem_reduce_gib"]:
        return "reduced"
    return "normal"


LAUNCH_POLICY = {"normal": "architect decides (ADR-039)", "reduced": "at most 1 new worker",
                 "no-launch": "no new workers", "critical": "no new workers; cleanup assessment"}


def relevant(s: dict, cfg: dict) -> bool:
    d = os.path.realpath(s.get("directory") or "/nonexistent")
    return any(d == r or d.startswith(r + os.sep) for r in cfg["roots"])


def ready_kind(t: dict) -> str:
    return "review-waiting" if t["title"].startswith("REVIEW") else "ready-not-started"


def assess(snapshot: dict, tasks: list[dict], state: dict, cfg: dict, now: float,
           avail_gib: float, stdio: list[dict], tree_cpu=lambda sid: None, digest=lambda sid: None,
           agent_alive=lambda sid, tool: None) -> dict:
    """Pure decision step. Returns findings (keyed for de-duplication), lease and cleanup proposals."""
    sessions = {s["id"]: s for s in snapshot.get("sessions", [])}
    hist = state.setdefault("sessions", {})
    first = state.setdefault("first_seen", {})
    live_timers: set[str] = set()
    findings: list[dict] = []

    def persist(key: str) -> float:
        live_timers.add(key)
        first.setdefault(key, now)
        return now - first[key]

    lease = next((t for t in tasks if t.get("title") == cfg["lease_title"]), None)
    architect = lease.get("owner") if lease and lease.get("state") == "in_progress" else None
    arch = sessions.get(architect) if architect else None
    blockers = []
    if not architect:
        blockers.append("no-architect-lease-holder")
    elif not arch or not arch.get("running") or arch.get("status") in FAIL_STATES \
            or agent_alive(architect, arch.get("tool")) is False:
        blockers.append(f"architect-unavailable:{architect}")

    work = [t for t in tasks if t.get("title") != cfg["lease_title"]]
    held = {t["owner"]: t for t in work if t.get("state") == "in_progress" and t.get("owner")}

    # -- workers holding tasks
    for owner, t in held.items():
        s = sessions.get(owner)
        h = hist.get(owner, {})
        tag = f"task {t['id']} ({t['title'][:60]})"
        if not s or (s.get("archived") and not s.get("running")):
            findings.append({"key": f"stale-claim:{t['id']}", "kind": "stale-claim", "task": t["id"],
                             "text": f"{tag} is claimed by {owner}, which is gone or archived; release or reassign it."})
            continue
        st = s.get("status")
        name = f"{s.get('name')} ({owner})"
        if st not in FAIL_STATES and s.get("running") and agent_alive(owner, s.get("tool")) is False:
            # a crashed agent leaves its pane at a shell and the manager then reports `finished`
            findings.append({"key": f"worker-failed:{owner}:agent-exited:{h.get('last_start')}", "kind": "worker-failed",
                             "task": t["id"], "session": owner,
                             "text": f"worker {name} shows '{st}' but its {s.get('tool')} process has exited (pane at a shell) while holding {tag}. Revive it (revive_session) or replace it per WORKER-PROCEDURE."})
        elif st in FAIL_STATES:
            if not intentionally_stopped(h, cfg["event_grace_s"]):
                findings.append({"key": f"worker-failed:{owner}:{h.get('last_fail', st)}", "kind": "worker-failed",
                                 "task": t["id"], "session": owner,
                                 "text": f"worker {name} is {st} while holding {tag}. Revive it (revive_session) or replace it per WORKER-PROCEDURE."})
            else:
                findings.append({"key": f"stale-claim:{t['id']}", "kind": "stale-claim", "task": t["id"],
                                 "text": f"worker {name} was stopped on purpose but still holds {tag}; revive it to release or finish the claim."})
        elif st == "waiting":
            waited = persist(f"waiting:{owner}")
            if waited >= cfg["stall_s"]:
                findings.append({"key": f"worker-waiting:{owner}", "kind": "worker-waiting", "task": t["id"], "session": owner,
                                 "text": f"worker {name} has waited for input for {int(waited / 60)} min while holding {tag}."})
        elif st in REST_STATES:
            rested = persist(f"rest:{owner}")
            if rested >= cfg["stall_s"]:
                findings.append({"key": f"worker-idle-holding:{owner}", "kind": "worker-idle-holding", "task": t["id"], "session": owner,
                                 "text": f"worker {name} is {st} but still holds unfinished {tag}; read its report and finish, release or correct."})
        elif st == "working":
            prog = state.setdefault("progress", {}).setdefault(owner, {})
            cpu, dig = tree_cpu(owner), digest(owner)
            if "since" not in prog or cpu != prog.get("cpu") or dig != prog.get("digest"):
                prog.update({"cpu": cpu, "digest": dig, "since": now})
            elif now - prog["since"] >= cfg["stall_s"]:
                findings.append({"key": f"worker-stalled:{owner}:{prog['since']}", "kind": "worker-stalled", "task": t["id"], "session": owner,
                                 "text": f"worker {name} shows 'working' but its screen and CPU time have not changed for {int((now - prog['since']) / 60)} min. Investigate; this is not proof of failure."})

    # -- relevant sessions without a claim: startup failures and stalls
    for sid, s in sessions.items():
        if sid in held or sid == architect or s.get("archived") or not relevant(s, cfg):
            continue
        h = hist.get(sid, {})
        if s.get("status") in FAIL_STATES and h.get("last_fail", 0) > h.get("last_start", -1) \
                and now - h["last_fail"] < 1800 and not intentionally_stopped(h, cfg["event_grace_s"]):
            findings.append({"key": f"worker-failed:{sid}:{h['last_fail']}", "kind": "worker-failed", "session": sid,
                             "text": f"session {s.get('name')} ({sid}) became {s.get('status')} without a kill request."})
        starts = h.get("starts", [])
        kills = h.get("kills", [])
        early = [f for f in h.get("fails", []) if now - f < 1800
                 and any(0 <= f - st < 180 for st in starts)
                 and not any(abs(f - k) <= 60 for k in kills)]  # a requested kill is not a startup failure
        if len(early) >= 2:
            findings.append({"key": f"startup-failures:{sid}", "kind": "startup-failures", "session": sid,
                             "text": f"session {s.get('name')} ({sid}) failed {len(early)} times within 3 min of starting in the last 30 min."})
        if h.get("last_start") is not None and h.get("spawned_by") and not h.get("working_since_start") \
                and s.get("status") in {"starting", "idle"} and s.get("running") \
                and now - h["last_start"] >= cfg["stall_s"]:
            findings.append({"key": f"startup-stall:{sid}:{h['last_start']}", "kind": "startup-stall", "session": sid,
                             "text": f"session {s.get('name')} ({sid}) was spawned {int((now - h['last_start']) / 60)} min ago and has never started working (blank start?). Investigate."})

    # -- queue flow and architect inactivity
    pending = [t for t in work if t.get("state") == "pending"]
    ready = [t for t in pending if not t.get("blocked")]
    in_prog = [t for t in work if t.get("state") == "in_progress"]
    arch_busy = arch is not None and arch.get("status") == "working"
    if pending and not ready and not in_prog:
        findings.append({"key": "queue-deadlock", "kind": "queue-deadlock",
                         "text": f"{len(pending)} pending task(s) are all blocked and nothing is in progress: a dependency is stuck."})
    if not arch_busy:
        for t in ready:
            kind = ready_kind(t)
            waited = persist(f"{kind}:{t['id']}")
            if waited >= cfg["stall_s"]:
                findings.append({"key": f"{kind}:{t['id']}", "kind": kind, "task": t["id"],
                                 "text": f"{t['title'][:70]} ({t['id']}) has been ready for {int(waited / 60)} min and the architect is not working."})

    # -- resources
    level = memory_level(avail_gib, cfg)
    if level != "normal":
        findings.append({"key": f"memory:{level}", "kind": "memory", "level": level,
                         "text": f"MemAvailable {avail_gib:.1f} GiB → {level}: {LAUNCH_POLICY[level]}. Productive workers are never killed for memory."})
    live_oc = sum(1 for s in sessions.values() if s.get("tool") == "opencode" and s.get("running"))
    if len(stdio) > live_oc + cfg["accumulation_slack"]:
        findings.append({"key": "process-accumulation", "kind": "process-accumulation",
                         "text": f"{len(stdio)} 'opencode serve --stdio' processes for {live_oc} live OpenCode sessions."})

    # -- cleanup proposals
    archived_running = [s for s in sessions.values()
                        if s.get("archived") and s.get("running") and s["id"] != architect and relevant(s, cfg)
                        and s["id"] not in held and s.get("status") in REST_STATES | FAIL_STATES]
    for k in list(first):  # timers of conditions that cleared start again next time
        if k not in live_timers:
            del first[k]
    for o in list(state.get("progress", {})):
        if o not in held or sessions.get(o, {}).get("status") != "working":
            del state["progress"][o]

    return {"architect": architect, "architect_status": arch.get("status") if arch else None,
            "blockers": blockers, "findings": findings,
            "memory": {"available_gib": round(avail_gib, 2), "level": level, "policy": LAUNCH_POLICY[level]},
            "archived_running": archived_running,
            "abandoned": [c for c in stdio if c["verdict"] == "abandoned"],
            "unattributed": [c for c in stdio if c["verdict"] == "unattributed"],
            "queue": {"pending": len(pending), "ready": len(ready), "in_progress": len(in_prog)},
            "done_tasks": [t["id"] for t in work if t.get("state") == "done"]}


RECOVERY_KINDS = {"worker-failed", "worker-stalled", "startup-stall"}


def plan_notifications(result: dict, state: dict, cfg: dict) -> tuple[list[str], list[dict]]:
    """De-duplicate: one message per new problem; recovery attempts capped per task, then escalate."""
    notified = state.setdefault("notified", {})
    recov = state.setdefault("recoveries", {})
    for t in result.get("done_tasks", []):
        recov.pop(t, None)
    lines, escalations = [], []
    live = {f["key"] for f in result["findings"]}
    for f in result["findings"]:
        if f["key"] in notified:
            continue
        notified[f["key"]] = time.time()
        if f["kind"] in RECOVERY_KINDS:
            subject = f.get("task") or f.get("session")
            recov[subject] = recov.get(subject, 0) + 1
            if recov[subject] > cfg["max_recoveries"]:
                escalations.append(f)
                lines.append(f"ESCALATE ({subject}): recovery attempts exhausted ({cfg['max_recoveries']}); "
                             f"stop retrying and record an OWNER-ACTIONS item. {f['text']}")
                continue
            lines.append(f"[recovery {recov[subject]}/{cfg['max_recoveries']}] {f['text']}")
        else:
            lines.append(f["text"])
    for k in list(notified):  # an episode ends when its condition clears
        if k not in live:
            del notified[k]
    return lines, escalations


# ----------------------------------------------------------------------------- one pass

def pane_pids() -> dict[str, int]:
    panes = {}
    try:
        out = subprocess.run(["tmux", "-L", "agentmgr", "list-panes", "-a", "-F", "#{session_name} #{pane_pid}"],
                             capture_output=True, text=True, timeout=10).stdout
    except (OSError, subprocess.TimeoutExpired):
        return panes
    for line in out.splitlines():
        name, _, pid = line.partition(" ")
        if name.startswith("am_") and pid.isdigit():
            panes[name[3:]] = int(pid)
    return panes


def tree_cpu_fn(procs: dict, panes: dict[str, int]):
    def cpu(sid: str):
        root = panes.get(sid)
        if root is None or root not in procs:
            return None
        return procs[root]["cpu"] + sum(p["cpu"] for p in descendants(procs, root))
    return cpu


def agent_alive_fn(procs: dict, panes: dict[str, int]):
    """True/False when the pane's process tree does/does not contain the session's CLI; None if unknown."""
    def alive(sid: str, tool: str | None):
        root = panes.get(sid)
        if not tool or root is None or root not in procs:
            return None
        return any(any(os.path.basename(a) == tool for a in d["argv"][:2]) for d in descendants(procs, root))
    return alive


def check(dry_run: bool = False) -> dict:
    ensure_home()
    cfg = load_config()
    state = load_json(home() / "state.json", {})
    now = time.time()
    ingest_events(state, read_new_events(state))
    try:
        snapshot = am_json("snapshot")
        tasks = am_json("task", "list")
    except (AmError, ValueError) as exc:
        log("check-error", error=str(exc))
        state["last_error"] = str(exc)
        if not dry_run:
            save_json(home() / "state.json", state)
        return {"error": str(exc)}
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    # fixture runs never see (or signal) real processes
    procs = {int(k): v for k, v in load_json(Path(fixture) / "procs.json", {}).items()} if fixture else proc_table()
    me = os.getuid()
    stdio = classify_stdio(procs, me, uptime_ticks(), cfg)
    panes = {} if fixture else pane_pids()
    result = assess(snapshot, tasks, state, cfg, now, mem_available_gib(), stdio,
                    tree_cpu=tree_cpu_fn(procs, panes), digest=am_screen_digest,
                    agent_alive=agent_alive_fn(procs, panes))
    active = cfg["mode"] == "active" and not dry_run
    paused = load_json(home() / "paused.json", None)  # own file: the loop never overwrites it
    actions = []
    seen_now, seen_before = set(), set(state.get("observed", []))

    def first_time(c: dict) -> bool:  # log each observed process once, not every pass
        key = f"{c['proc']['pid']}:{c['proc']['start']}"
        seen_now.add(key)
        return key not in seen_before

    # cleanup: verified abandoned stdio servers and their same-session subprocesses (deepest first)
    for c in result["abandoned"]:
        p = c["proc"]
        tree = [d for d in descendants(procs, p["pid"]) if d["uid"] == me]
        if not active:
            if first_time(c):
                log("orphan-observed", pid=p["pid"], session=c["session"], age_s=c["age_s"], children=len(tree))
            continue
        done = []
        for d in reversed(tree):
            d = {**d, "env": proc_env(d["pid"])}
            if d["env"].get("AGENT_MANAGER_SESSION_ID") == c["session"]:
                done.append(("child", d["pid"], terminate(d, cfg["term_wait_s"])))
        done.append(("orphan", p["pid"], terminate(p, cfg["term_wait_s"])))
        actions += done
        log("orphan-cleanup", pid=p["pid"], session=c["session"], age_s=c["age_s"], results=done)
    for c in result["unattributed"]:
        if first_time(c):
            log("orphan-unattributed-observed", pid=c["proc"]["pid"], age_s=c["age_s"],
                argv=c["proc"]["argv"][:3], note="no Agent Manager attribution: observation only")
    state["observed"] = sorted(seen_now)

    # completed workers archived but left running: stop natively (row, history and worktree kept)
    for s in result["archived_running"]:
        if not active:
            log("archived-running-observed", session=s["id"], name=s.get("name"), status=s.get("status"))
            continue
        try:
            am_kill(s["id"])
            actions.append(("archived-running-kill", s["id"], "ok"))
            log("archived-running-killed", session=s["id"], name=s.get("name"))
        except AmError as exc:
            log("archived-running-kill-failed", session=s["id"], error=str(exc))

    lines, escalations = plan_notifications(result, state, cfg)
    for b in result["blockers"]:
        if b not in state.get("blockers", []):
            log("blocker", blocker=b)
    for f in escalations:
        log("escalation", finding=f)
    sent = None
    if lines:
        target = result["architect"]
        if paused or dry_run or not target or result["blockers"]:
            reason = "paused" if paused else "dry-run" if dry_run else "architect-unavailable"
            log("notify-suppressed", reason=reason, target=target, lines=lines)
        else:
            body = ("[devweft-watchdog] needs the architect:\n- " + "\n- ".join(lines) +
                    "\nPolicy: docs/operations/WORKER-PROCEDURE.md (Recovery). The watchdog will not repeat these.")
            try:
                sent = am_send(target, body[:7000])
                log("notified", target=target, lines=lines, result=sent)
            except AmError as exc:
                for f in result["findings"]:  # retry on the next pass
                    state.get("notified", {}).pop(f["key"], None)
                log("notify-failed", target=target, error=str(exc))
    for f in result["findings"]:
        if f["key"] not in state.get("open_findings", []):
            log("finding", kind=f["kind"], key=f["key"], text=f["text"])

    if state.get("memory_level") != result["memory"]["level"]:
        log("memory-level", **result["memory"])
    state.update({"memory_level": result["memory"]["level"], "last_check": now, "last_error": None,
                  "architect": result["architect"], "architect_status": result["architect_status"],
                  "blockers": result["blockers"], "queue": result["queue"],
                  "open_findings": [f["key"] for f in result["findings"]], "resource": result["memory"]})
    if not dry_run:
        save_json(home() / "state.json", state)
    return {k: v for k, v in result.items() if k not in ("archived_running", "abandoned", "unattributed")} | {
        "actions": actions, "notify_lines": lines, "sent": sent, "paused": bool(paused),
        "archived_running": [s["id"] for s in result["archived_running"]],
        "abandoned": [c["proc"]["pid"] for c in result["abandoned"]],
        "unattributed": [c["proc"]["pid"] for c in result["unattributed"]]}


# ----------------------------------------------------------------------------- loop and control

_stop = False


def _on_term(_sig, _frm):
    global _stop
    _stop = True


def in_managed_terminal() -> bool:
    return os.environ.get("TMUX", "").split(",")[0].endswith("/agentmgr")


def cmd_run(_args) -> int:
    h = ensure_home()
    if not os.environ.get("DEVWEFT_WATCHDOG_FIXTURE") and not in_managed_terminal():
        print("devweft-watchdog: run inside an Agent Manager managed terminal (task list needs a caller)", file=sys.stderr)
        return 2
    lock = open(h / "watchdog.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print("devweft-watchdog: already running", file=sys.stderr)
        return 3
    (h / "watchdog.pid").write_text(str(os.getpid()))
    signal.signal(signal.SIGTERM, _on_term)
    signal.signal(signal.SIGINT, _on_term)
    cfg = load_config()
    log("start", pid=os.getpid(), mode=cfg["mode"], interval_s=cfg["interval_s"])
    print(f"devweft-watchdog pid {os.getpid()} mode {cfg['mode']}; stop with: {sys.argv[0]} stop", flush=True)
    next_check, due, size = 0.0, None, -1
    try:
        while not _stop:
            now = time.time()
            ev = h / "events.jsonl"
            cur = ev.stat().st_size if ev.exists() else 0
            if cur != size:
                size = cur
                due = due or now + cfg["event_grace_s"]
            if now >= next_check or (due and now >= due):
                try:
                    r = check()
                    print(time.strftime("%H:%M:%S"), json.dumps(
                        {k: r.get(k) for k in ("architect", "memory", "queue", "notify_lines", "actions", "error")},
                        default=str), flush=True)
                except Exception as exc:  # keep supervising; the log shows the failure
                    log("check-crash", error=repr(exc))
                cfg = load_config()
                next_check, due = time.time() + cfg["interval_s"], None
            for _ in range(int(cfg["event_poll_s"] * 10)):
                if _stop:
                    break
                time.sleep(0.1)
    finally:
        log("stop", pid=os.getpid())
        try:
            (h / "watchdog.pid").unlink()
        except OSError:
            pass
        fcntl.flock(lock, fcntl.LOCK_UN)
    return 0


def running_pid() -> int | None:
    try:
        pid = int((home() / "watchdog.pid").read_text())
    except (OSError, ValueError):
        return None
    p = read_proc(pid)
    if p and p["state"] != "Z" and any(a.endswith("devweft_watchdog.py") for a in p["argv"]) and "run" in p["argv"]:
        return pid
    return None


def cmd_stop(_args) -> int:
    pid = running_pid()
    if not pid:
        print("not running")
        return 0
    os.kill(pid, signal.SIGTERM)
    for _ in range(150):
        if not running_pid():
            print(f"stopped {pid}")
            return 0
        time.sleep(0.1)
    print(f"{pid} did not stop within 15 s", file=sys.stderr)
    return 1


def cmd_start(_args) -> int:
    if running_pid():
        print(f"already running (pid {running_pid()})")
        return 0
    snap = am_json("snapshot")
    term = next((t for t in snap.get("terminals", []) if t.get("name") == "devweft-watchdog" and t.get("running")), None)
    if not term:
        print("No running managed terminal named devweft-watchdog. Create one, un-nested, first:\n"
              "  MCP: create_terminal {name: devweft-watchdog, nest: false}\n"
              "  or from an ordinary shell: agent-manager terminal create --name devweft-watchdog", file=sys.stderr)
        return 2
    cmd = f"{sys.executable} {os.path.realpath(__file__)} run"
    subprocess.run(["tmux", "-L", "agentmgr", "send-keys", "-t", f"am_{term['id']}", cmd, "Enter"], check=True)
    for _ in range(50):
        if running_pid():
            print(f"started in terminal {term['id']} (pid {running_pid()})")
            return 0
        time.sleep(0.1)
    print("start command typed, but no pid yet; read the terminal", file=sys.stderr)
    return 1


def cmd_pause(args) -> int:
    path = ensure_home() / "paused.json"
    paused = None
    if args.cmd == "pause":
        paused = {"reason": args.reason, "since": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        save_json(path, paused)
    elif path.exists():
        path.unlink()
    log(args.cmd, reason=getattr(args, "reason", None))
    print(json.dumps({"paused": paused}))
    return 0


def cmd_mode(args) -> int:
    ensure_home()
    cfg = load_json(home() / "config.json", {})
    cfg["mode"] = args.mode
    save_json(home() / "config.json", cfg)
    log("mode", mode=args.mode)
    print(args.mode)
    return 0


def cmd_status(_args) -> int:
    state = load_json(home() / "state.json", {})
    cfg = load_config()
    avail = mem_available_gib()
    level = memory_level(avail, cfg)
    last = state.get("last_check")
    print(json.dumps({"running_pid": running_pid(), "mode": cfg["mode"], "paused": load_json(home() / "paused.json", None),
                      "last_check": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(last)) if last else None,
                      "last_error": state.get("last_error"), "architect": state.get("architect"),
                      "architect_status": state.get("architect_status"), "blockers": state.get("blockers"),
                      "queue": state.get("queue"), "open_findings": state.get("open_findings"),
                      "memory": {"available_gib": round(avail, 2), "level": level, "launch_policy": LAUNCH_POLICY[level]},
                      "home": str(home())}, indent=1))
    return 0


def cmd_logs(args) -> int:
    path = home() / "watchdog.log"
    if not path.exists():
        return 0
    print("\n".join(path.read_text().splitlines()[-args.n:]))
    if args.follow:
        with open(path) as f:
            f.seek(0, 2)
            while True:
                line = f.readline()
                if line:
                    print(line, end="", flush=True)
                else:
                    time.sleep(1)
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="devweft_watchdog.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("hook", "run", "start", "stop", "resume", "status"):
        sub.add_parser(name)
    sub.add_parser("check").add_argument("--dry-run", action="store_true")
    sub.add_parser("pause").add_argument("reason")
    sub.add_parser("mode").add_argument("mode", choices=["observe", "active"])
    lg = sub.add_parser("logs")
    lg.add_argument("-n", type=int, default=40)
    lg.add_argument("-f", "--follow", action="store_true")
    args = ap.parse_args(argv)
    if args.cmd == "check":
        print(json.dumps(check(dry_run=args.dry_run), indent=1, default=str))
        return 0
    return {"hook": cmd_hook, "run": cmd_run, "start": cmd_start, "stop": cmd_stop, "pause": cmd_pause,
            "resume": cmd_pause, "mode": cmd_mode, "status": cmd_status, "logs": cmd_logs}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())
