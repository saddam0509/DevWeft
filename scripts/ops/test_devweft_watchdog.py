"""Deterministic tests for devweft_watchdog.py (stdlib unittest; disposable processes only).

Run: python3 -m unittest scripts/ops/test_devweft_watchdog.py -v
"""

import json
import os
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import devweft_watchdog as w  # noqa: E402

SCRIPT = str(Path(__file__).parent / "devweft_watchdog.py")
ROOT = os.path.realpath(os.path.expanduser("~/Projects/DevWeft-worktrees"))


def cfg(**over):
    c = dict(w.DEFAULTS)
    c["roots"] = [ROOT]
    c.update(over)
    return c


def sess(sid, status="working", running=True, archived=False, tool="opencode", name=None, directory=None):
    return {"id": sid, "name": name or sid, "tool": tool, "status": status, "running": running,
            "archived": archived, "directory": directory or f"{ROOT}/x"}


LEASE = {"id": "L1", "title": "LEASE architect", "state": "in_progress", "owner": "arch"}


def task(tid, owner=None, state="in_progress", title=None, blocked=False):
    return {"id": tid, "title": title or f"IMPL {tid}", "state": state, "owner": owner, "blocked": blocked}


def assess(sessions, tasks, state=None, now=1000.0, avail=20.0, stdio=(), **kw):
    state = {} if state is None else state
    r = w.assess({"sessions": sessions}, tasks, state, cfg(), now, avail, list(stdio), **kw)
    return r, state


def kinds(r):
    return sorted(f["kind"] for f in r["findings"])


class Events(unittest.TestCase):
    def test_hook_appends_and_duplicates_are_ignored(self):
        with tempfile.TemporaryDirectory() as d:
            env = {**os.environ, "DEVWEFT_WATCHDOG_HOME": d, "AM_EVENT": "session_state"}
            ev = {"v": 1, "event": "session_state", "ts": "2026-12-10T05:00:00Z",
                  "session": {"id": "w1", "status": "dead", "previous_status": "working"}}
            for _ in range(2):  # the manager and a CLI command may both run the hook
                subprocess.run([sys.executable, SCRIPT, "hook"], input=json.dumps(ev), text=True, env=env, check=True, timeout=10)
            r = subprocess.run([sys.executable, SCRIPT, "hook"], input="not json", text=True, env=env, timeout=10)
            self.assertEqual(r.returncode, 0)  # a hook never fails the manager's event
            os.environ["DEVWEFT_WATCHDOG_HOME"] = d
            try:
                state = {}
                events = w.read_new_events(state)
                self.assertEqual(len(events), 2)
                self.assertEqual(w.ingest_events(state, events), 1)
                self.assertEqual(w.read_new_events(state), [])  # offset remembered
                self.assertEqual(os.stat(Path(d) / "events.jsonl").st_mode & 0o777, 0o600)
            finally:
                del os.environ["DEVWEFT_WATCHDOG_HOME"]

    def test_intentional_stop_either_order(self):
        for order in (("session_kill", "session_state"), ("session_state", "session_kill")):
            state = {}
            evs = [{"id": "w1", "event": "session_start", "seen": 100, "ts": "a"}]
            for i, kind in enumerate(order):
                evs.append({"id": "w1", "event": kind, "status": "dead", "reason": "kill", "seen": 200 + i, "ts": f"b{i}"})
            w.ingest_events(state, evs)
            self.assertTrue(w.intentionally_stopped(state["sessions"]["w1"], 15), order)

    def test_crash_is_not_intentional(self):
        state = {}
        w.ingest_events(state, [{"id": "w1", "event": "session_kill", "reason": "kill", "seen": 90, "ts": "old"},
                                {"id": "w1", "event": "session_start", "seen": 100, "ts": "a"},
                                {"id": "w1", "event": "session_state", "status": "dead", "seen": 120, "ts": "b"}])
        # the old kill is within the pairing window, but it predates the revive, so this is a crash
        self.assertFalse(w.intentionally_stopped(state["sessions"]["w1"], 15))


class Supervision(unittest.TestCase):
    def test_worker_failure_detected_and_kill_excluded(self):
        st = {"sessions": {"w1": {"last_start": 100, "last_fail": 500, "fails": [500], "starts": [100]}}}
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "dead", running=False)], [LEASE, task("T1", "w1")], st)
        self.assertEqual(kinds(r), ["worker-failed"])
        st["sessions"]["w1"]["last_kill"] = 499
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "dead", running=False)], [LEASE, task("T1", "w1")], st)
        self.assertEqual(kinds(r), ["stale-claim"])

    def test_crashed_agent_reported_as_finished_is_a_failure(self):
        # observed on 0.50.0: SIGKILL of the OpenCode agent leaves the pane at a shell, status `finished`
        alive = lambda sid, tool: sid != "w1"
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "finished")], [LEASE, task("T1", "w1")], agent_alive=alive)
        self.assertEqual(kinds(r), ["worker-failed"])
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "finished")], [LEASE, task("T1", "w1")],
                      agent_alive=lambda sid, tool: sid != "arch")
        self.assertEqual(r["blockers"], ["architect-unavailable:arch"])

    def test_agent_alive_reads_the_pane_tree(self):
        procs = {p["pid"]: p for p in (proc(5, 1, ["sh"]), proc(6, 5, ["/home/u/.local/bin/claude", "--resume"]),
                                        proc(7, 1, ["sh"]))}
        alive = w.agent_alive_fn(procs, {"a": 5, "b": 7})
        self.assertEqual((alive("a", "claude"), alive("b", "opencode"), alive("c", "codex")), (True, False, None))

    def test_waiting_and_idle_thresholds(self):
        for status, kind in (("waiting", "worker-waiting"), ("finished", "worker-idle-holding"), ("idle", "worker-idle-holding")):
            r, st = assess([sess("arch", tool="claude"), sess("w1", status)], [LEASE, task("T1", "w1")], now=1000)
            self.assertEqual(kinds(r), [], status)  # below five minutes: nothing
            r, _ = assess([sess("arch", tool="claude"), sess("w1", status)], [LEASE, task("T1", "w1")], st, now=1301)
            self.assertEqual(kinds(r), [kind], status)

    def test_stall_needs_unchanged_screen_and_cpu(self):
        s = [sess("arch", tool="claude"), sess("w1")]
        t = [LEASE, task("T1", "w1")]
        r, st = assess(s, t, now=0, tree_cpu=lambda _: 5, digest=lambda _: "a")
        r, st = assess(s, t, st, now=400, tree_cpu=lambda _: 9, digest=lambda _: "a")  # CPU moved: progress
        self.assertEqual(kinds(r), [])
        r, st = assess(s, t, st, now=650, tree_cpu=lambda _: 9, digest=lambda _: "a")
        self.assertEqual(kinds(r), [])
        r, st = assess(s, t, st, now=701, tree_cpu=lambda _: 9, digest=lambda _: "a")
        self.assertEqual(kinds(r), ["worker-stalled"])
        r, st = assess(s, t, st, now=702, tree_cpu=lambda _: 9, digest=lambda _: "b")  # screen moved
        self.assertEqual(kinds(r), [])

    def test_stale_claim_deadlock_and_review_waiting(self):
        r, _ = assess([sess("arch", tool="claude")], [LEASE, task("T1", "gone")])
        self.assertEqual(kinds(r), ["stale-claim"])
        r, _ = assess([sess("arch", tool="claude")], [LEASE, task("T2", state="pending", blocked=True)])
        self.assertEqual(kinds(r), ["queue-deadlock"])
        idle_arch = [sess("arch", "idle", tool="claude")]
        rv = [LEASE, task("R1", state="pending", title="REVIEW M9")]
        r, st = assess(idle_arch, rv, now=0)
        r, st = assess(idle_arch, rv, st, now=301)
        self.assertEqual(kinds(r), ["review-waiting"])
        r, _ = assess([sess("arch", "working", tool="claude")], rv, st, now=302)
        self.assertEqual(kinds(r), [])

    def test_startup_failures_and_blank_start(self):
        st = {"sessions": {"w1": {"starts": [100, 400], "fails": [150, 450], "last_start": 400, "last_fail": 450}}}
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "dead", running=False)], [LEASE], st, now=500)
        self.assertIn("startup-failures", kinds(r))
        st["sessions"]["w1"]["kills"] = [150]  # the first stop was requested: one unplanned failure only
        r, _ = assess([sess("arch", tool="claude"), sess("w1", "dead", running=False)], [LEASE], st, now=500)
        self.assertNotIn("startup-failures", kinds(r))
        st = {"sessions": {"w2": {"starts": [0], "fails": [], "last_start": 0, "spawned_by": "arch", "working_since_start": False}}}
        r, _ = assess([sess("arch", tool="claude"), sess("w2", "idle")], [LEASE], st, now=301)
        self.assertEqual(kinds(r), ["startup-stall"])

    def test_unrelated_and_archived_sessions_ignored(self):
        st = {"sessions": {"u": {"last_start": 0, "last_fail": 100, "fails": [100], "starts": [0]}}}
        r, _ = assess([sess("arch", tool="claude"), sess("u", "dead", running=False, directory="/tmp/other")], [LEASE], st, now=200)
        self.assertEqual(kinds(r), [])
        r, _ = assess([sess("arch", tool="claude"), sess("u", "dead", running=False, archived=True)], [LEASE], st, now=200)
        self.assertEqual(kinds(r), [])

    def test_archived_running_proposal_protects_holders_and_architect(self):
        r, _ = assess([sess("arch", "idle", tool="claude", archived=True), sess("a", "finished", archived=True),
                       sess("b", "working", archived=True), sess("c", "finished", archived=True),
                       sess("d", "finished", archived=True, directory="/home/other/project")],
                      [LEASE, task("T1", "c")])
        self.assertEqual([s["id"] for s in r["archived_running"]], ["a"])


class Architect(unittest.TestCase):
    def test_lease_owner_is_read_not_assumed(self):
        for owner in ("arch", "codex1"):
            r, _ = assess([sess(owner, tool="codex")], [{**LEASE, "owner": owner}])
            self.assertEqual(r["architect"], owner)
            self.assertEqual(r["blockers"], [])

    def test_missing_or_dead_architect_is_a_blocker(self):
        r, _ = assess([], [])
        self.assertEqual(r["blockers"], ["no-architect-lease-holder"])
        r, _ = assess([sess("arch", "dead", running=False, tool="claude")], [LEASE])
        self.assertEqual(r["blockers"], ["architect-unavailable:arch"])


class Notifications(unittest.TestCase):
    def test_dedupe_and_recovery_cap(self):
        state, c = {}, cfg()

        def f(n):
            return {"findings": [{"key": f"worker-failed:w1:{n}", "kind": "worker-failed", "task": "T1", "text": "x"}]}
        lines, esc = w.plan_notifications(f(1), state, c)
        self.assertEqual((len(lines), esc), (1, []))
        lines, _ = w.plan_notifications(f(1), state, c)
        self.assertEqual(lines, [])  # same episode: silent
        lines, _ = w.plan_notifications(f(2), state, c)
        self.assertTrue(lines[0].startswith("[recovery 2/2]"))
        lines, esc = w.plan_notifications(f(3), state, c)
        self.assertTrue(lines[0].startswith("ESCALATE"))
        self.assertEqual(len(esc), 1)
        w.plan_notifications({"findings": [], "done_tasks": ["T1"]}, state, c)
        self.assertNotIn("T1", state["recoveries"])


class Memory(unittest.TestCase):
    def test_thresholds(self):
        c = cfg()
        self.assertEqual([w.memory_level(x, c) for x in (19, 5.9, 2.9, 1.4)], ["normal", "reduced", "no-launch", "critical"])
        r, _ = assess([sess("arch", tool="claude")], [LEASE], avail=2.0)
        self.assertEqual(r["memory"]["level"], "no-launch")
        self.assertIn("memory", kinds(r))
        self.assertGreater(w.mem_available_gib(), 0)


def proc(pid, ppid, argv, start=0, uid=None):
    return {"pid": pid, "ppid": ppid, "argv": argv, "start": start, "uid": os.getuid() if uid is None else uid, "cpu": 0, "state": "S"}


STDIO = ["/x/opencode", "serve", "--stdio", "--port", "0"]


class Classification(unittest.TestCase):
    def test_verdicts(self):
        me = os.getuid()
        procs = [
            proc(1, 0, ["/sbin/init"]),
            proc(10, 1, ["/x/opencode", "--standalone"]),
            proc(11, 10, STDIO),                          # attached to its agent
            proc(20, 1, STDIO),                           # agent 21 gone -> abandoned
            proc(30, 1, STDIO),                           # agent 31 alive, same session
            proc(31, 1, ["/x/opencode", "--standalone"]),
            proc(40, 1, STDIO),                           # no attribution
            proc(50, 1, ["/x/opencode", "serve", "--service"]),  # shared service: never matched
            proc(60, 1, STDIO, start=9_950 * w.CLK_TCK),  # too young
            proc(70, 1, STDIO, uid=me + 1),               # other user: never matched
            proc(80, 1, STDIO),                           # agent pid reused by another session
            proc(81, 1, ["/x/opencode", "--standalone"]),
        ]
        envs = {20: {"AGENT_MANAGER_SESSION_ID": "s2", "AGENT_MANAGER_AGENT_PID": "21"},
                30: {"AGENT_MANAGER_SESSION_ID": "s3", "AGENT_MANAGER_AGENT_PID": "31"},
                31: {"AGENT_MANAGER_SESSION_ID": "s3"},
                60: {"AGENT_MANAGER_SESSION_ID": "s6", "AGENT_MANAGER_AGENT_PID": "99"},
                80: {"AGENT_MANAGER_SESSION_ID": "s8", "AGENT_MANAGER_AGENT_PID": "81"},
                81: {"AGENT_MANAGER_SESSION_ID": "other"}}
        out = w.classify_stdio({p["pid"]: p for p in procs}, me, 10_000 * w.CLK_TCK, cfg(),
                               env_of=lambda pid: envs.get(pid, {}))
        self.assertEqual({c["proc"]["pid"]: c["verdict"] for c in out}, {
            11: "protected:attached", 20: "abandoned", 30: "protected:agent-alive", 40: "unattributed",
            60: "protected:too-young", 80: "abandoned"})


class Termination(unittest.TestCase):
    def spawn(self, script):
        p = subprocess.Popen(["bash", "-c", script])
        time.sleep(0.3)
        return p, w.read_proc(p.pid)

    def test_identity_and_graceful_term(self):
        p, info = self.spawn("sleep 600")
        try:
            self.assertTrue(w.same_identity(info))
            self.assertFalse(w.same_identity({**info, "start": info["start"] + 1}))
            self.assertEqual(w.terminate({**info, "start": info["start"] + 1}, 1), "identity-changed")
            self.assertIsNone(p.poll())  # PID-reuse guard left it alone
            self.assertEqual(w.terminate(info, 5), "terminated")
        finally:
            if p.poll() is None:
                p.kill()
            p.wait()

    def test_escalates_when_sigterm_ignored(self):
        p, info = self.spawn("trap '' TERM; while :; do sleep 0.1; done")
        try:
            self.assertEqual(w.terminate(info, 1), "killed")
            p.wait(timeout=5)
            self.assertEqual(p.returncode, -signal.SIGKILL)
        finally:
            if p.poll() is None:
                p.kill()

    def test_gone_process(self):
        p, info = self.spawn("exit 0")
        p.wait()
        self.assertIn(w.terminate(info, 1), ("gone", "terminated", "identity-changed"))


class EndToEnd(unittest.TestCase):
    """check() and run() against fixture documents: no Agent Manager calls, nothing real is signalled."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"), "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        now = time.time()
        w.ensure_home()
        w.save_json(w.home() / "state.json", {"sessions": {"w1": {"last_start": 1, "last_fail": now, "fails": [now], "starts": [1]}}})
        snap = {"sessions": [sess("arch", "idle", tool="claude"), sess("w1", "dead", running=False),
                             sess("old", "finished", archived=True)], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps([LEASE, task("T1", "w1")]))

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def sent(self):
        p = self.fx / "sent.jsonl"
        return [json.loads(line) for line in p.read_text().splitlines()] if p.exists() else []

    def quiet(self, *argv):
        with open(os.devnull, "w") as null:
            old, sys.stdout = sys.stdout, null
            try:
                return w.main(list(argv))
            finally:
                sys.stdout = old

    def test_pause_suppresses_then_resume_notifies_once(self):
        self.quiet("pause", "owner pause before M2")
        r = w.check()
        self.assertTrue(r["paused"])
        self.assertEqual(self.sent(), [])
        self.assertIn('"notify-suppressed"', (w.home() / "watchdog.log").read_text())
        self.quiet("resume")
        state = w.load_json(w.home() / "state.json", {})
        state["notified"] = {}
        w.save_json(w.home() / "state.json", state)
        w.check()
        w.check()
        self.assertEqual(len(self.sent()), 1)  # de-duplicated across passes
        self.assertEqual(self.sent()[0]["to"], "arch")
        self.assertIn("worker w1", self.sent()[0]["text"])
        log = (w.home() / "watchdog.log").read_text()
        self.assertIn('"event":"notified"', log)  # recovery logging
        self.assertIn('"kind":"worker-failed"', log)

    def test_observe_vs_active_for_archived_running(self):
        w.check()
        self.assertFalse((self.fx / "killed.jsonl").exists())
        self.assertIn('"archived-running-observed"', (w.home() / "watchdog.log").read_text())
        self.quiet("mode", "active")
        r = w.check()
        self.assertEqual(r["archived_running"], ["old"])
        self.assertEqual(json.loads((self.fx / "killed.jsonl").read_text())["id"], "old")
        self.assertEqual(r["abandoned"], [])  # real processes are invisible to fixture runs

    def test_dry_run_changes_nothing(self):
        r = w.check(dry_run=True)
        self.assertEqual(self.sent(), [])
        self.assertTrue(r["notify_lines"])
        self.assertNotIn("last_check", w.load_json(w.home() / "state.json", {}))

    def wait_pid(self, pid):
        for _ in range(100):
            if w.running_pid() == pid:
                return True
            time.sleep(0.1)
        return False

    def test_single_instance_restart_and_shutdown(self):
        env = {**os.environ}
        a = subprocess.Popen([sys.executable, SCRIPT, "run"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        c = None
        try:
            self.assertTrue(self.wait_pid(a.pid))
            b = subprocess.run([sys.executable, SCRIPT, "run"], env=env, capture_output=True, text=True, timeout=10)
            self.assertEqual(b.returncode, 3)
            self.assertIn("already running", b.stderr)
            stop = subprocess.run([sys.executable, SCRIPT, "stop"], env=env, capture_output=True, text=True, timeout=20)
            self.assertIn("stopped", stop.stdout)
            self.assertEqual(a.wait(timeout=10), 0)
            self.assertIsNone(w.running_pid())
            c = subprocess.Popen([sys.executable, SCRIPT, "run"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            self.assertTrue(self.wait_pid(c.pid))  # restart after a clean stop works
            c.send_signal(signal.SIGTERM)
            self.assertEqual(c.wait(timeout=10), 0)
        finally:
            for p in (a, c):
                if p is not None and p.poll() is None:
                    p.kill()
        log = (w.home() / "watchdog.log").read_text()
        self.assertGreaterEqual(log.count('"event":"start"'), 2)
        self.assertGreaterEqual(log.count('"event":"stop"'), 2)

    def test_run_refuses_outside_managed_terminal(self):
        env = {k: v for k, v in os.environ.items() if k not in ("DEVWEFT_WATCHDOG_FIXTURE", "TMUX")}
        r = subprocess.run([sys.executable, SCRIPT, "run"], env=env, capture_output=True, text=True, timeout=10)
        self.assertEqual(r.returncode, 2)


if __name__ == "__main__":
    unittest.main()
