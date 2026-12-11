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


_LEASE_DEFAULT = object()


def arch_lease(holder="arch", name=None, **over):
    lease = {"epoch": 1, "holder": holder, "holder_name": name or holder, "role": "primary",
             "state": "active", "since": "2026-12-10T00:00:00+0000", "reason": "init",
             "hold_until": None, "acked_epoch": 1, "history": []}
    lease.update(over)
    return lease


def assess(sessions, tasks, state=None, now=1000.0, avail=20.0, stdio=(), lease=_LEASE_DEFAULT, **kw):
    state = {} if state is None else state
    if lease is _LEASE_DEFAULT:
        lease = arch_lease()
    r = w.assess({"sessions": sessions}, tasks, state, cfg(), now, avail, list(stdio), lease=lease, **kw)
    return r, state


def kinds(r):
    return sorted(f["kind"] for f in r["findings"])


class DirectTypeDelivery(unittest.TestCase):
    def test_cursor_needs_direct_type(self):
        self.assertTrue(w.needs_direct_type("cursor"))
        self.assertTrue(w.needs_direct_type("Cursor"))
        self.assertFalse(w.needs_direct_type("codex"))
        self.assertFalse(w.needs_direct_type("claude"))
        self.assertFalse(w.needs_direct_type(None))

    def test_am_deliver_routes_cursor_to_type(self):
        with tempfile.TemporaryDirectory() as d:
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = d
            try:
                w.am_deliver("s1", "hello-codex", tool="codex")
                w.am_deliver("s2", "hello-cursor", tool="cursor")
                rows = [json.loads(line) for line in (Path(d) / "sent.jsonl").read_text().splitlines()]
            finally:
                os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
        self.assertEqual(rows[0]["via"], "send")
        self.assertEqual(rows[1]["via"], "type")
        self.assertEqual(rows[1]["to"], "s2")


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
        # an idle standby architect (roster name) is never a blank start
        r, _ = assess([sess("arch", tool="claude"), sess("w2", "idle", tool="cursor", name="architect-backup-cursor")], [LEASE], st, now=301)
        self.assertNotIn("startup-stall", kinds(r))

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
    def test_lease_holder_comes_from_the_lease_file(self):
        for owner in ("arch", "codex1"):
            r, _ = assess([sess(owner, tool="codex")], [], lease=arch_lease(owner))
            self.assertEqual(r["architect"], owner)
            self.assertEqual(r["blockers"], [])

    def test_missing_or_dead_architect_is_a_blocker(self):
        r, _ = assess([], [], lease=None)
        self.assertEqual(r["blockers"], ["no-lease-file"])
        r, _ = assess([sess("arch", "dead", running=False, tool="claude")], [LEASE])
        self.assertEqual(r["blockers"], ["architect-unavailable:arch"])
        r, _ = assess([sess("arch", tool="claude")], [], lease=arch_lease(state="no-architect"))
        self.assertEqual(r["blockers"], ["no-architect"])

    def test_non_holder_review_claim_is_reported(self):
        # a roster architect who is not the lease holder must not hold a REVIEW claim
        sessions = [sess("arch1", tool="claude", name="architect"), sess("bak1", tool="codex", name="architect-backup")]
        lease = arch_lease("arch1", "architect")
        rv = task("R1", "bak1", title="REVIEW M9")
        r, _ = assess(sessions, [rv], lease=lease)
        self.assertIn("non-holder-review-claim", kinds(r))
        r, _ = assess(sessions, [task("R1", "arch1", title="REVIEW M9")], lease=lease)
        self.assertNotIn("non-holder-review-claim", kinds(r))
        r, _ = assess(sessions, [task("T1", "bak1")], lease=lease)  # worker-style claim: not REVIEW, no finding
        self.assertNotIn("non-holder-review-claim", kinds(r))
        # a session outside the roster (e.g. a drill or worker session) holding a REVIEW claim is reported too
        others = sessions + [sess("drl1", tool="opencode", name="drill-primary")]
        r, _ = assess(others, [task("R2", "drl1", title="REVIEW M6-01")], lease=lease)
        self.assertIn("non-holder-review-claim", kinds(r))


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
        # never read the real repository's git state: handback depends on it
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"), "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        now = time.time()
        w.ensure_home()
        w.save_json(w.home() / "state.json", {"sessions": {"w1": {"last_start": 1, "last_fail": now, "fails": [now], "starts": [1]}}})
        w.save_lease(arch_lease(since=w.iso_ts(now)))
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

    def _failover_fixture(self):
        """arch (errored, quota text) + bak (idle codex) + cur (idle cursor) in the fixture."""
        snap = {"sessions": [sess("arch1", "errored", running=True, tool="claude", name="architect"),
                             sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
                             sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor")],
                "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)\n")
        w.save_lease(arch_lease("arch1", "architect", since=w.iso_ts(time.time() - 1000)))
        state = w.load_json(w.home() / "state.json", {})
        state["lease_class_history"] = {"architect": [[time.time() - 1000, "quota"]]}
        w.save_json(w.home() / "state.json", state)

    def test_sustained_quota_transfer_messages_once(self):
        self._failover_fixture()
        w.check()
        w.check()
        w.check()
        sent = self.sent()
        activations = [m for m in sent if "You are now the DevWeft architect" in m["text"]]
        standbys = [m for m in sent if "Leadership moved" in m["text"]]
        self.assertEqual(len(activations), 1, sent)
        self.assertEqual(len(standbys), 1, sent)
        self.assertEqual(activations[0]["to"], "bak1")
        self.assertEqual(activations[0].get("via", "send"), "send")  # codex uses queued send
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder"]), (2, "bak1"))
        self.assertIn("(epoch 2)", activations[0]["text"])
        self.assertIn("quota", activations[0]["text"])

    def test_cursor_activation_uses_direct_type(self):
        """AM 0.50.0 cannot rest-detect Unified CLI; cursor activations must use type."""
        self._failover_fixture()
        # Codex backup gone (not merely stopped/revivable): fixture alive is None, so a
        # dead+running=False row would still be eligible via revive. Drop it entirely.
        snap = json.loads((self.fx / "snapshot.json").read_text())
        snap["sessions"] = [s for s in snap["sessions"] if s["id"] != "bak1"]
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        state = w.load_json(w.home() / "state.json", {})
        state["lease_class_history"] = {
            "architect": [[time.time() - 1000, "quota"]],
        }
        w.save_json(w.home() / "state.json", state)
        w.check()
        activations = [m for m in self.sent() if "You are now the DevWeft architect" in m["text"]]
        self.assertEqual(len(activations), 1, self.sent())
        self.assertEqual(activations[0]["to"], "cur1")
        self.assertEqual(activations[0].get("via"), "type", activations[0])
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder_name"]), (2, "architect-backup-cursor"))

    def test_handback_after_primary_available(self):
        self._failover_fixture()
        w.check()
        lease = w.load_lease()
        self.assertEqual(lease["holder"], "bak1")
        # primary recovers: working agent, available for 10 minutes
        snap = json.loads((self.fx / "snapshot.json").read_text())
        for s in snap["sessions"]:
            if s["id"] == "arch1":
                s["status"] = "working"
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("working...\n")
        state = w.load_json(w.home() / "state.json", {})
        state["lease_class_history"] = {"architect": [[time.time() - 700, "available"]]}
        w.save_json(w.home() / "state.json", state)
        # ack as the backup holder so handback can proceed
        lease = w.load_lease()
        lease["acked_epoch"] = lease["epoch"]
        w.save_lease(lease)
        w.check()  # -> handback-pending, asks the backup
        w.check()  # backup idle + clean tree + no REVIEW claims -> handback
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder"]), (3, "arch1"))
        w.check()  # repeated pass: no duplicate handback messages
        texts = [m["text"] for m in self.sent()]
        self.assertEqual(sum("You are now the DevWeft architect (epoch 3)" in t for t in texts), 1, texts)
        self.assertEqual(sum("Leadership moved to architect at epoch 3" in t for t in texts), 1, texts)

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


NOW = 1_800_000_000.0  # fixed clock for the lease tests


def roster(entries):
    return {sid: {**e, "id": sid} for sid, e in entries.items()}


def live_entries(**over):
    base = {
        "arch1": {"name": "architect", "tool": "claude", "status": "working", "running": True,
                  "archived": False, "alive": True},
        "bak1": {"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                 "archived": False, "alive": True},
        "cur1": {"name": "architect-backup-cursor", "tool": "cursor", "status": "idle", "running": True,
                 "archived": False, "alive": True},
    }
    base.update(over)
    return base


def classes(**over):
    c = {"arch1": "quota", "bak1": "available", "cur1": "available"}
    c.update(over)
    return c


def hist_since(since, cls="quota", name="architect"):
    return {name: [(since, cls)]}


def plan(lease=None, hist=None, entries=None, cls=None, paused=False, now=NOW, git=None, review=None, cfgd=None):
    return w.plan_lease(lease or arch_lease("arch1", "architect"), roster(entries or live_entries()),
                        cls or classes(), hist or hist_since(now - 200, "quota", "architect"),
                        paused, now, git or {}, review or [], cfgd or cfg())


def kinds_of(actions):
    return [a.get("kind") or a.get("action") for a in actions]


class LeaseClassify(unittest.TestCase):
    C = cfg()

    def test_real_claude_limit_text_is_quota(self):
        s = sess("arch1", "errored", running=True, tool="claude")
        text = "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)"
        self.assertEqual(w.classify(s, text, True, self.C), "quota")

    def test_codex_usage_limit_text_is_quota(self):
        s = sess("bak1", "errored", running=True, tool="codex")
        self.assertEqual(w.classify(s, "You have reached your usage limit. Try again later.", True, self.C), "quota")
        self.assertEqual(w.classify(s, "rate limit exceeded", True, self.C), "quota")

    def test_context_text_is_context(self):
        s = sess("arch1", "idle", running=True, tool="claude")
        for text in ("Error: Prompt is too long: 213456 tokens > 200000 maximum",
                     "This conversation is too long. Compact it first.",
                     "You exceeded the context window"):
            st = "errored" if "window" in text else "idle"
            self.assertEqual(w.classify(sess("arch1", st, running=True, tool="claude"), text, True, self.C),
                             "context", text)

    def test_idle_architect_discussing_limits_is_available(self):
        # an idle architect's own conversation quotes limit phrases; only an errored tail counts
        s = sess("arch1", "idle", running=True, tool="claude")
        text = "\n".join(["Today's stop showed: You've hit your 5-hour limit · resets 3:10pm",
                          "usage limit and rate limit handling, context window notes"] + ["x"] * 3)
        self.assertEqual(w.classify(s, text, True, self.C), "available")
        self.assertEqual(w.classify(sess("a", "errored"), "You've hit your 5-hour limit\n" + "ok\n" * 20,
                                    True, self.C), "errored-sustained-candidate")

    def test_dead_missing_or_agent_gone(self):
        self.assertEqual(w.classify(None, "", None, self.C), "dead")
        self.assertEqual(w.classify(sess("a", running=False), "", True, self.C), "dead")
        self.assertEqual(w.classify(sess("a", archived=True), "", True, self.C), "dead")
        self.assertEqual(w.classify(sess("a", "finished"), "", False, self.C), "dead")

    def test_working_always_available_even_with_limit_text(self):
        s = sess("arch1", "working", tool="claude")
        self.assertEqual(w.classify(s, "You've hit your 5-hour limit", True, self.C), "available")

    def test_idle_without_text_is_available_and_errored_is_candidate(self):
        self.assertEqual(w.classify(sess("a", "idle"), "", True, self.C), "available")
        self.assertEqual(w.classify(sess("a", "errored"), "some unexplained failure", True, self.C),
                         "errored-sustained-candidate")
        self.assertEqual(w.classify(sess("a", "idle", running=False), "", False, self.C), "dead")


class LeaseProbe(unittest.TestCase):
    def backup_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup")
        lease.update({"role": "backup", "epoch": 2, "acked_epoch": 2}, **extra)
        return lease

    def test_quota_primary_is_probed_then_bounded_by_interval_and_count(self):
        bak_hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), hist=bak_hist, cls=classes(arch1="quota", bak1="available"))
        self.assertEqual(kinds_of(a), ["probe-primary"])
        self.assertEqual(a[0]["to_id"], "arch1")
        recent = self.backup_lease(probe={"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 60)})
        self.assertEqual(kinds_of(plan(lease=recent, hist=bak_hist)), ["nothing"])
        spent = self.backup_lease(probe={"epoch": 2, "n": 12, "t": w.iso_ts(NOW - 99999)})
        self.assertEqual(kinds_of(plan(lease=spent, hist=bak_hist)), ["nothing"])

    def test_available_primary_is_not_probed(self):
        bak_hist = {"architect": [(NOW - 100, "available")], "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), hist=bak_hist, cls=classes(arch1="available", bak1="available"))
        self.assertNotIn("probe-primary", kinds_of(a))


class LeaseHolderName(unittest.TestCase):
    def test_failover_uses_roster_name_even_if_lease_stored_the_id(self):
        lease = arch_lease("arch1", "architect")
        lease["holder_name"] = "arch1"  # what the first `lease init` stored
        a = plan(lease=lease, hist=hist_since(NOW - 400, "dead", "architect"), cls=classes(arch1="dead"))
        self.assertEqual(kinds_of(a), ["transfer"])


class LeasePlan(unittest.TestCase):
    def test_brief_quota_below_window_no_failover(self):
        actions = plan(hist=hist_since(NOW - 60))
        self.assertNotIn("transfer", kinds_of(actions))

    def test_paused_and_hold_suppress_failover(self):
        actions = plan(paused=True)
        self.assertNotIn("transfer", kinds_of(actions))
        held = arch_lease("arch1", "architect", hold_until=w.iso_ts(NOW + 600))
        actions = plan(lease=held)
        self.assertNotIn("transfer", kinds_of(actions))
        expired = arch_lease("arch1", "architect", hold_until=w.iso_ts(NOW - 600))
        self.assertIn("transfer", kinds_of(plan(lease=expired)))

    def test_sustained_quota_transfers_to_codex_backup(self):
        actions = plan()
        kinds_ = kinds_of(actions)
        self.assertIn("transfer", kinds_)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to") or tr.get("to_id"), "bak1")
        self.assertEqual(tr.get("to_name") or tr.get("name"), "architect-backup")

    def test_errored_sustained_needs_longer_window(self):
        lease = arch_lease("arch1", "architect")
        cls = classes(arch1="errored-sustained-candidate")
        brief = plan(lease=lease, cls=cls, hist=hist_since(NOW - 200, "errored-sustained-candidate", "architect"))
        self.assertNotIn("transfer", kinds_of(brief))
        long_ = plan(lease=lease, cls=cls, hist=hist_since(NOW - 1000, "errored-sustained-candidate", "architect"))
        self.assertIn("transfer", kinds_of(long_))

    def test_ineligible_backups_are_skipped(self):
        entries = live_entries(bak1={"name": "architect-backup", "tool": "codex", "status": "errored",
                                     "running": True, "archived": False, "alive": True})
        cls = classes(bak1="quota")
        actions = plan(entries=entries, cls=cls)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to_id") or tr.get("to"), "cur1")
        entries2 = live_entries(bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                      "running": True, "archived": False, "alive": False})
        actions = plan(entries=entries2, cls=classes(bak1="dead"))
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to_id") or tr.get("to"), "cur1")

    def test_ack_timeout_tries_next_backup_once(self):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=2, acked_epoch=0,
                           since=w.iso_ts(NOW - 700), reason="quota", history=[
                               {"t": w.iso_ts(NOW - 700), "epoch": 2, "event": "transfer",
                                "from": "arch1", "to": "bak1", "class": "quota", "tried": ["architect-backup"]}])
        actions = plan(lease=lease, cls=classes(bak1="available", arch1="quota"))
        trs = [a for a in actions if (a.get("kind") or a.get("action")) == "transfer"]
        self.assertEqual(len(trs), 1)
        self.assertEqual(trs[0].get("to_id") or trs[0].get("to"), "cur1")

    def test_no_eligible_backup_records_no_architect(self):
        entries = live_entries(
            bak1={"name": "architect-backup", "tool": "codex", "status": "dead", "running": False,
                  "archived": False, "alive": False},
            cur1={"name": "architect-backup-cursor", "tool": "cursor", "status": "dead", "running": False,
                  "archived": False, "alive": False})
        cls = classes(bak1="dead", cur1="dead")
        actions = plan(entries=entries, cls=cls)
        self.assertIn("no-architect", kinds_of(actions))
        self.assertNotIn("transfer", kinds_of(actions))

    def test_none_acking_records_no_architect_and_stops(self):
        lease = arch_lease(holder="cur1", holder_name="architect-backup-cursor", role="backup", epoch=2, acked_epoch=0,
                           since=w.iso_ts(NOW - 700), reason="quota", history=[
                               {"t": w.iso_ts(NOW - 700), "epoch": 2, "event": "transfer", "from": "arch1",
                                "to": "cur1", "class": "quota",
                                "tried": ["architect-backup", "architect-backup-cursor"]}])
        actions = plan(lease=lease, cls=classes(cur1="available", arch1="quota", bak1="available"))
        self.assertIn("no-architect", kinds_of(actions))
        self.assertNotIn("transfer", kinds_of(actions))

    def test_freeze_after_three_transfers_in_two_hours(self):
        hist = [{"t": w.iso_ts(NOW - 6000), "epoch": 2, "event": "transfer"},
                {"t": w.iso_ts(NOW - 5000), "epoch": 3, "event": "transfer"},
                {"t": w.iso_ts(NOW - 4000), "epoch": 4, "event": "transfer"}]
        lease = arch_lease("arch1", "architect", history=hist)
        actions = plan(lease=lease, cls=classes(arch1="quota", bak1="available"))
        self.assertIn("freeze", kinds_of(actions))
        self.assertNotIn("transfer", kinds_of(actions))
        frozen = arch_lease("arch1", "architect", state="frozen", history=hist)
        actions = plan(lease=frozen, cls=classes(arch1="quota"))
        self.assertNotIn("transfer", kinds_of(actions))

    def test_handback_after_primary_available_600s(self):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           acked_epoch=3, history=[])
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "working",
                                      "running": True, "archived": False, "alive": True},
                               bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                     "running": True, "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available")
        actions = plan(lease=lease, entries=entries, cls=cls,
                       hist=hist_since(NOW - 601, "available", "architect"), git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback-pending", kinds_of(actions))
        pend = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                          state="handback-pending", acked_epoch=3, handback_ready=True, history=[])
        actions = plan(lease=pend, entries=entries, cls=cls, hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback", kinds_of(actions))

    def test_handback_waits_during_merge(self):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3, handback_ready=True, history=[])
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                      "running": True, "archived": False, "alive": True},
                               bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                     "running": True, "archived": False, "alive": True})
        actions = plan(lease=lease, entries=entries, cls=classes(arch1="available", bak1="available"),
                       hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": True, "clean": True})
        self.assertNotIn("handback", kinds_of(actions))


class LeaseFileAndCli(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = self.tmp.name
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        w.ensure_home()
        fixture = Path(self.tmp.name) / "fixture"
        fixture.mkdir()
        self.fixture = fixture
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(fixture)
        self._write_fixture_sessions()
        (fixture / "tasks.json").write_text("[]")
        (fixture / "git.json").write_text(json.dumps({"merge_in_progress": False, "clean": True}))
        w.save_json(w.home() / "state.json", {"roster": {
            "arch1": {"name": "architect", "tool": "claude"},
            "bak1": {"name": "architect-backup", "tool": "codex"},
            "cur1": {"name": "architect-backup-cursor", "tool": "cursor"},
        }})

    def _write_fixture_sessions(self, extra=None, replace=None):
        sessions = replace if replace is not None else [
            {"id": "arch1", "name": "architect", "tool": "claude", "status": "idle",
             "running": True, "archived": False},
            {"id": "bak1", "name": "architect-backup", "tool": "codex", "status": "idle",
             "running": True, "archived": False},
            {"id": "cur1", "name": "architect-backup-cursor", "tool": "cursor", "status": "idle",
             "running": True, "archived": False},
        ]
        if extra:
            sessions = list(sessions) + list(extra)
        (self.fixture / "snapshot.json").write_text(json.dumps({"sessions": sessions}))

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def cli(self, *argv, env=None):
        old = dict(os.environ)
        if env is not None:
            os.environ.update(env)
        out, err = [], []
        import io, contextlib
        so, se = io.StringIO(), io.StringIO()
        try:
            with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
                rc = w.main(list(argv))
        finally:
            os.environ.clear()
            os.environ.update(old)
        return rc, so.getvalue(), se.getvalue()

    def test_config_defaults(self):
        c = w.load_config()
        self.assertTrue(c["failover"])
        self.assertEqual(c["architects"], {"primary": "architect",
                                           "backups": ["architect-backup", "architect-backup-cursor"]})
        self.assertEqual(c["backup_tools"], {"architect-backup": "codex", "architect-backup-cursor": "cursor"})
        self.assertEqual(c["failover_confirm_s"], {"dead": 180, "quota": 180, "context": 180,
                                                   "errored-sustained": 900})
        self.assertEqual(c["handback_stable_s"], 600)
        self.assertEqual(c["ack_timeout_s"], 600)
        self.assertEqual(c["max_transfers"], 3)
        self.assertEqual(c["transfer_window_s"], 7200)
        pats = "\n".join(c["limit_patterns"]).lower()
        for needle in ("hit your", "usage limit", "rate limit", "limit reached"):
            self.assertIn(needle, pats)
        ctx = "\n".join(c["context_patterns"]).lower()
        for needle in ("context window", "prompt is too long", "conversation is too long", "context limit"):
            self.assertIn(needle, ctx)

    def test_init_check_ack_and_permissions(self):
        rc, out, err = self.cli("lease", "init", "--session", "arch1")
        self.assertEqual(rc, 0, err)
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder"], lease["state"]), (1, "arch1", "active"))
        self.assertEqual((lease["holder_name"], lease["role"]), ("architect", "primary"))
        self.assertEqual(lease["acked_epoch"], 1)
        self.assertEqual(os.stat(w.lease_path()).st_mode & 0o777, 0o600)
        rc, out, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 0)
        self.assertIn(str(lease["epoch"]), out)
        rc, out, err = self.cli("lease", "check", "--session", "bak1")
        self.assertEqual(rc, 3)
        self.assertIn("arch1", err + out)
        self.cli("lease", "ack", "--session", "bak1")
        self.assertEqual(w.load_lease()["acked_epoch"], 1)  # non-holder ack is refused
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "bak1")
        self.assertEqual(rc, 3, err + _)
        rc, out, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 0, err + out)
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder"], lease["holder_name"]),
                         (2, "bak1", "architect-backup"))
        self.assertEqual(lease["acked_epoch"], 1)
        self.assertIsNotNone(lease["holder"])
        self.assertEqual(lease["history"][-1].get("to"), "bak1")
        self.assertEqual(lease["history"][-1].get("to_name"), "architect-backup")
        rc, _, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 3)
        rc, _, _ = self.cli("lease", "check", "--session", "bak1")
        self.assertEqual(rc, 0)
        # activation delivered to bak1; standby to arch1
        rows = [json.loads(line) for line in (self.fixture / "sent.jsonl").read_text().splitlines()]
        self.assertTrue(any(r["to"] == "bak1" and "epoch 2" in r["text"] for r in rows))
        self.assertTrue(any(r["to"] == "arch1" and "Leadership moved" in r["text"] for r in rows))

    def test_handover_refuses_invalid_target(self):
        self.cli("lease", "init", "--session", "arch1")
        before = w.load_lease()
        rc, _, err = self.cli("lease", "handover", "--to", "not-a-roster", "--session", "arch1")
        self.assertEqual(rc, 2, err)
        self.assertIn("not a roster architect", err)
        self.assertEqual(w.load_lease()["epoch"], before["epoch"])
        self.assertEqual(w.load_lease()["holder"], "arch1")

    def test_handover_refuses_duplicate_live_sessions(self):
        self.cli("lease", "init", "--session", "arch1")
        self._write_fixture_sessions(extra=[
            {"id": "bak2", "name": "architect-backup", "tool": "codex", "status": "idle",
             "running": True, "archived": False},
        ])
        before = w.load_lease()
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 2, err)
        self.assertIn("duplicate live sessions", err)
        self.assertEqual(w.load_lease()["holder"], before["holder"])
        self.assertEqual(w.load_lease()["epoch"], before["epoch"])

    def test_handover_refuses_dirty_or_merging_checkpoint(self):
        self.cli("lease", "init", "--session", "arch1")
        (self.fixture / "git.json").write_text(json.dumps({"merge_in_progress": True, "clean": True}))
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 3, err)
        self.assertIn("merge in progress", err)
        self.assertEqual(w.load_lease()["holder"], "arch1")
        (self.fixture / "git.json").write_text(json.dumps({"merge_in_progress": False, "clean": False}))
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 3, err)
        self.assertIn("dirty", err)
        self.assertEqual(w.load_lease()["holder"], "arch1")

    def test_handover_refuses_open_review_claims(self):
        self.cli("lease", "init", "--session", "arch1")
        (self.fixture / "tasks.json").write_text(json.dumps([
            {"id": "r1", "title": "REVIEW X (architect only)", "state": "in_progress", "owner": "arch1"},
        ]))
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 3, err)
        self.assertIn("REVIEW claims", err)
        self.assertEqual(w.load_lease()["holder"], "arch1")

    def test_handover_unacked_until_new_holder_acks(self):
        self.cli("lease", "init", "--session", "arch1")
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 0, err)
        lease = w.load_lease()
        self.assertEqual(lease["epoch"], 2)
        self.assertEqual(lease["acked_epoch"], 1)
        self.assertEqual(lease["holder"], "bak1")
        # old holder cannot ack the new epoch
        rc, _, err = self.cli("lease", "ack", "--session", "arch1")
        self.assertEqual(rc, 3, err)
        self.assertEqual(w.load_lease()["acked_epoch"], 1)
        rc, _, err = self.cli("lease", "ack", "--session", "bak1")
        self.assertEqual(rc, 0, err)
        self.assertEqual(w.load_lease()["acked_epoch"], 2)

    def test_ack_recovers_no_architect_after_ack_timeout(self):
        w.save_lease(arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=5,
                                acked_epoch=4, state="no-architect", reason="ack-timeout"))
        rc, out, err = self.cli("lease", "ack", "--session", "cur1")
        self.assertEqual(rc, 0, err + out)
        lease = w.load_lease()
        self.assertEqual(lease["acked_epoch"], 5)
        self.assertEqual(lease["state"], "active")
        self.assertEqual(lease["reason"], "ack")

    def test_init_twice_refused_for_non_holder(self):
        self.cli("lease", "init", "--session", "arch1")
        rc, _, err = self.cli("lease", "init", "--session", "bak1")
        self.assertEqual(rc, 3)

    def test_hold_release_and_handback_ready_rules(self):
        self.cli("lease", "init", "--session", "arch1")
        rc, _, err = self.cli("lease", "hold", "--reason", "quota", "--until", w.iso_ts(NOW + 3600),
                              "--session", "bak1")
        self.assertEqual(rc, 3)
        rc, _, err = self.cli("lease", "hold", "--reason", "quota", "--until", "2099-01-01T00:00:00+0000",
                              "--session", "arch1")
        self.assertEqual(rc, 0, err)
        self.assertIsNotNone(w.load_lease()["hold_until"])
        rc, _, _ = self.cli("lease", "release-hold", "--session", "arch1")
        self.assertEqual(rc, 0)
        self.assertIsNone(w.load_lease()["hold_until"])
        rc, _, _ = self.cli("lease", "handback-ready", "--session", "arch1")
        self.assertEqual(rc, 3)  # not handback-pending yet
        # simulate the pending state, then a backup holder may mark ready
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", state="handback-pending"))
        rc, _, _ = self.cli("lease", "handback-ready", "--session", "arch1")
        self.assertEqual(rc, 3)
        rc, _, _ = self.cli("lease", "handback-ready", "--session", "bak1")
        self.assertEqual(rc, 0)
        self.assertTrue(w.load_lease()["handback_ready"])

    def test_reset_freeze_permissions(self):
        w.save_lease(arch_lease(state="frozen"))
        rc, _, _ = self.cli("lease", "reset-freeze", "--session", "bak1")
        self.assertEqual(rc, 3)
        rc, _, _ = self.cli("lease", "reset-freeze")  # no session env: the owner's shell
        self.assertEqual(rc, 0)
        self.assertEqual(w.load_lease()["state"], "active")

    def test_git_guard_matrix(self):
        w.save_lease(arch_lease("arch1", "architect"))
        w.save_json(w.home() / "state.json", {"roster": {"arch1": {"name": "architect"},
                                                        "bak1": {"name": "architect-backup"},
                                                        "work1": {"name": "impl-x"}}})
        cases = [
            (None, 0),          # owner shell: allowed
            ({"AGENT_MANAGER_SESSION_ID": "bak1"}, 1),   # roster architect, not holder: refused
            ({"AGENT_MANAGER_SESSION_ID": "arch1"}, 0),  # holder: allowed
            ({"AGENT_MANAGER_SESSION_ID": "work1"}, 0),  # worker: allowed
        ]
        for env, expect in cases:
            rc, out, err = self.cli("lease", "git-guard", env=env or {})
            if env is None:
                os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
            self.assertEqual(rc, expect, (env, out, err))
            if expect == 1:
                self.assertIn("architect", err + out)
                self.assertIn("1", err + out)

    def test_history_capped_at_50(self):
        lease = arch_lease(history=[{"event": "x", "t": str(i)} for i in range(60)])
        w.save_lease(lease)
        self.assertLessEqual(len(w.load_lease()["history"]), 50)


class LeaseHooks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        subprocess.run(["git", "-C", str(self.repo), "init", "-q"], check=True)
        subprocess.run(["git", "-C", str(self.repo), "config", "user.email", "t@t"], check=True)
        subprocess.run(["git", "-C", str(self.repo), "config", "user.name", "t"], check=True)
        (self.repo / "f.txt").write_text("x\n")
        subprocess.run(["git", "-C", str(self.repo), "add", "f.txt"], check=True)
        subprocess.run(["git", "-C", str(self.repo), "commit", "-qm", "init"], check=True)
        self.home = self.root / "home"
        self.home.mkdir()
        self.old = {k: os.environ.get(k) for k in ("DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.home)
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        w.ensure_home()

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def common_hooks(self):
        r = subprocess.run(["git", "-C", str(self.repo), "rev-parse", "--git-common-dir"],
                           capture_output=True, text=True, check=True)
        p = Path(r.stdout.strip())
        return p if p.is_absolute() else self.repo / p

    def cli(self, *argv):
        import io, contextlib
        so, se = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
            rc = w.main(list(argv))
        return rc, so.getvalue(), se.getvalue()

    def test_install_chains_existing_hook_and_is_idempotent(self):
        hooks = self.common_hooks() / "hooks"
        hooks.mkdir(parents=True, exist_ok=True)
        (hooks / "pre-commit").write_text("#!/bin/sh\necho user-hook\n")
        os.chmod(hooks / "pre-commit", 0o755)
        rc, out, err = self.cli("lease", "install-git-hooks", "--repo", str(self.repo))
        self.assertEqual(rc, 0, err)
        for name in ("pre-commit", "pre-merge-commit", "pre-push"):
            body = (hooks / name).read_text()
            self.assertIn("lease git-guard", body, name)
            self.assertIn("devweft_watchdog.py", body, name)
        self.assertIn("pre-commit.devweft-prev", (hooks / "pre-commit").read_text())  # chained by path
        self.assertIn("user-hook", (hooks / "pre-commit.devweft-prev").read_text())  # original body kept
        first = {n: (hooks / n).read_text() for n in ("pre-commit", "pre-merge-commit", "pre-push")}
        rc, _, err = self.cli("lease", "install-git-hooks", "--repo", str(self.repo))
        self.assertEqual(rc, 0, err)
        second = {n: (hooks / n).read_text() for n in ("pre-commit", "pre-merge-commit", "pre-push")}
        self.assertEqual(first, second)  # idempotent
        rc, _, err = self.cli("lease", "uninstall-git-hooks", "--repo", str(self.repo))
        self.assertEqual(rc, 0, err)
        self.assertIn("user-hook", (hooks / "pre-commit").read_text())
        self.assertNotIn("lease git-guard", (hooks / "pre-commit").read_text())
        self.assertFalse((hooks / "pre-push").exists())


if __name__ == "__main__":
    unittest.main()
