"""Deterministic tests for devweft_watchdog.py (stdlib unittest; disposable processes only).

Run: python3 -m unittest scripts/ops/test_devweft_watchdog.py -v
"""

import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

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

    def test_native_grok_uses_queued_send_not_direct_type(self):
        # Native Grok is rest-detected by Agent Manager: queued `send` delivers and is
        # verified via message-status. The Cursor direct-`type` fallback must NOT be
        # used for it (design: ops-am-grok-status-delivery).
        self.assertFalse(w.needs_direct_type("grok"))
        self.assertFalse(w.needs_direct_type("Grok"))
        with tempfile.TemporaryDirectory() as d:
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = d
            try:
                w.am_deliver("g1", "hello-grok", tool="grok")
                rows = [json.loads(line) for line in (Path(d) / "sent.jsonl").read_text().splitlines()]
            finally:
                os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
        self.assertEqual(rows[0]["via"], "send")
        self.assertEqual(rows[0]["to"], "g1")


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

    def test_agent_alive_recognises_the_native_grok_host(self):
        # The native Grok CLI binary is `agent-host` (`grok` and the legacy
        # `cursor-agent` both symlink to it); a grok pane running it is alive.
        procs = {p["pid"]: p for p in (proc(5, 1, ["sh"]),
                                        proc(6, 5, ["/home/u/.grok/bin/agent-host", "serve"]),
                                        proc(7, 1, ["sh"]),
                                        proc(8, 7, ["/home/u/.local/bin/grok", "chat"]))}
        alive = w.agent_alive_fn(procs, {"g": 5, "h": 7, "i": 7})
        self.assertTrue(alive("g", "grok"))   # agent-host binary
        self.assertTrue(alive("h", "grok"))   # grok binary
        self.assertFalse(alive("i", "codex"))  # unrelated tool in the same tree
        self.assertTrue(alive("g", "cursor"))  # legacy cursor alias still recognised

    def test_worker_holding_two_claims_is_reported_once_per_set(self):
        s = [sess("arch", tool="claude"), sess("w1")]
        r, st = assess(s, [LEASE, task("T1", "w1"), task("T2", "w1")])
        mc = [f for f in r["findings"] if f["kind"] == "multi-claim"]
        self.assertEqual(len(mc), 1)
        self.assertEqual(mc[0]["key"], "multi-claim:w1:T1,T2")
        r, _ = assess(s, [LEASE, task("T1", "w1")])
        self.assertNotIn("multi-claim", kinds(r))

    def test_architect_review_claims_are_not_multi_claim(self):
        s = [sess("arch", tool="claude")]
        r, _ = assess(s, [LEASE, task("R1", "arch", title="REVIEW R1"), task("R2", "arch", title="REVIEW R2")])
        self.assertNotIn("multi-claim", kinds(r))

    def test_wrong_model_alerts_after_settle_for_any_worker(self):
        s = [sess("arch", tool="claude"), sess("w1"), sess("w2"), sess("g", tool="grok")]
        labels = {"w1": "qwen3:4b-instruct-2507-q4_K_M (unavailable) ollama", "w2": "Coding Free Fallback", "g": "x"}
        r, st = assess(s, [LEASE], now=1000, footer=labels.get)
        self.assertNotIn("worker-wrong-model", kinds(r))  # spawn labels get a settle window
        r, st = assess(s, [LEASE], st, now=1000 + w.WRONG_MODEL_SETTLE_S, footer=labels.get)
        wm = [f for f in r["findings"] if f["kind"] == "worker-wrong-model"]
        self.assertEqual([f["session"] for f in wm], ["w1"])  # free route and non-opencode tools pass
        self.assertIn("omniroute/coding-free-fallback", wm[0]["text"])

    def test_wrong_model_ignores_free_fallbacks_and_unknown(self):
        s = [sess("arch", tool="claude"), sess("w1"), sess("w2"), sess("w3")]
        labels = {"w1": "Kilo Auto (Free)", "w2": next(iter(w.DISPATCH_FALLBACK_LABELS)), "w3": None}
        r, st = assess(s, [LEASE], now=0, footer=labels.get)
        r, _ = assess(s, [LEASE], st, now=10_000, footer=labels.get)
        self.assertNotIn("worker-wrong-model", kinds(r))

    def test_provider_wait_suppresses_worker_failed(self):
        s = [sess("arch", tool="claude"), sess("w1", "errored")]
        st = {"provider_wait": {"w1": {"since": 900.0, "last_nudge": 900.0, "nudges": 1}}}
        r, _ = assess(s, [LEASE, task("T1", "w1")], st)
        self.assertNotIn("worker-failed", kinds(r))
        st["provider_wait"]["w1"]["expired"] = True  # after the wait budget, normal recovery
        r, _ = assess(s, [LEASE, task("T1", "w1")], st)
        self.assertIn("worker-failed", kinds(r))

    def test_provider_wait_suppresses_idle_holding(self):
        s = [sess("arch", tool="claude"), sess("w1", "finished")]
        st = {"provider_wait": {"w1": {"since": 0.0, "last_nudge": 0.0, "nudges": 1}}}
        r, st = assess(s, [LEASE, task("T1", "w1")], st, now=0)
        r, _ = assess(s, [LEASE, task("T1", "w1")], st, now=1301)
        self.assertNotIn("worker-idle-holding", kinds(r))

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
        # (R-N21: the grok backup is a default roster member now)
        r, _ = assess([sess("arch", tool="claude"), sess("w2", "idle", tool="grok", name="architect-backup-grok")], [LEASE], st, now=301)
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


class ServiceClassification(unittest.TestCase):
    def test_service_verdicts(self):
        me = os.getuid()
        SVC = ["/x/opencode", "serve", "--service"]
        procs = [
            proc(1, 0, ["/sbin/init"]),
            proc(10, 1, ["/x/opencode", "--standalone"]),   # live agent s3
            proc(50, 1, SVC),                               # agent 51 gone, old -> abandoned-service
            proc(60, 1, SVC),                               # agent 61 alive, same session -> protected
            proc(61, 1, ["/x/opencode", "--standalone"]),
            proc(70, 1, SVC),                               # no attribution -> unattributed-service
            proc(80, 1, SVC, start=9_950 * w.CLK_TCK),      # too young
            proc(90, 1, SVC, uid=me + 1),                   # other user: never matched
            proc(95, 1, SVC),                               # agent 96 reused by another session -> abandoned
            proc(96, 1, ["/x/opencode", "--standalone"]),
            proc(97, 1, SVC),                               # agent 51 gone but sibling stdio of s5 live
            proc(98, 51, STDIO),                            # sibling stdio server carrying s5
            proc(85, 1, SVC),                               # second service of s5, same sibling
        ]
        envs = {50: {"AGENT_MANAGER_SESSION_ID": "s5", "AGENT_MANAGER_AGENT_PID": "51"},
                60: {"AGENT_MANAGER_SESSION_ID": "s6", "AGENT_MANAGER_AGENT_PID": "61"},
                61: {"AGENT_MANAGER_SESSION_ID": "s6"},
                80: {"AGENT_MANAGER_SESSION_ID": "s8", "AGENT_MANAGER_AGENT_PID": "99"},
                95: {"AGENT_MANAGER_SESSION_ID": "s9", "AGENT_MANAGER_AGENT_PID": "96"},
                96: {"AGENT_MANAGER_SESSION_ID": "other"},
                97: {"AGENT_MANAGER_SESSION_ID": "s5", "AGENT_MANAGER_AGENT_PID": "51"},
                98: {"AGENT_MANAGER_SESSION_ID": "s5", "AGENT_MANAGER_AGENT_PID": "51"},
                85: {"AGENT_MANAGER_SESSION_ID": "s5", "AGENT_MANAGER_AGENT_PID": "51"}}
        table = {p["pid"]: p for p in procs}
        out = w.classify_service_servers(table, me, 10_000 * w.CLK_TCK, cfg(),
                                         env_of=lambda pid: envs.get(pid, {}))
        self.assertEqual({c["proc"]["pid"]: c["verdict"] for c in out}, {
            50: "abandoned-service", 60: "protected:agent-alive", 70: "unattributed-service",
            80: "protected:too-young", 95: "abandoned-service", 97: "abandoned-service",
            85: "abandoned-service"})
        # collect: every service of s5 (50, 97, 85) is protected by its live
        # sibling stdio (98, session s5) — a service never protects another.
        orphans = w.collect_service_orphans(table, me, 10_000 * w.CLK_TCK, cfg(),
                                            env_of=lambda pid: envs.get(pid, {}))
        self.assertEqual({c["proc"]["pid"] for c in orphans}, {95})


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
        # R-N21: Cursor left the DEFAULT roster; this pin keeps exercising the
        # legacy Cursor delivery path by opting into that roster explicitly.
        w.save_json(w.home() / "config.json",
                    {"architects": {"primary": "architect",
                                    "backups": ["architect-backup", "architect-backup-cursor"]},
                     "backup_tools": {"architect-backup": "codex",
                                      "architect-backup-cursor": "cursor"}})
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
        # explicit safe-checkpoint acknowledgement bound to epoch and target (the fence)
        lease = w.load_lease()
        self.assertEqual(lease["state"], "handback-pending")
        lease["handback_ready"] = True
        lease["handback_ready_meta"] = {"epoch": lease["epoch"], "to_name": "architect", "to_id": "arch1",
                                        "from_name": "architect-backup", "t": w.iso_ts(time.time())}
        w.save_lease(lease)
        w.check()  # clean tree + no REVIEW claims + explicit ready + fresh target -> handback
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


def plan(lease=None, hist=None, entries=None, cls=None, paused=False, now=NOW, git=None, review=None, cfgd=None, resets=None, resets_by_name=None, evidence_by_name=None):
    return w.plan_lease(lease or arch_lease("arch1", "architect"), roster(entries or live_entries()),
                        cls or classes(), hist or hist_since(now - 200, "quota", "architect"),
                        paused, now, git or {}, review or [], cfgd or cfg(), quota_resets=resets,
                        quota_resets_by_name=resets_by_name, evidence_by_name=evidence_by_name)


def kinds_of(actions):
    return [a.get("kind") or a.get("action") for a in actions]


class LeaseClassify(unittest.TestCase):
    C = cfg()

    def test_real_claude_limit_text_is_quota(self):
        s = sess("arch1", "errored", running=True, tool="claude")
        text = "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)"
        self.assertEqual(w.classify(s, text, True, self.C), "quota")

    def test_codex_usage_limit_text_is_quota(self):
        # R-N21: Codex is quota-exempt by default now; this pin keeps Codex quota
        # detection available when the architect opts it out of the exemption list.
        s = sess("bak1", "errored", running=True, tool="codex")
        c = cfg(quota_exempt=[])
        self.assertEqual(w.classify(s, "You have reached your usage limit. Try again later.", True, c), "quota")
        self.assertEqual(w.classify(s, "rate limit exceeded", True, c), "quota")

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

    def test_hold_suppresses_voluntary_handback_pending(self):
        # ops-watchdog-past-reset-quota-hold: hold fences ordered-recovery handback.
        # Backup Grok holds with active hold; verified primary would otherwise
        # trigger handback-pending.
        entries = live_entries(
            bak_g={"name": "architect-backup-grok", "tool": "grok", "status": "working",
                   "running": True, "archived": False, "alive": True},
            arch1={"name": "architect", "tool": "claude", "status": "idle",
                   "running": True, "archived": False, "alive": True},
        )
        lease = arch_lease("bak_g", "architect-backup-grok", role="backup",
                           epoch=17, acked_epoch=17,
                           hold_until=w.iso_ts(NOW + 86400),
                           state="active")
        cls = classes(bak_g="available", arch1="available")
        # evidence that primary is verified available for handback
        evidence = {"architect": {"reset_ts": NOW - 3600, "verified_ts": NOW - 60,
                                  "last_ts": NOW - 120, "session_id": "arch1"}}
        actions = plan(lease=lease, entries=entries, cls=cls,
                       evidence_by_name=evidence, now=NOW)
        kinds_ = kinds_of(actions)
        self.assertEqual(kinds_, ["nothing"])
        self.assertEqual(actions[0].get("reason"), "hold")
        self.assertNotIn("handback-pending", kinds_)
        self.assertNotIn("handback", kinds_)
        self.assertNotIn("transfer", kinds_)

    def test_past_reset_does_not_overlay_quota(self):
        # ops-watchdog-past-reset-quota-hold D1
        ev = {"architect": {"reset_ts": NOW - 100, "last_ts": NOW - 50, "session_id": "arch1"}}
        self.assertFalse(w._quota_overlay_should_block("architect", ev, NOW))
        ev_future = {"architect": {"reset_ts": NOW + 3600, "last_ts": NOW - 50, "session_id": "arch1"}}
        self.assertTrue(w._quota_overlay_should_block("architect", ev_future, NOW))
        ev_verified = {"architect": {"reset_ts": NOW + 3600, "verified_ts": NOW + 3600,
                                     "last_ts": NOW - 50, "session_id": "arch1"}}
        self.assertFalse(w._quota_overlay_should_block("architect", ev_verified, NOW))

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
        # R-N21 note: the retired Cursor tertiary is no longer in the DEFAULT
        # roster, so this pin opts into the legacy roster explicitly; the
        # skip-ineligible behaviour under test is roster-agnostic.
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        entries = live_entries(bak1={"name": "architect-backup", "tool": "codex", "status": "errored",
                                     "running": True, "archived": False, "alive": True})
        cls = classes(bak1="quota")
        actions = plan(entries=entries, cls=cls, cfgd=legacy)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to_id") or tr.get("to"), "cur1")
        entries2 = live_entries(bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                      "running": True, "archived": False, "alive": False})
        actions = plan(entries=entries2, cls=classes(bak1="dead"), cfgd=legacy)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to_id") or tr.get("to"), "cur1")

    def test_native_grok_tertiary_is_reached_after_codex(self):
        # With the explicit roster cutover (tertiary slot retargeted to the native
        # Grok session), failover from Claude goes Codex first, then the single
        # native Grok tertiary; the recorded tool comes from the session.
        grok_cfg = cfg(architects={"primary": "architect",
                                   "backups": ["architect-backup", "architect-backup-grok"]},
                       backup_tools={"architect-backup": "codex", "architect-backup-grok": "grok"})
        entries = {
            "arch1": {"name": "architect", "tool": "claude", "status": "working", "running": True,
                      "archived": False, "alive": True},
            "bak1": {"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                     "archived": False, "alive": True},
            "gro1": {"name": "architect-backup-grok", "tool": "grok", "status": "idle", "running": True,
                     "archived": False, "alive": True},
        }
        cls = {"arch1": "quota", "bak1": "available", "gro1": "available"}
        actions = plan(entries=entries, cls=cls, cfgd=grok_cfg)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual(tr.get("to_id") or tr.get("to"), "bak1")  # Codex outranks Grok
        # Codex ineligible (quota): the single Grok tertiary is next.
        entries["bak1"] = {**entries["bak1"], "status": "errored"}
        cls["bak1"] = "quota"
        actions = plan(entries=entries, cls=cls, cfgd=grok_cfg)
        tr = next(a for a in actions if (a.get("kind") or a.get("action")) == "transfer")
        self.assertEqual((tr.get("to_id") or tr.get("to"), tr.get("to_name") or tr.get("name")),
                         ("gro1", "architect-backup-grok"))
        self.assertEqual(tr.get("tool"), "grok")

    def test_grok_tertiary_requires_a_single_roster_slot(self):
        # Rollback / fencing: the SAME name mapped twice (duplicate tertiary) or a
        # Grok name outside the configured backups is not a roster member, so the
        # planner never targets it and never treats it as the holder.
        dup_cfg = cfg(architects={"primary": "architect",
                                  "backups": ["architect-backup", "architect-backup-grok",
                                              "architect-backup-grok"]},
                      backup_tools={"architect-backup": "codex", "architect-backup-grok": "grok"})
        self.assertEqual(w._roster_names(dup_cfg).count("architect-backup-grok"), 1)
        # unknown holder name falls back to the whole (deduped) roster for recovery
        self.assertIn("architect-backup-grok", w._candidates_above("no-such-holder", dup_cfg))
        entries = {
            "arch1": {"name": "architect", "tool": "claude", "status": "working", "running": True,
                      "archived": False, "alive": True},
            "bak1": {"name": "architect-backup", "tool": "codex", "status": "errored", "running": True,
                     "archived": False, "alive": True},
            "gro1": {"name": "architect-backup-grok", "tool": "grok", "status": "idle", "running": True,
                     "archived": False, "alive": True},
            # a staged, non-roster Grok session (same tool, different name) is ignored
            "sta1": {"name": "grok-staging", "tool": "grok", "status": "idle", "running": True,
                     "archived": False, "alive": True},
        }
        cls = {"arch1": "quota", "bak1": "quota", "gro1": "available", "sta1": "available"}
        actions = plan(entries=entries, cls=cls, cfgd=dup_cfg)
        targets = {(a.get("to_id") or a.get("to")) for a in actions if a.get("kind") == "transfer"}
        self.assertEqual(targets, {"gro1"})
        # R-N21: the default roster now carries Grok (and Gemini); the retired
        # Cursor name is the one that has left the roster.
        self.assertIn("architect-backup-grok", w._roster_names(cfg()))
        self.assertNotIn("architect-backup-cursor", w._roster_names(cfg()))

    def test_ack_timeout_tries_next_backup_once(self):
        # R-N21: legacy Cursor roster opted in explicitly (see ineligible test).
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=2, acked_epoch=0,
                           since=w.iso_ts(NOW - 700), reason="quota", history=[
                               {"t": w.iso_ts(NOW - 700), "epoch": 2, "event": "transfer",
                                "from": "arch1", "to": "bak1", "class": "quota", "tried": ["architect-backup"]}])
        actions = plan(lease=lease, cls=classes(bak1="available", arch1="quota"), cfgd=legacy)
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
        # the fence: a bare ready flag (or idle backup) is never sufficient; explicit
        # epoch/target-bound acknowledgement is required (spec: no implicit handback).
        # No target was ever persisted for this pending lease, so the first pass also
        # persists the candidate (handback-pending retarget) with readiness cleared.
        pend = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                          state="handback-pending", acked_epoch=3, handback_ready=True, history=[])
        actions = plan(lease=pend, entries=entries, cls=cls, hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(actions))
        self.assertIn("handback-pending", kinds_of(actions))
        pend["handback_target"], pend["handback_target_id"] = actions[0].get("to_name"), actions[0].get("to_id")
        pend["handback_ready"] = False
        actions = plan(lease=pend, entries=entries, cls=cls, hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(actions))
        self.assertIn("handback-request", kinds_of(actions))
        meta = {"epoch": 3, "to_name": "architect", "to_id": "arch1", "from_name": "architect-backup", "t": w.iso_ts(NOW - 60)}
        pend2 = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3, handback_ready=True,
                           handback_ready_meta=meta, history=[])
        actions = plan(lease=pend2, entries=entries, cls=cls, hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback", kinds_of(actions))

    def test_handback_waits_during_merge(self):
        meta = {"epoch": 3, "to_name": "architect", "from_name": "architect-backup", "t": w.iso_ts(NOW - 60)}
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3, handback_ready=True,
                           handback_ready_meta=meta, history=[])
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                      "running": True, "archived": False, "alive": True},
                               bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                     "running": True, "archived": False, "alive": True})
        actions = plan(lease=lease, entries=entries, cls=classes(arch1="available", bak1="available"),
                       hist=hist_since(NOW - 601, "available", "architect"),
                       git={"merge_in_progress": True, "clean": True})
        self.assertNotIn("handback", kinds_of(actions))


class FailoverOrderFour(unittest.TestCase):
    """R-N21: Claude -> Codex -> Grok -> Gemini; cycle back to Claude only when it
    is genuinely available again; a missing Gemini is skipped, never a crash."""

    def cfg4(self, **over):
        c = cfg(architects={"primary": "architect",
                            "backups": ["architect-backup", "architect-backup-grok",
                                        "architect-backup-gemini"]},
                backup_tools={"architect-backup": "codex", "architect-backup-grok": "grok",
                              "architect-backup-gemini": "gemini"})
        c.update(over)
        return c

    def entries4(self):
        return {
            "arch1": {"name": "architect", "tool": "claude", "status": "errored",
                      "running": True, "archived": False, "alive": True},
            "bak1": {"name": "architect-backup", "tool": "codex", "status": "idle",
                     "running": True, "archived": False, "alive": True},
            "gro1": {"name": "architect-backup-grok", "tool": "grok", "status": "idle",
                     "running": True, "archived": False, "alive": True},
            "gem1": {"name": "architect-backup-gemini", "tool": "gemini", "status": "idle",
                     "running": True, "archived": False, "alive": True},
        }

    def hist4(self, primary_cls="quota"):
        return {"architect": [(NOW - 400, primary_cls)],
                "architect-backup": [(NOW - 4000, "available")],
                "architect-backup-grok": [(NOW - 4000, "available")],
                "architect-backup-gemini": [(NOW - 4000, "available")]}

    def test_failover_follows_the_four_architect_roster_order(self):
        cls = {"arch1": "quota", "bak1": "available", "gro1": "available", "gem1": "available"}
        actions = plan(entries=self.entries4(), cls=cls, hist=self.hist4(), cfgd=self.cfg4())
        trs = [a for a in actions if a.get("kind") == "transfer"]
        self.assertEqual(len(trs), 1)
        self.assertEqual((trs[0].get("to_id"), trs[0].get("to_name"), trs[0].get("tool")),
                         ("bak1", "architect-backup", "codex"))

    def test_gemini_is_reached_after_codex_and_grok(self):
        entries = self.entries4()
        entries["bak1"] = {**entries["bak1"], "status": "errored"}
        cls = {"arch1": "quota", "bak1": "errored-sustained-candidate",
               "gro1": "available", "gem1": "available"}
        hist = self.hist4()
        hist["architect-backup"] = [(NOW - 4000, "errored-sustained-candidate")]
        actions = plan(entries=entries, cls=cls, hist=hist, cfgd=self.cfg4())
        tr = next(a for a in actions if a.get("kind") == "transfer")
        self.assertEqual((tr.get("to_id"), tr.get("to_name"), tr.get("tool")),
                         ("gro1", "architect-backup-grok", "grok"))
        # Grok out too: Gemini is the last resort before the cycle-back to Claude.
        entries["gro1"] = {**entries["gro1"], "status": "errored"}
        cls["gro1"] = "errored-sustained-candidate"
        hist["architect-backup-grok"] = [(NOW - 4000, "errored-sustained-candidate")]
        actions = plan(entries=entries, cls=cls, hist=hist, cfgd=self.cfg4())
        tr = next(a for a in actions if a.get("kind") == "transfer")
        self.assertEqual((tr.get("to_id"), tr.get("to_name"), tr.get("tool")),
                         ("gem1", "architect-backup-gemini", "gemini"))

    def test_gemini_missing_is_skipped_not_crash(self):
        # No Gemini session at all (CLI not installed / never spawned): a holder
        # failure flows to no-architect without ever targeting Gemini.
        entries = self.entries4()
        del entries["gem1"]
        entries["bak1"] = {**entries["bak1"], "status": "errored"}
        entries["gro1"] = {**entries["gro1"], "status": "errored"}
        cls = {"arch1": "quota", "bak1": "errored-sustained-candidate",
               "gro1": "errored-sustained-candidate"}
        hist = self.hist4()
        hist["architect-backup"] = [(NOW - 4000, "errored-sustained-candidate")]
        hist["architect-backup-grok"] = [(NOW - 4000, "errored-sustained-candidate")]
        actions = plan(entries=entries, cls=cls, hist=hist, cfgd=self.cfg4())
        self.assertNotIn("transfer", kinds_of(actions))
        self.assertIn("no-architect", kinds_of(actions))
        # PATH-independent: assert the missing-binary skip with an empty PATH,
        # so this passes on hosts where gemini IS installed too.
        with patch.dict(os.environ, {"PATH": tempfile.mkdtemp()}):
            self.assertIsNone(shutil.which("gemini"))
            self.assertFalse(w.gemini_available())
            self.assertEqual(w._backup_spawn_tool("architect-backup-gemini",
                                                  {"architect-backup-gemini": "gemini"}), None)
        # and with a (fake) binary present it would be spawnable
        bindir = Path(tempfile.mkdtemp())
        fake = bindir / "gemini"
        fake.write_text("#!/bin/sh\nexit 0\n")
        fake.chmod(0o755)
        with patch.dict(os.environ, {"PATH": str(bindir)}):
            self.assertTrue(w.gemini_available())
            self.assertEqual(w._backup_spawn_tool("architect-backup-gemini",
                                                  {"architect-backup-gemini": "gemini"}), "gemini")

    def test_gemini_quota_limited_cycles_back_to_claude_when_available(self):
        # Owner instruction: "If that hits limit then move to the claude again."
        # Cycle-back uses the existing quota-reset/probe logic: Claude is not
        # quota-exempt, so it can reach quota; once a bounded probe acks it
        # available again, a quota-limited Gemini holder hands back to Claude.
        lease = arch_lease("gem1", "architect-backup-gemini", role="backup",
                           epoch=5, acked_epoch=5,
                           probe={"architect": {"epoch": 5, "n": 1, "t": w.iso_ts(NOW - 900),
                                                "session_id": "arch1",
                                                "ack_t": w.iso_ts(NOW - 800), "ack_epoch": 5}})
        entries = self.entries4()
        entries["arch1"] = {**entries["arch1"], "status": "working"}
        entries["gem1"] = {**entries["gem1"], "status": "errored"}
        cls = {"arch1": "available", "bak1": "available", "gro1": "available", "gem1": "quota"}
        hist = {"architect": [(NOW - 400, "quota"), (NOW - 700, "available")],
                "architect-backup-gemini": [(NOW - 400, "quota")]}
        actions = plan(lease=lease, entries=entries, cls=cls, hist=hist, cfgd=self.cfg4())
        self.assertIn("transfer", kinds_of(actions))
        tr = next(a for a in actions if a.get("kind") == "transfer")
        self.assertEqual((tr.get("to_id"), tr.get("to_name"), tr.get("tool")),
                         ("arch1", "architect", "claude"))
        # Healthy-Gemini variant: the cycle-back is the ordered handback path —
        # Gemini (healthy holder) + Claude verified available -> handback-pending
        # to Claude (never to Codex/Grok, who sit below Claude in that sweep).
        lease2 = arch_lease("gem1", "architect-backup-gemini", role="backup",
                            epoch=5, acked_epoch=5)
        entries2 = self.entries4()
        entries2["arch1"] = {**entries2["arch1"], "status": "working"}
        cls2 = {"arch1": "available", "bak1": "available", "gro1": "available",
                "gem1": "available"}
        hist2 = {"architect": [(NOW - 700, "available")],
                 "architect-backup-gemini": [(NOW - 4000, "available")]}
        actions2 = plan(lease=lease2, entries=entries2, cls=cls2, hist=hist2,
                        cfgd=self.cfg4())
        self.assertIn("handback-pending", kinds_of(actions2))
        self.assertEqual(actions2[0].get("to_name"), "architect")

    def test_gemini_stays_holder_until_claude_available_again(self):
        # While Claude is still quota-limited there is no handback: the
        # best-available architect (Gemini) stays holder; only a bounded probe runs.
        lease = arch_lease("gem1", "architect-backup-gemini", role="backup",
                           epoch=5, acked_epoch=5)
        entries = self.entries4()
        entries["bak1"] = {**entries["bak1"], "status": "errored"}
        entries["gro1"] = {**entries["gro1"], "status": "errored"}
        cls = {"arch1": "quota", "bak1": "errored-sustained-candidate",
               "gro1": "errored-sustained-candidate", "gem1": "available"}
        hist = self.hist4()
        hist["architect-backup"] = [(NOW - 4000, "errored-sustained-candidate")]
        hist["architect-backup-grok"] = [(NOW - 4000, "errored-sustained-candidate")]
        actions = plan(lease=lease, entries=entries, cls=cls, hist=hist, cfgd=self.cfg4())
        self.assertNotIn("handback", kinds_of(actions))
        self.assertNotIn("handback-pending", kinds_of(actions))
        self.assertNotIn("transfer", kinds_of(actions))


class QuotaExempt(unittest.TestCase):
    """R-N21: Codex and native Grok carry no usage limit (owner, 2026-12-15)."""

    def test_exempt_banners_never_classify_quota(self):
        c = cfg()
        # the roster name is the session's `name` in live roster views; `sess()`
        # defaults it to the session id, which is exactly the name-less case
        # classify must NOT exempt. Use explicit roster-named sessions.
        for tool, sid, name in (("codex", "bak1", "architect-backup"),
                                ("grok", "gro1", "architect-backup-grok")):
            def exempt_sess(status, **kw):
                return {**sess(sid, status, running=True, tool=tool, name=name), **kw}
            for banner in ("You have reached your usage limit. Try again tomorrow.",
                           "You've hit your usage limit. Upgrade to Pro.",
                           "rate limit exceeded", "quota exceeded"):
                self.assertNotEqual(
                    w.classify(exempt_sess("errored"), banner, True, c),
                    "quota", (tool, banner))
            # non-quota failover classes still fire for exempt architects
            self.assertEqual(
                w.classify(exempt_sess("errored"), "context window exceeded", True, c), "context")
            self.assertEqual(w.classify(exempt_sess("errored"),
                                        "some unexplained failure", True, c),
                             "errored-sustained-candidate")
            self.assertEqual(w.classify(exempt_sess("idle"), "", True, c), "available")

    def test_non_exempt_tools_still_classify_quota(self):
        c = cfg()
        self.assertEqual(w.classify(sess("arch1", "errored", running=True, tool="claude"),
                                    "You've hit your 5-hour limit · resets 3:10pm", True, c), "quota")
        self.assertEqual(w.classify(sess("gem1", "errored", running=True, tool="gemini"),
                                    "You have reached your usage limit.", True, c), "quota")

    def test_classification_is_name_keyed_via_config(self):
        # classify keys on the roster NAME, not the tool: exempting an unusual
        # session name works, and a codex-tool session under a non-exempt roster
        # name still classifies quota.
        c = cfg(quota_exempt=["custom-backup"])
        custom = sess("cx1", "errored", running=True, tool="claude")
        named = {**custom, "name": "custom-backup"}
        self.assertNotEqual(w.classify(named, "You have reached your usage limit.", True, c), "quota")
        plain = {**sess("bak1", "errored", running=True, tool="codex"),
                 "name": "architect-backup"}
        self.assertEqual(
            w.classify(plain, "You have reached your usage limit.", True,
                       cfg(quota_exempt=["custom-backup"])), "quota")

    def _stale_state(self):
        return {
            "quota_evidence_by_name": {
                "architect-backup": {"last_ts": 100.0, "reset_ts": 200.0,
                                     "banner_hash": "h1", "first_ts": 90.0,
                                     "session_id": "bak1"},
                "architect-backup-grok": {"last_ts": 100.0, "reset_ts": 300.0,
                                          "banner_hash": "h2", "first_ts": 90.0,
                                          "session_id": "gro1"},
                "architect": {"last_ts": 100.0, "reset_ts": 400.0,
                              "banner_hash": "h3", "first_ts": 90.0,
                              "session_id": "arch1"},
            },
            "quota_evidence": {
                "bak1": {"last_ts": 100.0, "reset_ts": 200.0, "banner_hash": "h1"},
                "gro1": {"last_ts": 100.0, "reset_ts": 300.0, "banner_hash": "h2"},
                "arch1": {"last_ts": 100.0, "reset_ts": 400.0, "banner_hash": "h3"},
            },
            "roster": {
                "bak1": {"name": "architect-backup", "tool": "codex"},
                "gro1": {"name": "architect-backup-grok", "tool": "grok"},
                "arch1": {"name": "architect", "tool": "claude"},
            },
            "lease_class_history": {
                "architect-backup": [[90.0, "quota"]],
                "architect-backup-grok": [[90.0, "quota"]],
                "architect": [[90.0, "quota"]],
            },
        }

    def test_stale_exempt_evidence_is_cleared_on_startup(self):
        state = self._stale_state()
        changed = w._clear_stale_quota_exempt_evidence(state, cfg())
        self.assertTrue(changed)
        by_name = state["quota_evidence_by_name"]
        for name in ("architect-backup", "architect-backup-grok"):
            rec = by_name.get(name) or {}
            self.assertNotIn("reset_ts", rec, name)
            self.assertNotIn("banner_hash", rec, name)
        for sid in ("bak1", "gro1"):
            self.assertNotIn("reset_ts", (state["quota_evidence"] or {}).get(sid, {}), sid)
        # non-exempt Claude evidence is untouched
        self.assertEqual(by_name["architect"]["reset_ts"], 400.0)
        # R-N21 review: stale 'quota' class-history entries for exempt names are
        # cleared too (they otherwise gate recovery via _had_quota_history),
        # while other classes and non-exempt history survive.
        hist = state["lease_class_history"]
        self.assertEqual(hist["architect-backup"], [])
        self.assertEqual(hist["architect-backup-grok"], [])
        self.assertEqual(hist["architect"], [[90.0, "quota"]])
        # idempotent on the second pass
        self.assertFalse(w._clear_stale_quota_exempt_evidence(state, cfg()))
        # and nothing records quota for an exempt member again
        entries = roster({
            "bak1": {"name": "architect-backup", "tool": "codex", "status": "errored",
                     "running": True, "archived": False, "alive": True}})
        w._record_classifications(
            state, entries, {"bak1": "errored-sustained-candidate"}, 500.0,
            {"bak1": "You have reached your usage limit."}, cfg())
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertNotIn("reset_ts", rec)
        self.assertFalse(w._clear_stale_quota_exempt_evidence(state, cfg()))

    def test_exempt_history_clears_only_quota_entries(self):
        state = {
            "lease_class_history": {
                "architect-backup": [[80.0, "available"], [90.0, "quota"],
                                     [95.0, "quota"], [100.0, "available"]],
                "architect-backup-grok": [[90.0, "quota"]],
                "architect": [[90.0, "quota"]],
            },
        }
        self.assertTrue(w._clear_stale_quota_exempt_evidence(state, cfg()))
        hist = state["lease_class_history"]
        self.assertEqual(hist["architect-backup"],
                         [[80.0, "available"], [100.0, "available"]])
        self.assertEqual(hist["architect-backup-grok"], [])
        self.assertEqual(hist["architect"], [[90.0, "quota"]])
        self.assertFalse(w._clear_stale_quota_exempt_evidence(state, cfg()))

    def test_exempt_quota_banner_logs_once_per_hash_without_failover(self):
        # R-N21 review: an exempt member showing a usage-limit banner must not
        # fail over (never classified quota), but the banner is visible in the
        # log exactly once per banner hash so the owner can see it.
        home_tmp = tempfile.TemporaryDirectory()
        self.addCleanup(home_tmp.cleanup)
        old = os.environ.get("DEVWEFT_WATCHDOG_HOME")
        os.environ["DEVWEFT_WATCHDOG_HOME"] = home_tmp.name
        self.addCleanup(lambda: os.environ.pop(
            "DEVWEFT_WATCHDOG_HOME", None) if old is None else os.environ.__setitem__(
                "DEVWEFT_WATCHDOG_HOME", old))
        w.ensure_home()
        exempt = {**sess("bak1", "errored", running=True, tool="codex",
                         name="architect-backup")}
        banner = "You have reached your usage limit. Try again tomorrow."
        # classification first: never quota, so no failover is ever planned
        self.assertNotEqual(w.classify(exempt, banner, True, cfg()), "quota")
        state = {}
        entries = roster({"bak1": exempt})
        # same banner twice: exactly one visible event
        w._record_classifications(state, entries, {"bak1": "errored-sustained-candidate"},
                                  1000.0, {"bak1": banner}, cfg())
        w._record_classifications(state, entries, {"bak1": "errored-sustained-candidate"},
                                  1001.0, {"bak1": banner}, cfg())
        log_text = (Path(home_tmp.name) / "watchdog.log").read_text()
        events = [ln for ln in log_text.splitlines()
                  if "exempt-quota-banner-ignored" in ln]
        self.assertEqual(len(events), 1, log_text)
        self.assertIn("architect-backup", events[0])
        self.assertIn("bak1", events[0])
        hashes = json.loads(events[0])["banner_hash"]
        self.assertEqual(len(hashes), 12)
        # a DIFFERENT banner is a new visible event
        w._record_classifications(state, entries, {"bak1": "errored-sustained-candidate"},
                                  1002.0, {"bak1": "You've hit your usage limit. Upgrade to Pro."},
                                  cfg())
        log_text = (Path(home_tmp.name) / "watchdog.log").read_text()
        events = [ln for ln in log_text.splitlines()
                  if "exempt-quota-banner-ignored" in ln]
        self.assertEqual(len(events), 2, log_text)
        # non-exempt members never emit it (their banners classify quota instead)
        state2 = {}
        claude = {**sess("arch1", "errored", running=True, tool="claude",
                         name="architect")}
        w._record_classifications(state2, roster({"arch1": claude}),
                                  {"arch1": "quota"}, 1003.0,
                                  {"arch1": banner}, cfg())
        log_text = (Path(home_tmp.name) / "watchdog.log").read_text()
        events = [ln for ln in log_text.splitlines()
                  if "exempt-quota-banner-ignored" in ln]
        self.assertEqual(len(events), 2, log_text)


class SpawnTool(unittest.TestCase):
    def test_gemini_spawn_tool_only_when_binary_present(self):
        bindir = Path(tempfile.mkdtemp())
        fake = bindir / "gemini"
        fake.write_text("#!/bin/sh\nexit 0\n")
        fake.chmod(0o755)
        with patch.dict(os.environ, {"PATH": str(bindir)}):
            self.assertIsNotNone(shutil.which("gemini"))
            self.assertTrue(w.gemini_available())
            self.assertEqual(w._backup_spawn_tool("architect-backup-gemini",
                                                {"architect-backup-gemini": "gemini"}), "gemini")
        empty = tempfile.mkdtemp()
        with patch.dict(os.environ, {"PATH": empty}):
            self.assertIsNone(shutil.which("gemini"))
            self.assertEqual(w._backup_spawn_tool("architect-backup-gemini",
                                                {"architect-backup-gemini": "gemini"}), None)
            self.assertFalse(w.gemini_available())

    def test_only_cursor_and_gated_gemini_auto_spawn_codex_grok_never(self):
        # R-N21 review: previous behaviour auto-spawned ONLY Cursor (via
        # _am_spawn_cursor) and logged-and-skipped Grok. Codex was NEVER
        # auto-spawned; the only NEW auto-spawn is Gemini, gated on its binary.
        tools = {"architect-backup-cursor": "cursor", "architect-backup": "codex",
                 "architect-backup-grok": "grok", "architect-backup-gemini": "gemini"}
        self.assertEqual(w._backup_spawn_tool("architect-backup-cursor", tools), "cursor")
        self.assertIsNone(w._backup_spawn_tool("architect-backup", tools))
        self.assertIsNone(w._backup_spawn_tool("architect-backup-grok", tools))
        with patch.dict(os.environ, {"PATH": tempfile.mkdtemp()}):
            self.assertIsNone(w._backup_spawn_tool("architect-backup-gemini", tools))
        bindir = Path(tempfile.mkdtemp())
        fake = bindir / "gemini"
        fake.write_text("#!/bin/sh\nexit 0\n")
        fake.chmod(0o755)
        with patch.dict(os.environ, {"PATH": str(bindir)}):
            self.assertEqual(w._backup_spawn_tool("architect-backup-gemini", tools), "gemini")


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
                                           "backups": ["architect-backup", "architect-backup-grok",
                                                       "architect-backup-gemini"]})
        self.assertEqual(c["backup_tools"], {"architect-backup": "codex",
                                             "architect-backup-grok": "grok",
                                             "architect-backup-gemini": "gemini"})
        self.assertEqual(c["quota_exempt"], ["architect-backup", "architect-backup-grok"])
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
        self.assertEqual(c["probe_interval_s"], 1800)
        self.assertEqual(c["max_probes"], 12)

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

    def test_authoritative_ops_fenced_until_ack_but_check_stays_usable(self):
        # Correction 4: while the new holder's epoch is unacked, authoritative CLI
        # transitions (hold, handover, handback-ready) refuse; `lease check` (read-only)
        # and `lease ack` stay usable so the holder can still establish itself.
        self.cli("lease", "init", "--session", "arch1")
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 0, err)
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder"]), (2, "bak1"))
        self.assertLess(lease["acked_epoch"], lease["epoch"])
        # read-only check: usable before ack (this is how the holder confirms itself)
        rc, out, err = self.cli("lease", "check", "--session", "bak1")
        self.assertEqual(rc, 0, out + err)
        self.assertIn("2", out)
        # authoritative hold before ack: refused, lease untouched
        before = w.load_lease()
        rc, _, err = self.cli("lease", "hold", "--reason", "quota",
                              "--until", w.iso_ts(NOW + 3600), "--session", "bak1")
        self.assertEqual(rc, 3, err)
        self.assertIn("not yet acknowledged", err)
        self.assertEqual(w.load_lease()["hold_until"], before["hold_until"])
        # authoritative handover before ack: refused, epoch/holder untouched
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup-cursor",
                              "--session", "bak1")
        self.assertEqual(rc, 3, err)
        self.assertIn("not yet acknowledged", err)
        cur = w.load_lease()
        self.assertEqual((cur["epoch"], cur["holder"]), (2, "bak1"))
        # handback-ready before ack: refused (also not in pending state here)
        rc, _, err = self.cli("lease", "handback-ready", "--session", "bak1")
        self.assertEqual(rc, 3, err)
        # ack itself succeeds, then authoritative ops work again
        rc, _, err = self.cli("lease", "ack", "--session", "bak1")
        self.assertEqual(rc, 0, err)
        rc, _, err = self.cli("lease", "hold", "--reason", "quota",
                              "--until", w.iso_ts(NOW + 3600), "--session", "bak1")
        self.assertEqual(rc, 0, err)
        self.assertIsNotNone(w.load_lease()["hold_until"])

    def test_handback_ready_refused_before_ack_in_pending_state(self):
        # backup holder unacked; even in handback-pending the readiness signal fences
        self.cli("lease", "init", "--session", "arch1")
        rc, _, err = self.cli("lease", "handover", "--to", "architect-backup", "--session", "arch1")
        self.assertEqual(rc, 0, err)
        lease = w.load_lease()
        lease["state"] = "handback-pending"
        lease["handback_target"] = "architect"
        lease["handback_target_id"] = "arch1"
        w.save_lease(lease)
        rc, _, err = self.cli("lease", "handback-ready", "--session", "bak1")
        self.assertEqual(rc, 3, err)
        self.assertIn("not yet acknowledged", err)
        self.assertFalse(w.load_lease().get("handback_ready"))
        rc, _, err = self.cli("lease", "ack", "--session", "bak1")
        self.assertEqual(rc, 0, err)
        rc, _, err = self.cli("lease", "handback-ready", "--session", "bak1")
        self.assertEqual(rc, 0, err)
        self.assertTrue(w.load_lease()["handback_ready"])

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

    def test_hold_cancels_handback_pending(self):
        # ops-watchdog-past-reset-quota-hold D3: hold clears in-flight handback.
        lease = arch_lease("bak1", "architect-backup", role="backup",
                           state="handback-pending", acked_epoch=1,
                           handback_requested=True, handback_ready=True,
                           handback_target="architect", handback_target_id="arch1",
                           handback_ready_meta={"epoch": 1, "to_name": "architect",
                                                "to_id": "arch1", "from_name": "architect-backup"})
        w.save_lease(lease)
        rc, out, err = self.cli("lease", "hold",
                                "--reason", "owner: Grok leads, Claude weekly limit",
                                "--until", "2099-01-01T00:00:00+0000",
                                "--session", "bak1")
        self.assertEqual(rc, 0, err or out)
        got = w.load_lease()
        self.assertEqual(got["state"], "active")
        self.assertIsNotNone(got["hold_until"])
        self.assertFalse(got.get("handback_ready"))
        self.assertIsNone(got.get("handback_ready_meta"))
        self.assertIsNone(got.get("handback_target"))
        self.assertIsNone(got.get("handback_target_id"))
        self.assertFalse(got.get("handback_requested"))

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


class RecoveryProbeBudget(unittest.TestCase):
    """Bounded quota/session recovery evidence (tasks 1.1)."""

    def backup_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup")
        lease.update({"role": "backup", "epoch": 2, "acked_epoch": 2})
        lease.update(extra)
        return lease

    def bak_hist(self):
        return {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "available")],
                "architect-backup-cursor": [(NOW - 4000, "available")]}

    def test_primary_working_is_verified_immediately(self):
        # a healthy primary (no quota history) working is positive evidence: handback-pending
        # without a stability wait. (Quota-history recovery is covered separately in
        # QuotaRecoveryEvidence and requires post-probe evidence.)
        hist = {"architect": [(NOW - 100, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), hist=hist,
                 cls=classes(arch1="available", bak1="available"))
        self.assertIn("handback-pending", kinds_of(a))

    def test_idle_primary_needs_sustained_clean_window(self):
        # idle alone is not recovery evidence: brief idle stays unverified
        idle_entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                           "running": True, "archived": False, "alive": True})
        brief = {"architect": [(NOW - 100, "available")], "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), entries=idle_entries, hist=brief,
                 cls=classes(arch1="available", bak1="available"))
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))
        self.assertNotIn("handback", kinds_of(a))
        # sustained clean idle (class `available` for the stable window) verifies
        long = {"architect": [(NOW - 700, "available")], "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), entries=idle_entries, hist=long,
                 cls=classes(arch1="available", bak1="available"))
        self.assertIn("handback-pending", kinds_of(a))

    def test_unknown_status_never_verifies(self):
        a = plan(lease=self.backup_lease(), hist=self.bak_hist(),
                 cls=classes(arch1="unknown", bak1="available"))
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_historical_quota_banner_is_not_recovery(self):
        # the banner is gone from class (quota) -> still probing, never handback
        a = plan(lease=self.backup_lease(), hist=self.bak_hist(),
                 cls=classes(arch1="quota", bak1="available"))
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("handback", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_probe_budget_is_bounded_per_target_and_epoch(self):
        # probe.architect spent -> no more probes this epoch (working primary never probes)
        lease = self.backup_lease(probe={"architect": {"epoch": 2, "n": 12, "t": w.iso_ts(NOW - 99999)}})
        a = plan(lease=lease, hist=self.bak_hist(), cls=classes(arch1="quota", bak1="available"))
        self.assertNotIn("probe-primary", kinds_of(a))
        # a fresh epoch resets the budget
        lease = self.backup_lease(epoch=3, acked_epoch=3,
                                  probe={"architect": {"epoch": 2, "n": 12, "t": w.iso_ts(NOW - 99999)}})
        a = plan(lease=lease, hist=self.bak_hist(), cls=classes(arch1="quota", bak1="available"))
        self.assertIn("probe-primary", kinds_of(a))
        # inside the interval no second probe leaks
        lease = self.backup_lease(probe={"architect": {"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 60)}})
        a = plan(lease=lease, hist=self.bak_hist(), cls=classes(arch1="quota", bak1="available"))
        self.assertNotIn("probe-primary", kinds_of(a))

    def test_cursor_probe_uses_target_key(self):
        # holder Codex, Cursor is the recovered target being probed later: probe key names the target
        lease = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=3, acked_epoch=3)
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "errored",
                                      "running": True, "archived": False, "alive": True},
                               bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                     "running": True, "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="quota", cur1="available")
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota")],
                "architect-backup-cursor": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1)
        self.assertEqual(probes[0].get("to_name"), "architect")


class RecoveryOrdered(unittest.TestCase):
    """Ordered candidate selection (tasks 1.1/1.3)."""

    def test_codex_recovers_while_cursor_holds_leadership(self):
        lease = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=3, acked_epoch=3)
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "working", "running": True,
                  "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "available")],
                "architect-backup-cursor": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist,
                 git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback-pending", kinds_of(a))
        pend = [x for x in a if x.get("kind") == "handback-pending"][0]
        self.assertEqual(pend.get("to_name"), "architect-backup")

    def test_highest_priority_wins_claude_before_codex(self):
        lease = arch_lease(state="no-architect", epoch=4, acked_epoch=3)
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "working",
                                      "running": True, "archived": False, "alive": True},
                               bak1={"name": "architect-backup", "tool": "codex", "status": "working",
                                     "running": True, "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 100, "available")], "architect-backup": [(NOW - 100, "available")],
                "architect-backup-cursor": [(NOW - 100, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        self.assertIn("transfer", kinds_of(a))
        tr = [x for x in a if x.get("kind") == "transfer"][0]
        self.assertEqual(tr.get("to_name"), "architect")


class HandbackCheckpointFence(unittest.TestCase):
    """Explicit checkpoint readiness + fresh target validation (tasks 1.2)."""

    def pending(self, **extra):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3)
        lease.update(extra)
        return lease

    def entries(self):
        return live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                  "archived": False, "alive": True})

    def test_no_implicit_handback_when_ready_absent(self):
        # explicit acknowledgement is required: idle backup alone must not hand back.
        # No candidate was ever persisted for this pending lease, so the first planner
        # pass persists the candidate (handback-pending retarget, correction 4); only
        # then is the (deduped) checkpoint request issued against that stored target.
        a = plan(lease=self.pending(), entries=self.entries(),
                 cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))
        self.assertIn("handback-pending", kinds_of(a))
        pend = self.pending()
        hp = [x for x in a if x.get("kind") == "handback-pending"][0]
        pend["handback_target"], pend["handback_target_id"] = hp.get("to_name"), hp.get("to_id")
        a = plan(lease=pend, entries=self.entries(),
                 cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))
        self.assertIn("handback-request", kinds_of(a))

    def test_explicit_ready_allows_handback(self):
        ready_meta = {"epoch": 3, "to_name": "architect", "to_id": "arch1", "from_name": "architect-backup", "t": w.iso_ts(NOW - 120)}
        lease = self.pending(handback_ready=True, handback_ready_meta=ready_meta)
        a = plan(lease=lease, entries=self.entries(), cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback", kinds_of(a))

    def test_changed_target_invalidates_readiness(self):
        # readiness was acknowledged for Codex; the pending target changed -> stale, no handback
        ready_meta = {"epoch": 3, "to_name": "architect-backup", "from_name": "architect-backup-cursor",
                      "t": w.iso_ts(NOW - 120)}
        lease = arch_lease(holder="cur1", holder_name="architect-backup-cursor", role="backup",
                           epoch=3, state="handback-pending", acked_epoch=3,
                           handback_ready=True, handback_ready_meta=ready_meta)
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "working", "running": True,
                  "archived": False, "alive": True})
        a = plan(lease=lease, entries=entries, cls=classes(arch1="available", bak1="available", cur1="available"),
                 hist={"architect": [(NOW - 700, "available")], "architect-backup": [(NOW - 700, "available")]},
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))

    def test_dirty_tree_blocks_handback_revalidation(self):
        ready_meta = {"epoch": 3, "to_name": "architect", "from_name": "architect-backup", "t": w.iso_ts(NOW - 120)}
        lease = self.pending(handback_ready=True, handback_ready_meta=ready_meta)
        a = plan(lease=lease, entries=self.entries(), cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": False})
        self.assertNotIn("handback", kinds_of(a))
        self.assertEqual(kinds_of(a), ["nothing"])

    def test_stale_epoch_invalidates_readiness(self):
        ready_meta = {"epoch": 2, "to_name": "architect", "from_name": "architect-backup", "t": w.iso_ts(NOW - 120)}
        lease = self.pending(epoch=3, handback_ready=True, handback_ready_meta=ready_meta)
        a = plan(lease=lease, entries=self.entries(), cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))

    def test_target_becomes_unavailable_after_checkpoint(self):
        # fresh validation fails at revalidation: preserve lease, invalidate, no handback
        ready_meta = {"epoch": 3, "to_name": "architect", "from_name": "architect-backup", "t": w.iso_ts(NOW - 120)}
        lease = self.pending(handback_ready=True, handback_ready_meta=ready_meta)
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                  "archived": False, "alive": True})
        a = plan(lease=lease, entries=entries, cls=classes(arch1="quota", bak1="available"),
                 hist=hist_since(NOW - 700, "quota", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))


class UndeliveredActivationRecovery(unittest.TestCase):
    """Undelivered activation / ack expiry / all-unavailable recovery (tasks 1.3)."""

    def no_arch_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup", role="backup", epoch=4, acked_epoch=3,
                           state="no-architect", reason="quota")
        lease.update(extra)
        return lease

    def test_all_unavailable_recovers_highest_priority(self):
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                  "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 700, "available")], "architect-backup": [(NOW - 700, "available")]}
        a = plan(lease=self.no_arch_lease(), entries=entries, cls=cls, hist=hist)
        self.assertIn("transfer", kinds_of(a))

    def test_all_unavailable_respects_transfer_limit(self):
        hist_t = [{"t": w.iso_ts(NOW - 1000 * (i + 1)), "epoch": i + 1, "event": "transfer"}
                  for i in range(3)]
        lease = self.no_arch_lease(history=hist_t)
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "working",
                                      "running": True, "archived": False, "alive": True})
        cls = classes(arch1="available")
        a = plan(lease=lease, entries=entries, cls=cls,
                 hist={"architect": [(NOW - 700, "available")]})
        self.assertIn("freeze", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_undelivered_activation_retries_next_target(self):
        # the epoch-2 holder never acked and the stand-by delivery failed: next pass
        # must try the next verified target, not silently stall
        # (R-N21: legacy Cursor roster opted in explicitly; retired from defaults)
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=2,
                           acked_epoch=1, since=w.iso_ts(NOW - 700), reason="quota",
                           activation_failed={"epoch": 2, "to_name": "architect-backup",
                                              "t": w.iso_ts(NOW - 690)},
                           history=[{"t": w.iso_ts(NOW - 700), "epoch": 2, "event": "transfer",
                                     "from": "arch1", "to": "bak1", "class": "quota",
                                     "tried": ["architect-backup"]}])
        a = plan(lease=lease, cls=classes(bak1="available", arch1="quota", cur1="available"),
                 cfgd=legacy)
        self.assertIn("transfer", kinds_of(a))
        tr = [x for x in a if x.get("kind") == "transfer"][0]
        self.assertEqual(tr.get("to_name"), "architect-backup-cursor")

    def test_ack_expiry_still_moves_to_next(self):
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=2,
                           acked_epoch=0, since=w.iso_ts(NOW - 700), reason="quota",
                           history=[{"t": w.iso_ts(NOW - 700), "epoch": 2, "event": "transfer",
                                     "from": "arch1", "to": "bak1", "class": "quota",
                                     "tried": ["architect-backup"]}])
        a = plan(lease=lease, cls=classes(bak1="available", arch1="quota", cur1="available"),
                 cfgd=legacy)
        self.assertIn("transfer", kinds_of(a))


class QuotaRecoveryEvidence(unittest.TestCase):
    """Architecture decision (2026-12-12): quota recovery needs fresh positive evidence after a
    bounded probe (working observation after the probe, or a correlated probe ack) + live session
    identity. Idle/finished alone never clears a quota failure. Healthy standbys with no
    unavailability history keep ordinary idle eligibility."""

    def backup_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup")
        lease.update({"role": "backup", "epoch": 2, "acked_epoch": 2})
        lease.update(extra)
        return lease

    def test_idle_after_probe_does_not_clear_quota(self):
        idle = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                   "running": True, "archived": False, "alive": True})
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 1000, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        lease = self.backup_lease(probe={"architect": {"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 1000)}})
        a = plan(lease=lease, entries=idle, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_working_after_probe_recovers(self):
        lease = self.backup_lease(probe={"architect": {"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 1000)}})
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 900, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertIn("handback-pending", kinds_of(a))

    def test_correlated_probe_ack_recovers(self):
        lease = self.backup_lease(probe={"architect": {"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 1000),
                                                       "ack_t": w.iso_ts(NOW - 900),
                                                       "ack_epoch": 2}})
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 900, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertIn("handback-pending", kinds_of(a))

    def test_working_without_probe_does_not_clear_quota(self):
        # fresh positive evidence must follow a bounded probe; a bare working observation
        # after a quota class, with no probe recorded, is not correlated recovery
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 500, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_healthy_idle_standby_recovers_without_probe(self):
        # no quota history -> ordinary idle eligibility (sustained window)
        idle = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                   "running": True, "archived": False, "alive": True})
        hist = {"architect": [(NOW - 700, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), entries=idle, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertIn("handback-pending", kinds_of(a))

    def test_brief_idle_standby_does_not_recover(self):
        idle = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                   "running": True, "archived": False, "alive": True})
        hist = {"architect": [(NOW - 100, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self.backup_lease(), entries=idle, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertNotIn("handback-pending", kinds_of(a))


class ActivationDeliveryStates(unittest.TestCase):
    """Confirmed terminal failure advances; queued/held waits for the ack deadline."""

    def failed_lease(self, state, **extra):
        # since is 100s ago: inside the 600s ack deadline, so queued/held must wait
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup",
                           epoch=2, acked_epoch=1, since=w.iso_ts(NOW - 100), reason="quota",
                           activation_failed={"epoch": 2, "to_name": "architect-backup",
                                              "delivery": state, "t": w.iso_ts(NOW - 90)},
                           history=[{"t": w.iso_ts(NOW - 100), "epoch": 2, "event": "transfer",
                                     "from": "arch1", "to": "bak1", "class": "quota",
                                     "tried": ["architect-backup"]}])
        lease.update(extra)
        return lease

    def test_terminal_failure_advances_to_next(self):
        # R-N21: legacy Cursor roster opted in explicitly (retired from defaults).
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        a = plan(lease=self.failed_lease("terminal"), cls=classes(bak1="available", arch1="quota", cur1="available"),
                 cfgd=legacy)
        self.assertIn("transfer", kinds_of(a))
        tr = [x for x in a if x.get("kind") == "transfer"][0]
        self.assertEqual(tr.get("to_name"), "architect-backup-cursor")

    def test_queued_activation_waits_for_ack_deadline(self):
        # delivery state not terminal: no immediate advance before the deadline
        a = plan(lease=self.failed_lease("queued"), cls=classes(bak1="available", arch1="quota", cur1="available"))
        self.assertNotIn("transfer", kinds_of(a))

    def test_held_activation_waits_for_ack_deadline(self):
        a = plan(lease=self.failed_lease("held"), cls=classes(bak1="available", arch1="quota", cur1="available"))
        self.assertNotIn("transfer", kinds_of(a))

    def test_legacy_failure_without_delivery_advances(self):
        # pre-decision records (no delivery field) keep the old advance behaviour
        # (R-N21: legacy Cursor roster opted in explicitly, as above)
        legacy = cfg(architects={"primary": "architect",
                                 "backups": ["architect-backup", "architect-backup-cursor"]})
        a = plan(lease=self.failed_lease(None), cls=classes(bak1="available", arch1="quota", cur1="available"),
                 cfgd=legacy)
        # failed_lease stores delivery=None explicitly; drop the key to model the legacy shape
        self.assertIn("transfer", kinds_of(a))


class QuotaResetEpisode(unittest.TestCase):
    """Correction 3: preserve the first parsed reset for a distinct active quota observation."""

    def evidence_state(self, **kw):
        state = {"lease_class_history": {}}
        state.update(kw)
        return state

    def record(self, state, cls_name, pane, now):
        entries = roster(live_entries(arch1={"name": "architect", "tool": "claude", "status": "errored",
                                             "running": True, "archived": False, "alive": True}))
        return w._record_classifications(state, entries, {"arch1": cls_name}, now, {"arch1": pane})

    def test_repeated_relative_banner_preserves_first_reset(self):
        state = self.evidence_state()
        banner = "You've hit your usage limit. Try again in 30m."
        self.record(state, "quota", banner, NOW)
        first = state["quota_evidence"]["arch1"]["reset_ts"]
        self.record(state, "quota", banner, NOW + 600)
        self.record(state, "quota", banner, NOW + 1200)
        self.assertEqual(first, NOW + 1800)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], first)

    def test_clock_banner_does_not_roll_after_crossing(self):
        from datetime import datetime, timezone
        state = self.evidence_state()
        banner = "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)\n"
        self.record(state, "quota", banner, NOW)
        expected = datetime.fromtimestamp(NOW, timezone.utc).replace(
            hour=9, minute=10, second=0, microsecond=0).timestamp()
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], expected)
        past = expected + 60
        self.record(state, "quota", banner, past)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], expected)
        self.assertEqual(w._quota_resets(state), {"arch1": expected})

    def test_invalid_reset_never_overwrites_valid_previous_parse(self):
        state = self.evidence_state()
        banner = "You've hit your usage limit. Try again in 30m."
        self.record(state, "quota", banner, NOW)
        first = state["quota_evidence"]["arch1"]["reset_ts"]
        for invalid in ("You've hit your limit · resets 25:99pm (Asia/Dhaka)\n",
                        "You've hit your limit · resets 3:10 (Nowhere/Special)\n",
                        "You've hit your limit · resets 3:10\n"):
            self.record(state, "quota", invalid, NOW + 60)
            self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], first)

    def test_invalid_first_parse_then_valid_same_episode(self):
        state = self.evidence_state()
        self.record(state, "quota", "You've hit your limit · resets 25:99pm (Asia/Dhaka)\n", NOW)
        self.assertNotIn("reset_ts", state["quota_evidence"]["arch1"])
        self.record(state, "quota", "You've hit your usage limit. Try again in 30m.", NOW + 60)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], NOW + 60 + 1800)

    def test_fresh_quota_episode_after_gap_reanchors(self):
        # fresh episode = quota again after a non-quota observation intervened
        state = self.evidence_state()
        banner = "You've hit your usage limit. Try again in 30m."
        self.record(state, "quota", banner, NOW)
        self.record(state, "available", "working...\n", NOW + 900)
        self.record(state, "quota", banner, NOW + 1810)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], NOW + 1810 + 1800)

    def test_continuous_quota_past_reset_preserves_anchor(self):
        # identical banner still showing after its reset passed is the SAME episode:
        # preserving the (now past) anchor ungates probes without inventing a new window
        state = self.evidence_state()
        banner = "You've hit your usage limit. Try again in 30m."
        self.record(state, "quota", banner, NOW)
        self.record(state, "quota", banner, NOW + 1810)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], NOW + 1800)

    def test_healthy_gap_starts_new_quota_episode(self):
        state = self.evidence_state()
        banner = "You've hit your usage limit. Try again in 30m."
        self.record(state, "quota", banner, NOW)
        self.record(state, "available", "working...\n", NOW + 300)
        self.record(state, "quota", banner, NOW + 600)
        self.assertEqual(state["quota_evidence"]["arch1"]["reset_ts"], NOW + 600 + 1800)


class QuotaResetParsing(unittest.TestCase):
    """Correction: parse quota reset times, track them durably per session ID, gate probes
    until reset where known, and never clear quota via idle/finished alone."""

    @staticmethod
    def _dhaka(day, hour, minute=0):
        return datetime(2026, 12, day, hour, minute, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()

    def test_codex_ordinal_absolute_reset_in_configured_zone(self):
        # task 1.1: `try again at Dec 13th, 2026 3:12 AM` in the configured zone.
        text = ("You've hit your usage limit. Upgrade to Pro, or try again "
                "at Dec 13th, 2026 3:12 AM.")
        got = w.parse_quota_reset(text, self._dhaka(12, 14, 0), "Asia/Dhaka")
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, self._dhaka(13, 3, 12), delta=2)

    def test_codex_ordinal_absolute_reset_without_comma(self):
        text = "You've hit your usage limit. Try again at Dec 13th 2026 3:12 AM\n"
        got = w.parse_quota_reset(text, self._dhaka(12, 14, 0), "Asia/Dhaka")
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, self._dhaka(13, 3, 12), delta=2)

    def test_codex_ordinal_wrapped_banner_parses_identically(self):
        # task 1.1: the wrapped form (split after `try again at`) is identical.
        text = ("You've hit your usage limit. Upgrade to Pro "
                "(https://chatgpt.com/explore/pro), or try again at\n"
                "Dec 13th, 2026 3:12 AM.\n⚠ 5h limit: 26% left · resets at 4:40 PM · /status\n"
                "Ask Codex to do anything")
        got = w.parse_quota_reset(text, self._dhaka(12, 14, 0), "Asia/Dhaka")
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, self._dhaka(13, 3, 12), delta=2)

    def test_ordinal_suffixes_all_parse(self):
        cases = (("Dec 1st, 2026 3:12 AM", 1), ("Dec 2nd, 2026 3:12 AM", 2),
                 ("Dec 3rd, 2026 3:12 AM", 3), ("Dec 4th, 2026 3:12 AM", 4),
                 ("Dec 22nd, 2026 3:12 AM", 22), ("Dec 23rd, 2026 3:12 AM", 23),
                 ("Dec 31st, 2026 3:12 AM", 31))
        for stamp, day in cases:
            text = f"You've hit your usage limit. Try again at {stamp}."
            got = w.parse_quota_reset(text, self._dhaka(12, 14, 0), "Asia/Dhaka")
            self.assertIsNotNone(got, stamp)
            self.assertAlmostEqual(got, self._dhaka(day, 3, 12), delta=2, msg=stamp)

    def test_invalid_resets_return_none(self):
        # task 1.2: out-of-range hour, unknown timezone, missing ampm/minute.
        now = self._dhaka(12, 14, 0)
        for text in (
            "You've hit your usage limit. Try again at Dec 13th, 2026 25:12 AM.",
            "You've hit your usage limit. Try again at Dec 13th, 2026 3:99 AM.",
            "You've hit your usage limit. Try again at Dec 13th, 2026 3 AM.",
            "You've hit your limit · resets Dec 13, 3pm (Nowhere/Special)",
        ):
            # configured zone is valid; an explicit bad zone must never be invented
            self.assertIsNone(w.parse_quota_reset(text, now, "Asia/Dhaka"), text)
        self.assertIsNone(w.parse_quota_reset(
            "You've hit your usage limit. Try again at Dec 13th, 2026 3:12 AM.",
            now, "Nowhere/Special"))

    def test_invalid_first_parse_anchors_nothing_then_valid_same_episode(self):
        # task 1.2 (evidence level): an invalid parse anchors nothing; a later valid
        # parse in the same episode anchors; repeated invalid polls never overwrite.
        state = {"lease_class_history": {}}
        entries = roster(live_entries(arch1={"name": "architect", "tool": "claude",
                                              "status": "errored", "running": True,
                                              "archived": False, "alive": True}))
        bad = "You've hit your limit · resets 25:99pm (Asia/Dhaka)\n"
        w._record_classifications(state, entries, {"arch1": "quota"}, NOW, {"arch1": bad})
        self.assertNotIn("reset_ts", state["quota_evidence"]["arch1"])
        self.assertNotIn("reset_ts", state["quota_evidence_by_name"]["architect"])
        banner = "You've hit your usage limit. Try again in 30m."
        w._record_classifications(state, entries, {"arch1": "quota"}, NOW + 60, {"arch1": banner})
        self.assertEqual(state["quota_evidence_by_name"]["architect"]["reset_ts"], NOW + 60 + 1800)
        w._record_classifications(state, entries, {"arch1": "quota"}, NOW + 120, {"arch1": bad})
        self.assertEqual(state["quota_evidence_by_name"]["architect"]["reset_ts"], NOW + 60 + 1800)

    def test_parse_reset_time_claude_banner(self):
        s = sess("arch1", "errored", running=True, tool="claude")
        text = "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)\n"
        self.assertEqual(w.classify(s, text, True, cfg()), "quota")
        # 3:10pm Asia/Dhaka (UTC+6) == 09:10 UTC; NOW is 2027-01-15 08:00 UTC, so the next
        # 15:10 Dhaka today is 09:10 UTC today (4200s later) - computed from NOW, not wall clock
        from datetime import datetime, timezone
        expected = datetime.fromtimestamp(NOW, timezone.utc).replace(
            hour=9, minute=10, second=0, microsecond=0).timestamp()
        got = w.parse_quota_reset(text, NOW)
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, expected, delta=2)

    def test_parse_reset_time_codex_relative(self):
        s = sess("bak1", "errored", running=True, tool="codex")
        text = "You've hit your usage limit. Upgrade to Pro, or try again in 2h 15m.\n"
        # R-N21: Codex is quota-exempt by default, so classify no longer calls this
        # banner quota; the parser pin is exercised with the exemption opted out.
        self.assertEqual(w.classify(s, text, True, cfg(quota_exempt=[])), "quota")
        got = w.parse_quota_reset(text, NOW)
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, NOW + 2 * 3600 + 15 * 60, delta=2)

    def test_stale_banner_coexists_with_working(self):
        # historical banner in scrollback must not override a working session
        s = sess("arch1", "working", running=True, tool="claude")
        pane = "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)\nworking...\n"
        self.assertEqual(w.classify(s, pane, True, cfg()), "available")

    def test_idle_after_reset_still_not_recovered(self):
        # quota history + idle (even post-reset, no probe evidence) -> no recovery
        idle = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                   "running": True, "archived": False, "alive": True})
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 1000, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        lease = arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2)
        a = plan(lease=lease, entries=idle, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("transfer", kinds_of(a))

    def test_probes_gated_until_reset(self):
        # known future reset: no probe is emitted before it
        lease = arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2)
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "available")]}
        resets = {"arch1": NOW + 3600}
        a = plan(lease=lease, hist=hist, cls=classes(arch1="quota", bak1="available"), resets=resets)
        self.assertNotIn("probe-primary", kinds_of(a))

    def test_genuine_recovery_after_reset_and_probe(self):
        # post-reset working observation after a bounded probe -> recovery
        lease = arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2,
                           probe={"architect": {"epoch": 2, "n": 1, "t": w.iso_ts(NOW - 900)}})
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 800, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, cls=classes(arch1="available", bak1="available"), hist=hist)
        self.assertIn("handback-pending", kinds_of(a))


class HandbackProgression(unittest.TestCase):
    """Correction: pending target change/disappearance must not strand recovery; readiness
    binds target ID + name; requests are deduped."""

    def test_pending_target_disappears_progresses_to_active(self):
        # pending toward Claude, Claude gone -> cancel back to active instead of stranding
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3, handback_target="architect",
                           handback_target_id="arch1")
        entries = live_entries(bak1={"name": "architect-backup", "tool": "codex", "status": "idle",
                                     "running": True, "archived": False, "alive": True})
        del entries["arch1"]
        a = plan(lease=lease, entries=entries, cls=classes(bak1="available"),
                 hist=hist_since(NOW - 4000, "available", "architect-backup"))
        self.assertIn("handback-cancel", kinds_of(a))

    def test_target_change_reissues_deduped_request(self):
        # pending toward Codex; Claude now also verified (higher priority) -> pending retargets
        lease = arch_lease(holder="cur1", holder_name="architect-backup-cursor", role="backup",
                           epoch=3, state="handback-pending", acked_epoch=3,
                           handback_target="architect-backup", handback_target_id="bak1")
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "working",
                                      "running": True, "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 700, "available")], "architect-backup": [(NOW - 700, "available")],
                "architect-backup-cursor": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist,
                 git={"merge_in_progress": False, "clean": True})
        # target moved Codex->Claude: persist the new candidate and reissue a
        # target-bound request rather than handing back implicitly or keying on the old name
        self.assertIn("handback-pending", kinds_of(a))
        self.assertNotIn("handback", kinds_of(a))

    def test_readiness_binds_target_id(self):
        # readiness acked for a different session id must not validate
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3,
                           handback_target="architect", handback_target_id="arch1",
                           handback_ready=True,
                           handback_ready_meta={"epoch": 3, "to_name": "architect", "to_id": "other9",
                                                "from_name": "architect-backup", "t": w.iso_ts(NOW - 60)})
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "working",
                                      "running": True, "archived": False, "alive": True})
        a = plan(lease=lease, entries=entries, cls=classes(arch1="available", bak1="available"),
                 hist=hist_since(NOW - 700, "available", "architect"),
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback", kinds_of(a))


class Correction4PlannerLiveness(unittest.TestCase):
    """Correction 4: no-architect probes and recovered-holder admission, ack-before-handback
    fencing, pending-target retargeting, and authoritative-CLI ack protection."""

    def no_arch_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup", role="backup", epoch=4, acked_epoch=3,
                           state="no-architect", reason="quota")
        lease.update(extra)
        return lease

    # -- defect 1a: no-architect with only quota-stopped members must schedule a probe --
    def test_no_architect_schedules_bounded_probe_for_quota_member(self):
        # everyone quota-stopped; no verified member -> a bounded probe must be scheduled,
        # not a bare nothing (quota recovery requires a probe; planner liveness)
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "errored", "running": True,
                  "archived": False, "alive": True},
            cur1={"name": "architect-backup-cursor", "tool": "cursor", "status": "errored",
                  "running": True, "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="quota", cur1="quota")
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota")],
                "architect-backup-cursor": [(NOW - 4000, "quota")]}
        a = plan(lease=self.no_arch_lease(), entries=entries, cls=cls, hist=hist)
        self.assertEqual(kinds_of(a), ["probe-primary"])
        pr = a[0]
        self.assertEqual(pr.get("to_name"), "architect")
        self.assertEqual(pr.get("to_id"), "arch1")
        self.assertEqual(pr.get("n"), 1)

    def test_no_architect_probe_gated_until_known_reset(self):
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="dead", cur1="dead")
        hist = {"architect": [(NOW - 4000, "quota")]}
        a = plan(lease=self.no_arch_lease(), entries=entries, cls=cls, hist=hist,
                 resets={"arch1": NOW + 3600})
        self.assertEqual(kinds_of(a), ["nothing"])
        self.assertEqual(a[0].get("reason"), "no-architect")

    def test_no_architect_probe_budget_bounds(self):
        # budget spent for this epoch+target: no further probe is scheduled
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="dead", cur1="dead")
        hist = {"architect": [(NOW - 4000, "quota")]}
        lease = self.no_arch_lease(probe={"architect": {"epoch": 4, "n": 12, "t": w.iso_ts(NOW - 10)}})
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        self.assertNotIn("probe-primary", kinds_of(a))

    # -- defect 1b: old holder not permanently excluded; fresh verified recovery readmits it --
    def test_no_architect_readmits_recovered_old_holder(self):
        # only the old holder is verified now (fresh post-reset evidence): it must be
        # readmitted rather than excluded forever; a new epoch follows via transfer
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "working", "running": True,
                  "archived": False, "alive": True},
            cur1={"name": "architect-backup-cursor", "tool": "cursor", "status": "errored",
                  "running": True, "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="available", cur1="quota")
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota"),
                                                                           (NOW - 800, "available")],
                "architect-backup-cursor": [(NOW - 4000, "quota")]}
        lease = self.no_arch_lease(probe={"architect-backup": {"epoch": 4, "n": 1,
                                                               "t": w.iso_ts(NOW - 900)}})
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        self.assertIn("transfer", kinds_of(a))
        tr = [x for x in a if x.get("kind") == "transfer"][0]
        self.assertEqual(tr.get("to_name"), "architect-backup")

    def test_no_architect_failed_activation_target_not_immediately_retried(self):
        # the epoch's failed-activation target stays excluded this epoch: no immediate
        # retry even when it shows `working` again without new evidence postdating failure
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "working", "running": True,
                  "archived": False, "alive": True},
            cur1={"name": "architect-backup-cursor", "tool": "cursor", "status": "errored",
                  "running": True, "archived": False, "alive": True})
        cls = classes(arch1="quota", bak1="available", cur1="quota")
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota"),
                                                                           (NOW - 800, "available")],
                "architect-backup-cursor": [(NOW - 4000, "quota")]}
        lease = self.no_arch_lease(
            activation_failed={"epoch": 4, "to_name": "architect-backup", "delivery": "terminal",
                               "t": w.iso_ts(NOW - 500)},
            probe={"architect-backup": {"epoch": 4, "n": 1, "t": w.iso_ts(NOW - 900)}})
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        self.assertNotIn("transfer", kinds_of(a))
        # liveness still probes others, but never the failed target itself this epoch
        for act in a:
            self.assertNotEqual(act.get("to_name"), "architect-backup")

    # -- defect 2: pending activation ack is processed before voluntary handback --
    def test_pending_ack_precedes_handback_request(self):
        # backup holder has not acked its epoch yet; the primary looks recovered.
        # The planner must fence on the pending ack, not emit handback-request/pending.
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup",
                           epoch=2, acked_epoch=1, state="active", reason="quota",
                           since=w.iso_ts(NOW - 100))
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 700, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist)
        self.assertNotIn("handback-request", kinds_of(a))
        self.assertNotIn("handback-pending", kinds_of(a))
        self.assertNotIn("handback", kinds_of(a))
        self.assertEqual(a[0].get("reason"), "ack-pending")
        expired = plan(lease={**lease, "since": w.iso_ts(NOW - 1200)},
                       entries=entries, cls=cls, hist=hist)
        self.assertEqual(expired[0]["kind"], "transfer")
        self.assertEqual(expired[0]["reason"], "ack-timeout")

    def test_pending_ack_in_handback_pending_state_fences_request(self):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup",
                           epoch=2, acked_epoch=1, state="handback-pending", reason="quota",
                           since=w.iso_ts(NOW - 100), handback_target="architect",
                           handback_target_id="arch1")
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 700, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist,
                 git={"merge_in_progress": False, "clean": True})
        self.assertNotIn("handback-request", kinds_of(a))
        self.assertNotIn("handback", kinds_of(a))
        self.assertEqual(a[0].get("reason"), "ack-pending")

    # -- defect 3: pending retarget persists new candidate and reissues target-bound request --
    def test_pending_retarget_action_carries_new_target(self):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3,
                           handback_target="architect-backup", handback_target_id="other9",
                           handback_ready=True,
                           handback_ready_meta={"epoch": 3, "to_name": "architect-backup",
                                                "to_id": "other9", "from_name": "architect-backup",
                                                "t": w.iso_ts(NOW - 60)})
        entries = live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True})
        cls = classes(arch1="available", bak1="available", cur1="available")
        hist = {"architect": [(NOW - 700, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=entries, cls=cls, hist=hist,
                 git={"merge_in_progress": False, "clean": True})
        self.assertIn("handback-pending", kinds_of(a))
        hp = [x for x in a if x.get("kind") == "handback-pending"][0]
        self.assertEqual(hp.get("to_name"), "architect")
        self.assertEqual(hp.get("to_id"), "arch1")


class LeaseVerifyStrong(unittest.TestCase):
    """_verified_available must itself require fresh positive evidence (not plain available)."""

    def test_verified_available_excludes_quota_history_idle(self):
        idle = live_entries(arch1={"name": "architect", "tool": "claude", "status": "idle",
                                   "running": True, "archived": False, "alive": True})
        rv = roster(idle)
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 1000, "available")]}
        self.assertIsNone(w._verified_available("architect", rv, classes(arch1="available"), hist, NOW, cfg(),
                                                lease=arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2)))

    def test_verified_available_includes_healthy_working(self):
        rv = roster(live_entries())
        hist = {"architect": [(NOW - 100, "available")]}
        got = w._verified_available("architect", rv, classes(arch1="available"), hist, NOW, cfg(),
                                    lease=arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2))
        self.assertIsNotNone(got)


class DeliveryStatusQuery(unittest.TestCase):
    """Correction 3: live message-status answered is receipt, not terminal failure; only
    dropped is proven terminal. Persisted IDs refresh while activation awaits its ack."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name) / "home"
        self.home.mkdir()
        self.old_home = os.environ.get("DEVWEFT_WATCHDOG_HOME")
        self.old_fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.home)
        w.ensure_home()
        self.addCleanup(self._tear_down)

    def _tear_down(self):
        if self.old_home is None:
            os.environ.pop("DEVWEFT_WATCHDOG_HOME", None)
        else:
            os.environ["DEVWEFT_WATCHDOG_HOME"] = self.old_home
        if self.old_fixture is None:
            os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
        else:
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = self.old_fixture
        self.tmp.cleanup()

    def _fixture_with_status(self, doc):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        (Path(d.name) / "message-status.json").write_text(json.dumps(doc))
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = d.name
        return d.name

    def test_message_status_terminal_states(self):
        self.assertTrue(w._delivery_terminal("dropped"))
        self.assertFalse(w._delivery_terminal("answered"))
        self.assertFalse(w._delivery_terminal("queued"))
        self.assertFalse(w._delivery_terminal("held"))
        self.assertFalse(w._delivery_terminal("delivered"))

    def _activation_state(self, delivery="queued", acked_epoch=1, since=None, **extra):
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup",
                           epoch=2, acked_epoch=acked_epoch,
                           since=w.iso_ts(NOW - 100 if since is None else since),
                           activation_failed={"epoch": 2, "to_name": "architect-backup",
                                              "delivery": delivery, "t": w.iso_ts(NOW - 90)},
                           history=[{"t": w.iso_ts(NOW - 100), "epoch": 2, "event": "transfer",
                                     "from": "arch1", "to": "bak1", "class": "quota",
                                     "tried": ["architect-backup"]}])
        lease.update(extra)
        key = "2:activate:architect-backup"
        state = {"sent_lease_messages": {key: w.iso_ts(NOW - 90)},
                 "lease_message_ids": {key: 288},
                 "lease_message_delivery": {key: "queued"}}
        saved_before = w.load_lease
        w.save_lease(lease)
        self.addCleanup(setattr, w, "load_lease", saved_before)
        return lease, state

    def _reconcile(self, lease, state, now=NOW, fixture=None):
        return w._reconcile_activation_delivery(lease, state, now, fixture=fixture)

    def test_persisted_queued_to_dropped_records_terminal_without_resending(self):
        lease, state = self._activation_state()
        d = self._fixture_with_status({"288": "dropped"})
        done = []
        accepted, dstate = w._send_lease_message(state, "2:activate:architect-backup", "bak1",
                                                 "activation", done, False, tool="codex")
        self.assertFalse(accepted)
        self.assertEqual(dstate, "dropped")
        self.assertTrue(w._delivery_terminal(dstate))
        self.assertEqual(done, [])  # dedupe hit never resends
        lease = self._reconcile(lease, state, fixture=d)
        self.assertEqual(lease["activation_failed"]["delivery"], "terminal")
        self.assertEqual(lease["activation_failed"]["reason"], "activation-undelivered")
        self.assertEqual(state["lease_message_delivery"]["2:activate:architect-backup"], "dropped")

    def test_persisted_queued_to_answered_is_receipt_not_failure(self):
        lease, state = self._activation_state()
        d = self._fixture_with_status({"288": {"state": "answered",
                                               "delivered_at": "2026-12-12T00:00:00Z"}})
        done = []
        accepted, dstate = w._send_lease_message(state, "2:activate:architect-backup", "bak1",
                                                 "activation", done, False, tool="codex")
        self.assertFalse(accepted)
        self.assertEqual(dstate, "answered")
        self.assertFalse(w._delivery_terminal(dstate))
        before = dict(w.load_lease())
        lease = self._reconcile(lease, state, fixture=d)
        self.assertEqual(lease["activation_failed"]["delivery"], "queued")
        self.assertEqual(w.load_lease()["activation_failed"], before["activation_failed"])
        self.assertEqual(state["lease_message_delivery"]["2:activate:architect-backup"], "answered")

    def _restart_reloads(self, lease, state):
        w.save_json(w.home() / "state.json", state)
        return w.load_lease(), w.load_json(w.home() / "state.json", {})

    def test_reconcile_after_restart_queued_to_dropped(self):
        # Simulate restart: reload persisted state/lease from disk, then reconcile.
        lease, state = self._activation_state()
        lease, state = self._restart_reloads(lease, state)
        d = self._fixture_with_status({"288": "dropped"})
        lease = self._reconcile(lease, state, fixture=d)
        self.assertEqual(lease["activation_failed"]["delivery"], "terminal")
        self.assertEqual(lease["activation_failed"]["reason"], "activation-undelivered")

    def test_reconcile_after_restart_queued_to_answered_waits_for_ack(self):
        lease, state = self._activation_state()
        lease, state = self._restart_reloads(lease, state)
        d = self._fixture_with_status({"288": {"state": "answered",
                                               "delivered_at": "2026-12-12T00:00:00Z"}})
        lease = self._reconcile(lease, state, fixture=d)
        self.assertEqual(lease["activation_failed"]["delivery"], "queued")
        a = plan(lease=lease, cls=classes(bak1="available", arch1="quota", cur1="available"))
        self.assertNotIn("transfer", kinds_of(a))

    def test_reconcile_skips_acked_and_foreign_epochs(self):
        # already-acked epoch: receipt is irrelevant, bookkeeping unchanged
        lease, state = self._activation_state(delivery="queued", acked_epoch=2)
        d = self._fixture_with_status({"288": "dropped"})
        out = self._reconcile(lease, state, fixture=d)
        self.assertEqual(out["activation_failed"]["delivery"], "queued")
        # foreign epoch record: not this epoch's activation, unchanged
        lease2, state2 = self._activation_state(
            delivery="queued",
            activation_failed={"epoch": 9, "to_name": "architect-backup",
                               "delivery": "queued", "t": w.iso_ts(NOW - 90)})
        out2 = self._reconcile(lease2, state2, fixture=d)
        self.assertEqual(out2["activation_failed"]["epoch"], 9)
        self.assertEqual(out2["activation_failed"]["delivery"], "queued")


class Correction4EndToEnd(unittest.TestCase):
    """Correction 4 writer-level tests through check(): no-architect probe scheduling,
    pending-target retarget persistence + readiness clearing, and ack fencing."""

    def setUp(self):
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"),
                    "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        w.ensure_home()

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

    def cli(self, *argv):
        import io, contextlib
        old = dict(os.environ)
        so, se = io.StringIO(), io.StringIO()
        try:
            with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
                rc = w.main(list(argv))
        finally:
            os.environ.clear()
            os.environ.update(old)
        return rc, so.getvalue(), se.getvalue()

    def _fixture_all_quota(self):
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "errored", running=True, tool="codex", name="architect-backup"),
            sess("cur1", "errored", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        for sid in ("arch1", "bak1", "cur1"):
            (self.fx / f"pane-{sid}.txt").write_text(
                "You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))

    def test_no_architect_check_schedules_probe(self):
        # every member quota-stopped, lease no-architect: check() must schedule a
        # bounded probe message to the primary instead of stranding on nothing.
        # The seeded reset (now+1800) is in the past relative to check's real clock:
        # state quota_evidence is seeded with a reset that has already elapsed, so the
        # post-reset gate opens and the probe fires (pre-reset would correctly wait).
        # R-N21: Codex is quota-exempt by default now; this all-quota pin opts the
        # exemption out and keeps the legacy Cursor roster the fixture names.
        w.save_json(w.home() / "config.json",
                    {"quota_exempt": [],
                     "architects": {"primary": "architect",
                                    "backups": ["architect-backup", "architect-backup-cursor"]}})
        self._fixture_all_quota()
        now = time.time()
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", epoch=4,
                                acked_epoch=3, state="no-architect", reason="quota",
                                since=w.iso_ts(now - 100)))
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {n: [[now - 4000, "quota"]]
                                             for n in ("architect", "architect-backup",
                                                       "architect-backup-cursor")},
                     "quota_evidence": {"arch1": {"last_ts": now - 4000, "reset_ts": now - 100}}})
        w.check()
        w.check()
        probes = [m for m in self.sent() if "Availability probe" in m["text"]]
        self.assertEqual(len(probes), 1, self.sent())
        self.assertEqual(probes[0]["to"], "arch1")
        lease = w.load_lease()
        self.assertEqual(lease["state"], "no-architect")
        self.assertEqual((lease.get("probe") or {}).get("architect", {}).get("n"), 1)

    def test_pending_retarget_writer_persists_new_candidate_and_clears_readiness(self):
        # pending toward Codex (ready acked for it); Claude now verified above it.
        # The writer must persist Claude as the candidate, clear readiness, and reissue
        # a request keyed on the NEW target.
        snap = {"sessions": [
            sess("arch1", "working", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        now = time.time()
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", epoch=3,
                                acked_epoch=3, state="handback-pending",
                                handback_target="architect-backup", handback_target_id="bak1",
                                handback_ready=True,
                                handback_ready_meta={"epoch": 3, "to_name": "architect-backup",
                                                     "to_id": "bak1", "from_name": "architect-backup",
                                                     "t": w.iso_ts(now - 60)},
                                since=w.iso_ts(now - 100)))
        state = {"lease_class_history": {
            "architect": [[now - 700, "available"]],
            "architect-backup": [[now - 4000, "available"]],
        }}
        w.save_json(w.home() / "state.json", state)
        w.check()
        lease = w.load_lease()
        self.assertEqual(lease["state"], "handback-pending")
        self.assertEqual(lease["handback_target"], "architect")
        self.assertEqual(lease["handback_target_id"], "arch1")
        self.assertFalse(lease.get("handback_ready"))
        self.assertIsNone(lease.get("handback_ready_meta"))
        sent = self.sent()
        state = w.load_json(w.home() / "state.json", {})
        keys = [k for k in (state.get("sent_lease_messages") or {}) if "handback-request" in k]
        self.assertTrue(any(k.endswith(":architect") for k in keys), state.get("sent_lease_messages"))
        self.assertFalse(any(k.endswith(":architect-backup") for k in keys),
                         state.get("sent_lease_messages"))

    def test_unacked_backup_holder_is_not_asked_to_handback(self):
        # backup holder epoch unacked; primary looks recovered. check() must not move to
        # handback-pending nor send a handback request while ack is pending.
        snap = {"sessions": [
            sess("arch1", "working", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        now = time.time()
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", epoch=2,
                                acked_epoch=1, state="active", reason="quota",
                                since=w.iso_ts(now - 100)))
        state = {"lease_class_history": {
            "architect": [[now - 700, "available"]],
            "architect-backup": [[now - 4000, "available"]],
        }}
        w.save_json(w.home() / "state.json", state)
        w.check()
        lease = w.load_lease()
        self.assertEqual(lease["state"], "active")
        self.assertNotEqual(lease.get("state"), "handback-pending")
        reqs = [m for m in self.sent() if "available again" in m["text"]]
        self.assertEqual(reqs, [], self.sent())

    # -- native Grok tertiary (ops-am-grok-status-delivery, task 1.1) --

    def _grok_config(self):
        """Explicit roster cutover: tertiary slot retargeted to the native Grok session."""
        home_cfg = {"architects": {"primary": "architect",
                                   "backups": ["architect-backup", "architect-backup-grok"]},
                    "backup_tools": {"architect-backup": "codex", "architect-backup-grok": "grok"},
                    "mode": "active"}
        w.save_json(w.home() / "config.json", home_cfg)
        return home_cfg

    def _grok_fixture(self, grok_id="gro1"):
        """arch (errored, quota text) + Codex backup quota-stopped + native Grok idle."""
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "errored", running=True, tool="codex", name="architect-backup"),
            sess(grok_id, "idle", running=True, tool="grok", name="architect-backup-grok"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        (self.fx / "pane-arch1.txt").write_text("You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)\n")
        w.save_lease(arch_lease("arch1", "architect", since=w.iso_ts(time.time() - 1000)))
        state = w.load_json(w.home() / "state.json", {})
        state["lease_class_history"] = {"architect": [[time.time() - 1000, "quota"]]}
        w.save_json(w.home() / "state.json", state)

    def test_native_grok_activation_uses_queued_send_not_direct_type(self):
        # Codex ineligible (quota pane): transfer must reach the native Grok tertiary
        # via the at-rest queue (`send`, verified by message-status + ack), never the
        # Cursor direct-`type` fallback. Repeated passes must not resend (dedupe).
        self._grok_config()
        self._grok_fixture()
        w.check()
        w.check()
        w.check()
        sent = self.sent()
        activations = [m for m in sent if "You are now the DevWeft architect" in m["text"]]
        standbys = [m for m in sent if "Leadership moved" in m["text"]]
        self.assertEqual(len(activations), 1, sent)
        self.assertEqual(activations[0]["to"], "gro1")
        self.assertEqual(activations[0].get("via", "send"), "send")  # native queued delivery
        self.assertEqual(len(standbys), 1, sent)
        lease = w.load_lease()
        self.assertEqual((lease["epoch"], lease["holder_name"]), (2, "architect-backup-grok"))
        self.assertNotEqual(lease.get("acked_epoch"), lease["epoch"])  # ack fence intact

    def test_grok_standby_fencing_and_lease_check(self):
        # After queued activation, the Grok holder must ack before any authoritative
        # action; the previous holder is fenced to standby (lease check refused).
        self._grok_config()
        self._grok_fixture()
        w.check()
        lease = w.load_lease()
        self.assertEqual(lease["holder_name"], "architect-backup-grok")
        rc, _, err = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 3, err)
        rc, _, err = self.cli("lease", "check", "--session", "gro1")
        self.assertEqual(rc, 0, err)
        rc, _, err = self.cli("lease", "ack", "--session", "gro1")
        self.assertEqual(rc, 0, err)
        self.assertEqual(w.load_lease()["acked_epoch"], w.load_lease()["epoch"])
        # the fenced standby cannot ack or hand back from standby
        self.assertEqual(self.cli("lease", "ack", "--session", "arch1")[0], 3)
        self.assertEqual(self.cli("lease", "handback-ready", "--session", "arch1")[0], 3)

    def test_duplicate_grok_sessions_are_detected_not_targeted(self):
        # Two live sessions with the tertiary name: _find_by_name must refuse to pick
        # one (returns None) and the planner must not transfer to either. The staged
        # non-roster session alongside is ignored too.
        self._grok_config()
        self._grok_fixture(grok_id="gro1")
        snap = json.loads((self.fx / "snapshot.json").read_text())
        snap["sessions"].append(sess("gro2", "idle", running=True, tool="grok",
                                     name="architect-backup-grok"))
        snap["sessions"].append(sess("sta1", "idle", running=True, tool="grok",
                                     name="grok-staging"))
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        w.check()
        w.check()
        sent = self.sent()
        activations = [m for m in sent if "You are now the DevWeft architect" in m["text"]]
        self.assertEqual(activations, [], sent)
        lease = w.load_lease()
        self.assertEqual(lease["holder_name"], "architect")  # lease unchanged
        self.assertIsNone(w._find_by_name({"gro1": {"name": "architect-backup-grok",
                                                   "running": True, "alive": True},
                                           "gro2": {"name": "architect-backup-grok",
                                                    "running": True, "alive": True}},
                                          "architect-backup-grok"))

    def test_rollback_restores_default_roster_and_never_spawns_grok(self):
        # R-N21: the explicit Grok cutover is now the DEFAULT roster itself
        # (Claude -> Codex -> Grok -> Gemini), so dropping the config restores
        # that same order. The invariant under test is unchanged: a transfer
        # whose target has no live session must NOT auto-spawn a fresh Grok
        # conversation (verified history must never be replaced by a new spawn).
        self._grok_config()
        self._grok_fixture()
        w.check()
        self.assertEqual(w.load_lease()["holder_name"], "architect-backup-grok")
        # rollback: remove the explicit cutover config (defaults return)
        (w.home() / "config.json").unlink()
        restored = w.load_config()
        self.assertEqual(restored["architects"]["backups"],
                         ["architect-backup", "architect-backup-grok", "architect-backup-gemini"])
        self.assertIn("architect-backup-grok", w._roster_names(restored))
        self.assertNotIn("architect-backup-cursor", w._roster_names(restored))
        # Default config with the Grok session present: transferring to the
        # EXISTING Grok session is legitimate and still spawns nothing.
        lease = w.load_lease()
        lease = {**lease, "holder": "arch1", "holder_name": "architect", "epoch": 1,
                 "acked_epoch": 0, "state": "active", "since": w.iso_ts(time.time() - 1000),
                 "history": []}
        w.save_lease(lease)
        w.check()
        w.check()
        self.assertFalse((self.fx / "spawned.jsonl").exists())
        self.assertEqual(w.load_lease()["holder_name"], "architect-backup-grok")
        # the watchdog never auto-spawns a Grok session, even when explicitly mapped
        grok_cfg = cfg(architects={"primary": "architect",
                                   "backups": ["architect-backup", "architect-backup-grok"]},
                       backup_tools={"architect-backup": "codex", "architect-backup-grok": "grok"})
        view = {"gro1": {"id": "gro1", "name": "architect-backup-grok", "tool": "grok",
                         "running": False, "archived": False, "alive": False}}
        holder = {"arch1": {"id": "arch1", "name": "architect", "tool": "claude",
                            "running": True, "archived": False, "alive": True}}
        state = {}
        done = []
        action = {"kind": "transfer", "to_id": "gro1", "to_name": "architect-backup-grok",
                  "tool": "grok", "from_id": "arch1", "from_name": "architect",
                  "class": "quota", "reason": "quota", "tried": []}
        w._apply_lease_plan([action], arch_lease("arch1", "architect"),
                            state, {**holder, **view}, grok_cfg, False, done)
        self.assertFalse((self.fx / "spawned.jsonl").exists())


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


class ContinuationWakeup(unittest.TestCase):
    """ops-nonblocking-development 1.1/1.2: finished-holder wake-up, durable delivery
    tracking and no-repeat for unchanged conditions (isolated fixtures only)."""

    def _status_fixture(self, doc):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        (Path(d.name) / "message-status.json").write_text(json.dumps(doc))
        old = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = d.name

        def restore():
            if old is None:
                os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
            else:
                os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = old
        self.addCleanup(restore)
        return d.name

    def _result(self, arch_status="finished", holder="arch", epoch=1, acked_epoch=1, now=10000.0):
        sessions = [sess(holder, arch_status, tool="claude", name="architect"),
                    sess("w1", "waiting", tool="opencode"),
                    sess("w9", "finished", tool="opencode")]
        tasks = [LEASE, task("T1", "w1"), task("T9", "w9", state="done", title="IMPL old"),
                 task("T2", state="pending", title="IMPL next")]
        lease = arch_lease(holder, "architect", epoch=epoch, acked_epoch=acked_epoch)
        r, st = assess(sessions, tasks, now=now, lease=lease)
        r, st = assess(sessions, tasks, st, now=now + 301, lease=lease)  # past stall for waiting paths
        return r, st

    def _cont_lines(self, lines):
        return [l for l in lines if "roadmap completion" in l]

    def test_finished_holder_ready_work_is_immediately_actionable(self):
        sessions = [sess("arch", "finished", tool="claude"), sess("w1", "working")]
        tasks = [LEASE, task("T1", "w1"), task("T2", state="pending", title="IMPL next")]
        r, _ = assess(sessions, tasks, now=5000)   # first sighting: finished = actual turn end
        self.assertIn("ready-not-started", kinds(r))
        # idle alone is NOT enough: the stall threshold still applies
        sessions = [sess("arch", "idle", tool="claude"), sess("w1", "working")]
        r, st = assess(sessions, tasks, now=5000)
        self.assertNotIn("ready-not-started", kinds(r))
        r, _ = assess(sessions, tasks, st, now=5301)
        self.assertIn("ready-not-started", kinds(r))
        # a working holder is never woken for ready work it can see
        r, _ = assess([sess("arch", "working", tool="claude"), sess("w1", "working")], tasks, now=9000)
        self.assertNotIn("ready-not-started", kinds(r))

    def test_blocked_worker_and_independent_ready_work_surface_together(self):
        r, _ = self._result()
        self.assertIn("worker-waiting", kinds(r))
        self.assertIn("ready-not-started", kinds(r))
        cont = r["continuation"]
        self.assertEqual([x["task"] for x in cont["ready"]], ["T2"])
        self.assertEqual(cont["blocked_workers"][0]["task"], "T1")
        self.assertEqual([x["task"] for x in cont["completed"]], ["T9"])
        lines, _ = w.plan_notifications(r, {}, cfg(), now=20000)
        text = "\n".join(lines)
        self.assertIn("T2", text)
        self.assertIn("T1", text)
        self.assertIn("T9", text)
        self.assertIn("not roadmap completion", text)
        self.assertIn("next eligible", text)

    def test_empty_queue_roadmap_check_and_fully_blocked_suppression(self):
        idle = [sess("arch", "idle", tool="claude")]
        ev = {"checkpoint": "wave-13", "eligible": ["M13-01"]}
        r, st = assess(idle, [LEASE], now=0, roadmap_evidence=ev)
        self.assertNotIn("roadmap-check", kinds(r))  # below stall
        r, _ = assess(idle, [LEASE], st, now=301, roadmap_evidence=ev)
        self.assertEqual(kinds(r), ["roadmap-check"])
        self.assertEqual(r["continuation"]["queue_state"], "empty")
        self.assertEqual(r["continuation"]["checkpoint"], "wave-13")
        blocked = [LEASE, task("T2", state="pending", blocked=True)]
        r, st2 = assess(idle, blocked, now=0)
        r, _ = assess(idle, blocked, st2, now=301)
        self.assertEqual(kinds(r), ["queue-deadlock"])  # consolidated blocker, no roadmap check
        self.assertEqual(r["continuation"]["queue_state"], "fully-blocked")

    def test_delivered_wake_once_no_repeat_and_progress_ack(self):
        fx = self._status_fixture({})
        r, _ = self._result()
        state = {}
        lines, _ = w.plan_notifications(r, state, cfg(), now=30000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        w._record_continuation_send(state, 42, "delivered", 30000)
        lines, _ = w.plan_notifications(r, state, cfg(), now=30010)
        self.assertEqual(self._cont_lines(lines), [])  # delivered receipt: never resent
        # delivered is receipt, NOT acknowledgement (review): unknown refresh keeps it unacked
        w._reconcile_continuations(state, r, cfg(), 30020, fixture=fx)
        self.assertEqual(state["continuation"]["delivery"], "delivered")
        self.assertFalse(state["continuation"].get("acked"))
        lines, _ = w.plan_notifications(r, state, cfg(), now=30000 + 10 * 86400)
        self.assertEqual(self._cont_lines(lines), [])
        # answered is the acknowledgement
        fx2 = self._status_fixture({"42": {"state": "answered",
                                           "delivered_at": "2026-12-12T00:00:00Z"}})
        w._reconcile_continuations(state, r, cfg(), 30030, fixture=fx2)
        self.assertEqual(state["continuation"]["delivery"], "answered")
        self.assertTrue(state["continuation"]["acked"])
        lines, _ = w.plan_notifications(r, state, cfg(), now=30040)
        self.assertEqual(self._cont_lines(lines), [])
        # observed progress (holder working again) also acknowledges, without clearing the record
        state2 = {"continuation": dict(state["continuation"], acked=False)}
        working = {"architect_status": "working", "lease": r["lease"],
                   "continuation": r["continuation"], "findings": r["findings"]}
        w._reconcile_continuations(state2, working, cfg(), 30050, fixture=fx)
        self.assertTrue(state2["continuation"]["progress_observed"])
        self.assertTrue(state2["continuation"]["acked"])
        self.assertIn("continuation", state2)  # receipt persists across turns
        lines, _ = w.plan_notifications(r, state2, cfg(), now=30060)
        self.assertEqual(self._cont_lines(lines), [])
        # only when the condition itself is gone does the record clear
        w.plan_notifications({"findings": [], "done_tasks": [], "lease": r["lease"]}, state2, cfg(), now=30070)
        self.assertNotIn("continuation", state2)

    def test_dropped_wake_retries_bounded_with_cooldown(self):
        r, _ = self._result()
        c = cfg(wake_cooldown_s=100, wake_max_retries=3)
        state, sends, now = {}, 0, 40000.0
        for _ in range(6):
            lines, _ = w.plan_notifications(r, state, c, now=now)
            if self._cont_lines(lines):
                sends += 1
                w._record_continuation_send(state, 100 + sends, "dropped", now)
            now += 101
        self.assertEqual(sends, 3)  # exactly the bounded retries, then terminal silence
        self.assertEqual(state["continuation"]["attempts"], 3)

    def test_epoch_fence_new_holder_gets_unchanged_condition_once(self):
        fx = self._status_fixture({})
        r1, _ = self._result(holder="arch1", epoch=1, acked_epoch=1)
        state = {}
        lines, _ = w.plan_notifications(r1, state, cfg(), now=50000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        w._record_continuation_send(state, 55, "delivered", 50000)
        # leadership moves: reconcile must not ack the old holder's record for the new epoch
        r2, _ = self._result(holder="bak1", epoch=2, acked_epoch=2)
        w._reconcile_continuations(state, r2, cfg(), 50010, fixture=fx)
        self.assertFalse(state["continuation"].get("acked"))
        lines, _ = w.plan_notifications(r2, state, cfg(), now=50020)
        self.assertEqual(len(self._cont_lines(lines)), 1)  # new holder woken once
        w._record_continuation_send(state, 56, "delivered", 50020)
        lines, _ = w.plan_notifications(r2, state, cfg(), now=50030)
        self.assertEqual(self._cont_lines(lines), [])

    def test_restart_reconcile_queued_to_dropped_then_retry(self):
        r, _ = self._result()
        c = cfg(wake_cooldown_s=100, wake_max_retries=3)
        state = {}
        lines, _ = w.plan_notifications(r, state, c, now=60000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        w._record_continuation_send(state, 288, "queued", 60000)
        state = json.loads(json.dumps(state))  # watchdog restart: persisted state reloads
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "message-status.json").write_text(json.dumps({"288": "dropped"}))
            w._reconcile_continuations(state, r, c, 60010, fixture=d)
            self.assertEqual(state["continuation"]["delivery"], "dropped")
            self.assertEqual(state["continuation"]["attempts"], 1)
            lines, _ = w.plan_notifications(r, state, c, now=60020)
            self.assertEqual(self._cont_lines(lines), [])  # cooldown
            lines, _ = w.plan_notifications(r, state, c, now=60101)
            self.assertEqual(len(self._cont_lines(lines)), 1)  # bounded retry

    def test_held_and_unacked_delivered_go_stale_after_ack_timeout(self):
        fx = self._status_fixture({})
        r, _ = self._result()
        # held wake-up: never duplicated while held, and never flipped to send-failed
        # on the deadline alone (review): only a terminal dropped retries.
        state = {}
        w.plan_notifications(r, state, cfg(), now=70000)
        w._record_continuation_send(state, 77, "held", 70000)
        lines, _ = w.plan_notifications(r, state, cfg(), now=70010)
        self.assertEqual(self._cont_lines(lines), [])
        unacked = dict(r, lease=dict(r["lease"], acked_epoch=0))
        w._reconcile_continuations(state, unacked, cfg(), 70000 + 601, fixture=fx)
        self.assertEqual(state["continuation"]["delivery"], "held")  # unchanged, no duplicate send
        lines, _ = w.plan_notifications(r, state, cfg(), now=70000 + 602)
        self.assertEqual(self._cont_lines(lines), [])
        # delivered -> answered refresh acknowledges; never stale afterwards
        fx2 = self._status_fixture({"78": {"state": "answered",
                                           "delivered_at": "2026-12-12T00:00:00Z"}})
        state2 = {}
        w.plan_notifications(r, state2, cfg(), now=71000)
        w._record_continuation_send(state2, 78, "delivered", 71000)
        self.assertFalse(state2["continuation"].get("acked"))  # delivered != acked
        w._reconcile_continuations(state2, unacked, cfg(), 71010, fixture=fx2)
        self.assertEqual(state2["continuation"]["delivery"], "answered")
        self.assertTrue(state2["continuation"]["acked"])
        w._reconcile_continuations(state2, unacked, cfg(), 71000 + 99999, fixture=fx2)
        self.assertEqual(state2["continuation"]["delivery"], "answered")

    def test_same_queue_across_repeated_turns_no_self_prompt_loop(self):
        # Review regression: working->finished with the SAME ready ids must not re-wake.
        r, _ = self._result()
        state = {}
        lines, _ = w.plan_notifications(r, state, cfg(), now=80000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        w._record_continuation_send(state, 501, "delivered", 80000)
        working = {"architect_status": "working", "lease": r["lease"],
                   "continuation": r["continuation"], "findings": r["findings"]}
        for turn in range(3):
            w._reconcile_continuations(state, working, cfg(), 80010 + turn, fixture=None)
            lines, _ = w.plan_notifications(r, state, cfg(), now=80020 + turn)
            self.assertEqual(self._cont_lines(lines), [], turn)
        # normal changed-work wake: a NEW ready id is a new condition and wakes afresh
        changed = {"architect_status": "finished", "lease": r["lease"],
                   "findings": [{"key": "ready-not-started:T2", "kind": "ready-not-started", "task": "T2", "text": "x"},
                                {"key": "ready-not-started:T3", "kind": "ready-not-started", "task": "T3", "text": "y"}],
                   "continuation": {"queue_state": "active",
                                    "ready": [{"task": "T2", "title": "IMPL next", "kind": "ready-not-started"},
                                              {"task": "T3", "title": "IMPL newer", "kind": "ready-not-started"}],
                                    "blocked_workers": [], "completed": [], "roadmap_check": False}}
        lines, _ = w.plan_notifications(changed, state, cfg(), now=81010)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("T3", self._cont_lines(lines)[0])

    def test_empty_roadmap_reminder_once_across_turns(self):
        idle = [sess("arch", "idle", tool="claude")]
        ev = {"checkpoint": "wave-13", "eligible": ["M13-01"]}
        r, st = assess(idle, [LEASE], now=0, roadmap_evidence=ev)
        r, _ = assess(idle, [LEASE], st, now=301, roadmap_evidence=ev)  # roadmap-check finding after stall
        self.assertEqual(kinds(r), ["roadmap-check"])
        state = {}
        lines, _ = w.plan_notifications(r, state, cfg(), now=82000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("wave-13", self._cont_lines(lines)[0])
        self.assertFalse(any("check DEVELOPMENT-PLAN" in l for l in lines))  # folded, no duplicate prose
        w._record_continuation_send(state, 601, "answered", 82000)
        for turn in range(2):
            working = {"architect_status": "working", "lease": r["lease"],
                       "continuation": r["continuation"], "findings": r["findings"]}
            w._reconcile_continuations(state, working, cfg(), 82010 + turn, fixture=None)
            lines, _ = w.plan_notifications(r, state, cfg(), now=82020 + turn)
            self.assertEqual(self._cont_lines(lines), [], turn)

    def test_continuation_gated_on_actionable_findings_not_blocked_alone(self):
        # a blocked worker alone (holder still inside the stall threshold) must not wake
        sessions = [sess("arch", "idle", tool="claude"), sess("w1", "waiting")]
        tasks = [LEASE, task("T1", "w1")]
        r, _ = assess(sessions, tasks, now=1000)
        self.assertEqual(kinds(r), [])  # below stall: no actionable finding yet
        lines, _ = w.plan_notifications(r, {}, cfg(), now=1000)
        self.assertEqual(self._cont_lines(lines), [])
        # empty queue inside the threshold: no roadmap wake either, even with evidence
        ev = {"checkpoint": "wave-13", "eligible": ["M13-01"]}
        r, _ = assess([sess("arch", "idle", tool="claude")], [LEASE], now=1000, roadmap_evidence=ev)
        self.assertEqual(kinds(r), [])
        lines, _ = w.plan_notifications(r, {}, cfg(), now=1000)
        self.assertEqual(self._cont_lines(lines), [])
        # fully blocked: consolidated blocker only, never a continuation wake (evidence or not)
        r, st = assess([sess("arch", "idle", tool="claude")],
                       [LEASE, task("T2", state="pending", blocked=True)], now=0, roadmap_evidence=ev)
        r, _ = assess([sess("arch", "idle", tool="claude")],
                      [LEASE, task("T2", state="pending", blocked=True)], st, now=301, roadmap_evidence=ev)
        self.assertEqual(kinds(r), ["queue-deadlock"])
        lines, _ = w.plan_notifications(r, {}, cfg(), now=2000)
        self.assertEqual(self._cont_lines(lines), [])
        self.assertTrue(any("all blocked" in l for l in lines))

    def test_roadmap_wake_requires_explicit_checkpoint_evidence(self):
        # Review (last pre-drill blocker): assess used to raise roadmap-check for
        # EVERY empty queue after the stall - even when all roadmap work is
        # owner-blocked or finished. Absent evidence means NO automatic empty-queue
        # wake; the architect records eligible checkpoint evidence explicitly.
        idle = [sess("arch", "idle", tool="claude")]

        def past_stall(evidence):
            kw = {} if evidence is None else {"roadmap_evidence": evidence}
            r, st = assess(idle, [LEASE], now=0, **kw)
            r, _ = assess(idle, [LEASE], st, now=301, **kw)
            return r

        # absent (default): silent, even well past the stall
        r = past_stall(None)
        self.assertEqual(kinds(r), [])
        self.assertFalse(r["continuation"]["roadmap_check"])
        self.assertIsNone(r["continuation"]["checkpoint"])
        lines, _ = w.plan_notifications(r, {}, cfg(), now=2000)
        self.assertEqual(self._cont_lines(lines), [])
        # malformed/empty evidence is also absent: no checkpoint, no eligible ids
        for bad in ({}, {"checkpoint": "wave-13", "eligible": []},
                    {"eligible": ["M13-01"]}, {"checkpoint": "wave-13"}):
            r = past_stall(bad)
            self.assertEqual(kinds(r), [], bad)
            self.assertFalse(r["continuation"]["roadmap_check"], bad)
        # explicit active checkpoint: still stall-gated, then fires once per checkpoint
        ev = {"checkpoint": "wave-13", "eligible": ["M13-01"]}
        r, st = assess(idle, [LEASE], now=0, roadmap_evidence=ev)
        self.assertNotIn("roadmap-check", kinds(r))  # below stall
        r, _ = assess(idle, [LEASE], st, now=301, roadmap_evidence=ev)
        self.assertEqual(kinds(r), ["roadmap-check"])
        self.assertTrue(r["continuation"]["roadmap_check"])
        self.assertEqual(r["continuation"]["checkpoint"], "wave-13")
        self.assertEqual(r["continuation"]["eligible"], ["M13-01"])
        self.assertIn("M13-01", {f["text"] for f in r["findings"] if f["kind"] == "roadmap-check"}.pop())
        state = {}
        lines, _ = w.plan_notifications(r, state, cfg(), now=3000)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("wave-13", self._cont_lines(lines)[0])
        self.assertIn("M13-01", self._cont_lines(lines)[0])
        w._record_continuation_send(state, 701, "answered", 3000)
        lines, _ = w.plan_notifications(r, state, cfg(), now=3100)
        self.assertEqual(self._cont_lines(lines), [])  # same checkpoint: no repeat
        # changed eligible checkpoint wakes afresh (checkpoint identity is in the fingerprint)
        ev2 = {"checkpoint": "wave-14", "eligible": ["M14-01"]}
        r2, st2 = assess(idle, [LEASE], now=3200, roadmap_evidence=ev2)
        r2, _ = assess(idle, [LEASE], st2, now=3501, roadmap_evidence=ev2)
        self.assertEqual(kinds(r2), ["roadmap-check"])
        lines, _ = w.plan_notifications(r2, state, cfg(), now=3502)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("M14-01", self._cont_lines(lines)[0])
        # same checkpoint but a different eligible set is also a new condition
        ev3 = {"checkpoint": "wave-14", "eligible": ["M14-02"]}
        r3, st3 = assess(idle, [LEASE], now=3600, roadmap_evidence=ev3)
        r3, _ = assess(idle, [LEASE], st3, now=3901, roadmap_evidence=ev3)
        lines, _ = w.plan_notifications(r3, state, cfg(), now=3902)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("M14-02", self._cont_lines(lines)[0])
        # checkpoint withdrawn (complete/owner-blocked): record clears, silence
        r4, _ = assess(idle, [LEASE], {}, now=4000)  # fresh state, absent evidence
        self.assertEqual(kinds(r4), [])
        lines, _ = w.plan_notifications(r4, state, cfg(), now=4001)
        self.assertEqual(self._cont_lines(lines), [])
        self.assertNotIn("continuation", state)
        # normal queue-ready wake is unaffected by absent evidence (finished holder)
        r5, _ = assess([sess("arch", "finished", tool="claude")],
                       [LEASE, task("T2", state="pending", title="IMPL next")], now=4100)
        self.assertIn("ready-not-started", kinds(r5))
        lines, _ = w.plan_notifications(r5, {}, cfg(), now=4101)
        self.assertEqual(len(self._cont_lines(lines)), 1)
        self.assertIn("T2", self._cont_lines(lines)[0])

    def test_roadmap_evidence_loader_reads_watchdog_home_register(self):
        with tempfile.TemporaryDirectory() as d:
            old = os.environ.get("DEVWEFT_WATCHDOG_HOME")
            os.environ["DEVWEFT_WATCHDOG_HOME"] = d
            try:
                self.assertIsNone(w.load_roadmap_evidence())  # absent means no wake
                ev = {"checkpoint": "wave-13", "eligible": ["M13-01"], "t": "2026-12-12"}
                w.ensure_home()
                w.save_json(w.home() / w.ROADMAP_EVIDENCE_FILE, ev)
                self.assertEqual(w.load_roadmap_evidence(), ev)
            finally:
                if old is None:
                    os.environ.pop("DEVWEFT_WATCHDOG_HOME", None)
                else:
                    os.environ["DEVWEFT_WATCHDOG_HOME"] = old


class HeldDeliverySurface(unittest.TestCase):
    """R-B03 / ops-watchdog-held-message-surface: a tracked message reported `held`
    by message-status must surface a durable `held-delivery` finding to the lease
    holder (session + message id + reason when available), never resend while
    held, and clear automatically on release. Isolated fixtures only."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name) / "home"
        self.home.mkdir()
        self.old_home = os.environ.get("DEVWEFT_WATCHDOG_HOME")
        self.old_fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.home)
        w.ensure_home()
        self.addCleanup(self._tear_down)

    def _tear_down(self):
        if self.old_home is None:
            os.environ.pop("DEVWEFT_WATCHDOG_HOME", None)
        else:
            os.environ["DEVWEFT_WATCHDOG_HOME"] = self.old_home
        if self.old_fixture is None:
            os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
        else:
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = self.old_fixture
        self.tmp.cleanup()

    def _fixture_with_status(self, doc):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        (Path(d.name) / "message-status.json").write_text(json.dumps(doc))
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = d.name
        return d.name

    def _rewrite_status(self, doc):
        fx = os.environ["DEVWEFT_WATCHDOG_FIXTURE"]
        (Path(fx) / "message-status.json").write_text(json.dumps(doc))

    def _held_findings(self, r):
        return [f for f in r["findings"] if f.get("kind") == "held-delivery"]

    def _activation_world(self, acked_epoch=2, delivery="queued", reason=None,
                          holder="bak1", holder_name="architect-backup"):
        # holder bak1 (Codex) at epoch 2, already acked; its activation message 288
        # is tracked in durable state against session bak1.
        lease = arch_lease(holder=holder, holder_name=holder_name, role="backup",
                           epoch=2, acked_epoch=acked_epoch,
                           since=w.iso_ts(time.time() - 100))
        key = "2:activate:architect-backup"
        state = {"sent_lease_messages": {key: w.iso_ts(time.time() - 90)},
                 "lease_message_ids": {key: 288},
                 "lease_message_targets": {key: holder},
                 "lease_message_delivery": {key: delivery}}
        w.save_lease(lease)
        return lease, state, key

    def _assess(self, state, lease, now):
        sessions = [sess("bak1", "idle", running=True, tool="codex",
                         name="architect-backup"),
                    sess("arch1", "errored", running=True, tool="claude",
                         name="architect")]
        # mirror check(): refresh tracked deliveries before assessment (R-B03 D1)
        w._refresh_tracked_deliveries(state, now)
        return assess(sessions, [LEASE], state, now=now, lease=lease)

    def test_tracked_activation_held_surfaces_finding_with_session_message_and_reason(self):
        lease, state, key = self._activation_world()
        self._fixture_with_status({"288": {"state": "held",
                                           "reason": "dialog blocking delivery"}})
        r, state = self._assess(state, lease, time.time())
        held = self._held_findings(r)
        self.assertEqual(len(held), 1, r["findings"])
        f = held[0]
        self.assertEqual(f.get("session"), "bak1")
        self.assertIn("288", f["text"])
        self.assertIn("bak1", f["text"])
        self.assertIn("dialog blocking delivery", f["text"])
        entries = r.get("held_deliveries") or []
        self.assertEqual(len(entries), 1, entries)
        self.assertEqual(entries[0].get("message_id"), 288)
        self.assertEqual(entries[0].get("session"), "bak1")
        self.assertEqual(entries[0].get("reason"), "dialog blocking delivery")
        # state.json persistence + status visibility are covered end-to-end below;
        # assess() alone must already expose the durable record.
        self.assertEqual(state.get("held_deliveries"), r.get("held_deliveries"))

    def test_held_activation_is_never_resent(self):
        lease, state, key = self._activation_world()
        self._fixture_with_status({"288": "held"})
        done = []
        accepted, dstate = w._send_lease_message(state, key, "bak1", "activation",
                                                 done, False, tool="codex")
        self.assertFalse(accepted)          # dedupe hit: no second send
        self.assertEqual(dstate, "held")
        self.assertEqual(done, [])
        r, _ = self._assess(state, lease, time.time())
        self.assertEqual(len(self._held_findings(r)), 1)
        # refresh must not duplicate the send either
        done2 = []
        accepted2, dstate2 = w._send_lease_message(state, key, "bak1", "activation",
                                                   done2, False, tool="codex")
        self.assertFalse(accepted2)
        self.assertEqual(dstate2, "held")
        self.assertEqual(done2, [])

    def test_transient_held_does_not_wake_unacked_holder(self):
        # unacked holder + first held sighting (inside dwell): visible in
        # held_deliveries but NOT a waking finding yet.
        lease, state, key = self._activation_world(acked_epoch=1)
        self._fixture_with_status({"288": "held"})
        now = time.time()
        r, state = self._assess(state, lease, now)
        self.assertEqual(self._held_findings(r), [])
        self.assertEqual(len(r.get("held_deliveries") or []), 1)
        # released promptly: no wake ever, and the entry clears
        self._rewrite_status({"288": {"state": "answered"}})
        r, state = self._assess(state, lease, now + 5)
        self.assertEqual(self._held_findings(r), [])
        self.assertEqual(r.get("held_deliveries"), [])

    def test_parked_held_wakes_once_and_clears_on_release(self):
        lease, state, key = self._activation_world(acked_epoch=2)
        self._fixture_with_status({"288": "held"})
        now = time.time()
        notified_state = {}
        r, state = self._assess(state, lease, now)
        self.assertEqual(len(self._held_findings(r)), 1)  # acked holder: parked
        lines, _ = w.plan_notifications(r, notified_state, cfg(), now=now)
        self.assertTrue(any("held" in l for l in lines), lines)
        # still held next pass: same finding key, no second wake
        r, state = self._assess(state, lease, now + 10)
        self.assertEqual(len(self._held_findings(r)), 1)
        lines, _ = w.plan_notifications(r, notified_state, cfg(), now=now + 10)
        self.assertFalse(any("held" in l for l in lines), lines)
        # released to answered: finding + status entry clear, no stuck alert
        self._rewrite_status({"288": {"state": "answered"}})
        r, state = self._assess(state, lease, now + 20)
        self.assertEqual(self._held_findings(r), [])
        self.assertEqual(r.get("held_deliveries"), [])
        lines, _ = w.plan_notifications(r, notified_state, cfg(), now=now + 20)
        self.assertFalse(any("held" in l for l in lines), lines)

    def test_held_to_dropped_clears_without_stuck_alert(self):
        lease, state, key = self._activation_world()
        self._fixture_with_status({"288": "held"})
        now = time.time()
        r, state = self._assess(state, lease, now)
        self.assertEqual(len(self._held_findings(r)), 1)
        self._rewrite_status({"288": "dropped"})
        r, state = self._assess(state, lease, now + 30)
        self.assertEqual(self._held_findings(r), [])
        self.assertEqual(r.get("held_deliveries"), [])

    def test_unknown_refresh_neither_creates_nor_clears(self):
        lease, state, key = self._activation_world()
        self._fixture_with_status({"288": "held"})
        now = time.time()
        r, state = self._assess(state, lease, now)
        self.assertEqual(len(self._held_findings(r)), 1)
        # manager unreachable: status unknown -> last proven held verdict stands
        self._rewrite_status({})
        r, state = self._assess(state, lease, now + 30)
        self.assertEqual(len(self._held_findings(r)), 1)
        self.assertEqual(len(r.get("held_deliveries") or []), 1)
        # and unknown never creates a finding from nothing
        lease2, state2, _ = self._activation_world()
        state2["lease_message_delivery"]["2:activate:architect-backup"] = "queued"
        r2, _ = self._assess(state2, lease2, now + 40)
        self.assertEqual(self._held_findings(r2), [])
        self.assertEqual(r2.get("held_deliveries"), [])

    def test_held_continuation_surfaces(self):
        # continuation wake-up for the acked holder itself is held: it must
        # surface as a finding (session = holder, key = continuation), not just wait.
        lease = arch_lease(holder="arch", name="architect", epoch=1, acked_epoch=1)
        w.save_lease(lease)
        state = {"continuation": {"fingerprint": "fp1", "epoch": 1, "holder": "arch",
                                  "attempts": 1, "delivery": "held",
                                  "last_message_id": 501, "last_sent": time.time() - 10,
                                  "acked": False}}
        self._fixture_with_status({"501": {"state": "held",
                                           "reason": "pane at dialog"}})
        sessions = [sess("arch", "finished", tool="claude", name="architect")]
        w._refresh_tracked_deliveries(state, time.time())
        r, state = assess(sessions, [LEASE], state, now=time.time(), lease=lease)
        held = self._held_findings(r)
        self.assertEqual(len(held), 1, r["findings"])
        self.assertEqual(held[0].get("session"), "arch")
        self.assertIn("501", held[0]["text"])
        self.assertIn("pane at dialog", held[0]["text"])
        entries = r.get("held_deliveries") or []
        self.assertEqual(len(entries), 1, entries)
        self.assertEqual(entries[0].get("key"), "continuation")

    def test_idless_held_record_still_surfaces_with_session_and_key(self):
        lease, state, key = self._activation_world()
        state["lease_message_ids"] = {}          # no usable message id
        state["lease_message_delivery"] = {key: "held"}
        self._fixture_with_status({})
        r, state = self._assess(state, lease, time.time())
        held = self._held_findings(r)
        self.assertEqual(len(held), 1, r["findings"])
        self.assertIn("bak1", held[0]["text"])
        self.assertIn("unavailable", held[0]["text"])
        entries = r.get("held_deliveries") or []
        self.assertEqual(len(entries), 1, entries)
        self.assertEqual(entries[0].get("session"), "bak1")
        self.assertIsNone(entries[0].get("message_id"))

    def test_restart_held_activation_resolved_from_persisted_targets(self):
        # Watchdog restart: only persisted state survives. The affected session
        # must resolve from lease_message_targets without any manager re-read of
        # the send path.
        lease, state, key = self._activation_world()
        state["lease_message_targets"] = {key: "bak1"}
        state["lease_message_delivery"] = {key: "held"}
        state = json.loads(json.dumps(state))  # restart round-trip
        self._fixture_with_status({})
        r, _ = self._assess(state, lease, time.time())
        held = self._held_findings(r)
        self.assertEqual(len(held), 1, r["findings"])
        self.assertEqual(held[0].get("session"), "bak1")
        # a fresh send records its target for the next restart
        fresh = {}
        done = []
        # fixture send path: _send_lease_message records target bookkeeping
        ok, _ds = w._send_lease_message(fresh, "2:probe:architect:1", "arch1",
                                        "probe", done, False, tool="claude")
        if ok:
            self.assertEqual((fresh.get("lease_message_targets") or {})
                             .get("2:probe:architect:1"), "arch1")

    def test_check_end_to_end_held_holder_suppresses_send_and_status_shows(self):
        # End-to-end through check(): the holder's own continuation is held.
        # The watchdog must NOT queue another notification behind the same
        # dialog, but `status` must show the held delivery durably.
        orig_git = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        orig_mem = w.mem_available_gib
        w.mem_available_gib = lambda: 16.0
        self.addCleanup(setattr, w, "_git_state_for_integration", orig_git)
        self.addCleanup(setattr, w, "mem_available_gib", orig_mem)
        fx = Path(self.old_fixture or self.tmp.name)  # placeholder, replaced below
        staged = tempfile.TemporaryDirectory()
        self.addCleanup(staged.cleanup)
        fx = Path(staged.name)
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(fx)
        snap = {"sessions": [
            sess("arch", "finished", running=True, tool="claude", name="architect"),
            sess("w1", "waiting", running=True, tool="opencode"),
        ], "terminals": []}
        (fx / "snapshot.json").write_text(json.dumps(snap))
        (fx / "tasks.json").write_text(json.dumps(
            [LEASE, task("T1", "w1"), task("T2", state="pending", title="IMPL next")]))
        (fx / "message-status.json").write_text(json.dumps(
            {"501": {"state": "held", "reason": "transcript view open"}}))
        w.save_json(w.home() / "config.json", {"stall_s": 0, "mode": "active"})
        lease = arch_lease(holder="arch", name="architect", epoch=1, acked_epoch=1,
                           since=w.iso_ts(time.time() - 100))
        w.save_lease(lease)
        state = {"continuation": {"fingerprint": "x", "epoch": 1, "holder": "arch",
                                  "attempts": 1, "delivery": "held",
                                  "last_message_id": 501,
                                  "last_sent": time.time() - 100, "acked": False}}
        w.save_json(w.home() / "state.json", state)
        result = w.check()
        kinds = [f.get("kind") for f in result.get("findings", [])]
        self.assertIn("held-delivery", kinds, result.get("findings"))
        held_entries = result.get("held_deliveries") or []
        self.assertEqual(len(held_entries), 1, held_entries)
        self.assertEqual(held_entries[0].get("session"), "arch")
        self.assertEqual(held_entries[0].get("message_id"), 501)
        self.assertEqual(held_entries[0].get("reason"), "transcript view open")
        persisted = w.load_json(w.home() / "state.json", {})
        self.assertEqual(len(persisted.get("held_deliveries") or []), 1)
        # nothing was posted to the blocked holder this pass
        sent = fx / "sent.jsonl"
        posted = [json.loads(l) for l in sent.read_text().splitlines()] if sent.exists() else []
        self.assertEqual([m for m in posted if m.get("to") == "arch"], [], posted)
        # and `status` exposes the field without any manager call
        import io, contextlib
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = w.cmd_status(None)
        self.assertEqual(rc, 0)
        status_doc = json.loads(buf.getvalue())
        self.assertEqual(len(status_doc.get("held_deliveries") or []), 1)


class ContinuationEndToEnd(unittest.TestCase):
    """check() against fixture Manager documents: a finished holder is woken once with
    aggregated ready/blocked/completed evidence, delivery is reconciled by message id,
    and a working holder is not woken again (ops-nonblocking-development drill)."""

    def setUp(self):
        # This fixture tests scheduling, not the host's unrelated RAM pressure.
        original_memory = w.mem_available_gib
        w.mem_available_gib = lambda: 16.0
        self.addCleanup(setattr, w, "mem_available_gib", original_memory)
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"),
                    "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        w.ensure_home()
        w.save_json(w.home() / "config.json", {"stall_s": 0})
        w.save_lease(arch_lease(holder="arch", name="architect", since=w.iso_ts(time.time())))
        self._snapshot("finished")

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _snapshot(self, arch_status):
        snap = {"sessions": [sess("arch", arch_status, tool="claude", name="architect"),
                             sess("w9", "finished", tool="opencode")], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps(
            [LEASE, task("R1", state="pending", title="REVIEW M12"),
             task("T9", "w9", state="done", title="IMPL old")]))

    def sent(self):
        p = self.fx / "sent.jsonl"
        return [json.loads(line) for line in p.read_text().splitlines()] if p.exists() else []

    def cli(self, *argv):
        import io, contextlib
        old = dict(os.environ)
        so, se = io.StringIO(), io.StringIO()
        try:
            with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
                rc = w.main(list(argv))
        finally:
            os.environ.clear()
            os.environ.update(old)
        return rc, so.getvalue(), se.getvalue()

    def test_finished_holder_woken_once_then_working_no_repeat(self):
        w.check()
        sent = self.sent()
        self.assertEqual(len(sent), 1, sent)
        self.assertEqual(sent[0]["to"], "arch")
        self.assertIn("R1", sent[0]["text"])
        self.assertIn("not roadmap completion", sent[0]["text"])
        self.assertIn("T9", sent[0]["text"])  # completed implementation surfaced
        w.check()
        self.assertEqual(len(self.sent()), 1)  # unchanged condition: no repeat
        # Manager reports the wake-up delivered; reconciliation records it by message id.
        # Delivered is receipt only (review): not yet acknowledged.
        (self.fx / "message-status.json").write_text(json.dumps(
            {"288": {"state": "delivered", "delivered_at": "2026-12-12T00:00:00Z"}}))
        state = w.load_json(w.home() / "state.json", {})
        state["continuation"]["last_message_id"] = 288
        state["continuation"]["delivery"] = "queued"
        w.save_json(w.home() / "state.json", state)
        w.check()
        self.assertEqual(len(self.sent()), 1)
        state = w.load_json(w.home() / "state.json", {})
        self.assertEqual(state["continuation"]["delivery"], "delivered")
        self.assertFalse(state["continuation"].get("acked"))
        # holder actually working: progress acknowledges; the record persists (no loop)
        self._snapshot("working")
        r = w.check()
        self.assertEqual(r["architect_status"], "working")
        self.assertEqual(len(self.sent()), 1)
        state = w.load_json(w.home() / "state.json", {})
        self.assertTrue(state["continuation"].get("acked"))
        # turn ends again with the SAME work still ready: no self-prompt loop
        self._snapshot("finished")
        w.check()
        w.check()
        self.assertEqual(len(self.sent()), 1)
        # new ready work is a new condition and wakes afresh
        snap = json.loads((self.fx / "snapshot.json").read_text())
        (self.fx / "tasks.json").write_text(json.dumps(
            [LEASE, task("R1", state="pending", title="REVIEW M12"),
             task("R2", state="pending", title="REVIEW M13"),
             task("T9", "w9", state="done", title="IMPL old")]))
        w.check()
        self.assertEqual(len(self.sent()), 2)

    def test_wake_suppressed_until_holder_acks_epoch(self):
        lease = w.load_lease()
        w.save_lease({**lease, "epoch": 2, "acked_epoch": 1})
        w.check()
        self.assertEqual(self.sent(), [])
        self.assertIn("holder-unacked", (w.home() / "watchdog.log").read_text())
        rc, _, err = self.cli("lease", "ack", "--session", "arch")
        self.assertEqual(rc, 0, err)
        w.check()
        self.assertEqual(len(self.sent()), 1)

    def test_empty_queue_never_wakes_without_roadmap_evidence(self):
        # Empty queue + finished holder, no evidence register: nothing is sent
        # (absent evidence means no automatic empty-queue wake - owner-blocked or
        # finished roadmaps stay silent). Recording an active checkpoint wakes once.
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        w.check()
        self.assertEqual(self.sent(), [])
        w.save_json(w.home() / w.ROADMAP_EVIDENCE_FILE,
                    {"checkpoint": "wave-13", "eligible": ["M13-01"], "t": "2026-12-12"})
        w.check()
        sent = self.sent()
        self.assertEqual(len(sent), 1, sent)
        self.assertIn("M13-01", sent[0]["text"])
        w.check()
        self.assertEqual(len(self.sent()), 1)  # same checkpoint: no repeat
        # checkpoint withdrawn (roadmap complete/owner-blocked): silence, record cleared
        w.save_json(w.home() / w.ROADMAP_EVIDENCE_FILE, {"checkpoint": "wave-13", "eligible": []})
        w.check()
        self.assertEqual(len(self.sent()), 1)
        self.assertNotIn("continuation", w.load_json(w.home() / "state.json", {}))


class CleanupCandidate(unittest.TestCase):
    """Worker cleanup requires completion evidence (ops-nonblocking-development delta):
    alert-only on matching architect-recorded integration/audit evidence with no
    outstanding claim; finished alone never flags; archived-running cleanup preserved."""

    EVIDENCE = {"w1": {"kind": "integration", "revision": "27477bf", "t": "2026-12-12"},
                "w2": {"kind": "audit", "revision": "677e97d1", "t": "2026-12-12"}}

    def _sessions(self):
        return [sess("arch", "idle", tool="claude"),
                sess("w1", "finished"),                 # evidence + no claim -> flagged
                sess("w2", "idle"),                     # audit evidence + no claim -> flagged
                sess("w3", "finished"),                 # finished, no evidence -> never flagged
                sess("w4", "finished")]                 # evidence but outstanding claim -> preserved

    def _tasks(self):
        return [LEASE, task("T4", "w4"),                     # w4 still holds a claim
                task("R1", state="pending", title="REVIEW w3")]  # w3 awaiting review

    def _assess(self, evidence):
        kw = {} if evidence is None else {"completion_evidence": evidence}
        r, _ = assess(self._sessions(), self._tasks(), now=1000, **kw)
        return r

    def test_matching_evidence_no_claim_is_flagged(self):
        r = self._assess(self.EVIDENCE)
        flagged = sorted(f["session"] for f in r["findings"] if f["kind"] == "cleanup-candidate")
        self.assertEqual(flagged, ["w1", "w2"])
        self.assertEqual(sorted(c["session"] for c in r["cleanup_candidates"]), ["w1", "w2"])
        text = {f["session"]: f["text"] for f in r["findings"] if f["kind"] == "cleanup-candidate"}
        self.assertIn("27477bf", text["w1"])
        self.assertIn("worker-lifecycle", text["w1"].lower())

    def test_finished_without_evidence_and_claimed_workers_preserved(self):
        r = self._assess(self.EVIDENCE)
        flagged = {f["session"] for f in r["findings"] if f["kind"] == "cleanup-candidate"}
        self.assertNotIn("w3", flagged)  # finished alone: never termination evidence
        self.assertNotIn("w4", flagged)  # outstanding claim: preserved
        # no evidence register at all -> nothing flagged, ever
        r = self._assess(None)
        self.assertNotIn("cleanup-candidate", kinds(r))
        self.assertEqual(r["cleanup_candidates"], [])
        # evidence for a different session must not match by proximity
        r = self._assess({"w9": {"kind": "integration", "revision": "abc"}})
        self.assertNotIn("cleanup-candidate", kinds(r))

    def test_held_claim_by_other_task_blocks_flag(self):
        tasks = [LEASE, task("T1", "w1")]  # w1 itself holds an (unfinished) claim
        r, _ = assess(self._sessions(), tasks, now=1000, completion_evidence=self.EVIDENCE)
        flagged = {f["session"] for f in r["findings"] if f["kind"] == "cleanup-candidate"}
        self.assertNotIn("w1", flagged)
        self.assertIn("w2", flagged)

    def test_archived_running_cleanup_is_preserved_and_separate(self):
        sessions = [sess("arch", "idle", tool="claude"),
                    sess("old", "finished", archived=True),   # archived+running: native stop path
                    sess("w1", "finished")]                    # unarchived + evidence: alert only
        r, _ = assess(sessions, [LEASE], now=1000, completion_evidence=self.EVIDENCE)
        self.assertEqual([s["id"] for s in r["archived_running"]], ["old"])
        self.assertEqual([c["session"] for c in r["cleanup_candidates"]], ["w1"])
        self.assertTrue(all(c["session"] != "old" for c in r["cleanup_candidates"]))

    def test_evidence_loader_reads_watchdog_home_register(self):
        with tempfile.TemporaryDirectory() as d:
            old = os.environ.get("DEVWEFT_WATCHDOG_HOME")
            os.environ["DEVWEFT_WATCHDOG_HOME"] = d
            try:
                self.assertEqual(w.load_completion_evidence(), {})
                w.ensure_home()
                w.save_json(w.home() / "completion-evidence.json", self.EVIDENCE)
                self.assertEqual(w.load_completion_evidence(), self.EVIDENCE)
            finally:
                if old is None:
                    os.environ.pop("DEVWEFT_WATCHDOG_HOME", None)
                else:
                    os.environ["DEVWEFT_WATCHDOG_HOME"] = old


class CleanupCandidateEndToEnd(unittest.TestCase):
    """check() with a fixture evidence register: matching workers are alerted once,
    never killed or archived by the watchdog; archived-running cleanup still works."""

    def setUp(self):
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"),
                    "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        w.ensure_home()
        w.save_json(w.home() / "config.json", {"stall_s": 0, "mode": "active"})
        w.save_lease(arch_lease(holder="arch", name="architect", since=w.iso_ts(time.time())))
        snap = {"sessions": [sess("arch", "idle", tool="claude", name="architect"),
                             sess("w1", "finished"), sess("w3", "finished")], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        w.save_json(w.home() / "completion-evidence.json",
                    {"w1": {"kind": "integration", "revision": "27477bf", "t": "2026-12-12"}})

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

    def test_alert_only_never_kills_unarchived_worker(self):
        r = w.check()
        sent = self.sent()
        self.assertEqual(len(sent), 1, sent)
        self.assertIn("27477bf", sent[0]["text"])
        self.assertIn("verify", sent[0]["text"].lower())
        self.assertFalse((self.fx / "killed.jsonl").exists())  # alert only: no automatic kill
        self.assertEqual(r["cleanup_candidates"], ["w1"])
        w.check()
        self.assertEqual(len(self.sent()), 1)  # unchanged condition: no repeat alert
        # evidence withdrawn: the finding clears and nothing further is sent
        w.save_json(w.home() / "completion-evidence.json", {})
        w.check()
        self.assertEqual(len(self.sent()), 1)

    def test_archived_running_still_stopped_natively(self):
        snap = json.loads((self.fx / "snapshot.json").read_text())
        snap["sessions"].append(sess("old", "finished", archived=True))
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        r = w.check()
        self.assertTrue((self.fx / "killed.jsonl").exists())
        self.assertEqual(json.loads((self.fx / "killed.jsonl").read_text())["id"], "old")
        self.assertEqual(r["cleanup_candidates"], ["w1"])  # alert-only; only `old` was stopped



class ActualTerminalRecovery(unittest.TestCase):
    """Regression fixtures transcribed from the Dec 12 Claude/Codex screenshots."""
    ZONE = "Asia/Dhaka"
    CLAUDE = "You've hit your weekly limit · resets Dec 13, 3pm (Asia/Dhaka)"
    CODEX = ("■ You've hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), "
             "visit https://chatgpt.com/settings/usage to purchase more credits or try again at\n"
             "2:41 AM.\n⚠ 5h limit: 26% left · resets at 4:40 PM · /status\nAsk Codex to do anything")

    @staticmethod
    def dhaka(day, hour, minute=0):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        return datetime(2026, 12, day, hour, minute, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()

    def test_actual_weekly_reset(self):
        self.assertEqual(w.parse_quota_reset(self.CLAUDE, self.dhaka(12, 13, 43), self.ZONE),
                         self.dhaka(13, 15))

    def test_actual_wrapped_codex_error_ignores_footer(self):
        self.assertEqual(w.parse_quota_reset(self.CODEX, self.dhaka(12, 2, 37), self.ZONE),
                         self.dhaka(12, 2, 41))

    def test_legacy_episode_reset_and_independent_probe(self):
        now = self.dhaka(12, 13, 43)
        entries = roster(live_entries(arch1={"name":"architect", "tool":"claude", "status":"errored", "running":True},
                                       bak1={"name":"architect-backup", "tool":"codex", "status":"idle", "running":True}))
        state = {"lease_class_history":{"architect":[[self.dhaka(12, 13, 20), "quota"]],
                                       "architect-backup":[[self.dhaka(12, 2, 37), "quota"]]},
                 "quota_evidence":{"arch1":{"last_ts":now-120}, "bak1":{"last_ts":now-120}}}
        # R-N21: Codex quota episode opted back in for this machinery pin.
        c = cfg(quota_timezone=self.ZONE, quota_exempt=[])
        cl = classes(arch1="quota", bak1="quota", cur1="available")
        hist = w._record_classifications(state, entries, cl, now, {"arch1":self.CLAUDE, "bak1":self.CODEX}, c)
        self.assertEqual(w._quota_resets(state), {"arch1":self.dhaka(13, 15), "bak1":self.dhaka(12, 2, 41)})
        lease = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=7, acked_epoch=7,
                           probe={"epoch":7, "n":2, "t":w.iso_ts(self.dhaka(12,13,20))})
        a = w.plan_lease(lease, entries, cl, hist, False, now, {}, [], c, quota_resets=w._quota_resets(state))
        self.assertEqual(a[0].get("to_id"), "bak1", a)
        self.assertEqual(a[0].get("n"), 1)
        w._record_classifications(state, entries, cl, now+600, {"arch1":self.CLAUDE, "bak1":self.CODEX}, c)
        self.assertEqual(w._quota_resets(state)["bak1"], self.dhaka(12, 2, 41))

    def test_due_reset_bypasses_pre_reset_cooldown(self):
        l = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=7, acked_epoch=7,
                       probe={"architect-backup":{"epoch":7,"n":12,"t":w.iso_ts(NOW-60)}})
        a = plan(lease=l, cls=classes(arch1="quota",bak1="quota"),
                 resets={"arch1":NOW+10000,"bak1":NOW-10})
        self.assertEqual(a[0].get("to_name"),"architect-backup")
        self.assertEqual(a[0].get("n"),13)

    def test_role_matches_roster_for_both_transition_types(self):
        l = arch_lease("cur1","architect-backup-cursor",role="backup",epoch=7,acked_epoch=7)
        for kind, name, sid, role in (("handback","architect-backup","bak1","backup"),
                                       ("transfer","architect","arch1","primary")):
            _, _, new, _ = w._apply_lease_action({"kind":kind,"to_id":sid,"to_name":name}, l, [], [], True, cfg())
            self.assertEqual(new["role"],role)
            self.assertEqual(new["holder"],sid)

    def test_failed_backup_transfers_to_verified_primary_without_checkpoint(self):
        l=arch_lease("bak1","architect-backup",role="backup",epoch=7,acked_epoch=7)
        a=plan(lease=l, cls=classes(arch1="available",bak1="quota"),
               hist={"architect":[[NOW-1000,"available"]],"architect-backup":[[NOW-1000,"quota"]]})
        self.assertEqual((a[0]["kind"],a[0]["to_name"]),("transfer","architect"))

    def test_explicit_probe_ack_and_handback_without_working_sample(self):
        from unittest.mock import patch
        now=self.dhaka(12,13,43)
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); fx=root/"fx"; fx.mkdir()
            with patch.dict(os.environ,{"DEVWEFT_WATCHDOG_HOME":str(root/"home"),"DEVWEFT_WATCHDOG_FIXTURE":str(fx)}), \
                 patch.object(w,"mem_available_gib",return_value=16.0), \
                 patch.object(w,"_git_state_for_integration",return_value={"merge_in_progress":False,"clean":True}), \
                 patch.object(w.time,"time",return_value=now) as clock:
                w.ensure_home()
                # R-N21: pins use Codex as the quota-episode member -> opt the
                # exemption out and keep the legacy Cursor roster for the holder.
                w.save_json(w.home()/"config.json", {"quota_timezone":self.ZONE, "quota_exempt": [],
                                                      "architects": {"primary": "architect",
                                                                     "backups": ["architect-backup",
                                                                                 "architect-backup-cursor"]}})
                w.save_json(w.home()/"state.json", {"lease_class_history":{
                    "architect":[[self.dhaka(12,13,20),"quota"]],"architect-backup":[[self.dhaka(12,2,37),"quota"]]},
                    "quota_evidence":{"arch1":{"last_ts":now-120},"bak1":{"last_ts":now-120}}})
                w.save_lease(arch_lease("cur1","architect-backup-cursor",role="backup",epoch=7,acked_epoch=7,
                                       since=w.iso_ts(now-3600),probe={"epoch":7,"n":2,"t":w.iso_ts(now-1200)}))
                (fx/"snapshot.json").write_text(json.dumps({"sessions":[
                    sess("arch1","errored",tool="claude",name="architect"),
                    sess("bak1","idle",tool="codex",name="architect-backup"),
                    sess("cur1","idle",tool="cursor",name="architect-backup-cursor")]}))
                (fx/"tasks.json").write_text("[]")
                (fx/"pane-arch1.txt").write_text(self.CLAUDE)
                (fx/"pane-bak1.txt").write_text(self.CODEX)
                r=w.check(); self.assertEqual(r["lease_actions"][0].get("to_id"),"bak1")
                pr=w.load_lease()["probe"]["architect-backup"]
                self.assertEqual(pr["session_id"],"bak1")
                clock.return_value=now+3
                # Non-target and wrong nonce must never acknowledge.
                with patch.dict(os.environ,{"AGENT_MANAGER_SESSION_ID":"cur1"}):
                    self.assertEqual(w.main(["lease","probe-ack","--nonce",pr["nonce"]]),3)
                with patch.dict(os.environ,{"AGENT_MANAGER_SESSION_ID":"bak1"}):
                    self.assertEqual(w.main(["lease","probe-ack","--nonce","wrong"]),3)
                    self.assertEqual(w.main(["lease","probe-ack","--nonce",pr["nonce"]]),0)
                    self.assertEqual(w.main(["lease","check"]),3)  # still no authority
                clock.return_value=now+120
                r=w.check(); self.assertEqual(w.load_lease()["state"],"handback-pending",r)
                self.assertEqual(w.load_lease()["holder"],"cur1")
                with patch.dict(os.environ,{"AGENT_MANAGER_SESSION_ID":"cur1"}):
                    self.assertEqual(w.main(["lease","handback-ready"]),0)
                clock.return_value=now+240
                w.check(); l=w.load_lease()
                self.assertEqual((l["holder"],l["role"],l["epoch"]),("bak1","backup",8))
                self.assertNotEqual(l["acked_epoch"],l["epoch"])
                with patch.dict(os.environ,{"AGENT_MANAGER_SESSION_ID":"bak1"}):
                    self.assertEqual(w.main(["lease","ack"]),0)
                # Old quota banner must not immediately force another failover.
                clock.return_value=now+480
                w.check()
                self.assertEqual(w.load_lease()["holder"],"bak1")
                self.assertEqual(w.load_json(w.home()/"state.json",{})["architect_classifications"]["bak1"],"available")
                # A genuinely new error with a different reset must invalidate the old ack.
                (fx/"pane-bak1.txt").write_text("You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM.")
                clock.return_value=now+500
                w.check()
                state=w.load_json(w.home()/"state.json",{})
                self.assertEqual(state["architect_classifications"]["bak1"],"quota")
                self.assertEqual(state["quota_evidence"]["bak1"]["reset_ts"],self.dhaka(12,16,40))

# ---------------------------------------------------------------- quota hardening (ops-watchdog-quota-hardening)

def H_bin(cls_name, sid, **kw):
    import hashlib
    return hashlib.sha256(kw["pane"].encode()).hexdigest()


def _quota_entry(state, name):
    """Read the authoritative per-name record built by the hardening D3 change."""
    by_name = state.get("quota_evidence_by_name") or {}
    rec = by_name.get(name)
    if isinstance(rec, dict):
        return rec
    # pre-hardening fallback: legacy per-session-ID map (kept read-compatible by D3)
    for sid, ev in (state.get("quota_evidence") or {}).items():
        if isinstance(ev, dict) and ev.get("reset_ts") is not None:
            return ev
    return {}


class QuotaHardeningParsingExtra(unittest.TestCase):
    """Tasks 1.1/1.2 pins beyond the QuotaResetParsing additions (kept separate so the
    earlier class' docstring/tests stay untouched by the architect review)."""

    def test_explicit_grok_quota_banner_is_never_classified_quota(self):
        # R-N21: native Grok carries no usage limit either (same defaults as Codex).
        s = sess("gro1", "errored", running=True, tool="grok", name="architect-backup-grok")
        text = "You've hit your usage limit. Upgrade to Pro, or try again in 2h 15m.\n"
        self.assertNotEqual(w.classify(s, text, True, cfg()), "quota")
        self.assertEqual(w.classify(s, text, True, cfg(quota_exempt=[])), "quota")

    def test_explicit_zone_wins_over_configured_for_ordinal(self):
        ztokyo = datetime(2026, 12, 13, 3, 12, tzinfo=ZoneInfo("Asia/Tokyo")).timestamp()
        text = ("You've hit your usage limit. Try again at "
                "Dec 13th, 2026 3:12 AM (Asia/Tokyo).")
        got = w.parse_quota_reset(text, datetime(2026, 12, 12, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp(),
                                  "Asia/Dhaka")
        self.assertIsNotNone(got)
        self.assertAlmostEqual(got, ztokyo, delta=2)

    def test_out_of_range_day_or_month_returns_none(self):
        now = datetime(2026, 12, 12, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        for stamp in ("Dec 32nd, 2026 3:12 AM", "Feb 30th, 2026 3:12 AM"):
            text = f"You've hit your usage limit. Try again at {stamp}."
            self.assertIsNone(w.parse_quota_reset(text, now, "Asia/Dhaka"), stamp)


class QuotaPerNameEvidence(unittest.TestCase):
    """Task 2.1: name-keyed durable evidence, lazy legacy migration, respawn survival."""

    def _entries2(self):
        return roster(live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "errored",
                   "running": True, "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "errored",
                  "running": True, "archived": False, "alive": True}))

    def test_independent_deadlines_coexist_and_planner_gates_by_name(self):
        # R-N21: Codex carries no quota episode by default; this pin opts the
        # exemption out to keep exercising the per-name deadline machinery.
        c = cfg(quota_timezone="Asia/Dhaka", quota_exempt=[])
        state = {"lease_class_history": {}}
        future = "You've hit your weekly limit · resets Dec 14, 3pm (Asia/Dhaka)"
        past = "You've hit your usage limit. Upgrade to Pro or try again at Dec 13th, 2026 3:12 AM."
        now = datetime(2026, 12, 13, 20, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        w._record_classifications(state, self._entries2(), {"arch1": "quota", "bak1": "quota"},
                                  now, {"arch1": future, "bak1": past}, c)
        by_name = state.get("quota_evidence_by_name") or {}
        self.assertIn("architect", by_name)
        self.assertIn("architect-backup", by_name)
        claude_reset = by_name["architect"]["reset_ts"]
        codex_reset = by_name["architect-backup"]["reset_ts"]
        self.assertGreater(claude_reset, now)
        self.assertLessEqual(codex_reset, now)
        self.assertNotEqual(by_name["architect"]["banner_hash"],
                            by_name["architect-backup"]["banner_hash"])
        # repeated polls do not drift either anchor
        w._record_classifications(state, self._entries2(), {"arch1": "quota", "bak1": "quota"},
                                  now + 600, {"arch1": future, "bak1": past}, c)
        by_name = state.get("quota_evidence_by_name") or {}
        self.assertEqual(by_name["architect"]["reset_ts"], claude_reset)
        self.assertEqual(by_name["architect-backup"]["reset_ts"], codex_reset)
        # planner by-name view: Codex due while Claude gated -> probe targets Codex only
        resets = w._quota_resets_by_name(state)
        self.assertEqual(resets["architect"], claude_reset)
        self.assertEqual(resets["architect-backup"], codex_reset)
        lease = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=7, acked_epoch=7)
        hist = w._record_classifications(state, self._entries2(),
                                         {"arch1": "quota", "bak1": "quota"},
                                         now + 601, {"arch1": future, "bak1": past}, c)
        a = w.plan_lease(lease, self._entries2(), {"arch1": "quota", "bak1": "quota", "cur1": "available"},
                         hist, False, now + 601, {}, [], c, quota_resets_by_name=resets)
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1, a)
        self.assertEqual(probes[0].get("to_name"), "architect-backup")

    def test_respawn_under_same_name_keeps_deadline_and_hash(self):
        # R-N21: exemption opted out (see independent-deadlines pin above).
        c = cfg(quota_timezone="Asia/Dhaka", quota_exempt=[])
        state = {"lease_class_history": {}}
        now = datetime(2026, 12, 13, 20, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        banner = "You've hit your usage limit. Upgrade to Pro or try again at Dec 13th, 2026 3:12 AM."
        first = roster(live_entries(bak1={"name": "architect-backup", "tool": "codex",
                                           "status": "errored", "running": True,
                                           "archived": False, "alive": True}))
        w._record_classifications(state, first, {"bak1": "quota"}, now, {"bak1": banner}, c)
        anchored = (state.get("quota_evidence_by_name") or {})["architect-backup"]
        renames = {"bak9": {"name": "architect-backup", "tool": "codex", "status": "working",
                            "running": True, "archived": False, "alive": True}}
        w._record_classifications(state, renames, {"bak9": "available"}, now + 60, {}, c)
        after = (state.get("quota_evidence_by_name") or {})["architect-backup"]
        self.assertEqual(after["reset_ts"], anchored["reset_ts"])
        self.assertEqual(after["banner_hash"], anchored["banner_hash"])
        self.assertEqual(after["first_ts"], anchored["first_ts"])
        self.assertEqual(after["session_id"], "bak9")

    def test_legacy_session_evidence_migrates_by_name(self):
        c = cfg(quota_timezone="Asia/Dhaka")
        state = {"lease_class_history": {"architect-backup": [[NOW - 4000, "quota"]]},
                 "quota_evidence": {"bak1": {"last_ts": NOW - 100,
                                             "reset_ts": NOW - 500,
                                             "banner_hash": "abc123",
                                             "first_ts": NOW - 4000}}}
        entries = roster(live_entries(bak1={"name": "architect-backup", "tool": "codex",
                                             "status": "idle", "running": True,
                                             "archived": False, "alive": True}))
        w._record_classifications(state, entries, {"bak1": "available"}, NOW, {}, c)
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertEqual(rec.get("reset_ts"), NOW - 500)
        self.assertEqual(rec.get("banner_hash"), "abc123")
        self.assertEqual(rec.get("first_ts"), NOW - 4000)
        self.assertEqual(state["quota_evidence"]["bak1"]["reset_ts"], NOW - 500)


class QuotaProbeGatingHardening(unittest.TestCase):
    """Task 3.3, revised by ops-watchdog-handback-recovery D2: no probe before a
    known future reset; missing deadline -> bounded periodic verification."""

    def backup_lease(self, **extra):
        lease = arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=7, acked_epoch=7)
        lease.update(extra)
        return lease

    def test_future_reset_gates_without_probe(self):
        lease = self.backup_lease()
        # Codex is a brief-available idle standby here (not a probe candidate and
        # not yet sustained-verified), isolating Claude's known future reset.
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 100, "available")]}
        entries = live_entries(arch1={"name": "architect", "tool": "claude", "status": "errored",
                                       "running": True, "archived": False, "alive": True})
        a = plan(lease=lease, entries=entries, hist=hist,
                 cls=classes(arch1="quota", bak1="available", cur1="available"),
                 resets_by_name={"architect": NOW + 3600})
        self.assertNotIn("probe-primary", kinds_of(a))
        self.assertIn("probe-gated", kinds_of(a))
        gated = [x for x in a if x.get("kind") == "probe-gated"]
        self.assertTrue(any(x.get("reason") == "before-reset" for x in gated), gated)

    def test_missing_deadline_gates_no_reset(self):
        # Revised (handback-recovery D2): a missing reset no longer permanently
        # gates probing. Codex carries the live epoch-9 banner with reset_ts=null,
        # so after the budget/interval permit it a bounded probe is issued.
        lease = self.backup_lease()
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota")]}
        entries = live_entries(bak1={"name": "architect-backup", "tool": "codex",
                                      "status": "idle", "running": True,
                                      "archived": False, "alive": True})
        a = plan(lease=lease, entries=entries, hist=hist,
                 cls=classes(arch1="quota", bak1="quota", cur1="available"),
                 resets_by_name={})
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1, a)
        self.assertEqual(probes[0].get("to_name"), "architect")
        self.assertNotIn("probe-gated", kinds_of(a))
        # The unknown-reset path is still budget/interval bounded: once both
        # candidates were probed recently this epoch, neither re-probes.
        spent = self.backup_lease(probe={
            "architect": {"epoch": 7, "n": 1, "t": w.iso_ts(NOW - 60)},
            "architect-backup": {"epoch": 7, "n": 1, "t": w.iso_ts(NOW - 60)}})
        a2 = plan(lease=spent, entries=entries, hist=hist,
                  cls=classes(arch1="quota", bak1="quota", cur1="available"),
                  resets_by_name={})
        self.assertNotIn("probe-primary", kinds_of(a2))

    def test_due_reset_yields_exactly_one_bounded_probe(self):
        lease = self.backup_lease()
        hist = {"architect": [(NOW - 4000, "quota")], "architect-backup": [(NOW - 4000, "quota")]}
        a = plan(lease=lease, hist=hist,
                 cls=classes(arch1="quota", bak1="quota", cur1="available"),
                 resets_by_name={"architect": NOW - 10})
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1)
        self.assertEqual(probes[0].get("to_name"), "architect")
        self.assertEqual(probes[0].get("n"), 1)
        # still bounded: same-epoch second pass inside the cooldown emits no fresh
        # probe for the due target (Codex is quota here -> also recently spent)
        spent = self.backup_lease(probe={
            "architect": {"epoch": 7, "n": 1, "t": w.iso_ts(NOW - 5)},
            "architect-backup": {"epoch": 7, "n": 1, "t": w.iso_ts(NOW - 5)}})
        a2 = plan(lease=spent, hist=hist,
                  cls=classes(arch1="quota", bak1="quota", cur1="available"),
                  resets_by_name={"architect": NOW - 10})
        self.assertNotIn("probe-primary", kinds_of(a2))


class StaleReviewHardeningFixtures(unittest.TestCase):
    """Task 5.1: stale REVIEW surfaced without blocking unrelated work or handback."""

    def test_stale_review_surfaces_alongside_ready_work_in_same_pass(self):
        sessions = [sess("arch", "idle", tool="claude"),
                    sess("w1", "working"),
                    sess("grokx", "dead", running=False, tool="grok", name="architect-backup-grok")]
        now = time.time()
        tasks = [LEASE,
                 task("REV1", "grokx", title="REVIEW hardening"),
                 task("TIMP", state="pending", title="IMPL ready")]
        r, st = assess(sessions, tasks, now=now, lease=arch_lease("arch", "architect"))
        r, st = assess(sessions, tasks, st, now=now + 301, lease=arch_lease("arch", "architect"))
        self.assertIn("stale-claim", kinds(r))
        self.assertIn("ready-not-started", kinds(r))

    def test_other_architect_stale_review_does_not_set_holder_review_held(self):
        # holder Codex is ready to hand back; Grok (not the holder) owns a stale
        # REVIEW, which must not gate the holder's clean checkpoint handback.
        meta = {"epoch": 3, "to_name": "architect", "to_id": "arch1", "from_name": "architect-backup", "t": w.iso_ts(NOW - 60)}
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3,
                           handback_ready=True, handback_ready_meta=meta)
        entries = roster(live_entries(
            arch1={"name": "architect", "tool": "claude", "status": "working", "running": True,
                   "archived": False, "alive": True},
            bak1={"name": "architect-backup", "tool": "codex", "status": "idle", "running": True,
                  "archived": False, "alive": True},
            gro1={"name": "architect-backup-grok", "tool": "grok", "status": "errored", "running": True,
                  "archived": False, "alive": True}))
        review = [{"id": "REV9", "title": "REVIEW x", "state": "in_progress", "owner": "gro1"}]
        a = w.plan_lease(lease, entries, {"arch1": "available", "bak1": "available", "gro1": "quota"},
                         {"architect": [(NOW - 700, "available")]},
                         False, NOW, {"merge_in_progress": False, "clean": True},
                         review, cfg(architects={"primary": "architect",
                                                 "backups": ["architect-backup", "architect-backup-grok"]}))
        self.assertIn("handback", kinds_of(a))


class DirtyTreeHardeningFixtures(unittest.TestCase):
    """Task 5.2: dirty tree preserved across involuntary failover; voluntary handback still gated."""

    def test_involuntary_failover_on_dirty_tree_emits_transfer(self):
        lease = arch_lease("arch1", "architect")
        dirty = {"merge_in_progress": False, "clean": False}
        a = plan(lease=lease, hist=hist_since(NOW - 400, "quota", "architect"),
                 cls=classes(arch1="quota"), git=dirty)
        self.assertIn("transfer", kinds_of(a))
        self.assertNotIn("stash", kinds_of(a))
        self.assertNotIn("commit", kinds_of(a))
        self.assertNotIn("clean-tree", kinds_of(a))

    def test_voluntary_handback_dirty_tree_refused(self):
        meta = {"epoch": 3, "to_name": "architect", "to_id": "arch1", "from_name": "architect-backup", "t": w.iso_ts(NOW - 60)}
        lease = arch_lease(holder="bak1", holder_name="architect-backup", role="backup", epoch=3,
                           state="handback-pending", acked_epoch=3,
                           handback_ready=True, handback_ready_meta=meta)
        a = plan(lease=lease, hist={"architect": [(NOW - 700, "available")]},
                 cls=classes(arch1="available", bak1="available"),
                 git={"merge_in_progress": False, "clean": False})
        self.assertEqual(a[0].get("kind"), "nothing")
        self.assertEqual(a[0].get("reason"), "dirty-tree")
        # merge still refuses with its own reason
        a = plan(lease=lease, hist={"architect": [(NOW - 700, "available")]},
                 cls=classes(arch1="available", bak1="available"),
                 git={"merge_in_progress": True, "clean": True})
        self.assertEqual(a[0].get("kind"), "nothing")
        self.assertEqual(a[0].get("reason"), "merge-in-progress")


class QuotaHardeningContinuation(unittest.TestCase):
    """Task 4.2: single bounded `Continuation:` line."""

    def test_single_bounded_line_for_multi_item_condition(self):
        cond = {
            "queue_state": "active",
            "ready": [{"task": f"T{i:03d}", "title": "x" * 70, "kind": "ready-not-started"}
                      for i in range(40)],
            "blocked_workers": [{"task": f"B{i:03d}", "session": f"s{i}", "kind": "worker-waiting"}
                                for i in range(20)],
            "completed": [{"task": f"C{i:03d}", "title": "y" * 70} for i in range(20)],
            "roadmap_check": False, "checkpoint": None, "eligible": [],
        }
        line = w._continuation_line(cond)
        self.assertLessEqual(len(w.DEFAULTS["continuation_max_len"]), 500) \
            if False else self.assertLessEqual(len(line), w.DEFAULTS["continuation_max_len"])
        self.assertTrue(line.startswith("Continuation:"))
        self.assertNotIn("\n", line)
        self.assertIn("T000", line)
        self.assertIn("+", line)  # overflow is summarised as a count, not full text

    def test_unchanged_fingerprint_and_epoch_resends_nothing(self):
        fx = tempfile.TemporaryDirectory()
        self.addCleanup(fx.cleanup)
        sessions = [sess("arch", "finished", tool="claude"), sess("w1", "working")]
        tasks = [LEASE, task("T1", "w1"), task("T2", state="pending", title="IMPL next")]
        lease = arch_lease("arch", "architect")
        r, st = assess(sessions, tasks, now=10000.0, lease=lease)
        r, _ = assess(sessions, tasks, st, now=10301.0, lease=lease)
        state = {}
        lines, _ = w.plan_notifications(r, state, cfg(), now=20000)
        cont = [l for l in lines if l.startswith("Continuation:")]
        self.assertEqual(len(cont), 1)
        w._record_continuation_send(state, 7, "delivered", 20000)
        lines2, _ = w.plan_notifications(r, state, cfg(), now=20010)
        self.assertEqual([l for l in lines2 if l.startswith("Continuation:")], [])


class QuotaHardeningEndToEnd(unittest.TestCase):
    """Tasks 3.1/3.2/4.1/6.1 through check(): overlay, correlated recovery, refusal
    observability, notify suppression. Deterministic fixture home only."""

    def setUp(self):
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"),
                    "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        w.ensure_home()
        # R-N21: these D1/D5 pins use the Codex backup as the quota-episode member.
        # Codex is quota-exempt by default now, so the pin opts it back in
        # (quota_exempt=[]) and keeps the legacy Cursor roster its holders use.
        w.save_json(w.home() / "config.json",
                    {"quota_timezone": "Asia/Dhaka", "mode": "active", "quota_exempt": [],
                     "architects": {"primary": "architect",
                                    "backups": ["architect-backup", "architect-backup-cursor"]}})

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

    def _clock(self, ts):
        from unittest.mock import patch
        return patch.object(w.time, "time", return_value=ts)

    def _quota_holder_fixture(self, bak_status="working", bak_pane="working...\n",
                              holder="bak1", holder_name="architect-backup", epoch=2):
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", bak_status, running=True, tool="codex", name="architect-backup"),
            sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "pane-bak1.txt").write_text(bak_pane)
        now = datetime(2026, 12, 13, 2, 30, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        w.save_lease(arch_lease(holder, holder_name, role="backup", epoch=epoch,
                                acked_epoch=epoch, since=w.iso_ts(now - 1000),
                                probe={"architect": {"epoch": epoch, "n": 1,
                                                     "t": w.iso_ts(now - 2000),
                                                     "session_id": "arch1",
                                                     "nonce": "n1"}}))
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect": [[now - 4000, "quota"]]},
                     "quota_evidence": {"bak1": {"last_ts": now - 500, "reset_ts": now + 3600,
                                                 "banner_hash": "deadbeefcafe",
                                                 "first_ts": now - 4000}},
                     "quota_evidence_by_name": {"architect-backup": {
                         "last_ts": now - 500, "reset_ts": now + 3600,
                         "banner_hash": "deadbeefcafe", "first_ts": now - 4000,
                         "session_id": "bak1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        return now

    def test_working_with_confirmed_future_quota_stays_quota_and_notify_suppressed(self):
        # task 3.1 + 4.1: Codex holder is `working` but has an uncleared future-reset
        # episode -> classified quota, no notification/continuation delivered.
        now = self._quota_holder_fixture(bak_status="working", bak_pane="working...\n")
        # an actionable ready task against the exhausted holder: finished-holder turn-end
        # makes it immediately actionable (working-only fixture yields no findings/lines)
        snap = json.loads((self.fx / "snapshot.json").read_text())
        for s in snap["sessions"]:
            if s["id"] == "bak1":
                s["status"] = "finished"
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps(
            [LEASE, task("T2", state="pending", title="IMPL next")]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        self.assertEqual(state["architect_classifications"].get("bak1"), "quota", r)
        self.assertEqual([m for m in self.sent() if "Continu" in m["text"]
                          or "devweft-watchdog" in m["text"]], [])
        log = (w.home() / "watchdog.log").read_text()
        self.assertIn('"event":"notify-suppressed"', log)
        self.assertIn("architect-backup", log)
        refusal = (state.get("quota_evidence_by_name") or {}).get("architect-backup", {}).get("last_refusal")
        self.assertTrue(refusal, state.get("quota_evidence_by_name"))

    def test_probe_ack_before_reset_records_refusal_and_does_not_verify(self):
        # task 3.2(b): ack at < reset -> refusal; target stays quota.
        now = self._quota_holder_fixture(bak_status="idle", bak_pane="")
        # correlated pre-reset ack for the backup itself (session+epoch): the shared
        # fixture's probe targets `architect`; re-point it at bak1 with ack_t < reset.
        lease = w.load_lease()
        lease["probe"] = {"architect-backup": {"epoch": 2, "n": 1, "t": w.iso_ts(now - 2000),
                                               "session_id": "bak1", "nonce": "n1",
                                               "ack_t": w.iso_ts(now - 60), "ack_epoch": 2}}
        w.save_lease(lease)
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        self.assertEqual(state["architect_classifications"].get("bak1"), "quota", r)
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertNotIn("verified_ts", rec, rec)
        refusal = rec.get("last_refusal") or {}
        self.assertEqual(refusal.get("reason"), "probe-ack-before-reset", rec)
        log = (w.home() / "watchdog.log").read_text()
        self.assertIn("probe-ack-before-reset", log)

    def test_correlated_recovery_clears_and_survives_handback_epoch(self):
        # task 3.2(a): correlated probe ack at/after reset with unchanged banner.
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        banner = "You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM."
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
            sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "pane-bak1.txt").write_text(banner)
        import hashlib as _h
        sig = _h.sha256(banner.encode()).hexdigest()
        w.save_lease(arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=2,
                                acked_epoch=2, since=w.iso_ts(now - 1000),
                                probe={"architect-backup": {"epoch": 2, "n": 1,
                                                            "t": w.iso_ts(now - 900),
                                                            "session_id": "bak1",
                                                            "nonce": "n9",
                                                            "ack_t": w.iso_ts(now - 60),
                                                            "ack_epoch": 2}}))
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect-backup": [[now - 4000, "quota"]]},
                     "quota_evidence_by_name": {"architect-backup": {
                         "last_ts": now - 500, "reset_ts": now - 3600,
                         "banner_hash": sig, "first_ts": now - 4000, "session_id": "bak1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertIn("verified_ts", rec, rec)
        # handback epoch advance preserves verification
        snap2 = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "working", running=True, tool="codex", name="architect-backup"),
            sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap2))
        (self.fx / "pane-bak1.txt").write_text(banner)
        w.save_lease({**w.load_lease(), "epoch": 3, "acked_epoch": 3,
                      "holder": "bak1", "holder_name": "architect-backup", "role": "backup",
                      "state": "active", "probe": {}})
        with self._clock(now + 120):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        self.assertEqual(state["architect_classifications"].get("bak1"), "available", r)
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertIn("verified_ts", rec, rec)

    def _ack_after_reset_fixture(self, pane):
        # R-B01: probe acked after reset; `pane` is what bak1 shows at check time.
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        banner = "You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM."
        import hashlib as _h
        sig = _h.sha256(banner.encode()).hexdigest()
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "working", running=True, tool="codex", name="architect-backup"),
            sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "pane-bak1.txt").write_text(pane)
        w.save_lease(arch_lease("cur1", "architect-backup-cursor", role="backup", epoch=2,
                                acked_epoch=2, since=w.iso_ts(now - 1000),
                                probe={"architect-backup": {"epoch": 2, "n": 1,
                                                            "t": w.iso_ts(now - 900),
                                                            "session_id": "bak1",
                                                            "nonce": "n9",
                                                            "ack_t": w.iso_ts(now - 60),
                                                            "ack_epoch": 2}}))
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect-backup": [[now - 4000, "quota"]]},
                     "quota_evidence_by_name": {"architect-backup": {
                         "last_ts": now - 500, "reset_ts": now - 3600,
                         "banner_hash": sig, "first_ts": now - 4000, "session_id": "bak1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        return r, state, (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}

    def test_post_reset_ack_verifies_when_banner_scrolled_away(self):
        # R-B01 regression (live 2026-12-13 epoch 10): owner-woken architect's pane no
        # longer shows the banner; the correlated ack must still verify recovery.
        r, state, rec = self._ack_after_reset_fixture("Working on the review...\n")
        self.assertIn("verified_ts", rec, rec)
        self.assertNotEqual(state["architect_classifications"].get("bak1"), "quota", r)

    def test_post_reset_ack_with_new_banner_does_not_verify(self):
        r, state, rec = self._ack_after_reset_fixture(
            "You've hit your usage limit. Try again at 11:55 PM.\n")
        self.assertNotIn("verified_ts", rec, rec)

    def test_holder_epoch_ack_after_reset_verifies_and_holder_is_not_failed_over(self):
        # R-B01 regression (live epoch 11, 2026-12-13): Claude acked epoch 11 after its reset,
        # was never probed as holder, stayed `quota` and was failed over 2 minutes later.
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        snap = {"sessions": [
            sess("arch1", "working", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("Reviewing the change...\n")
        lease = arch_lease("arch1", "architect", epoch=11, acked_epoch=11,
                           since=w.iso_ts(now - 200))
        lease["history"] = [{"epoch": 11, "event": "ack", "t": w.iso_ts(now - 180)}]
        w.save_lease(lease)
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect": [[now - 9000, "quota"]]},
                     "quota_evidence_by_name": {"architect": {
                         "last_ts": now - 400, "reset_ts": now - 600,
                         "banner_hash": "0" * 64, "first_ts": now - 9000, "session_id": "arch1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertIn("verified_ts", rec, rec)
        self.assertNotEqual(state["architect_classifications"].get("arch1"), "quota", r)
        self.assertEqual(w.load_lease()["holder"], "arch1")

    def test_holder_epoch_ack_before_reset_does_not_verify(self):
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        snap = {"sessions": [
            sess("arch1", "working", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("Reviewing the change...\n")
        lease = arch_lease("arch1", "architect", epoch=11, acked_epoch=11,
                           since=w.iso_ts(now - 2000))
        lease["history"] = [{"epoch": 11, "event": "ack", "t": w.iso_ts(now - 1900)}]
        w.save_lease(lease)
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect": [[now - 9000, "quota"]]},
                     "quota_evidence_by_name": {"architect": {
                         "last_ts": now - 400, "reset_ts": now - 600,
                         "banner_hash": "0" * 64, "first_ts": now - 9000, "session_id": "arch1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertNotIn("verified_ts", rec, rec)

    def test_later_failure_after_ack_invalidates_verification(self):
        # task 3.2(c): last_fail after verification discards it.
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        banner = "You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM."
        import hashlib as _h
        sig = _h.sha256(banner.encode()).hexdigest()
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "pane-bak1.txt").write_text(banner)
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", epoch=2,
                                acked_epoch=2, since=w.iso_ts(now - 1000),
                                probe={"architect-backup": {"epoch": 2, "n": 1,
                                                            "t": w.iso_ts(now - 900),
                                                            "session_id": "bak1",
                                                            "nonce": "n9",
                                                            "ack_t": w.iso_ts(now - 1200),
                                                            "ack_epoch": 2}}))
        w.save_json(w.home() / "state.json",
                    {"sessions": {"bak1": {"last_fail": now - 300}},
                     "lease_class_history": {"architect-backup": [[now - 4000, "quota"]]},
                     "quota_evidence_by_name": {"architect-backup": {
                         "last_ts": now - 500, "reset_ts": now - 3600,
                         "banner_hash": sig, "first_ts": now - 4000,
                         "verified_ts": now - 1200, "session_id": "bak1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertNotIn("verified_ts", rec, rec)
        self.assertEqual(state["architect_classifications"].get("bak1"), "quota", r)

    def test_changed_banner_invalidates_verification(self):
        # task 3.2(d): a new banner signature after verification starts a new episode.
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        old_banner = "You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM."
        new_banner = "You've hit your usage limit. Upgrade to Pro or try again at 8:00 PM."
        import hashlib as _h
        sig = _h.sha256(old_banner.encode()).hexdigest()
        snap = {"sessions": [
            sess("arch1", "errored", running=True, tool="claude", name="architect"),
            sess("bak1", "errored", running=True, tool="codex", name="architect-backup"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text("You've hit your usage limit. Try again in 30m.\n")
        (self.fx / "pane-bak1.txt").write_text(new_banner)
        w.save_lease(arch_lease("bak1", "architect-backup", role="backup", epoch=2, acked_epoch=2,
                                since=w.iso_ts(now - 1000)))
        w.save_json(w.home() / "state.json",
                    {"lease_class_history": {"architect-backup": [[now - 4000, "quota"]]},
                     "quota_evidence_by_name": {"architect-backup": {
                         "last_ts": now - 500, "reset_ts": now - 3600,
                         "banner_hash": sig, "first_ts": now - 4000,
                         "verified_ts": now - 1200, "session_id": "bak1"}}})
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect-backup") or {}
        self.assertNotEqual(rec.get("verified_ts"), now - 1200, rec)
        self.assertEqual(rec.get("banner_hash"),
                         _h.sha256(new_banner.encode()).hexdigest())
        self.assertEqual(state["architect_classifications"].get("bak1"), "quota", r)

    def test_status_view_reports_quota_deadline_hash_probe_and_refusal(self):
        # task 6.1: cmd_status per-name view + refusal reasons visible.
        now = self._quota_holder_fixture(bak_status="working", bak_pane="working...\n")
        # the shared fixture's probe targets `architect`; re-point it at the backup
        # whose status view this test asserts (probe n/budget are per-target).
        lease = w.load_lease()
        lease["probe"] = {"architect-backup": {"epoch": 2, "n": 1, "t": w.iso_ts(now - 2000),
                                               "session_id": "bak1", "nonce": "n1"}}
        w.save_lease(lease)
        # finished holder + ready task -> a notification line exists to be suppressed
        snap = json.loads((self.fx / "snapshot.json").read_text())
        for s in snap["sessions"]:
            if s["id"] == "bak1":
                s["status"] = "finished"
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "tasks.json").write_text(json.dumps(
            [LEASE, task("T2", state="pending", title="IMPL next")]))
        with self._clock(now):
            w.check()
        import io, contextlib
        so = io.StringIO()
        with contextlib.redirect_stdout(so):
            self.assertEqual(w.main(["status"]), 0)
        doc = json.loads(so.getvalue())
        view = doc.get("architect_quota") or doc.get("quota_status") or {}
        self.assertIn("architect-backup", view, doc.keys())
        v = view["architect-backup"]
        self.assertEqual(v.get("classification"), "quota")
        self.assertEqual(v.get("session_id"), "bak1")
        self.assertIsNotNone(v.get("reset_ts"))
        self.assertTrue(v.get("banner_hash_prefix"), v)
        self.assertEqual(v.get("probe", {}).get("n"), 1)
        self.assertEqual(v.get("probe", {}).get("budget"), w.DEFAULTS["max_probes"])
        refusal = v.get("last_refusal") or {}
        self.assertIn(refusal.get("reason"), ("notify-suppressed", "probe-gated"), v)
        # raw legacy fields preserved
        self.assertIn("quota_evidence", doc)
        self.assertIn("architect_classifications", doc)


class HandbackRecoveryEpoch9(unittest.TestCase):
    """ops-watchdog-handback-recovery (#111): live epoch-9 defects."""

    GROK_CFG = None

    def grok_cfg(self):
        return cfg(architects={"primary": "architect",
                                "backups": ["architect-backup", "architect-backup-grok"]},
                   backup_tools={"architect-backup": "codex", "architect-backup-grok": "grok"})

    def epoch9_entries(self):
        return {
            "arch1": {"name": "architect", "tool": "claude", "status": "errored",
                      "running": True, "archived": False, "alive": True},
            "bak1": {"name": "architect-backup", "tool": "codex", "status": "idle",
                     "running": True, "archived": False, "alive": True},
            "gro1": {"name": "architect-backup-grok", "tool": "grok", "status": "idle",
                     "running": True, "archived": False, "alive": True},
        }

    def epoch9_lease(self, **extra):
        lease = arch_lease(holder="gro1", holder_name="architect-backup-grok", role="backup",
                           epoch=9, acked_epoch=9, state="active", reason="quota",
                           handback_requested=True, handback_target="architect-backup",
                           handback_target_id="bak1", history=[
                               {"t": w.iso_ts(NOW - 100000), "epoch": 9, "event": "transfer",
                                "from": "bak1", "from_name": "architect-backup",
                                "to": "gro1", "to_name": "architect-backup-grok",
                                "class": "quota", "reason": "quota",
                                "tried": ["architect-backup-cursor", "architect-backup",
                                          "architect-backup-grok"]}])
        lease.update(extra)
        return lease

    def test_epoch9_regression(self):
        # The successful Codex->Grok transfer recorded Codex in `tried`; recovery
        # probing under acked Grok must still consider Codex (priority order puts
        # Claude's unknown-reset quota candidate first, so this also pins D2).
        hist = {"architect": [(NOW - 4000, "quota")],
                "architect-backup": [(NOW - 4000, "quota")],
                "architect-backup-grok": [(NOW - 4000, "available")]}
        a = plan(lease=self.epoch9_lease(), entries=self.epoch9_entries(), hist=hist,
                 cls={"arch1": "quota", "bak1": "quota", "gro1": "available"},
                 cfgd=self.grok_cfg(), resets_by_name={})
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1, a)
        self.assertEqual(probes[0].get("to_name"), "architect")  # Claude unknown reset: bounded probe (D2)
        # Once Claude's probe is spent this epoch, Codex must not be skipped via tried.
        spent = self.epoch9_lease(probe={"architect": {"epoch": 9, "n": 1, "t": w.iso_ts(NOW - 60)}})
        a2 = plan(lease=spent, entries=self.epoch9_entries(), hist=hist,
                  cls={"arch1": "quota", "bak1": "quota", "gro1": "available"},
                  cfgd=self.grok_cfg(), resets_by_name={})
        probes2 = [x for x in a2 if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes2), 1, a2)
        self.assertEqual(probes2[0].get("to_name"), "architect-backup")

    def test_cross_architect_banner_not_under_grok(self):
        codex_hash = "c0dexbannerhash00000000000000000000000000000"
        first_ts = NOW - 9000
        last_ts = NOW - 100
        state = {
            "roster": {"bak1": {"name": "architect-backup", "tool": "codex"},
                       "gro1": {"name": "architect-backup-grok", "tool": "grok"}},
            "quota_evidence": {"bak1": {"last_ts": last_ts, "reset_ts": None,
                                         "banner_hash": codex_hash, "first_ts": first_ts}},
            "quota_evidence_by_name": {"architect-backup-grok": {
                "last_ts": last_ts, "reset_ts": None, "banner_hash": codex_hash,
                "first_ts": first_ts, "session_id": "bak1"}},
        }
        # Defect 3a: sid=None Grok lookup must not return Codex's legacy record.
        self.assertIsNone(w._quota_evidence_for_name(state, "architect-backup-grok", None))
        # Defect 3b: a by-name record carrying another session's banner is reconciled.
        rec = w._quota_evidence_for_name(state, "architect-backup-grok", "gro1") or {}
        self.assertNotEqual(rec.get("banner_hash"), codex_hash)
        self.assertNotEqual(rec.get("first_ts"), first_ts)
        self.assertNotEqual(rec.get("last_ts"), last_ts)
        # Codex's own authoritative record stays intact and resolvable.
        codex = w._quota_evidence_for_name(state, "architect-backup", "bak1") or {}
        self.assertEqual(codex.get("banner_hash"), codex_hash)
        self.assertEqual(codex.get("first_ts"), first_ts)

    def test_grok_to_codex_automatic_handback_plan(self):
        # Grok acked holder, Codex verified available (correlated probe ack), valid
        # readiness meta: planner must advance Grok->Codex, not strand in nothing.
        lease = self.epoch9_lease(
            state="handback-pending",
            probe={"architect-backup": {"epoch": 9, "n": 1, "t": w.iso_ts(NOW - 1000),
                                         "session_id": "bak1", "nonce": "n9",
                                         "ack_t": w.iso_ts(NOW - 900), "ack_epoch": 9}},
            handback_ready=True,
            handback_ready_meta={"epoch": 9, "to_name": "architect-backup", "to_id": "bak1",
                                 "from_name": "architect-backup-grok", "t": w.iso_ts(NOW - 60)})
        hist = {"architect": [(NOW - 4000, "quota")],
                "architect-backup": [(NOW - 4000, "quota"), (NOW - 900, "available")],
                "architect-backup-grok": [(NOW - 4000, "available")]}
        a = plan(lease=lease, entries=self.epoch9_entries(), hist=hist,
                 cls={"arch1": "quota", "bak1": "available", "gro1": "available"},
                 cfgd=self.grok_cfg(), git={"merge_in_progress": False, "clean": True},
                 resets_by_name={"architect": NOW + 3600})
        self.assertIn("handback", kinds_of(a))
        hb = next(x for x in a if x.get("kind") == "handback")
        self.assertEqual(hb.get("to_name"), "architect-backup")
        self.assertEqual(hb.get("to_id"), "bak1")


class WorkingPrimaryRecovery(unittest.TestCase):
    """R-B02 (ops-watchdog-working-primary-recovery): a recovered higher-priority
    architect that is `working` (owner-woken after a quota episode) must become
    eligible for the bounded probe and for verification/handback, without ever
    injecting text mid-turn and without clearing on a new quota banner."""

    def setUp(self):
        orig = w._git_state_for_integration
        w._git_state_for_integration = lambda _cfg: {"merge_in_progress": False, "clean": True}
        self.addCleanup(setattr, w, "_git_state_for_integration", orig)
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name) / "fx"
        self.fx.mkdir()
        self.env = {"DEVWEFT_WATCHDOG_HOME": str(Path(self.tmp.name) / "home"),
                    "DEVWEFT_WATCHDOG_FIXTURE": str(self.fx)}
        self.old = {k: os.environ.get(k) for k in self.env}
        os.environ.update(self.env)
        w.ensure_home()
        w.save_json(w.home() / "config.json", {"quota_timezone": "Asia/Dhaka", "mode": "active"})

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

    def _clock(self, ts):
        from unittest.mock import patch
        return patch.object(w.time, "time", return_value=ts)

    # ---- planner-level: _bounded_probe admits a working quota-history member ----

    def _backup_lease(self, **extra):
        lease = arch_lease("bak1", "architect-backup")
        lease.update({"role": "backup", "epoch": 2, "acked_epoch": 2})
        lease.update(extra)
        return lease

    def test_planner_probes_working_primary_with_passed_reset(self):
        # R-B02 core defect: primary recovered and is `working` (owner-woken);
        # class is available (classify() working) with quota history and a passed
        # reset. The planner must emit exactly one bounded probe for it.
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 900, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        a = plan(lease=self._backup_lease(), hist=hist,
                 cls=classes(arch1="available", bak1="available"),
                 resets_by_name={"architect": NOW - 600})
        probes = [x for x in a if x.get("kind") == "probe-primary"]
        self.assertEqual(len(probes), 1, a)
        self.assertEqual(probes[0].get("to_name"), "architect")
        self.assertEqual(probes[0].get("to_id"), "arch1")

    def test_planner_probe_bounds_apply_to_working_primary(self):
        hist = {"architect": [(NOW - 4000, "quota"), (NOW - 900, "available")],
                "architect-backup": [(NOW - 4000, "available")]}
        # inside probe_interval_s of the last probe: no second probe
        recent = self._backup_lease(probe={"architect": {"epoch": 2, "n": 1,
                                                          "t": w.iso_ts(NOW - 60),
                                                          "session_id": "arch1",
                                                          "nonce": "n1"}})
        a = plan(lease=recent, hist=hist, cls=classes(arch1="available", bak1="available"),
                 resets_by_name={"architect": NOW - 600})
        self.assertNotIn("probe-primary", kinds_of(a))
        # budget spent for this epoch (reserved after the reset, so the
        # due-reset re-fire rule does not apply): no probe
        spent = self._backup_lease(probe={"architect": {"epoch": 2, "n": 12,
                                                         "t": w.iso_ts(NOW - 100),
                                                         "session_id": "arch1",
                                                         "nonce": "n1"}})
        a = plan(lease=spent, hist=hist, cls=classes(arch1="available", bak1="available"),
                 resets_by_name={"architect": NOW - 600})
        self.assertNotIn("probe-primary", kinds_of(a))
        # known future reset still hard-gates the working member
        a = plan(lease=self._backup_lease(), hist=hist,
                 cls=classes(arch1="available", bak1="available"),
                 resets_by_name={"architect": NOW + 3600})
        self.assertNotIn("probe-primary", kinds_of(a))

    def test_working_probe_delivery_is_queued_send_never_type(self):
        # Safety (a): a probe for a *working* target must go via queued `send`
        # (Agent Manager holds it until rest) even for a direct-type tool;
        # an idle target keeps its existing routing. No keys are ever used.
        entries = roster(live_entries(
            arch1={"name": "architect", "tool": "cursor", "status": "working",
                   "running": True, "archived": False, "alive": True}))
        lease = self._backup_lease()
        w.save_lease(lease)
        state = {}
        done = []
        out = w._apply_lease_plan(
            [{"kind": "probe-primary", "to_id": "arch1", "to_name": "architect", "n": 1}],
            lease, state, entries, cfg(), False, done)
        self.assertIsNotNone(out)
        rows = self.sent()
        self.assertEqual(len(rows), 1, rows)
        self.assertEqual(rows[0]["to"], "arch1")
        self.assertEqual(rows[0]["via"], "send")  # never "type" into a working pane
        # idle cursor target: existing direct-type routing is preserved
        entries2 = roster(live_entries(
            arch1={"name": "architect", "tool": "cursor", "status": "idle",
                   "running": True, "archived": False, "alive": True}))
        lease2 = self._backup_lease()
        w.save_lease(lease2)
        (self.fx / "sent.jsonl").write_text("")
        out2 = w._apply_lease_plan(
            [{"kind": "probe-primary", "to_id": "arch1", "to_name": "architect", "n": 1}],
            lease2, {}, entries2, cfg(), False, [])
        self.assertIsNotNone(out2)
        rows2 = self.sent()
        self.assertEqual(len(rows2), 1, rows2)
        self.assertEqual(rows2[0]["via"], "type")

    # ---- end-to-end through check(): sustained working verifies, new banner withholds ----

    def _working_primary_fixture(self, pane, working_since_delta=700, reset_delta=-600,
                                 probe=None, holder="bak1", holder_name="architect-backup",
                                 epoch=2):
        now = datetime(2026, 12, 13, 6, 0, tzinfo=ZoneInfo("Asia/Dhaka")).timestamp()
        old_banner = "You've hit your usage limit. Upgrade to Pro or try again at 4:40 PM."
        import hashlib as _h
        sig = _h.sha256(old_banner.encode()).hexdigest()
        snap = {"sessions": [
            sess("arch1", "working", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
            sess("cur1", "idle", running=True, tool="cursor", name="architect-backup-cursor"),
        ], "terminals": []}
        (self.fx / "snapshot.json").write_text(json.dumps(snap))
        (self.fx / "pane-arch1.txt").write_text(pane)
        (self.fx / "pane-bak1.txt").write_text("idle\n")
        (self.fx / "pane-cur1.txt").write_text("idle\n")
        lease = arch_lease(holder, holder_name, role="backup", epoch=epoch,
                           acked_epoch=epoch, since=w.iso_ts(now - 1000))
        if probe is not None:
            lease["probe"] = probe
        w.save_lease(lease)
        state = {"lease_class_history": {"architect": [[now - 4000, "quota"]]},
                 "quota_evidence_by_name": {"architect": {
                     "last_ts": now - 500, "reset_ts": now + reset_delta,
                     "banner_hash": sig, "first_ts": now - 4000, "session_id": "arch1"}},
                 "working_runs": {"architect": now - working_since_delta}}
        w.save_json(w.home() / "state.json", state)
        (self.fx / "tasks.json").write_text(json.dumps([LEASE]))
        return now

    def test_sustained_working_primary_no_new_banner_verifies(self):
        # R-B02 end-to-end: owner-woken primary, working for >= handback_stable_s
        # after its reset, pane shows no banner -> verified and handed back path.
        now = self._working_primary_fixture("Reviewing the change...\n")
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertIn("verified_ts", rec, rec)
        self.assertEqual(state["architect_classifications"].get("arch1"), "available", r)
        # handback path is engaged (pending toward the recovered primary)
        lease = w.load_lease()
        self.assertEqual(lease.get("state"), "handback-pending", lease)
        self.assertEqual(lease.get("handback_target"), "architect", lease)
        log = (w.home() / "watchdog.log").read_text()
        self.assertIn("working-recovery", log)

    def test_sustained_working_primary_with_new_banner_not_verified(self):
        # Safety (b): a NEW banner (different signature) still withholds
        # verification from sustained working, exactly as in R-B01.
        now = self._working_primary_fixture(
            "You've hit your usage limit. Try again at 11:55 PM.\n")
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertNotIn("verified_ts", rec, rec)
        self.assertNotEqual(state["architect_classifications"].get("arch1"), "available", r)
        lease = w.load_lease()
        self.assertNotEqual(lease.get("handback_target"), "architect", lease)

    def test_brief_working_primary_not_verified(self):
        # Brief working (< handback_stable_s) never verifies on the sustained
        # path alone: the D1 overlay keeps it `quota` and no handback starts.
        now = self._working_primary_fixture("Reviewing the change...\n",
                                            working_since_delta=120)
        with self._clock(now):
            r = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertNotIn("verified_ts", rec, rec)
        self.assertEqual(state["architect_classifications"].get("arch1"), "quota", r)

    def test_working_primary_probe_then_ack_verifies_e2e(self):
        # Primary mechanism (option 2): the queued probe reserves a nonce for
        # the working primary; its correlated ack after the reset verifies it
        # (R-B01 rules) and the handback path engages.
        now = self._working_primary_fixture("Working on the review...\n",
                                            working_since_delta=120)
        with self._clock(now):
            r1 = w.check()
        lease = w.load_lease()
        pr = (lease.get("probe") or {}).get("architect") or {}
        self.assertTrue(pr.get("nonce"), lease.get("probe"))
        self.assertEqual(pr.get("session_id"), "arch1")
        probe_sends = [m for m in self.sent() if "Availability probe" in m["text"]]
        self.assertEqual(len(probe_sends), 1, self.sent())
        self.assertEqual(probe_sends[0]["via"], "send")
        # brief working alone must not have verified yet
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertNotIn("verified_ts", rec, rec)
        # correlated ack from the probed session itself (clock patched so the
        # recorded ack time is deterministic relative to the fixture reset)
        from unittest.mock import patch
        with self._clock(now + 30), patch.dict(os.environ, {"AGENT_MANAGER_SESSION_ID": "arch1"}):
            self.assertEqual(w.main(["lease", "probe-ack", "--nonce", pr["nonce"]]), 0)
        with self._clock(now + 60):
            r2 = w.check()
        state = w.load_json(w.home() / "state.json", {})
        rec = (state.get("quota_evidence_by_name") or {}).get("architect") or {}
        self.assertIn("verified_ts", rec, rec)
        self.assertNotEqual(state["architect_classifications"].get("arch1"), "quota", r2)
        lease2 = w.load_lease()
        self.assertEqual(lease2.get("state"), "handback-pending", lease2)
        self.assertEqual(lease2.get("handback_target"), "architect", lease2)
        # no message storm: still exactly one probe send after the second pass
        probe_sends2 = [m for m in self.sent() if "Availability probe" in m["text"]]
        self.assertEqual(len(probe_sends2), 1, self.sent())


class ArchitectActivationProtocol(unittest.TestCase):
    """R-B04 (MM-02): instruction-revision digest + acked-instructions lease field.

    Digest is sha256 over the four common instruction files in fixed order.
    `lease ack --instructions <digest>` records `acked_instructions`; `lease
    check`/`status` report matched/mismatch/not-acknowledged; a mismatch
    produces exactly one bounded queued notice per new digest and never fails
    over or revokes the lease. Legacy ack (no argument) is reported but not
    punished. All fixtures: scratch watchdog home + scratch instruction tree."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name) / "home"
        self.root = Path(self.tmp.name) / "repo"
        for rel in w.INSTRUCTION_FILES:
            p = self.root / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(f"content of {rel}\n")
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID",
            "DEVWEFT_WATCHDOG_FIXTURE", "DEVWEFT_INSTRUCTIONS_ROOT")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.home)
        os.environ["DEVWEFT_INSTRUCTIONS_ROOT"] = str(self.root)
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)
        w.ensure_home()
        w.save_json(w.home() / "state.json", {"roster": {
            "arch1": {"name": "architect", "tool": "claude"},
            "bak1": {"name": "architect-backup", "tool": "codex"},
            "grk1": {"name": "architect-backup-grok", "tool": "grok"},
        }})

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def cli(self, *argv):
        import io, contextlib
        old = dict(os.environ)
        so, se = io.StringIO(), io.StringIO()
        try:
            with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
                rc = w.main(list(argv))
        finally:
            os.environ.clear()
            os.environ.update(old)
        return rc, so.getvalue(), se.getvalue()

    def _digest(self):
        return w.instruction_digest(self.root)[0]

    def test_register_section_edits_do_not_change_digest(self):
        p = self.root / "docs/planning/MASTER-PROGRAMME.md"
        p.write_text("# Programme\nrules A\n## 4. Master task register\n| R-1 | Backlog |\n## 5. Owner\nrules B\n")
        before = self._digest()
        p.write_text("# Programme\nrules A\n## 4. Master task register\n| R-1 | Integrated |\n| R-2 | new |\n## 5. Owner\nrules B\n")
        self.assertEqual(before, self._digest())  # status-only edit: no re-ack notice
        p.write_text("# Programme\nrules A CHANGED\n## 4. Master task register\n| R-1 | Integrated |\n| R-2 | new |\n## 5. Owner\nrules B\n")
        self.assertNotEqual(before, self._digest())  # instruction edit outside the register

    def test_digest_stable_order_fixed_and_readonly(self):
        # stable: same tree -> same aggregate, twice
        d1, per1 = w.instruction_digest(self.root)
        d2, per2 = w.instruction_digest(self.root)
        self.assertEqual(d1, d2)
        self.assertEqual(per1, per2)
        # order-fixed: exactly the four files, in the specified order
        self.assertEqual([rel for rel, _ in per1], list(w.INSTRUCTION_FILES))
        # per-file hash is the plain sha256 of the file bytes
        import hashlib as _h
        for rel, hx in per1:
            self.assertEqual(hx, _h.sha256((self.root / rel).read_bytes()).hexdigest())
        # aggregate is sha256 over "<relpath>\n<hex>\n" lines in order
        agg = _h.sha256("".join(f"{rel}\n{hx}\n" for rel, hx in per1).encode()).hexdigest()
        self.assertEqual(d1, agg)
        # CLI: `instructions digest` prints digest + per-file lines, writes nothing
        rc, out, err = self.cli("instructions", "digest")
        self.assertEqual(rc, 0, err)
        self.assertIn(f"digest: {d1}", out)
        for rel, hx in per1:
            self.assertIn(f"{hx}  {rel}", out)
        self.assertIsNone(w.load_lease())  # read-only: no lease file created

    def test_digest_changes_when_any_listed_file_changes(self):
        base, per_base = w.instruction_digest(self.root)
        for rel in w.INSTRUCTION_FILES:
            p = self.root / rel
            orig = p.read_bytes()
            p.write_bytes(orig + b"X")
            try:
                d, per = w.instruction_digest(self.root)
                self.assertNotEqual(d, base, rel)
                changed = [r for (r, h), (_, hb) in zip(per, per_base) if h != hb]
                self.assertEqual(changed, [rel], rel)
            finally:
                p.write_bytes(orig)
        self.assertEqual(w.instruction_digest(self.root)[0], base)

    def test_ack_with_instructions_matched_in_check_and_status(self):
        self.cli("lease", "init", "--session", "arch1")
        d = self._digest()
        rc, out, err = self.cli("lease", "ack", "--session", "arch1", "--instructions", d)
        self.assertEqual(rc, 0, err)
        lease = w.load_lease()
        self.assertEqual(lease.get("acked_instructions"), d)
        self.assertEqual(lease.get("acked_epoch"), lease.get("epoch"))
        rc, out, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 0)
        self.assertIn("instructions: matched", out)
        rc, out, _ = self.cli("lease", "check", "--session", "bak1")  # non-holder: unchanged refusal
        self.assertEqual(rc, 3)
        rc, out, err = self.cli("status")
        self.assertEqual(rc, 0, err)
        doc = json.loads(out)
        self.assertEqual(doc["lease"]["acked_instructions"], d)
        self.assertEqual(doc["lease"]["instructions"], "matched")

    def test_legacy_ack_reported_not_acknowledged_not_punished(self):
        self.cli("lease", "init", "--session", "arch1")
        rc, out, err = self.cli("lease", "ack", "--session", "arch1")  # no --instructions
        self.assertEqual(rc, 0, err)
        self.assertFalse(w.load_lease().get("acked_instructions"))
        rc, out, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 0)  # full authority kept
        self.assertIn("instructions: not acknowledged", out)
        rc, out, _ = self.cli("status")
        doc = json.loads(out)
        self.assertEqual(doc["lease"]["instructions"], "not acknowledged")
        # no mismatch finding and no failover planning on this ground alone
        r, _ = assess([sess("arch1", tool="claude", name="architect")], [],
                      lease=w.load_lease())
        self.assertNotIn("instructions-mismatch", kinds(r))
        self.assertEqual(r["blockers"], [])

    def test_mismatch_one_notice_per_digest_no_failover_then_reack(self):
        self.cli("lease", "init", "--session", "arch1")
        d0 = self._digest()
        self.cli("lease", "ack", "--session", "arch1", "--instructions", d0)
        lease0 = w.load_lease()
        # one listed file changes after the ack -> mismatch against acked digest
        (self.root / "AGENTS.md").write_text("changed instructions\n")
        d1 = self._digest()
        self.assertNotEqual(d1, d0)
        rc, out, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertEqual(rc, 0)
        self.assertIn("instructions: mismatch", out)
        self.assertIn("AGENTS.md", out)
        rc, out, _ = self.cli("status")
        doc = json.loads(out)
        self.assertEqual(doc["lease"]["instructions"], "mismatch")
        self.assertEqual(doc["lease"]["instructions_changed"], ["AGENTS.md"])
        # assess(): exactly one finding, text names changed file + re-ack, not a blocker
        sessions = [sess("arch1", tool="claude", name="architect")]
        r, state = assess(sessions, [], lease=w.load_lease())
        mm = [f for f in r["findings"] if f["kind"] == "instructions-mismatch"]
        self.assertEqual(len(mm), 1, r["findings"])
        self.assertEqual(mm[0]["key"], f"instructions-mismatch:{d1}")
        self.assertIn("instructions changed since your ack: re-read AGENTS.md and re-ack",
                      mm[0]["text"])
        self.assertEqual(r["blockers"], [])
        # one notice per digest through plan_notifications; repeats stay silent
        lines1, _ = w.plan_notifications(r, state, cfg())
        notice = [ln for ln in lines1 if "instructions changed since your ack" in ln]
        self.assertEqual(len(notice), 1, lines1)
        r2, state = assess(sessions, [], state=state, lease=w.load_lease())
        lines2, _ = w.plan_notifications(r2, state, cfg())
        self.assertEqual([ln for ln in lines2 if "instructions changed" in ln], [])
        # a second change = a new digest = exactly one more notice
        (self.root / "docs/operations/WORKER-PROCEDURE.md").write_text("changed again\n")
        d2 = self._digest()
        r3, state = assess(sessions, [], state=state, lease=w.load_lease())
        lines3, _ = w.plan_notifications(r3, state, cfg())
        notice3 = [ln for ln in lines3 if "instructions changed since your ack" in ln]
        self.assertEqual(len(notice3), 1, lines3)
        self.assertIn("AGENTS.md", notice3[0])
        self.assertIn("docs/operations/WORKER-PROCEDURE.md", notice3[0])
        # mismatch alone never fails over: planner sees a healthy acked holder
        planned = w.plan_lease(w.load_lease(), {}, {}, {}, False, time.time(),
                               {"merge_in_progress": False, "clean": True}, [], cfg())
        self.assertEqual([a.get("kind") for a in planned], ["nothing"], planned)
        # re-ack with the current digest clears the mismatch everywhere
        rc, out, err = self.cli("lease", "ack", "--session", "arch1", "--instructions", d2)
        self.assertEqual(rc, 0, err)
        rc, out, _ = self.cli("lease", "check", "--session", "arch1")
        self.assertIn("instructions: matched", out)
        r4, _ = assess(sessions, [], lease=w.load_lease())
        self.assertNotIn("instructions-mismatch", kinds(r4))
        self.assertEqual(w.load_lease()["epoch"], lease0["epoch"])
        self.assertEqual(w.load_lease()["holder"], lease0["holder"])

    def test_activation_protocol_identical_for_all_runtimes(self):
        # The documented protocol commands are runtime-agnostic: same strings
        # for Claude/Codex/Grok holders (verified via lease check/ack flows).
        # Handover resolves sessions through the fixture snapshot (never live AM).
        fx = Path(self.tmp.name) / "fx"
        fx.mkdir(exist_ok=True)
        (fx / "snapshot.json").write_text(json.dumps({"sessions": [
            {"id": "arch1", "name": "architect", "tool": "claude", "status": "idle",
             "running": True, "archived": False},
            {"id": "bak1", "name": "architect-backup", "tool": "codex", "status": "idle",
             "running": True, "archived": False},
            {"id": "grk1", "name": "architect-backup-grok", "tool": "grok", "status": "idle",
             "running": True, "archived": False},
        ]}))
        (fx / "tasks.json").write_text("[]")
        (fx / "git.json").write_text(json.dumps({"merge_in_progress": False, "clean": True}))
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(fx)
        w.save_json(w.home() / "config.json", {
            "mode": "observe",
            "architects": {"primary": "architect",
                           "backups": ["architect-backup", "architect-backup-grok"]},
            "backup_tools": {"architect-backup": "codex", "architect-backup-grok": "grok"}})
        for sid, _name in (("arch1", "architect"), ("bak1", "architect-backup"),
                           ("grk1", "architect-backup-grok")):
            self.cli("lease", "init", "--session", sid)
            rc, out, err = self.cli("lease", "ack", "--session", sid,
                                    "--instructions", self._digest())
            self.assertEqual(rc, 0, (sid, err))
            rc, out, _ = self.cli("lease", "check", "--session", sid)
            self.assertEqual(rc, 0, sid)
            self.assertIn("instructions: matched", out)
            # hand the lease on so the next runtime is the holder
            nxt = {"arch1": "bak1", "bak1": "grk1"}.get(sid)
            if nxt:
                rc, _, err = self.cli("lease", "handover", "--to",
                                      {"bak1": "architect-backup",
                                       "grk1": "architect-backup-grok"}[nxt],
                                      "--session", sid)
                self.assertEqual(rc, 0, (sid, err))


# ----------------------------------------------------------------------------- watchdog auto-dispatch (R-B08)

class DispatchDecision(unittest.TestCase):
    """Pure dispatch_decision() fixture tests: no I/O, no Agent Manager."""

    NOW = 2000.0

    def _cfg(self, **over):
        c = dict(w.DEFAULTS)
        c["mode"] = "active"  # fixtures exercise the active gates unless overridden
        c.update(over)
        return c

    def _entry(self, impl="T-old", added="2026-01-01T00:00:00+0000", state="queued", **over):
        e = {"impl": impl, "review": "R-" + impl, "slug": "slug-" + impl.lower(),
             "branch": f"task/{impl}-slug", "worktree": f"{ROOT}/slug-{impl.lower()}",
             "added_at": added, "launches": 0, "revives": 0, "sessions": [], "state": state}
        e.update(over)
        return e

    def _task(self, tid, state="pending", **over):
        t = {"id": tid, "title": f"IMPL {tid}", "state": state, "owner": None, "blocked": False}
        t.update(over)
        return t

    def decide(self, entries=None, tasks=None, sessions=None, state=None, lease_ok=True,
               paused=False, dispatch_paused=False, avail=20.0, load1=0.5, ncpu=8,
               cfg_over=None, last_launch=None, now=None):
        state = {} if state is None else state
        if last_launch is not None:
            state["dispatch_last_launch"] = last_launch
        lease = ({"holder": "arch1", "holder_name": "architect", "epoch": 3,
                  "state": "active", "acked_epoch": 3} if lease_ok else None)
        return w.dispatch_decision({"sessions": sessions or []},
                                   tasks if tasks is not None else [self._task("T-old")],
                                   entries if entries is not None else [self._entry()],
                                   state, self._cfg(**(cfg_over or {})), self.NOW if now is None else now,
                                   avail, load1, ncpu, lease=lease, paused=paused,
                                   dispatch_paused=dispatch_paused)

    def kinds(self, d):
        return [a["kind"] for a in d["actions"]]

    def reasons_text(self, d):
        return " ".join(d.get("reasons") or []) + " " + " ".join(x.get("reason", "") for x in d.get("deferred") or [])

    def test_config_defaults(self):
        # Isolated home: the live watchdog config legitimately overrides defaults
        # (e.g. max_workers=8), so defaults are only observable with no config file.
        with tempfile.TemporaryDirectory() as d, \
                patch.dict(os.environ, {"DEVWEFT_WATCHDOG_HOME": d}):
            c = w.load_config()
        self.assertEqual(c["max_workers"], 4)
        self.assertEqual(c["worker_reserve_gib"], 2.0)
        self.assertEqual(c["dispatch_spacing_s"], 180)
        self.assertEqual(c["stall_grace_s"], 600)
        self.assertEqual(c["idle_release_s"], 300)
        self.assertTrue(str(c["worktrees_root"]).endswith("DevWeft-worktrees"))

    def test_happy_launch_oldest_first_one_per_check(self):
        entries = [self._entry("T-new", added="2026-01-02T00:00:00+0000"),
                   self._entry("T-old", added="2026-01-01T00:00:00+0000")]
        tasks = [self._task("T-new"), self._task("T-old")]
        d = self.decide(entries=entries, tasks=tasks)
        launches = [a for a in d["actions"] if a["kind"] in ("launch", "relaunch")]
        self.assertEqual(len(launches), 1)
        self.assertEqual(launches[0]["impl"], "T-old")

    def test_memory_level_and_reserve_defer(self):
        for avail in (5.0, 7.0):  # reduced level; and normal level failing the reserve gate
            d = self.decide(avail=avail)
            self.assertNotIn("launch", self.kinds(d), avail)
            self.assertIn("memory", self.reasons_text(d))

    def test_load_gate_defers(self):
        d = self.decide(load1=8.0, ncpu=8)
        self.assertNotIn("launch", self.kinds(d))
        self.assertIn("load", self.reasons_text(d))

    def test_max_workers_gate_defers(self):
        sessions = [sess(f"w{i}", "working", name=f"impl-w{i}") for i in range(4)]
        sessions.append(sess("w9", "working", name="impl-archived", archived=True))
        d = self.decide(sessions=sessions)
        self.assertEqual(d["live_workers"], 4)
        self.assertNotIn("launch", self.kinds(d))
        self.assertIn("max_workers", self.reasons_text(d))

    def test_spacing_gate_defers_then_allows(self):
        d = self.decide(last_launch=self.NOW - 60)
        self.assertNotIn("launch", self.kinds(d))
        self.assertIn("spacing", self.reasons_text(d))
        d = self.decide(last_launch=self.NOW - 180)
        self.assertIn("launch", self.kinds(d))

    def test_paused_observe_dispatch_paused_and_lease_invalid_defer(self):
        cases = [dict(paused=True), dict(cfg_over={"mode": "observe"}),
                 dict(dispatch_paused=True), dict(lease_ok=False)]
        for kw in cases:
            d = self.decide(**kw)
            self.assertNotIn("launch", self.kinds(d), kw)
            self.assertTrue(d["reasons"] or d["deferred"], kw)

    def test_dependency_gating_skips_to_oldest_eligible(self):
        entries = [self._entry("T-blocked", added="2026-01-01T00:00:00+0000"),
                   self._entry("T-free", added="2026-01-02T00:00:00+0000")]
        tasks = [self._task("T-blocked", depends_on=["T-dep"]), self._task("T-dep", state="pending"),
                 self._task("T-free")]
        d = self.decide(entries=entries, tasks=tasks)
        launches = [a for a in d["actions"] if a["kind"] == "launch"]
        self.assertEqual([a["impl"] for a in launches], ["T-free"])
        d = self.decide(entries=entries[:1], tasks=tasks)
        self.assertNotIn("launch", self.kinds(d))
        self.assertIn("dependencies", self.reasons_text(d).lower())

    def test_relaunch_released_task(self):
        e = self._entry(state="launched", launches=1, sessions=["old1"])
        sessions = [sess("old1", "finished", running=False, name="impl-old")]
        d = self.decide(entries=[e], sessions=sessions)
        self.assertIn("relaunch", self.kinds(d))

    def test_relaunch_limit_escalates(self):
        e = self._entry(state="launched", launches=3, sessions=["old1"])
        sessions = [sess("old1", "finished", running=False, name="impl-old")]
        d = self.decide(entries=[e], sessions=sessions)
        self.assertIn("escalate", self.kinds(d))
        self.assertNotIn("relaunch", self.kinds(d))

    def test_revive_ended_claim_after_stall_grace(self):
        e = self._entry(state="launched", launches=1, sessions=["old1"])
        tasks = [self._task("T-old", state="in_progress", owner="old1")]
        sessions = [sess("old1", "finished", running=False, name="impl-old")]
        state = {"sessions": {"old1": {"last_fail": self.NOW - 700}}}
        d = self.decide(entries=[e], tasks=tasks, sessions=sessions, state=state)
        revives = [a for a in d["actions"] if a["kind"] == "revive"]
        self.assertEqual(len(revives), 1)
        self.assertEqual(revives[0]["session"], "old1")

    def test_revive_waits_for_stall_grace_and_skips_working_holder(self):
        e = self._entry(state="launched", launches=1, sessions=["old1"])
        tasks = [self._task("T-old", state="in_progress", owner="old1")]
        sessions = [sess("old1", "finished", running=False, name="impl-old")]
        state = {"sessions": {"old1": {"last_fail": self.NOW - 100}}}
        d = self.decide(entries=[e], tasks=tasks, sessions=sessions, state=state)
        self.assertNotIn("revive", self.kinds(d))
        working = [sess("old1", "working", running=True, name="impl-old")]
        state = {"sessions": {"old1": {"last_fail": self.NOW - 700}}}
        d = self.decide(entries=[e], tasks=tasks, sessions=working, state=state)
        self.assertNotIn("revive", self.kinds(d))

    def test_revive_limit_escalates(self):
        e = self._entry(state="launched", launches=1, revives=2, sessions=["old1"])
        tasks = [self._task("T-old", state="in_progress", owner="old1")]
        sessions = [sess("old1", "dead", running=False, name="impl-old")]
        state = {"sessions": {"old1": {"last_fail": self.NOW - 700}}}
        d = self.decide(entries=[e], tasks=tasks, sessions=sessions, state=state)
        self.assertIn("escalate", self.kinds(d))
        self.assertNotIn("revive", self.kinds(d))

    def test_idle_release_dispatched_done_worker(self):
        e = self._entry(state="launched", launches=1, sessions=["s1"])
        tasks = [self._task("T-old", state="done")]
        sessions = [sess("s1", "finished", running=True, name="impl-old")]
        state = {"first_seen": {"idle-release:s1": self.NOW - 400}}
        d = self.decide(entries=[e], tasks=tasks, sessions=sessions, state=state)
        releases = [a for a in d["actions"] if a["kind"] == "idle-release"]
        self.assertEqual([a["session"] for a in releases], ["s1"])

    def test_idle_release_no_claim_impl_worker(self):
        sessions = [sess("s2", "idle", running=True, name="impl-orphan")]
        state = {"first_seen": {"idle-release:s2": self.NOW - 400}}
        d = self.decide(sessions=sessions, state=state)
        self.assertIn("s2", [a["session"] for a in d["actions"] if a["kind"] == "idle-release"])

    def test_idle_release_exclusions(self):
        holder_tasks = [self._task("T-old"), self._task("T-held", state="in_progress", owner="s-held")]
        sessions = [
            sess("arch1", "idle", running=True, tool="claude", name="architect"),
            sess("bak1", "idle", running=True, tool="codex", name="architect-backup"),
            sess("term1", "idle", running=True, tool="codex", name="devweft-watchdog"),
            sess("s-held", "idle", running=True, name="impl-held"),
            sess("s-work", "working", running=True, name="impl-working"),
            sess("s-new", "idle", running=True, name="impl-new"),
        ]
        state = {"first_seen": {f"idle-release:{s['id']}": self.NOW - 400 for s in sessions}}
        d = self.decide(tasks=holder_tasks, sessions=sessions, state=state)
        released = [a["session"] for a in d["actions"] if a["kind"] == "idle-release"]
        # Every excluded session is protected; s-new is the one genuinely
        # releasable no-claim impl worker (covered as an inclusion elsewhere).
        self.assertEqual(released, ["s-new"])

    def test_done_and_paused_entries(self):
        e = self._entry(state="launched", launches=1, sessions=["s1"])
        d = self.decide(entries=[e], tasks=[self._task("T-old", state="done")],
                        sessions=[sess("s1", "finished", running=False, name="impl-old")])
        self.assertIn("done", self.kinds(d))
        e = self._entry(state="paused")
        d = self.decide(entries=[e])
        self.assertEqual(d["actions"], [])


class DispatchCli(unittest.TestCase):
    """`dispatch add|list|remove|pause|resume` validation against fixture tasks."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = self.tmp.name
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        w.ensure_home()
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        (self.fixture / "tasks.json").write_text(json.dumps([
            {"id": "T1", "title": "IMPL one", "state": "pending", "owner": None, "blocked": False},
            {"id": "T2", "title": "IMPL done", "state": "done", "owner": None, "blocked": False},
        ]))
        (self.fixture / "snapshot.json").write_text(json.dumps({"sessions": [
            {"id": "arch1", "name": "architect", "tool": "claude", "status": "idle",
             "running": True, "archived": False}]}))
        self.root = Path(self.tmp.name) / "worktrees"
        w.save_json(w.home() / "config.json", {"worktrees_root": str(self.root)})

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def cli(self, *argv):
        import io, contextlib
        so, se = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(so), contextlib.redirect_stderr(se):
            rc = w.main(list(argv))
        return rc, so.getvalue(), se.getvalue()

    def add(self, *extra):
        return self.cli("dispatch", "add", "T1", "--review", "R1", "--slug", "my-task", *extra)

    def test_add_valid_list_and_permissions(self):
        rc, out, err = self.add()
        self.assertEqual(rc, 0, err)
        entry = json.loads(out)
        self.assertEqual(entry["branch"], "task/T1-my-task")
        self.assertTrue(entry["worktree"].startswith(str(self.root) + os.sep))
        self.assertEqual(os.stat(w.home() / "dispatch.json").st_mode & 0o777, 0o600)
        rc, out, _ = self.cli("dispatch", "list")
        self.assertEqual(rc, 0)
        doc = json.loads(out)
        self.assertEqual([e["impl"] for e in doc["entries"]], ["T1"])
        self.assertFalse(doc["paused"])

    def test_add_refusals_leave_list_unchanged(self):
        cases = [
            ("dispatch", "add", "NOPE", "--slug", "my-task"),
            ("dispatch", "add", "T2", "--slug", "my-task"),
            ("dispatch", "add", "T1", "--slug", "Bad_Slug"),
            ("dispatch", "add", "T1", "--slug", "my-task", "--branch", "main"),
            ("dispatch", "add", "T1", "--slug", "my-task", "--worktree", "/tmp/evil-wt"),
        ]
        for argv in cases:
            rc, _, err = self.cli(*argv)
            self.assertNotEqual(rc, 0, (argv, err))
            self.assertEqual(w.load_dispatch()["entries"], [], argv)

    def test_add_duplicate_refused(self):
        rc, _, err = self.add()
        self.assertEqual(rc, 0, err)
        rc, _, _ = self.add()
        self.assertNotEqual(rc, 0)
        self.assertEqual(len(w.load_dispatch()["entries"]), 1)

    def test_remove_and_pause_resume(self):
        self.assertEqual(self.add()[0], 0)
        rc, _, err = self.cli("dispatch", "pause")
        self.assertEqual(rc, 0, err)
        self.assertTrue(w.load_dispatch()["paused"])
        rc, _, err = self.cli("dispatch", "resume")
        self.assertEqual(rc, 0, err)
        self.assertFalse(w.load_dispatch()["paused"])
        rc, _, err = self.cli("dispatch", "remove", "T1")
        self.assertEqual(rc, 0, err)
        self.assertEqual(w.load_dispatch()["entries"], [])
        rc, _, _ = self.cli("dispatch", "remove", "T1")
        self.assertNotEqual(rc, 0)


class DispatchExecutor(unittest.TestCase):
    """Action execution: constant tool/model, worktree creation, logs, dry-run safety."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(Path(self.tmp.name) / "home")
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        w.ensure_home()
        self.lease = {"holder": "arch1", "holder_name": "architect", "epoch": 1, "state": "active"}

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _entry(self, **over):
        e = {"impl": "T1", "review": "R1", "slug": "my-task", "branch": "task/T1-my-task",
             "worktree": str(Path(self.tmp.name) / "worktrees" / "my-task"),
             "added_at": "2026-01-01T00:00:00+0000", "launches": 0, "revives": 0,
             "sessions": [], "state": "queued"}
        e.update(over)
        return e

    def _cfg(self, **over):
        c = dict(w.DEFAULTS)
        c["roots"] = [self.tmp.name]
        c["mode"] = "active"
        c.update(over)
        return c

    def _fixture_lines(self, name):
        p = self.fixture / name
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def test_spawn_argv_carries_constant_tool_and_model(self):
        wt = Path(self._entry()["worktree"])
        wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        captured = []

        def fake_run(cmd, **kw):
            captured.append(list(cmd))
            if cmd[:2] == ["agent-manager", "read"]:  # R-N17 verify: correct footer
                return subprocess.CompletedProcess(
                    cmd, 0, stdout="┃  Build · Coding Free Fallback OmniRoute\n", stderr="")
            return subprocess.CompletedProcess(cmd, 0, stdout=json.dumps({"id": "ses99"}), stderr="")

        orig = w.subprocess.run
        os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)  # exercise the live argv path
        w.subprocess.run = fake_run
        try:
            entry = self._entry()
            w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                       [entry], {}, self._cfg(model_verify_timeout_s=0.05),
                                       self.lease, 2000.0)
        finally:
            w.subprocess.run = orig
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        self.assertTrue(captured)
        cmd = captured[0]
        self.assertEqual(cmd[:2], ["agent-manager", "spawn"])
        self.assertIn("--tool", cmd)
        self.assertEqual(cmd[cmd.index("--tool") + 1], "opencode")
        self.assertEqual(cmd[cmd.index("--model") + 1], "omniroute/coding-free-fallback")
        self.assertEqual((entry["launches"], entry["state"], entry["sessions"]), (1, "launched", ["ses99"]))
        self.assertIn('"dispatch-launch"', (w.home() / "watchdog.log").read_text())

    def test_worktree_created_without_force(self):
        captured = []

        def fake_run(cmd, **kw):
            captured.append(list(cmd))
            if cmd[:2] == ["git", "-C"]:
                if "rev-parse" in cmd:
                    return subprocess.CompletedProcess(cmd, 1, stdout="", stderr="")
                wt = Path(cmd[-2])
                wt.mkdir(parents=True, exist_ok=True)
                (wt / ".git").write_text("gitdir: /tmp/x\n")
                return subprocess.CompletedProcess(cmd, 0, stdout="", stderr="")
            if cmd[:2] == ["agent-manager", "read"]:  # R-N17 verify: correct footer
                return subprocess.CompletedProcess(
                    cmd, 0, stdout="┃  Build · Coding Free Fallback OmniRoute\n", stderr="")
            return subprocess.CompletedProcess(cmd, 0, stdout=json.dumps({"id": "ses1"}), stderr="")

        orig = w.subprocess.run
        os.environ.pop("DEVWEFT_WATCHDOG_FIXTURE", None)  # exercise the live argv path
        w.subprocess.run = fake_run
        try:
            entry = self._entry()
            w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                       [entry], {}, self._cfg(model_verify_timeout_s=0.05),
                                       self.lease, 2000.0)
        finally:
            w.subprocess.run = orig
            os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        adds = [c for c in captured if "worktree" in c and "add" in c]
        self.assertEqual(len(adds), 1, captured)
        self.assertNotIn("--force", adds[0])
        self.assertIn("-b", adds[0])
        self.assertIn("dev", adds[0])

    def test_relaunch_uses_continuation_prompt(self):
        wt = Path(self._entry()["worktree"])
        wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        entry = self._entry(state="launched", launches=1, sessions=["old1"])
        w._apply_dispatch_decision({"actions": [{"kind": "relaunch", "impl": "T1", "session": "old1"}]},
                                   [entry], {}, self._cfg(), self.lease, 2000.0)
        spawned = self._fixture_lines("spawned.jsonl")
        self.assertEqual(len(spawned), 1)
        self.assertEqual(spawned[0]["tool"], "opencode")
        self.assertEqual(spawned[0]["model"], "omniroute/coding-free-fallback")
        self.assertIn("continue", spawned[0]["prompt"].lower())
        self.assertIn('"dispatch-relaunch"', (w.home() / "watchdog.log").read_text())

    def test_revive_sends_continue_message(self):
        entry = self._entry(state="launched", launches=1, sessions=["old1"])
        w._apply_dispatch_decision({"actions": [{"kind": "revive", "impl": "T1", "session": "old1"}]},
                                   [entry], {}, self._cfg(), self.lease, 2000.0)
        self.assertEqual(self._fixture_lines("revived.jsonl")[0]["id"], "old1")
        sent = self._fixture_lines("sent.jsonl")
        self.assertEqual(len(sent), 1)
        self.assertIn("continue from your progress note", sent[0]["text"])
        self.assertEqual(entry["revives"], 1)

    def test_running_claim_holder_is_nudged_not_revived(self):
        # Architect fix: a still-running finished/idle holder gets the continue message only;
        # the attempt counts so a repeat reaches the recovery limit.
        entry = self._entry(state="launched", launches=1, sessions=["old1"])
        w._apply_dispatch_decision({"actions": [{"kind": "revive", "impl": "T1", "session": "old1",
                                                 "running": True}]},
                                   [entry], {}, self._cfg(), self.lease, 2000.0)
        self.assertEqual(self._fixture_lines("revived.jsonl"), [])
        self.assertIn("task release T1", self._fixture_lines("sent.jsonl")[0]["text"])
        self.assertEqual(entry["revives"], 1)

    def test_duplicate_refused_nudge_to_running_holder_is_not_counted(self):
        entry = self._entry(state="launched", launches=1, sessions=["old1"], revives=1)
        orig = w.am_send
        def refuse(sid, text):
            raise w.AmError("send exit 1: agent-manager: an identical message was sent to this session")
        w.am_send = refuse
        try:
            w._apply_dispatch_decision({"actions": [{"kind": "revive", "impl": "T1", "session": "old1",
                                                     "running": True}]},
                                       [entry], {}, self._cfg(), self.lease, 2000.0)
        finally:
            w.am_send = orig
        self.assertEqual(entry["revives"], 1)

    def test_requeued_launch_after_earlier_launch_uses_continuation_prompt(self):
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        entry = self._entry(state="queued", launches=1, sessions=["old1"], model_mismatches=1)
        w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                   [entry], {}, self._cfg(), self.lease, 2000.0)
        spawned = self._fixture_lines("spawned.jsonl")
        self.assertEqual(len(spawned), 1)
        self.assertIn("Continue the work already in this worktree", json.dumps(spawned[0]))

    def test_launch_prompt_names_claim_command(self):
        self.assertIn("agent-manager task claim T9", w._dispatch_worker_prompt("T9", "arch1"))

    def test_idle_release_kills_session(self):
        entry = self._entry(state="launched", launches=1, sessions=["s1"])
        w._apply_dispatch_decision({"actions": [{"kind": "idle-release", "session": "s1", "impl": "T1"}]},
                                   [entry], {}, self._cfg(), self.lease, 2000.0)
        self.assertEqual(self._fixture_lines("killed.jsonl")[0]["id"], "s1")
        self.assertIn('"idle-release"', (w.home() / "watchdog.log").read_text())

    def test_escalate_notifies_holder_once(self):
        entry = self._entry(state="launched", launches=1, sessions=["old1"])
        action = {"kind": "escalate", "impl": "T1"}
        w._apply_dispatch_decision({"actions": [action]}, [entry], {}, self._cfg(),
                                   self.lease, 2000.0, holder_tool="claude")
        w._apply_dispatch_decision({"actions": [dict(action)]}, [entry], {}, self._cfg(),
                                   self.lease, 2001.0, holder_tool="claude")
        self.assertEqual(entry["state"], "escalated")
        self.assertEqual(len(self._fixture_lines("sent.jsonl")), 1)

    def test_dry_run_executor_performs_no_actions(self):
        entry = self._entry()
        orig = w.subprocess.run

        def boom(cmd, **kw):
            raise AssertionError(f"dry-run called subprocess: {cmd}")

        w.subprocess.run = boom
        try:
            done = w._apply_dispatch_decision(
                {"actions": [{"kind": "launch", "impl": "T1"},
                             {"kind": "idle-release", "session": "s1", "impl": "T1"}]},
                [entry], {}, self._cfg(), self.lease, 2000.0, dry_run=True)
        finally:
            w.subprocess.run = orig
        self.assertEqual(done, [])
        self.assertEqual((entry["launches"], entry["state"]), (0, "queued"))
        self.assertEqual(self._fixture_lines("spawned.jsonl"), [])
        self.assertEqual(self._fixture_lines("killed.jsonl"), [])


class DispatchCheckIntegration(unittest.TestCase):
    """check() wiring: active launches, observe defers, dry-run is side-effect free, status."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in ("DEVWEFT_WATCHDOG_HOME", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(Path(self.tmp.name) / "home")
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        w.ensure_home()
        now = time.time()
        w.save_lease(arch_lease("arch1", "architect", since=w.iso_ts(now)))
        snap = {"sessions": [sess("arch1", "idle", tool="claude", name="architect")], "terminals": []}
        (self.fixture / "snapshot.json").write_text(json.dumps(snap))
        (self.fixture / "tasks.json").write_text(json.dumps([task("T1", None, state="pending")]))
        (self.fixture / "git.json").write_text(json.dumps({"merge_in_progress": False, "clean": True}))
        self.root = Path(self.tmp.name) / "worktrees"
        self.wt = self.root / "my-task"
        self.wt.mkdir(parents=True)
        (self.wt / ".git").write_text("gitdir: /tmp/x\n")
        w.save_json(w.home() / "config.json", {"mode": "active", "worktrees_root": str(self.root)})
        entry = {"impl": "T1", "review": "R1", "slug": "my-task", "branch": "task/T1-my-task",
                 "worktree": str(self.wt), "added_at": "2026-01-01T00:00:00+0000",
                 "launches": 0, "revives": 0, "sessions": [], "state": "queued"}
        w.save_dispatch({"entries": [entry], "paused": False})
        self._orig_mem, self._orig_load = w.mem_available_gib, w._load1
        w.mem_available_gib = lambda: 20.0
        w._load1 = lambda: 0.1
        self.addCleanup(self._restore)

    def _restore(self):
        w.mem_available_gib, w._load1 = self._orig_mem, self._orig_load
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _spawned(self):
        p = self.fixture / "spawned.jsonl"
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def test_active_check_launches_and_status_reports_dispatch(self):
        r = w.check()
        spawned = self._spawned()
        self.assertEqual(len(spawned), 1, spawned)
        self.assertEqual((spawned[0]["tool"], spawned[0]["model"]),
                         ("opencode", "omniroute/coding-free-fallback"))
        entry = w.load_dispatch()["entries"][0]
        self.assertEqual((entry["state"], entry["launches"]), ("launched", 1))
        self.assertIn("dispatch", r)
        import io, contextlib
        so = io.StringIO()
        with contextlib.redirect_stdout(so):
            self.assertEqual(w.main(["status"]), 0)
        status = json.loads(so.getvalue())
        self.assertEqual(status["dispatch"]["max_workers"], 4)
        self.assertEqual(status["dispatch"]["entries"][0]["impl"], "T1")
        self.assertIn("live_workers", status["dispatch"]["last_decision"])

    def test_observe_mode_defers_launch(self):
        w.save_json(w.home() / "config.json", {"mode": "observe", "worktrees_root": str(self.root)})
        r = w.check()
        self.assertEqual(self._spawned(), [])
        reasons = " ".join(r["dispatch"]["reasons"])
        self.assertIn("mode", reasons)
        self.assertEqual(w.load_dispatch()["entries"][0]["state"], "queued")

    def test_check_dry_run_performs_no_actions(self):
        r = w.check(dry_run=True)
        self.assertEqual(self._spawned(), [])
        self.assertFalse((self.fixture / "killed.jsonl").exists())
        launches = [a for a in r["dispatch"]["actions"] if a["kind"] == "launch"]
        self.assertEqual(len(launches), 1)
        entry = w.load_dispatch()["entries"][0]
        self.assertEqual((entry["state"], entry["launches"]), ("queued", 0))


CORRECT_FOOTER_SCREEN = (
    "┃  Build · Coding Free Fallback OmniRoute\n"
    "╹▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀\n"
    "~/Projects/DevWeft-worktrees/x:task/t  88K (44%)  ctrl+p\n")
COMPOSER_FOOTER_SCREEN = "Build · Coding Free Fallback · 5m 3s · 374.3 tok/s\n"
WRONG_MODEL_SCREEN = (
    "You are an OpenCode worker. Free route only (omniroute/coding-free-fallback).\n"
    "┃  Build · Qwen3 4B Instruct (local) Ollama\n"
    "~/Projects/DevWeft-worktrees/x:task/t  1K (1%)  ctrl+p\n")


class DispatchModelVerify(unittest.TestCase):
    """Post-spawn model verification (R-N17): correct stands, wrong fails closed."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(Path(self.tmp.name) / "home")
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        w.ensure_home()
        self.lease = {"holder": "arch1", "holder_name": "architect", "epoch": 1, "state": "active"}
        self._old_poll = w.MODEL_VERIFY_POLL_S
        self._old_timeout = w.DEFAULTS.get("model_verify_timeout_s")
        w.MODEL_VERIFY_POLL_S = 0
        w.DEFAULTS["model_verify_timeout_s"] = 0.05  # keep unmocked launches fast

    def tearDown(self):
        w.MODEL_VERIFY_POLL_S = self._old_poll
        w.DEFAULTS["model_verify_timeout_s"] = self._old_timeout
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _entry(self, **over):
        e = {"impl": "T1", "review": "R1", "slug": "my-task", "branch": "task/T1-my-task",
             "worktree": str(Path(self.tmp.name) / "worktrees" / "my-task"),
             "added_at": "2026-01-01T00:00:00+0000", "launches": 0, "revives": 0,
             "sessions": [], "state": "queued"}
        e.update(over)
        return e

    def _cfg(self, **over):
        c = dict(w.DEFAULTS)
        c["roots"] = [self.tmp.name]
        c["mode"] = "active"
        c.update(over)
        return c

    def _lines(self, name):
        p = self.fixture / name
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def _log_text(self):
        p = w.home() / "watchdog.log"
        return p.read_text() if p.exists() else ""

    def _screen(self, sid, text):
        (self.fixture / f"screen-{sid}.txt").write_text(text)

    def test_footer_label_provider_suffix_in_separator_form(self):
        # The R-P03f spawn kill 2026-12-15: separator form carried the
        # provider suffix, so the correct label compared unequal and was
        # killed as a mismatch. The provider token is dropped only when the
        # remainder is exactly the expected label; wrong models keep theirs.
        self.assertEqual(w.extract_footer_model_label(
            "Build · Coding Free Fallback OmniRoute · 2s\n"), w.DISPATCH_MODEL_LABEL)
        self.assertIn("Qwen3 4B Instruct",
                      w.extract_footer_model_label(
                          "Build · Qwen3 4B Instruct · 2s\n"))

    def test_footer_label_extraction(self):
        self.assertEqual(w.extract_footer_model_label(CORRECT_FOOTER_SCREEN),
                         w.DISPATCH_MODEL_LABEL)
        self.assertEqual(w.extract_footer_model_label(COMPOSER_FOOTER_SCREEN),
                         w.DISPATCH_MODEL_LABEL)
        observed = w.extract_footer_model_label(WRONG_MODEL_SCREEN)
        self.assertIsNotNone(observed)
        self.assertIn("Qwen3 4B Instruct", observed)
        self.assertNotEqual(observed, w.DISPATCH_MODEL_LABEL)
        self.assertIsNone(w.extract_footer_model_label("no footer here\n"
                                                       "Free route only (omniroute/coding-free-fallback).\n"))

    def test_correct_model_launch_stands(self):
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        self._screen("fixture-session", CORRECT_FOOTER_SCREEN)
        entry = self._entry()
        w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                    [entry], {}, self._cfg(), self.lease, 2000.0)
        self.assertEqual(len(self._lines("spawned.jsonl")), 1)
        self.assertEqual(self._lines("killed.jsonl"), [])
        self.assertEqual(self._lines("archived.jsonl"), [])
        self.assertEqual(entry["state"], "launched")
        self.assertNotIn("dispatch-model-mismatch", self._log_text())

    def test_first_spawn_mismatch_requeues_once_second_escalates(self):
        # watchdog-spawn-mismatch-retry: the first spawn mismatch re-queues the
        # entry once; a second mismatch escalates. The counter spends budget.
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        self._screen("fixture-session", WRONG_MODEL_SCREEN)
        entry = self._entry()
        w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                    [entry], {}, self._cfg(), self.lease, 2000.0)
        self.assertEqual(entry.get("model_mismatches"), 1)
        self.assertEqual(entry["state"], "queued")
        self.assertIn("dispatch-model-mismatch-retry", self._log_text())
        w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                    [entry], {}, self._cfg(), self.lease, 2400.0)
        self.assertEqual(entry.get("model_mismatches"), 2)
        self.assertEqual(entry["state"], "escalated")

    def test_wrong_model_killed_archived_logged_no_relaunch(self):
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        self._screen("fixture-session", WRONG_MODEL_SCREEN)
        entry = self._entry()
        state = {}
        done = w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                           [entry], state, self._cfg(), self.lease, 2000.0)
        self.assertEqual([r["id"] for r in self._lines("killed.jsonl")], ["fixture-session"])
        self.assertEqual([r["id"] for r in self._lines("archived.jsonl")], ["fixture-session"])
        self.assertEqual(len(self._lines("spawned.jsonl")), 1)  # no relaunch spawn
        self.assertIn("dispatch-model-mismatch", self._log_text())
        self.assertIn("Qwen3 4B Instruct", self._log_text())
        self.assertEqual(entry.get("model_mismatches"), 1)
        self.assertEqual(entry["state"], "queued")  # one automatic retry, via the launch gates
        sent = self._lines("sent.jsonl")
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0]["to"], "arch1")
        self.assertIn("model-mismatch", sent[0]["text"].lower())
        self.assertIn("retry", sent[0]["text"].lower())

    def test_unobservable_model_fails_closed(self):
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        self._screen("fixture-session", "starting up...\n")
        entry = self._entry()
        w._apply_dispatch_decision({"actions": [{"kind": "launch", "impl": "T1"}]},
                                    [entry], {}, self._cfg(model_verify_timeout_s=0.05),
                                    self.lease, 2000.0)
        self.assertEqual([r["id"] for r in self._lines("killed.jsonl")], ["fixture-session"])
        self.assertEqual([r["id"] for r in self._lines("archived.jsonl")], ["fixture-session"])
        self.assertIn("unobservable", self._log_text())
        self.assertEqual(entry["state"], "queued")  # spawn phase: one retry

    def test_stale_session_killed_before_relaunch(self):
        wt = Path(self._entry()["worktree"]); wt.mkdir(parents=True)
        (wt / ".git").write_text("gitdir: /tmp/x\n")
        entry = self._entry(state="launched", launches=1, sessions=["old1"])
        snapshot_sessions = [sess("old1", "working", running=True, name="impl-my-task")]
        w._apply_dispatch_decision({"actions": [{"kind": "relaunch", "impl": "T1", "session": "old1"}]},
                                    [entry], {}, self._cfg(), self.lease, 2000.0,
                                    sessions=snapshot_sessions)
        self.assertIn("old1", [r["id"] for r in self._lines("killed.jsonl")])
        self.assertEqual(len(self._lines("spawned.jsonl")), 1)
        self.assertIn("dispatch-stale-session-killed", self._log_text())

    def test_stale_session_killed_before_revive(self):
        entry = self._entry(state="launched", launches=1, sessions=["old1", "old2"])
        snapshot_sessions = [sess("old2", "working", running=True, name="impl-my-task-2"),
                             sess("old1", "finished", running=False, name="impl-my-task")]
        w._apply_dispatch_decision({"actions": [{"kind": "revive", "impl": "T1", "session": "old1"}]},
                                    [entry], {}, self._cfg(), self.lease, 2000.0,
                                    sessions=snapshot_sessions)
        self.assertIn("old2", [r["id"] for r in self._lines("killed.jsonl")])
        self.assertEqual(self._lines("revived.jsonl")[0]["id"], "old1")
        self.assertIn("dispatch-stale-session-killed", self._log_text())

    def test_model_mismatches_count_toward_recovery_limit(self):
        cfg = dict(w.DEFAULTS); cfg["mode"] = "active"
        lease = {"holder": "arch1", "state": "active"}
        entry = {"impl": "T1", "slug": "x", "state": "launched", "launches": 1,
                 "revives": 0, "model_mismatches": 2, "sessions": ["old1"],
                 "added_at": "2026-01-01T00:00:00+0000"}
        d = w.dispatch_decision(
            {"sessions": [sess("old1", "finished", running=False, name="impl-x")]},
            [{"id": "T1", "state": "pending", "owner": None, "blocked": False}],
            [entry], {}, cfg, 2000.0, 20.0, 0.5, 8, lease=lease)
        kinds = [a["kind"] for a in d["actions"]]
        self.assertIn("escalate", kinds)
        self.assertNotIn("relaunch", kinds)


class DispatchRuntimeModelVerify(unittest.TestCase):
    """Continuous (runtime) model verification (R-N17 review correction)."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "AGENT_MANAGER_SESSION_ID", "DEVWEFT_WATCHDOG_FIXTURE")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(Path(self.tmp.name) / "home")
        os.environ.pop("AGENT_MANAGER_SESSION_ID", None)
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        w.ensure_home()
        self.lease = {"holder": "arch1", "holder_name": "architect", "epoch": 1, "state": "active"}

    def tearDown(self):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _entry(self, **over):
        e = {"impl": "T1", "review": "R1", "slug": "my-task", "branch": "task/T1-my-task",
             "worktree": str(Path(self.tmp.name) / "worktrees" / "my-task"),
             "added_at": "2026-01-01T00:00:00+0000", "launches": 1, "revives": 0,
             "sessions": ["w1"], "state": "launched"}
        e.update(over)
        return e

    def _lines(self, name):
        p = self.fixture / name
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def _mismatch_records(self):
        p = w.home() / "watchdog.log"
        if not p.exists():
            return []
        return [json.loads(x) for x in p.read_text().splitlines()
                if '"dispatch-model-mismatch"' in x]

    def _live(self):
        return [sess("w1", "working", running=True, name="impl-my-task")]

    def test_plan_prefix_accepted(self):
        self.assertEqual(w.extract_footer_model_label(
            "Plan · Coding Free Fallback OmniRoute\n"), w.DISPATCH_MODEL_LABEL)
        self.assertEqual(w.extract_footer_model_label(COMPOSER_FOOTER_SCREEN),
                         w.DISPATCH_MODEL_LABEL)
        observed = w.extract_footer_model_label(WRONG_MODEL_SCREEN)
        self.assertIsNotNone(observed)
        self.assertIn("Qwen3 4B Instruct", observed)

    def test_runtime_switch_to_ollama_is_killed(self):
        (self.fixture / "screen-w1.txt").write_text(WRONG_MODEL_SCREEN)
        entry = self._entry()
        handled = w.verify_runtime_worker_models([entry], self._live(), {},
                                                  self.lease, 2000.0)
        self.assertEqual(handled, [("dispatch-model-mismatch", "T1", "w1")])
        self.assertEqual([r["id"] for r in self._lines("killed.jsonl")], ["w1"])
        self.assertEqual([r["id"] for r in self._lines("archived.jsonl")], ["w1"])
        self.assertEqual(self._lines("spawned.jsonl"), [])  # no relaunch
        records = self._mismatch_records()
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0].get("phase"), "runtime")
        self.assertIn("Qwen3 4B Instruct", records[0].get("observed", ""))
        self.assertEqual(entry["state"], "escalated")
        self.assertEqual(entry.get("model_mismatches"), 1)
        sent = self._lines("sent.jsonl")
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0]["to"], "arch1")
        self.assertIn("model-mismatch", sent[0]["text"].lower())

    def test_runtime_unobservable_is_not_killed(self):
        # Scrolled screen: no footer label observable on a periodic check.
        (self.fixture / "screen-w1.txt").write_text("┃ working on it, scrolled past footer\n")
        entry = self._entry()
        handled = w.verify_runtime_worker_models([entry], self._live(), {},
                                                  self.lease, 2000.0)
        self.assertEqual(handled, [])
        self.assertEqual(self._lines("killed.jsonl"), [])
        self.assertEqual(self._lines("archived.jsonl"), [])
        self.assertEqual(self._mismatch_records(), [])
        self.assertEqual(entry["state"], "launched")
        self.assertEqual(self._lines("sent.jsonl"), [])

    def test_runtime_correct_label_left_alone(self):
        (self.fixture / "screen-w1.txt").write_text(CORRECT_FOOTER_SCREEN)
        entry = self._entry()
        handled = w.verify_runtime_worker_models([entry], self._live(), {},
                                                  self.lease, 2000.0)
        self.assertEqual(handled, [])
        self.assertEqual(self._lines("killed.jsonl"), [])
        self.assertEqual(entry["state"], "launched")

    def test_runtime_fallback_labels_left_alone(self):
        # Approved failover rescues (owner 2026-12-16): a worker switched by
        # the model-failover plugin onto FreeLLMAPI/DSH/OmniRoute-auto must
        # NOT be killed by the runtime check. Spawn stays strict (below).
        screens = [
            "Build · FreeLLMAPI Auto Router FreeLLMAPI (local)\n",
            "Build · FreeLLMAPI Auto Router · 20.1s · 288.9 tok/s\n",
            "Build · DeepSeek V4.1 Flash (Free) D SH Free Models (Local Gateway)\n",
            "Build · MiMo V2.6 Flash (Free) · 6.1s\n",
            "Build · Nemotron 3.5 Lightning (Free) · 6.1s\n",
            "Build · Kilo Auto (Free) · 11.5s · 814.5 tok/s\n",
            "Build · OmniRoute Auto Coding\n",
            "Build · OmniRoute Auto Best Reasoning · 6.2s\n",
        ]
        for screen in screens:
            (self.fixture / "screen-w1.txt").write_text(screen)
            entry = self._entry()
            handled = w.verify_runtime_worker_models([entry], self._live(), {},
                                                      self.lease, 2000.0)
            self.assertEqual(handled, [], screen)
            self.assertEqual(entry["state"], "launched", screen)
        self.assertEqual(self._lines("killed.jsonl"), [])
        self.assertEqual(self._lines("archived.jsonl"), [])
        self.assertEqual(self._mismatch_records(), [])

    def test_spawn_fallback_label_still_rejected(self):
        # Spawn verification stays strict on the primary route only: a
        # freshly spawned worker already on a fallback label fails closed.
        (self.fixture / "screen-w1.txt").write_text(
            "Build · FreeLLMAPI Auto Router FreeLLMAPI (local)\n")
        ok, observed = w.verify_worker_model("w1", {})
        self.assertFalse(ok)
        self.assertEqual(observed, "FreeLLMAPI Auto Router")


if __name__ == "__main__":
    unittest.main()


class ProviderErrorWaits(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.fx = Path(self.tmp.name)
        self.env = {k: os.environ.get(k) for k in ("DEVWEFT_WATCHDOG_FIXTURE", "DEVWEFT_WATCHDOG_HOME")}
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fx)
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.fx / "home")
        (self.fx / "home").mkdir()

    def tearDown(self):
        for k, v in self.env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _sent(self):
        p = self.fx / "sent.jsonl"
        return p.read_text().splitlines() if p.exists() else []

    def test_413_nudges_once_per_interval_then_expires(self):
        (self.fx / "screen-w1.txt").write_text("...\nError: groq/qwen: model \u2014 [413]: Request too large\n")
        sessions = [sess("w1", "errored", running=True)]
        tasks = [task("T1", "w1")]
        st = {}
        w.provider_error_waits(sessions, tasks, st, 1000.0, send=True)
        w.provider_error_waits(sessions, tasks, st, 1100.0, send=True)  # inside the interval
        self.assertEqual(len(self._sent()), 1)
        w.provider_error_waits(sessions, tasks, st, 1000.0 + w.PROVIDER_NUDGE_S, send=True)
        self.assertEqual(len(self._sent()), 2)
        w.provider_error_waits(sessions, tasks, st, 1000.0 + w.PROVIDER_WAIT_MAX_S, send=True)
        self.assertTrue(st["provider_wait"]["w1"].get("expired"))
        self.assertEqual(len(self._sent()), 2)

    def test_other_errors_and_recovered_sessions_are_not_waited(self):
        (self.fx / "screen-w1.txt").write_text("TypeError: cannot read properties of undefined\n")
        st = {"provider_wait": {"w2": {"since": 1.0, "last_nudge": 1.0, "nudges": 1}}}
        w.provider_error_waits([sess("w1", "errored", running=True), sess("w2", "working", running=True)],
                               [task("T1", "w1"), task("T2", "w2")], st, 1000.0, send=True)
        self.assertEqual(st["provider_wait"], {})
        self.assertEqual(self._sent(), [])

    def test_finished_holder_with_provider_error_is_nudged(self):
        (self.fx / "screen-w1.txt").write_text("Error: [413]: Request too large\nSwitched model to FreeLLMAPI Auto Router\n")
        st = {}
        w.provider_error_waits([sess("w1", "finished", running=True)], [task("T1", "w1")], st, 1000.0, send=True)
        self.assertIn("w1", st["provider_wait"])
        self.assertEqual(len(self._sent()), 1)

    def test_prompt_box_padding_does_not_hide_the_error(self):
        pad = "\n" * 20 + "  \u2503\n" * 4 + "  \u2579\u2580\u2580\u2580\n" + "  ~/wt:task/x  27.3K (14%)\n"
        (self.fx / "screen-w1.txt").write_text("Error: [413]: Request too large\nSwitched model to FreeLLMAPI Auto Router\n" + pad)
        st = {}
        w.provider_error_waits([sess("w1", "finished", running=True)], [task("T1", "w1")], st, 1000.0, send=True)
        self.assertIn("w1", st["provider_wait"])

    def test_finished_holder_with_old_provider_error_is_a_real_finish(self):
        (self.fx / "screen-w1.txt").write_text("Error: [413]: Request too large\n" + "report line\n" * 20)
        st = {}
        w.provider_error_waits([sess("w1", "finished", running=True)], [task("T1", "w1")], st, 1000.0, send=True)
        self.assertEqual(st["provider_wait"], {})
        self.assertEqual(self._sent(), [])

    def test_free_label_is_an_accepted_runtime_fallback(self):
        self.assertTrue(w.FREE_LABEL_RE.search("Big Pickle (Free)"))
        self.assertFalse(w.FREE_LABEL_RE.search("Qwen3 4B Instruct Ollama"))


class WorkerReportMonitor(unittest.TestCase):
    """check_reports: new/changed WORKER-REPORT.md triggers one gate run + one message."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name) / "home"
        self.home.mkdir()
        self.worktrees = Path(self.tmp.name) / "Projects" / "DevWeft-wt"
        self.worktrees.mkdir(parents=True)
        self.fixture = Path(self.tmp.name) / "fixture"
        self.fixture.mkdir()
        self.old_env = {k: os.environ.get(k) for k in (
            "DEVWEFT_WATCHDOG_HOME", "DEVWEFT_WATCHDOG_FIXTURE", "HOME",
            "DEVWEFT_WATCHDOG_WORKTREES_ROOT")}
        os.environ["DEVWEFT_WATCHDOG_HOME"] = str(self.home)
        os.environ["DEVWEFT_WATCHDOG_FIXTURE"] = str(self.fixture)
        os.environ["HOME"] = str(self.tmp.name)
        os.environ["DEVWEFT_WATCHDOG_WORKTREES_ROOT"] = str(self.worktrees)
        w.ensure_home()
        self.state_path = w.home() / "state.json"

    def tearDown(self):
        for k, v in self.old_env.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _write_lease(self, holder="architect"):
        lease = {"epoch": 1, "holder": holder, "holder_name": holder, "role": "primary",
                 "state": "active", "since": "2026-01-01T00:00:00+0000", "reason": "init",
                 "hold_until": None, "acked_epoch": 1, "history": []}
        w.save_json(w.lease_path(), lease)
        return lease

    def _make_worktree(self, name, content="# report\nSkills applied: none\n"):
        wt = self.worktrees / name
        wt.mkdir(parents=True, exist_ok=True)
        (wt / "WORKER-REPORT.md").write_text(content)
        return wt

    def _sent(self):
        p = self.fixture / "sent.jsonl"
        return [json.loads(x) for x in p.read_text().splitlines()] if p.exists() else []

    def _patch_subprocess(self, returncode=0, stdout="PASS browser (skipped: --no-browser)\n"):
        """Patch subprocess.run in the watchdog module to return a fake result."""
        fake = subprocess.CompletedProcess([], returncode, stdout=stdout, stderr="")
        return patch.object(w.subprocess, "run", return_value=fake)

    def test_new_report_runs_gate_and_messages_once(self):
        self._write_lease()
        wt = self._make_worktree("my-task")
        state = w.load_json(self.state_path, {})
        with self._patch_subprocess():
            w.check_reports(state)
        w.save_json(self.state_path, state)
        sent = self._sent()
        self.assertEqual(len(sent), 1)
        self.assertIn("my-task", sent[0]["text"])
        self.assertIn("PASS", sent[0]["text"])
        # state records mtime so it won't repeat
        mtimes = state[w.REPORT_STATE_KEY]
        self.assertIn(str(wt / "WORKER-REPORT.md"), mtimes)

    def test_unchanged_report_does_not_rerun(self):
        self._write_lease()
        wt = self._make_worktree("my-task")
        state = {"worker_report_mtimes": {}}
        with self._patch_subprocess() as mock_run:
            w.check_reports(state)
            w.check_reports(state)  # second pass: unchanged
        self.assertEqual(mock_run.call_count, 1)
        self.assertEqual(len(self._sent()), 1)

    def test_changed_report_reruns(self):
        self._write_lease()
        wt = self._make_worktree("my-task")
        state = {"worker_report_mtimes": {}}
        with self._patch_subprocess():
            w.check_reports(state)
        # change the mtime/content
        time.sleep(0.01)
        (wt / "WORKER-REPORT.md").write_text("# report v2\nSkills applied: none\n")
        with self._patch_subprocess() as mock_run:
            w.check_reports(state)
        self.assertEqual(mock_run.call_count, 1)
        self.assertEqual(len(self._sent()), 2)

    def test_no_lease_no_message(self):
        wt = self._make_worktree("my-task")
        with self._patch_subprocess():
            w.check_reports(w.load_json(self.state_path, {}))
        self.assertEqual(len(self._sent()), 0)

    def test_chromium_unavailable_produces_fail(self):
        self._write_lease()
        wt = self._make_worktree("my-task")
        fake = subprocess.CompletedProcess([], 1,
                                           stdout="FAIL browser: chromium not available\n",
                                           stderr="")
        with patch.object(w.subprocess, "run", return_value=fake):
            w.check_reports(w.load_json(self.state_path, {}))
        sent = self._sent()
        self.assertEqual(len(sent), 1)
        self.assertIn("FAIL", sent[0]["text"])
