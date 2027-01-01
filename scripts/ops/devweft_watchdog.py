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
  instructions  Read-only instruction-revision digest (R-B04, MM-02):
                `instructions digest` prints the aggregate sha256 and per-file
                hashes; ack it with `lease ack --instructions <digest>`.
  dispatch    Architect-authored auto-launch list (R-B08): add|list|remove|
                pause|resume. Active-mode checks launch pending entries under
                resource gates; the tool/model are fixed constants.

Machine-local state lives in $DEVWEFT_WATCHDOG_HOME or $XDG_STATE_HOME/devweft-watchdog
(default ~/.local/state/devweft-watchdog), mode 0700. Nothing there belongs in Git.
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import json
import os
import re
import secrets
import select
import shutil
import signal
import subprocess
import sys
import time

try:
    import fcntl
except ImportError:  # native Windows: msvcrt byte-range lock instead of flock
    fcntl = None
    import msvcrt

from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

GIB = 1024 ** 3
CLK_TCK = os.sysconf("SC_CLK_TCK") if hasattr(os, "sysconf") else 100  # /proc stat ticks; unused on Windows


def _flock(fd: int, blocking: bool = True) -> None:
    """Exclusive lock on fd; BlockingIOError when non-blocking and held."""
    if fcntl is not None:
        fcntl.flock(fd, fcntl.LOCK_EX | (0 if blocking else fcntl.LOCK_NB))
        return
    os.lseek(fd, 0, os.SEEK_SET)
    while True:
        try:
            msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
            return
        except OSError:
            if not blocking:
                raise BlockingIOError("lock held") from None
            time.sleep(0.05)


def _funlock(fd: int) -> None:
    if fcntl is not None:
        fcntl.flock(fd, fcntl.LOCK_UN)
        return
    os.lseek(fd, 0, os.SEEK_SET)
    msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)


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
    "lease_title": "LEASE architect",  # retired by ADR-040; the lease file is the only authority
    "roots": ["~/Projects/DevWeft", "~/Projects/DevWeft-worktrees"],
    # Architect failover (ADR-040). Defaults:
    "failover": True,
    # R-N21 (owner 2026-12-15): Claude (primary) -> Codex -> native Grok -> Gemini
    # -> back to Claude once Claude is available again. The retired Cursor slot is
    # gone from the default roster; a live config that still lists it keeps working.
    "architects": {"primary": "architect",
                   "backups": ["architect-backup", "architect-backup-grok", "architect-backup-gemini"]},
    "backup_tools": {"architect-backup": "codex", "architect-backup-grok": "grok",
                     "architect-backup-gemini": "gemini"},
    # R-N21: roster names that carry no usage limit. For these, quota banners are
    # never classified "quota" (only dead/context/errored-sustained fail over) and
    # any stored quota evidence is cleared at startup. Names, not tools.
    "quota_exempt": ["architect-backup", "architect-backup-grok"],
    "failover_confirm_s": {"dead": 180, "quota": 180, "context": 180, "errored-sustained": 900},
    "handback_stable_s": 600,
    "quota_timezone": None,      # CLI local zone; configurable IANA name
    "probe_interval_s": 1800,       # bounded quota-recovery probes per target+epoch
    "max_probes": 12,
    "ack_timeout_s": 600,
    "continuation_max_len": 500,    # single-line Continuation: bound (ops-watchdog-quota-hardening D6)
    "held_dwell_s": 60,             # parked-held dwell before an unacked holder is woken (R-B03)
    "wake_cooldown_s": 900,         # min gap between continuation wake-up retries (per unchanged condition)
    "wake_max_retries": 3,          # bounded wake-up retries per unchanged condition, then silence
    "max_transfers": 3,
    "transfer_window_s": 7200,
    # Worker auto-dispatch (R-B08). Defaults:
    "max_workers": 4,             # live OpenCode workers allowed before deferring a launch
    "worker_reserve_gib": 2.0,    # free memory kept after one worker's reserve
    "dispatch_spacing_s": 180,    # minimum gap between automatic launches
    "stall_grace_s": 600,         # ended claim holder must be gone this long before revive
    "idle_release_s": 300,        # idle grace before a finished/no-claim worker is stopped
    "model_verify_timeout_s": 120,  # bounded wait for a spawned worker's model label (R-N17); footers have been seen settling >60s after spawn (R-P02w, 2026-12-15), still failing closed on persistent transient labels
    "worktrees_root": "~/Projects/DevWeft-worktrees",
    "limit_patterns": [r"hit your .*limit", r"usage limit", r"rate limit", r"limit reached",
                       r"quota (exceeded|exhausted)", r"hit your .*limit"],
    "context_patterns": [r"context window", r"prompt is too long", r"conversation is too long",
                         r"context limit"],
}

FAIL_STATES = {"dead", "errored"}
REST_STATES = {"idle", "finished"}
# Exhausted classifications never receive notifications/continuations (only the single
# bounded post-reset probe, which is planner-driven). ops-watchdog-quota-hardening D6.
EXHAUSTED_CLASSES = frozenset({"quota", "context", "dead", "errored-sustained-candidate"})
# Agent Manager 0.50.0 rest-detection for these tools never matches the live prompt
# (cursor-agent / Grok Build Unified CLI shows "Build anything"; AM's baked-in
# input_placeholder still expects "Plan, search, build anything"| "Add a follow-up").
# Queued `send` rows stay delivered_at=0 forever. Deliver via `type` instead
# (supported for the un-nested watchdog terminal, which has no session caller).
DIRECT_TYPE_TOOLS = frozenset({"cursor"})
# Architect-recorded completion evidence (ops-nonblocking-development delta):
# $DEVWEFT_WATCHDOG_HOME/completion-evidence.json maps session id ->
# {"kind": "integration"|"audit", "revision": ..., "t": ...}. Written only by the
# architect after verifying the integrated revision or preserved audit; the watchdog
# only reads it. Finished status alone is never evidence.
COMPLETION_EVIDENCE_FILE = "completion-evidence.json"
# Architect-recorded roadmap evidence (ops-nonblocking-development review):
# $DEVWEFT_WATCHDOG_HOME/roadmap-evidence.json is
# {"checkpoint": "<version/checkpoint id>", "eligible": ["<item id>", ...], "t": ...}
# written only by the architect when the approved roadmap has active eligible
# work. Absent/malformed (or an empty eligible list - roadmap complete or
# owner-blocked) means NO automatic empty-queue wake. No Markdown is scraped.
ROADMAP_EVIDENCE_FILE = "roadmap-evidence.json"
# Worker auto-dispatch (R-B08, watchdog-auto-dispatch spec): the machine-local,
# architect-authored dispatch list. Entries name an existing IMPL task plus its
# slug/branch/worktree; the watchdog launches only what is listed, only on the
# fixed free route below (constants, never config, entries or task text).
DISPATCH_FILE = "dispatch.json"
DISPATCH_TOOL = "opencode"
DISPATCH_MODEL = "omniroute/coding-free-fallback"
DISPATCH_MAX_RECOVERIES = 2  # relaunches or revives per task, then escalate
DISPATCH_MODEL_MISMATCH_RETRIES = 1  # automatic re-queues after a spawn-phase model mismatch
# Post-spawn model verification (R-N17): agent-manager sessions/read JSON carry
# no model field (checked 2026-12-14), so the watchdog matches the exact label
# OpenCode shows in its footer, anchored there - never bare screen text, which
# echoes the worker prompt's own "omniroute/coding-free-fallback" string.
DISPATCH_MODEL_LABEL = "Coding Free Fallback"
# Approved runtime fallbacks (2026-12-16, owner request): the model-failover
# plugin may rescue a dispatched worker onto one of these footer labels after
# the primary route fails - freellmapi/auto, the live DSH free models, or an
# OmniRoute auto router. The SPAWN check stays strict (a fresh worker must
# start on DISPATCH_MODEL_LABEL); only the periodic runtime check accepts
# these. Any other label (e.g. Ollama local) still fails closed. Keep this
# list in sync with ~/.config/opencode/plugins/model-failover chain order
# (OmniRoute autos -> freellmapi/auto -> DSH free models).
DISPATCH_FALLBACK_LABELS = frozenset({
    "FreeLLMAPI Auto Router",
    "DeepSeek V4.1 Flash (Free)",
    "MiMo V2.6 Flash (Free)",
    "Nemotron 3.5 Lightning (Free)",
    "Kilo Auto (Free)",
    # OmniRoute auto routers (in-provider failover targets).
    "OmniRoute Auto Coding",
    "OmniRoute Auto Best Reasoning",
    "OmniRoute Auto Best Fast",
    "OmniRoute Auto Best Vision",
    "OmniRoute Auto Best Chat",
    "OmniRoute Auto Best Coding Fast",
    "OmniRoute Auto Pro Coding",
    "OmniRoute Auto Pro Reasoning",
    "OmniRoute Auto Pro Vision",
    "OmniRoute Auto Pro Chat",
    "OmniRoute Auto Pro Fast",
})
# Any footer label OpenCode marks "(Free)" (DSH, OpenCode's own free models) is an
# approved runtime fallback too (owner 2026-12-22); local Ollama labels never carry it.
FREE_LABEL_RE = re.compile(r"\(Free\)\s*$")
# A worker footer showing a non-free model this long raises worker-wrong-model (spawn labels settle first).
WRONG_MODEL_SETTLE_S = 90
# Provider capacity errors on an errored worker (owner 2026-12-22): transient, so the
# watchdog nudges the worker to continue instead of spending a recovery attempt.
PROVIDER_ERROR_RE = re.compile(r"\[(?:413|429)\]|HTTP (?:413|429)|Request too large|All models failed|"
                               r"rate limit|quota (?:exceeded|exhausted)|tokens per minute", re.IGNORECASE)
PROVIDER_NUDGE_S = 600   # one continue nudge per 10 min while the error persists
PROVIDER_WAIT_MAX_S = 3600  # after an hour of provider errors, normal recovery applies
MODEL_VERIFY_POLL_S = 2.0  # poll interval for the label; tests patch it to 0
_SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,60}$")
_BRANCH_RE = re.compile(r"^task/[a-z0-9][a-z0-9-]*$", re.IGNORECASE)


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
    cfg["worktrees_root"] = os.path.realpath(
        os.path.expanduser(cfg.get("worktrees_root") or DEFAULTS["worktrees_root"]))
    return cfg


# ----------------------------------------------------------------------------- architect lease file (ADR-040)

LEASE_FILE = "architect-lease.json"

# Instruction-revision digest (R-B04, MM-02): deterministic sha256 over the common
# architect instructions in this fixed order. Each file contributes its relative
# path and per-file sha256 to the aggregate, so a rename or any byte change in any
# listed file changes the digest. The ack records `acked_instructions`; check/status
# report matched/mismatch/not-acknowledged; a mismatch is a finding only (one notice
# per new digest) and never fails over or revokes the lease.
INSTRUCTION_FILES = (
    "AGENTS.md",
    "docs/planning/MASTER-PROGRAMME.md",
    "docs/operations/ARCHITECT-HANDOVER.md",
    "docs/operations/WORKER-PROCEDURE.md",
)


def iso_ts(ts: float) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%S%z")


# ----------------------------------------------------------------------------- dispatch list (R-B08)

def dispatch_path() -> Path:
    return home() / DISPATCH_FILE


def load_dispatch() -> dict:
    """The machine-local dispatch list; an empty, unpaused list when absent/bad."""
    doc = load_json(dispatch_path(), None)
    if not isinstance(doc, dict):
        return {"entries": [], "paused": False}
    entries = doc.get("entries") if isinstance(doc.get("entries"), list) else []
    return {"entries": [e for e in entries if isinstance(e, dict)],
            "paused": bool(doc.get("paused"))}


def save_dispatch(doc: dict) -> None:
    """Persist the dispatch list (0600, atomic via save_json's temp+replace)."""
    ensure_home()
    save_json(dispatch_path(), {"entries": doc.get("entries") or [],
                                "paused": bool(doc.get("paused"))})


def _dispatch_entry_order(entry: dict) -> tuple:
    added = parse_ts(entry.get("added_at"))
    return (added if added is not None else float("inf"), str(entry.get("impl") or ""))


def _validate_dispatch_entry(impl: str, review: str | None, slug: str, branch: str | None,
                             worktree: str | None, cfg: dict, tasks: list[dict]) -> dict:
    """Validate one prospective dispatch entry; raises ValueError (list unchanged)."""
    task = next((t for t in tasks if t.get("id") == impl), None)
    if task is None:
        raise ValueError(f"unknown task {impl}")
    if task.get("state") == "done":
        raise ValueError(f"task {impl} is done")
    if not slug or not _SLUG_RE.match(slug):
        raise ValueError(f"invalid slug {slug!r}: want ^[a-z0-9][a-z0-9-]{{1,60}}$")
    branch = branch or f"task/{impl}-{slug}"
    if not _BRANCH_RE.match(branch):
        raise ValueError(f"invalid branch {branch!r}: want ^task/[a-z0-9-]+$")
    root = os.path.realpath(os.path.expanduser(cfg.get("worktrees_root") or DEFAULTS["worktrees_root"]))
    wt = os.path.realpath(os.path.expanduser(worktree)) if worktree else os.path.join(root, slug)
    if wt != root and not wt.startswith(root + os.sep):
        raise ValueError(f"worktree {wt} is outside the worktrees root {root}")
    return {"impl": impl, "review": review, "slug": slug, "branch": branch, "worktree": wt,
            "added_at": iso_ts(time.time()), "launches": 0, "revives": 0, "sessions": [],
            "state": "queued"}


def _dispatch_worker_prompt(impl: str, holder) -> str:
    holder_text = f"agent-manager send {holder} " if holder else ""
    return (f"You are an OpenCode worker for DevWeft. Your IMPL task is {impl}. "
            f"Claim it first: agent-manager task claim {impl}. "
            "Read the task body with: agent-manager task list --json and follow it exactly. "
            "Follow AGENTS.md and docs/operations/WORKER-PROCEDURE.md. "
            "If you approach 75% context, write a progress note into the OpenSpec "
            f"change's tasks.md, release the task (agent-manager task release {impl}), "
            "and report to the architect. "
            f"When done, run agent-manager task finish {impl} and report to the architect via "
            f"{holder_text}\"TASK {impl} DONE ...\". Never commit or push. "
            "Free route only (omniroute/coding-free-fallback).")


def _dispatch_continue_prompt(impl: str) -> str:
    return (f"You are an OpenCode worker for DevWeft continuing IMPL task {impl}. "
            "Continue the work already in this worktree: re-read the OpenSpec change "
            "and any progress note in tasks.md, resume from the first unfinished item, "
            "and do not repeat analysis. Follow AGENTS.md and "
            f"docs/operations/WORKER-PROCEDURE.md; claim the task (agent-manager task claim {impl}), "
            "and if you approach 75% context write the progress note, release the task "
            f"(agent-manager task release {impl}) and stop. "
            "When done, finish the task and report to the architect. "
            "Never commit or push. Free route only (omniroute/coding-free-fallback).")


def parse_ts(value) -> float | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def lease_path() -> Path:
    return home() / LEASE_FILE


def _lease_fresh(holder: str, holder_name: str, role: str, epoch: int = 1) -> dict:
    now = time.time()
    return {"epoch": epoch, "holder": holder, "holder_name": holder_name, "role": role,
            "state": "active", "since": iso_ts(now), "reason": "init", "hold_until": None,
            "acked_epoch": epoch, "history": [{"t": iso_ts(now), "epoch": epoch, "event": "init",
                                               "from": None, "to": holder, "to_name": holder_name,
                                               "class": None, "reason": "init"}]}


def _instructions_root() -> Path:
    """Repo root holding the instruction files: DEVWEFT_INSTRUCTIONS_ROOT override,
    else the checkout containing this script (scripts/ops/devweft_watchdog.py)."""
    env = os.environ.get("DEVWEFT_INSTRUCTIONS_ROOT")
    if env:
        return Path(env)
    return Path(__file__).resolve().parents[2]


# Status sections that change on every review are not instructions: excluded from the
# digest so routine register updates do not trigger re-ack notices (R-B04 review).
INSTRUCTION_EXCLUDED_SECTIONS = {
    "docs/planning/MASTER-PROGRAMME.md": ("## 4. Master task register", "## 5."),
}


def _file_sha256(path: Path, rel: str | None = None) -> str:
    data = path.read_bytes()
    section = INSTRUCTION_EXCLUDED_SECTIONS.get(rel or "")
    if section:
        text = data.decode("utf-8", "replace")
        start = text.find(section[0])
        end = text.find(section[1], start + 1) if start >= 0 else -1
        if start >= 0 and end > start:
            data = (text[:start] + text[end:]).encode()
    return hashlib.sha256(data).hexdigest()


def instruction_digest(root: Path | None = None) -> tuple[str, list[tuple[str, str]]]:
    """(aggregate digest, [(relative path, per-file sha256), ...]) in fixed order."""
    root = Path(root) if root is not None else _instructions_root()
    per_file = [(rel, _file_sha256(root / rel, rel)) for rel in INSTRUCTION_FILES]
    agg = hashlib.sha256("".join(f"{rel}\n{hx}\n" for rel, hx in per_file).encode()).hexdigest()
    return agg, per_file


def _instructions_state(lease: dict | None, root: Path | None = None) -> dict:
    """Instruction-revision state of a lease against the current tree (R-B04).

    Pure/read-only. `state` is "not acknowledged" (no acked digest recorded),
    "matched", or "mismatch". On mismatch, `changed` names exactly the listed
    files whose current per-file hash differs from the hashes recorded at ack
    time (`acked_instructions_files`); when no per-file record exists (legacy
    aggregate-only ack, or an acked digest that did not match the tree at ack
    time) it falls back to all listed files, since the aggregate alone cannot
    attribute the change."""
    acked = (lease or {}).get("acked_instructions")
    if not acked:
        return {"state": "not acknowledged", "acked": None, "current": None, "changed": []}
    try:
        current, per_file = instruction_digest(root)
    except OSError:
        return {"state": "mismatch", "acked": acked, "current": None,
                "changed": list(INSTRUCTION_FILES)}
    if current == acked:
        return {"state": "matched", "acked": acked, "current": current, "changed": []}
    stored = (lease or {}).get("acked_instructions_files")
    if isinstance(stored, dict) and stored:
        changed = [rel for rel, hx in per_file if stored.get(rel) != hx]
    else:
        changed = [rel for rel, _ in per_file]
    return {"state": "mismatch", "acked": acked, "current": current, "changed": changed}


def _lease_record(lease: dict, event: str, **kw) -> dict:
    kw.pop("event", None)
    kw.pop("t", None)
    rec = {"t": iso_ts(time.time()), "epoch": lease.get("epoch", 1), "event": event}
    rec.update(kw)
    lease["history"] = (list(lease.get("history") or []) + [rec])[-50:]
    return lease


@contextlib.contextmanager
def _lease_lock():
    ensure_home()
    lock_path = home() / "architect-lease.lock"
    fd = os.open(lock_path, os.O_WRONLY | os.O_CREAT, 0o600)
    try:
        _flock(fd)
        yield
    finally:
        _funlock(fd)
        os.close(fd)


def load_lease() -> dict | None:
    """Read the lease file (no lock held); None when it does not exist or is unreadable."""
    return load_json(lease_path(), None)


def _save_lease_unlocked(lease: dict) -> None:
    lease["history"] = (list(lease.get("history") or []))[-50:]
    save_json(lease_path(), lease)


def save_lease(lease: dict) -> None:
    """Persist the lease under the exclusive lock (atomic temp+rename via save_json, mode 0600)."""
    with _lease_lock():
        _save_lease_unlocked(lease)


def _load_lease_locked():
    return load_json(lease_path(), None)


def _mutate_lease(fn):
    """Run fn(lease) -> (new_lease_or_None, message) under the lock; None means no write."""
    with _lease_lock():
        lease = _load_lease_locked()
        new_lease, message = fn(lease)
        if new_lease is not None:
            _save_lease_unlocked(new_lease)
        return new_lease, message


def _lease_names(cfg: dict) -> tuple[str, list[str]]:
    arch = dict(DEFAULTS["architects"])
    arch.update(cfg.get("architects") or {})
    return arch.get("primary") or "architect", list(arch.get("backups") or DEFAULTS["architects"]["backups"])


def _roster_names(cfg: dict) -> list[str]:
    primary, backups = _lease_names(cfg)
    # A roster slot is a single named session: a duplicated tertiary entry (e.g. the
    # same Grok name listed twice after a cutover edit) must not create a second
    # slot. Order is preserved; the first occurrence wins. Standby fencing and
    # duplicate detection (_find_by_name) rely on one name meaning one session.
    out: list[str] = []
    for name in [primary] + list(backups):
        if name and name not in out:
            out.append(name)
    return out


def _quota_exempt_names(cfg: dict) -> set[str]:
    """Roster names that carry no usage limit (R-N21): their quota banners are never
    classified `quota`, and any stored quota evidence for them is stale by definition."""
    raw = (cfg or {}).get("quota_exempt")
    if raw is None:
        raw = DEFAULTS["quota_exempt"]
    return {str(n) for n in (raw or []) if n}


def _is_quota_exempt(session: dict | None, cfg: dict) -> bool:
    """True when this roster member is quota-exempt (exact roster-name match).

    classify() is also called with session dicts that carry no roster name at all
    (unit fixtures, non-roster panes): those keep the name-less history — an
    unconfigured quota_exempt list therefore yields no exemptions at all."""
    name = (session or {}).get("name")
    return bool(name) and name in _quota_exempt_names(cfg)


def classify(session, pane_text: str, agent_alive, cfg: dict) -> str:
    """Unavailable class of one session: dead|quota|context|errored-sustained-candidate|available|unknown.

    Working is always available; idleness is never unavailability. Pane patterns are case-insensitive.
    R-N21 quota exemption: a roster member named in `quota_exempt` (by default the
    Codex and native-Grok backups, which carry no usage limit) is never classified
    "quota" from a banner; only dead/context/errored-sustained still fail it over.
    The exemption is name-keyed (exact roster name), never tool-keyed.
    """
    if session is None:
        return "dead"
    if session.get("archived") or not session.get("running"):
        return "dead"
    if agent_alive is False:
        return "dead"
    status = session.get("status")
    if status == "working":
        return "available"
    # Only an errored agent's own status tail counts: an idle architect's scrollback routinely
    # quotes phrases like "usage limit", and a quota stop leaves Agent Manager in `errored`.
    tail = [ln for ln in (pane_text or "").splitlines() if ln.strip()][-12:]
    text = "\n".join(tail).lower()
    if status in ("idle", "finished") and re.search(r"(prompt|conversation) is too long", text, re.I):
        return "context"  # the agent's own context-exhaustion error, which can leave it idle
    if session.get("tool") == "codex" and status in ("idle", "finished", "waiting"):
        if re.search(
            r"(?im)^\s*[^\w\s]*\s*you['’]ve hit your usage limit\.\s+upgrade to pro\b",
            text
        ) and not _is_quota_exempt(session, cfg):
            return "quota"
    if status == "errored":
        for pat in cfg.get("context_patterns") or DEFAULTS["context_patterns"]:
            if re.search(pat, text, re.I):
                return "context"
        if not _is_quota_exempt(session, cfg):
            for pat in cfg.get("limit_patterns") or DEFAULTS["limit_patterns"]:
                if re.search(pat, text, re.I):
                    return "quota"
    if status == "errored":
        return "errored-sustained-candidate"
    if status in ("idle", "finished", "waiting", "starting"):
        return "available"
    return "unknown"


# Quota reset banners: "You've hit your 5-hour limit · resets 3:10pm (Asia/Dhaka)" (Claude),
# "You've hit your usage limit. ... try again in 2h 15m." (Codex, relative), "resets in 45m".
_RESET_CLOCK_RE = re.compile(
    r"(?P<prefix>resets?\s+(?:at\s+)?|try\s+again\s+at\s+)"
    r"(?:(?P<month>Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+"
    r"(?P<day>\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(?P<year>\d{4}))?,?\s+)?"
    r"(?P<hour>\d{1,2})(?::(?P<minute>\d{2}))?(?::(?P<second>\d{2}))?\s*"
    r"(?P<ampm>[aApP][mM])?\s*(?:\((?P<zone>[^)]+)\))?", re.I)
_QUOTA_BANNER_RE = re.compile(
    r"(?im)^\s*[^\w\s]*\s*(?:you['’]ve hit your [^\n]*?limit|you have reached your usage limit|quota (?:exceeded|exhausted)|rate limit exceeded)\b")


def _quota_banner(pane_text: str) -> str:
    """Last actual error, not an unrelated quota footer or the entire scrollback."""
    text = pane_text or ""
    matches = list(_QUOTA_BANNER_RE.finditer(text))
    if not matches:
        return ""
    lines = text[matches[-1].start():].strip().splitlines()
    # A terminal may wrap the reset onto its next line. Do not include unrelated
    # output, changing token counters or the next user prompt in the fingerprint.
    banner = lines[0].strip()
    for line in lines[1:4]:
        if re.match(r"^\s*(?:\d{1,2}:\d{2}\s*[aApP][mM]|(?:try again|resets?)\b|\(Asia/|"
                    r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?\b)", line, re.I):
            banner += " " + line.strip()
        else:
            break
    return banner


_RESET_REL_RE = re.compile(
    r"(?:resets?\s+in|try\s+again\s+in)\s+"
    r"(?:(\d+)\s*h(?:\s|,)?\s*)?(?:(\d+)\s*m(?:in(?:utes?)?)?\s*)?(?:(\d+)\s*s\s*)?",
    re.I)

_TZ_CACHE: dict[str, object] = {}


def _load_tz(name: str):
    name = (name or "").strip()
    if not name:
        return None
    if name in _TZ_CACHE:
        return _TZ_CACHE[name]
    try:
        tz = ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError, KeyError):
        tz = None
    _TZ_CACHE[name] = tz
    return tz


def parse_quota_reset(pane_text: str, now: float, local_zone: str | None = None) -> float | None:
    """Parse a reset anchored to the original error time, never to each poll."""
    text = _quota_banner(pane_text) or (pane_text or "")
    m = _RESET_REL_RE.search(text)
    if m and any(g is not None for g in m.groups()):
        secs = int(m.group(1) or 0) * 3600 + int(m.group(2) or 0) * 60 + int(m.group(3) or 0)
        if secs > 0:
            return now + secs
    m = _RESET_CLOCK_RE.search(text)
    if not m:
        return None
    g = m.groupdict()
    hour, minute, second = int(g["hour"]), int(g["minute"] or 0), int(g["second"] or 0)
    ampm = (g["ampm"] or "").lower()
    if hour > 23 or minute > 59 or second > 59 or (ampm and not 1 <= hour <= 12):
        return None
    if not ampm and g["minute"] is None:
        return None
    if ampm and g["minute"] is None:
        # Missing minutes is invalid (task 1.2), EXCEPT the legacy compact Claude
        # month-anchored form "Dec 13, 3pm" (no space before ampm), which the
        # existing regression suite pins. Spaced "3 AM" without minutes -> None.
        compact = bool(re.search(rf"{hour}\s*(?:{ampm})\b", text, re.I)) and \
            not re.search(rf"{hour}\s+{ampm}\b", text, re.I)
        if not (g["month"] and compact):
            return None
    if g["zone"] and _load_tz(g["zone"].strip()) is None:
        return None  # unknown explicit timezone: never invent one (task 1.2)
    if ampm:
        hour = hour % 12 + (12 if ampm == "pm" else 0)
    zone = (g["zone"] or "").strip()
    if zone:
        tz = _load_tz(zone)
    elif g["prefix"].lower().startswith("try") or (g["month"] and ampm):
        tz = _load_tz(local_zone) if local_zone else datetime.fromtimestamp(now).astimezone().tzinfo
    else:
        return None
    if tz is None:
        return None
    ref = datetime.fromtimestamp(now, tz=tz)
    try:
        if g["month"]:
            month = "jan feb mar apr may jun jul aug sep oct nov dec".split().index(g["month"][:3].lower()) + 1
            year = int(g["year"] or ref.year)
            if not g["year"] and ref.month == 12 and month == 1:
                year += 1
            candidate = ref.replace(year=year, month=month, day=int(g["day"]), hour=hour,
                                    minute=minute, second=second, microsecond=0)
        else:
            candidate = ref.replace(hour=hour, minute=minute, second=second, microsecond=0)
            if candidate.timestamp() < now:
                candidate += timedelta(days=1)
    except ValueError:
        return None
    return candidate.timestamp()


def _window_for(cls_name: str, cfg: dict) -> int:
    conf = dict(DEFAULTS["failover_confirm_s"])
    conf.update(cfg.get("failover_confirm_s") or {})
    return int(conf.get(cls_name, 180))


def _since_of(history_of_classes: dict, name: str) -> float | None:
    entries = (history_of_classes or {}).get(name) or []
    if not entries:
        return None
    last = entries[-1]
    return last[0] if isinstance(last, (list, tuple)) else None


def _confirm_class(cls_name: str, since: float | None, now: float, cfg: dict) -> bool:
    if cls_name not in ("dead", "quota", "context", "errored-sustained-candidate"):
        return False
    if since is None:
        return False
    key = "errored-sustained" if cls_name == "errored-sustained-candidate" else cls_name
    return (now - since) >= _window_for(key, cfg)


def _confirm_class_name(cls_name: str) -> str:
    # the confirm-map key for a candidate class
    return "errored-sustained" if cls_name == "errored-sustained-candidate" else cls_name


def _verified_available(name: str, roster_view: dict, classifications: dict,
                        history_of_classes: dict | None = None, now: float | None = None,
                        cfg: dict | None = None, lease: dict | None = None,
                        evidence_by_name: dict | None = None) -> dict | None:
    """Verified availability for activation/recovery targets (strong form): a unique live session,
    process alive, AND fresh positive evidence - `working` status, or (for a member with no quota
    history) sustained ordinary idle, or (with quota history) a correlated post-probe ack.
    Never plain `available` alone, never idle/finished after a quota failure."""
    sid = _find_by_name(roster_view, name)
    if sid is None:
        return None
    s = (roster_view or {}).get(sid) or {}
    if s.get("running") is not True or s.get("alive") is False:
        return None
    if (classifications or {}).get(sid) != "available":
        return None
    if s.get("status") == "working":
        # Confirmed quota dominates `working` (D1/D5): never verify on a bare working
        # report while an uncleared episode stands, even if classification was forced.
        if evidence_by_name is not None and now is not None and _quota_overlay_should_block(name, evidence_by_name, now):
            return None
        return s
    if history_of_classes is None or now is None or cfg is None:
        return None
    if _sustained_available(sid, name, roster_view, classifications, history_of_classes, now, cfg, lease=lease,
                            evidence_by_name=evidence_by_name):
        return s
    return None


def _had_quota_history(name: str, history_of_classes: dict) -> bool:
    """True when the class history shows the member ever hit quota/context/errored-sustained.
    Such a member needs fresh positive post-probe evidence to count as recovered; a member with
    no such history keeps ordinary idle eligibility (healthy standby)."""
    for entry in (history_of_classes or {}).get(name) or []:
        cls_name = entry[1] if isinstance(entry, (list, tuple)) and len(entry) > 1 else None
        if cls_name in ("quota", "context", "errored-sustained-candidate", "errored-sustained"):
            return True
    return False


def _ordinary_idle_ok(sid: str | None, name: str, roster_view: dict, classifications: dict,
                      history_of_classes: dict, now: float, cfg: dict) -> bool:
    """Ordinary eligibility for a member with no quota history: class `available`, sustained for
    at least handback_stable_s, plus a live session identity."""
    if sid is None:
        return False
    entry = (roster_view or {}).get(sid)
    if entry is None:
        return False
    if (classifications or {}).get(sid) != "available":
        return False
    since = _since_of(history_of_classes, name)
    if since is None:
        since = _since_of(history_of_classes, entry.get("name"))
    if since is None:
        return False
    stable = int(cfg.get("handback_stable_s", DEFAULTS["handback_stable_s"]))
    return (now - since) >= stable


def _sustained_available(sid: str | None, name: str, roster_view: dict, classifications: dict,
                        history_of_classes: dict, now: float, cfg: dict, lease: dict | None = None,
                        evidence_by_name: dict | None = None) -> bool:
    """Recovery evidence for a roster member (architecture decision, 2026-12-12).

    - No quota history: ordinary idle eligibility (sustained `available`), or `working`.
    - Quota history: fresh positive evidence after a bounded probe is required - a `working`
      observation after the probe, or a correlated probe acknowledgement - plus a live session
      identity. Idle/finished alone never clears a quota failure, and a bare `working`
      observation with no recorded probe does not count as correlated recovery.
    Unknown status never verifies.
    """
    if sid is None:
        return False
    entry = (roster_view or {}).get(sid)
    if entry is None:
        return False
    if (classifications or {}).get(sid) != "available":
        return False
    # Confirmed quota dominates `working` (D5): an uncleared episode (future deadline,
    # or a passed deadline not covered by durable verified_ts) is never sustained
    # available on a bare working report. Carve-out (baseline EndToEnd recovery shape):
    # quota history overwritten by a sustained `available` run >= handback_stable_s with
    # the session working is a genuine recovery, not a bare report - mirrors check().
    duration_gate = _quota_overlay_should_block(name, (evidence_by_name or {}), now)
    if duration_gate:
        _since = _since_of(history_of_classes, name)
        _stable = int(cfg.get("handback_stable_s", DEFAULTS["handback_stable_s"]))
        _sustained_recovered = (_since is not None and now - _since >= _stable
                                and entry.get("status") == "working"
                                and not _had_quota_history(name, history_of_classes))
        if not _sustained_recovered:
            return False
    if not _had_quota_history(name, history_of_classes):
        if entry.get("status") == "working":
            return True
        return _ordinary_idle_ok(sid, name, roster_view, classifications, history_of_classes, now, cfg)
    # quota history: positive post-probe evidence frame only. Durable R-B01/R-B02
    # verification (verified_ts at/after the anchored reset, recorded in check()
    # from a correlated probe ack, the holder's epoch ack, or sustained working)
    # clears the episode exactly as the overlay's own rule does.
    _ev = (evidence_by_name or {}).get(name) or {}
    _vts, _rts = _ev.get("verified_ts"), _ev.get("reset_ts")
    if isinstance(_vts, (int, float)) and isinstance(_rts, (int, float)) and _vts >= _rts:
        return True
    if _probe_acked(lease, name):
        pr = _probe_entry(lease or {}, name)
        ack_t = parse_ts(pr.get("ack_t"))
        last_bad = max((item[0] for item in (history_of_classes or {}).get(name, [])
                        if item[1] in ("quota", "context", "errored-sustained-candidate")), default=0)
        if ack_t is not None and ack_t >= last_bad and (not pr.get("session_id") or pr["session_id"] == sid):
            return True
    if entry.get("status") != "working":
        return False
    # working is evidence only when it post-dates a bounded probe for this epoch
    pr = _probe_entry(lease or {}, name) if lease is not None else {}
    if not pr or pr.get("nonce"):
        return False  # new probes require explicit acknowledgement
    probe_t = parse_ts(pr.get("t"))
    if probe_t is None:
        return False
    since = _since_of(history_of_classes, name)
    working_since = since if since is not None else _since_of(history_of_classes, entry.get("name"))
    if working_since is None:
        return False
    return working_since >= probe_t


def _probe_acked(lease: dict | None, target_name: str) -> bool:
    """A correlated successful probe response recorded for this epoch and target."""
    if not lease:
        return False
    pr = _probe_entry(lease, target_name)
    if not pr:
        return False
    return pr.get("ack_t") is not None and pr.get("ack_epoch") == lease.get("epoch", 1)


def _holder_epoch_ack_t(lease: dict | None, name: str, sid: str | None) -> float | None:
    """R-B01: the holder is never probed, but its acknowledgement of the current epoch is an
    equally correlated live response from that session. Returns that ack time, else None."""
    if not lease or not sid or lease.get("holder") != sid or lease.get("holder_name") != name:
        return None
    epoch = lease.get("epoch")
    if lease.get("acked_epoch") != epoch:
        return None
    acks = [parse_ts(h.get("t")) for h in lease.get("history") or []
            if h.get("event") == "ack" and h.get("epoch") == epoch]
    acks = [a for a in acks if a is not None]
    return max(acks) if acks else None


def _quota_session_owner(state: dict, sid: str | None) -> str | None:
    """Roster name that authoritatively owns session `sid`, or None when unknown."""
    if not sid:
        return None
    roster = state.get("roster") or {}
    entry = roster.get(sid) if isinstance(roster, dict) else None
    if isinstance(entry, dict) and entry.get("name"):
        return entry["name"]
    # a by-name record whose session_id is this session names its owner;
    # if several names claim the same session the ownership is ambiguous
    owners = {owner for owner, rec in ((state.get("quota_evidence_by_name") or {}).items())
              if isinstance(rec, dict) and rec.get("session_id") == sid}
    return owners.pop() if len(owners) == 1 else None


def _quota_evidence_by_name(state: dict) -> dict:
    """Authoritative name-keyed quota evidence {roster_name: rec} (design D3):
    lazily migrated from the legacy per-session-ID quota_evidence map. The legacy
    map stays read-compatible (never deleted); the by-name record wins.

    Handback-recovery D3: a by-name record whose session_id resolves (via the
    roster cache or another by-name record) to a DIFFERENT roster name is
    cross-contaminated, so its quota fields are dropped rather than shown
    under the wrong architect."""
    by_name: dict = {}
    for name, rec in ((state.get("quota_evidence_by_name") or {}).items()):
        rec = rec if isinstance(rec, dict) else {}
        owner = _quota_session_owner(state, rec.get("session_id"))
        if owner and owner != name:
            rec = {k: v for k, v in rec.items()
                   if k in ("last_refusal",)}  # drop foreign quota fields
        by_name[name] = rec
    for sid, ev in (state.get("quota_evidence") or {}).items():
        if sid in by_name or not isinstance(ev, dict):
            continue
        roster = state.get("roster") or {}
        entry = roster.get(sid) if isinstance(roster, dict) else None
        name = (entry or {}).get("name") if isinstance(entry, dict) else None
        if name and name not in by_name:
            by_name[name] = {
                "last_ts": ev.get("last_ts"), "reset_ts": ev.get("reset_ts"),
                "banner_hash": ev.get("banner_hash"), "first_ts": ev.get("first_ts"),
                "verified_ts": ev.get("verified_ts"), "session_id": sid,
            }
    return by_name


def _quota_evidence_for_name(state: dict, name: str | None,
                             sid: str | None = None) -> dict | None:
    """The durable quota record for one roster name (by-name first, then the legacy
    per-session-ID record as fallback during transition).

    Handback-recovery D3 (strict identity): never return another architect's
    record. A legacy fallback requires a non-empty `sid`, the legacy record's
    known owner (if any) must equal `name`, and a by-name record whose session
    resolves to a different roster name is rejected outright."""
    if not name:
        return None
    by_name = _quota_evidence_by_name(state)
    rec = by_name.get(name)
    if isinstance(rec, dict) and rec:
        # A by-name record bound to a session owned by another roster name is
        # foreign evidence; `_quota_evidence_by_name` strips its quota fields,
        # and when nothing identity-safe remains we fall through (never return it).
        if rec.get("banner_hash") or rec.get("first_ts") is not None or rec.get("last_ts"):
            return rec
        if rec.get("reset_ts") is not None or rec.get("verified_ts") is not None:
            return rec
    legacy = state.get("quota_evidence") or {}
    if sid and isinstance(sid, str) and sid.strip():
        owner = _quota_session_owner(state, sid)
        if owner and owner != name:
            return None  # that session belongs to another architect
        ev = legacy.get(sid)
        if isinstance(ev, dict) and ev:
            ev_owner = _quota_session_owner(state, ev.get("session_id")) or owner
            if ev_owner and ev_owner != name:
                return None
            return ev
    # No usable session identity: never guess a legacy record by matching a
    # missing/None session_id (that indiscriminately returned Codex's record
    # for Grok in epoch 9).
    return None


_QUOTA_EVIDENCE_KEYS = ("last_ts", "reset_ts", "banner_hash", "first_ts", "verified_ts")


def _clear_stale_quota_exempt_evidence(state: dict, cfg: dict) -> bool:
    """R-N21 startup scrub: drop stored quota evidence for quota-exempt roster names.

    Codex/native Grok carry no usage limit, so any banner-derived deadline stored
    for them (e.g. Codex session 4a0d0f77 "quota until 2026-12-19") is stale by
    definition: it must never gate recovery, overlay a live session, or show up in
    `status`. Identity fields (`session_id`, `last_refusal`) and non-exempt members
    are untouched; the legacy per-session map is scrubbed through the roster cache.
    Returns True when anything changed. Safe to call every pass: cheap, idempotent.

    R-N21 review: the same scrub also drops 'quota' entries from
    `lease_class_history` for exempt names (other classes and kinds kept):
    a stale quota entry there otherwise survives as `_had_quota_history`-style
    recovery gating even after the evidence fields are gone."""
    exempt = _quota_exempt_names(cfg)
    if not exempt:
        return False
    changed = False
    by_name = state.get("quota_evidence_by_name") or {}
    for name in exempt:
        rec = by_name.get(name)
        if isinstance(rec, dict):
            for key in _QUOTA_EVIDENCE_KEYS:
                if rec.pop(key, None) is not None:
                    changed = True
    roster = state.get("roster") or {}
    for sid, ev in (state.get("quota_evidence") or {}).items():
        if not isinstance(ev, dict):
            continue
        owner = _quota_session_owner(state, sid)
        if owner is None and isinstance(roster, dict):
            entry = roster.get(sid)
            owner = entry.get("name") if isinstance(entry, dict) else None
        if owner in exempt:
            for key in _QUOTA_EVIDENCE_KEYS:
                if ev.pop(key, None) is not None:
                    changed = True
    hist = state.get("lease_class_history") or {}
    if isinstance(hist, dict):
        for name in exempt:
            series = hist.get(name)
            if not isinstance(series, list) or not series:
                continue
            kept = [e for e in series
                    if not (isinstance(e, (list, tuple)) and len(e) >= 2 and e[1] == "quota")]
            if len(kept) != len(series):
                hist[name] = kept
                changed = True
    return changed


def _quota_resets_filtered(state: dict, cfg: dict) -> dict:
    """Planner deadline view ({session_id: reset_ts}) with exempt members' stale
    deadlines suppressed regardless of any scrub that has not run yet (R-N21)."""
    exempt = _quota_exempt_names(cfg)
    if not exempt:
        return _quota_resets(state)
    return {sid: ts for sid, ts in _quota_resets(state).items()
            if _quota_session_owner(state, sid) not in exempt}


def _quota_resets_by_name_filtered(state: dict, cfg: dict) -> dict:
    """Planner deadline view ({roster_name: reset_ts}) suppressing exempt names (R-N21)."""
    exempt = _quota_exempt_names(cfg)
    if not exempt:
        return _quota_resets_by_name(state)
    return {n: ts for n, ts in _quota_resets_by_name(state).items() if n not in exempt}


def _last_fail_of(state: dict, sid: str | None) -> float:
    if not sid:
        return 0.0
    h = (state.get("sessions") or {}).get(sid) or {}
    if not isinstance(h, dict):
        return 0.0
    v = h.get("last_fail", 0) or 0
    return float(v) if isinstance(v, (int, float)) else 0.0


def _record_quota_refusal(state: dict, name: str | None, sid: str | None,
                          reason: str, now: float, detail: str = "") -> dict:
    """Persist + log a structured quota refusal (ops-watchdog-quota-hardening D9)."""
    rec = {"kind": "quota-refusal", "reason": reason, "target_name": name,
           "session_id": sid, "t": iso_ts(now)}
    if detail:
        rec["detail"] = detail
    if name:
        by_name = state.setdefault("quota_evidence_by_name", {})
        existing = by_name.get(name)
        if isinstance(existing, dict):
            prior = existing.get("last_refusal") if isinstance(existing.get("last_refusal"), dict) else {}
            # notify-suppressed is a delivery status, not a cause: keep the
            # primary refusal (probe-ack-before-reset / probe-gated) on record
            # so the more specific evidence is not overwritten.
            preserve = reason == "notify-suppressed" and prior.get("reason") in (
                "probe-ack-before-reset", "probe-gated")
            if not preserve:
                existing["last_refusal"] = {"kind": rec["kind"], "reason": reason,
                                            "t": rec["t"], **({"detail": detail} if detail else {})}
            existing["session_id"] = sid or existing.get("session_id")
    log("quota-refusal", **rec)
    return rec


def _candidates_above(holder_name, cfg: dict) -> list[str]:
    """Roster members strictly above the holder in configured priority (Claude > Codex > Grok > Gemini).
    A holder at the top (Claude primary) has none; a holder with no roster name falls back to all."""
    roster = _roster_names(cfg)
    out: list[str] = []
    for name in roster:
        if name == holder_name:
            break
        out.append(name)
    return out if holder_name in roster else roster


def _highest_priority_verified(holder_name, roster_view: dict, classifications: dict,
                               history_of_classes: dict, now: float, cfg: dict,
                               exclude: set | None = None, lease: dict | None = None,
                               above_only: bool = True, include_holder: bool = False,
                               evidence_by_name: dict | None = None) -> dict | None:
    """The first roster member (Claude, Codex, Grok, Gemini in configured order) that is verified
    available for recovery. By default strictly above the current holder's priority (never a
    downgrade to a lower-priority backup while that backup holds); with above_only=False the
    holder alone is excluded (all-unavailable recovery). include_holder=True (no-architect)
    admits a genuinely recovered recorded holder instead of excluding it forever; `exclude`
    (e.g. this epoch's terminally failed activation target) still applies."""
    exclude = set(exclude or set())
    names = _candidates_above(holder_name, cfg) if above_only else list(_roster_names(cfg))
    for name in names:
        if (name == holder_name and not include_holder) or name in exclude:
            continue
        sid = _find_by_name(roster_view, name)
        if sid is None:
            continue
        entry = (roster_view or {}).get(sid) or {}
        if entry.get("running") is not True or entry.get("alive") is False:
            continue  # live session identity required
        if _sustained_available(sid, name, roster_view, classifications,
                                 history_of_classes, now, cfg, lease=lease,
                                 evidence_by_name=evidence_by_name):
            return {"kind": "transfer", "to_id": sid, "to_name": name,
                    "tool": entry.get("tool"), "class": "recovery", "reason": "recovery"}
    return None


def _eligible_backup(name: str, roster_view: dict, classifications: dict) -> dict | None:
    for sid, s in (roster_view or {}).items():
        if sid != _find_by_name(roster_view, name):
            continue
        cls_name = (classifications or {}).get(sid)
        if cls_name in ("available", "unknown") and s.get("running") is not False and s.get("alive") is not False:
            # eligible: its session exists (or can be revived), process alive, not unavailable
            return s
        if cls_name == "dead" and s.get("alive") is not False:
            # a stopped but revivable session is still eligible
            return s
    return None


def _tried_names(lease: dict, *, sequence_only: bool = False) -> list[str]:
    epoch = lease.get("epoch", 1)
    tried: list[str] = []
    for rec in lease.get("history") or []:
        if rec.get("epoch") == epoch and rec.get("event") == "transfer":
            for n in rec.get("tried") or []:
                if n not in tried:
                    tried.append(n)
            if rec.get("to_name") and rec["to_name"] not in tried:
                tried.append(rec["to_name"])
    failed = lease.get("activation_failed") if isinstance(lease.get("activation_failed"), dict) else {}
    failed_this_epoch = bool(failed) and failed.get("epoch") == epoch
    if sequence_only:
        # Handback-recovery D1: names recorded on a successful transfer that
        # installed the current (acked) holder must not permanently exclude
        # higher-priority recovery candidates for the rest of the epoch. Only
        # the current undelivered/unacked activation sequence counts: this
        # epoch's failed target, plus the unacked holder itself.
        seq: list[str] = []
        if failed_this_epoch and failed.get("to_name"):
            seq.append(failed["to_name"])
        holder_name = lease.get("holder_name")
        if lease.get("acked_epoch", epoch) != epoch and holder_name and holder_name not in seq:
            seq.append(holder_name)
        return seq
    # the current holder was offered the lease this epoch and did not ack: tried
    holder_name = lease.get("holder_name")
    if holder_name and lease.get("acked_epoch", epoch) != epoch and holder_name not in tried:
        tried.append(holder_name)
    if failed_this_epoch and failed.get("to_name") and failed["to_name"] not in tried:
        tried.append(failed["to_name"])
    return tried


def _transfers_in_window(lease: dict, now: float, cfg: dict) -> int:
    window = int(cfg.get("transfer_window_s", DEFAULTS["transfer_window_s"]))
    count = 0
    for rec in lease.get("history") or []:
        if rec.get("event") == "transfer":
            t = parse_ts(rec.get("t"))
            if t is not None and now - t <= window:
                count += 1
    return count


def _hold_active(lease: dict, now: float) -> bool:
    until = parse_ts(lease.get("hold_until"))
    return until is not None and until > now


def _ack_pending(lease: dict, now: float, cfg: dict) -> bool:
    if lease.get("acked_epoch", lease.get("epoch")) == lease.get("epoch"):
        return False
    since = parse_ts(lease.get("since"))
    if since is None:
        return False
    return (now - since) >= int(cfg.get("ack_timeout_s", DEFAULTS["ack_timeout_s"]))


def _quota_overlay_should_block(name: str, evidence_by_name: dict, now: float) -> bool:
    """True when roster `name` carries an uncleared confirmed quota episode (D1):
    a recorded reset_ts still in the *future*. A past/due reset_ts alone MUST NOT
    keep the overlay (owner 2026-12-15 / ops-watchdog-past-reset-quota-hold);
    verified_ts at/after the reset also clears it. A new banner opens a new episode
    via _record_classifications."""
    rec = (evidence_by_name or {}).get(name)
    if not isinstance(rec, dict):
        return False
    reset = rec.get("reset_ts")
    if not isinstance(reset, (int, float)):
        return False
    verified = rec.get("verified_ts")
    if isinstance(verified, (int, float)) and verified >= reset:
        return False
    # Past or exactly-due reset: do not classify as quota on stale deadline alone.
    if reset <= now:
        return False
    return True


def _probe_entry(lease: dict, target_name: str) -> dict:
    """The probe budget record for one target in the current epoch ({} when none/spent elsewhere)."""
    probes = lease.get("probe") or {}
    if isinstance(probes, dict) and probes and "epoch" not in probes:
        rec = probes.get(target_name)
        if isinstance(rec, dict):
            return rec if rec.get("epoch") == lease.get("epoch") else {}
    if isinstance(probes, dict) and probes.get("epoch") == lease.get("epoch") and target_name == "architect":
        return probes  # old watchdog probed Claude only
    return {}


def _ready_meta_valid(lease: dict, target_name: str, target_id: str | None = None) -> bool:
    """Explicit checkpoint readiness is valid only against the source epoch and the exact target
    session (ID and name) it was acknowledged for. A bare flag or handback_requested alone is
    never sufficient; a meta record without an ID cannot validate a specific session."""
    ready = lease.get("handback_ready_meta")
    if not isinstance(ready, dict):
        return False
    if ready.get("epoch") != lease.get("epoch"):
        return False
    if ready.get("to_name") != target_name:
        return False
    if ready.get("from_name") != lease.get("holder_name"):
        return False
    if target_id is not None and ready.get("to_id") != target_id:
        return False
    return True


def plan_lease(lease, roster_view, classifications, history_of_classes, paused, now, git_state, review_claims, cfg=None, quota_resets=None, quota_resets_by_name=None, evidence_by_name=None) -> list[dict]:
    """Pure failover/handback planner. Returns actions for check() to perform.

    roster_view: {session_id: session dict} (may include name/status/running/archived/alive).
    classifications: {session_id: class}. history_of_classes: {name: [(ts, class), ...]}.
    Actions: {kind: transfer|activate-message|standby-message|handback-request|handback|freeze|
    no-architect|handback-pending|nothing, ...}.
    """
    cfg = cfg or dict(DEFAULTS)
    if not cfg.get("failover", True):
        return [{"kind": "nothing", "reason": "failover-disabled"}]
    if lease is None:
        return [{"kind": "nothing", "reason": "no-lease-file"}]
    if paused:
        return [{"kind": "nothing", "reason": "paused"}]
    state = lease.get("state", "active")
    if state == "frozen":
        return [{"kind": "nothing", "reason": "frozen"}]
    # Owner hold fences voluntary handback AND involuntary failover (must run
    # before ordered-recovery handback-pending). ops-watchdog-past-reset-quota-hold.
    if _hold_active(lease, now):
        return [{"kind": "nothing", "reason": "hold"}]

    primary_name, backups = _lease_names(cfg)
    holder = lease.get("holder")
    holder_name = lease.get("holder_name")
    holder_role = "primary" if holder_name == primary_name else "backup"
    holder_entry = (roster_view or {}).get(holder) if holder else None
    holder_class = (classifications or {}).get(holder) if holder else None
    if holder_class is None and holder_entry is not None:
        holder_class = holder_entry.get("class") or "unknown"
    handback_requested = bool(lease.get("handback_requested"))
    git = git_state or {}
    merge = bool(git.get("merge_in_progress"))
    clean = git.get("clean", True)
    review_held = any((r.get("owner") == holder) for r in (review_claims or []))
    holder_hist_name = (holder_entry or {}).get("name") or holder_name
    holder_failed = _confirm_class(holder_class, _since_of(history_of_classes, holder_hist_name), now, cfg)
    failed_activation = lease.get("activation_failed") if isinstance(lease.get("activation_failed"), dict) else {}
    failed_this_epoch = bool(failed_activation) and failed_activation.get("epoch") == lease.get("epoch")

    def _bounded_probe(names, allow_holder=True, surface_gated=False):
        """One bounded post-reset probe for the first quota/context/errored member in
        priority order: per target+epoch budget, gated until a known quota reset.
        Hardening D4: gating is by roster NAME. Handback-recovery D2: a missing
        deadline no longer permanently gates — it falls through to the same
        bounded budget/interval verification; only a known future reset is
        `probe-gated` (before-reset) (surfaced as an action only when
        surface_gated=True, i.e. the by-name production path; legacy resets=None
        callers keep the historical nothing shape)."""
        interval = int(cfg.get("probe_interval_s", DEFAULTS.get("probe_interval_s", 1800)))
        budget = int(cfg.get("max_probes", DEFAULTS.get("max_probes", 12)))
        by_name_supplied = quota_resets_by_name is not None
        legacy_supplied = quota_resets is not None
        def _name_reset(name):
            if by_name_supplied:
                return (quota_resets_by_name or {}).get(name)
            if legacy_supplied:
                sid0 = _find_by_name(roster_view, name)
                return (quota_resets or {}).get(sid0) if sid0 else None
            return None
        names = sorted(names, key=lambda name: _name_reset(name) is None)
        gated = []
        for name in names:
            if not allow_holder and name == holder_name:
                continue
            sid = _find_by_name(roster_view, name)
            if sid is None:
                continue
            cls = (classifications or {}).get(sid)
            if cls not in ("quota", "context", "errored-sustained-candidate"):
                # R-B02: a recovered member that is `working` (owner-woken after a
                # quota episode) is probed too - being busy is itself evidence it
                # is not quota-blocked. The probe is delivered via queued send
                # only (see _apply_lease_plan), so it lands at the next rest.
                if not (cls == "available" and _had_quota_history(name, history_of_classes)
                        and not _sustained_available(sid, name, roster_view, classifications, history_of_classes, now, cfg, lease, evidence_by_name=evidence_by_name)
                        and (roster_view.get(sid) or {}).get("status") in ("idle", "finished", "working")):
                    continue
            # Only gate on deadline when a resets view was supplied (production check()
            # always supplies one); legacy tests passing resets=None keep old behaviour.
            # Handback-recovery D2: a missing/unknown reset (e.g. Codex's live
            # reset_ts=null) used to permanently gate this architect. Instead,
            # fall through to the same bounded budget/interval verification
            # used after a due reset; a KNOWN future deadline still hard-gates.
            if by_name_supplied or legacy_supplied:
                reset_at = _name_reset(name)
                if reset_at is None:
                    reset_at = None  # unknown deadline: bounded periodic probe below
                elif now < reset_at:
                    gated.append({"kind": "probe-gated", "to_id": sid, "to_name": name,
                                  "reason": "before-reset", "reset_ts": float(reset_at)})
                    continue
            else:
                reset_at = None
            pr = _probe_entry(lease, name)
            n = pr.get("n", 0) if pr else 0
            last = parse_ts(pr.get("t")) if pr else None
            newly_due = reset_at is not None and last is not None and last < reset_at <= now
            if newly_due or (n < budget and (last is None or now - last >= interval)):
                return {"kind": "probe-primary", "to_id": sid, "to_name": name, "n": n + 1}
        # expose gated refusals for callers that probe in contexts allowing refusal actions
        _bounded_probe.gated = gated if surface_gated else []  # type: ignore[attr-defined]
        return None
    _bounded_probe.gated = []  # type: ignore[attr-defined]

    def _failed_target_evidence_fresh(name):
        """True when `name` carries post-probe working evidence recorded AFTER this epoch's
        terminal activation failure - a genuinely fresh recovery fact, not an immediate
        retry of the delivery that just failed."""
        if not failed_this_epoch or failed_activation.get("to_name") != name:
            return False
        failed_t = parse_ts(failed_activation.get("t"))
        if failed_t is None:
            return False
        pr = _probe_entry(lease, name)
        ack_t = parse_ts(pr.get("ack_t")) if pr else None
        if ack_t is not None and ack_t > failed_t:
            return True
        probe_t = parse_ts(pr.get("t")) if pr else None
        if probe_t is None or probe_t <= failed_t:
            return False
        sid = _find_by_name(roster_view, name)
        if sid is None or ((roster_view or {}).get(sid) or {}).get("status") != "working":
            return False
        since = _since_of(history_of_classes, name)
        return since is not None and since >= probe_t

    # -- no-architect recovery: activate the highest-priority verified member --
    if state == "no-architect":
        if _transfers_in_window(lease, now, cfg) >= int(cfg.get("max_transfers", DEFAULTS["max_transfers"])):
            return [{"kind": "freeze", "reason": "transfer-limit"}]
        # The recorded (failed) holder is NOT excluded forever: a genuine recovery
        # (fresh post-probe working evidence, postdating any failed activation) readmits
        # it like anyone else, with a new epoch/ack on transfer. This epoch's terminal
        # failed-activation target stays excluded only until such fresh evidence exists,
        # which prevents an immediate retry of the undelivered activation.
        failed_name = failed_activation.get("to_name") if failed_this_epoch else None
        exclude = {failed_name} if failed_name and not _failed_target_evidence_fresh(failed_name) else set()
        # no-architect recovery: any verified member, in priority order
        rec = _highest_priority_verified(holder_name, roster_view, classifications,
                                         history_of_classes, now, cfg, exclude=exclude,
                                         lease=lease, above_only=False,
                                         include_holder=True, evidence_by_name=evidence_by_name)
        if rec is not None:
            rec.update({"from_id": holder, "from_name": holder_name, "tried": []})
            return [rec]
        # No verified member yet: quota recovery requires a bounded probe, so schedule
        # one (post-reset gated) instead of stranding in no-architect until every member
        # happens to look verified on its own. Any member may be probed here - there is
        # no holder - including the recorded holder; a member whose activation terminally
        # failed this epoch is skipped until fresh evidence postdates the failure.
        probe_names = [n for n in _roster_names(cfg)
                       if not (n == failed_name and not _failed_target_evidence_fresh(n))]
        probe = _bounded_probe(probe_names, surface_gated=quota_resets_by_name is not None)
        if probe is not None:
            return [probe]
        gated = getattr(_bounded_probe, "gated", [])
        if gated:
            return gated
        return [{"kind": "nothing", "reason": "no-architect"}]

    # -- pending activation ack fences voluntary handback (ack fencing) --
    # A backup holder that has not yet acknowledged its epoch must not be asked to hand
    # back, nor moved into handback-pending: the pending activation (terminal failure
    # already reconciled by check()) is processed first, below. Only receipt
    # (acked_epoch == epoch) licenses the voluntary handback path. Fencing is scoped to
    # the voluntary path only: when the ack deadline has already expired (or activation
    # terminally failed), the involuntary failover path below must run - it owns the
    # advance/no-architect decision, so ack fencing never strands the planner.
    ack_unacked = lease.get("acked_epoch", lease.get("epoch")) != lease.get("epoch")
    if (holder_role == "backup" and state in ("active", "handback-pending") and ack_unacked
            and not failed_this_epoch
            and not _ack_pending(lease, now, cfg)):
        # _ack_pending() is True once the deadline has expired: fall through so the
        # involuntary activation-failed/ack-timeout block owns the advance.
        return [{"kind": "nothing", "reason": "ack-pending"}]

    # -- ordered recovery / explicit-checkpoint handback (holder is a backup) --
    if (holder_role == "backup" and state in ("active", "handback-pending")
            and not ack_unacked and not failed_this_epoch and not holder_failed):
        try:
            candidate = _highest_priority_verified(
                holder_name, roster_view, classifications, history_of_classes, now, cfg,
                exclude={failed_activation.get("to_name")} if failed_this_epoch else set(),
                lease=lease, evidence_by_name=evidence_by_name)
        except Exception:
            candidate = None
        if candidate is not None:
            target_name = candidate["to_name"]
            target_id = candidate["to_id"]
            if state == "active":
                return [{"kind": "handback-pending", "to_id": target_id, "to_name": target_name}]
            # handback-pending: explicit readiness + fresh validation before any transition.
            # A moved target reissues (deduped via the epoch+target request key) without
            # cancelling the pending state, so readiness re-acknowledgement can follow.
            if merge:
                return [{"kind": "nothing", "reason": "merge-in-progress"}]
            if review_held:
                return [{"kind": "handback-request", "to_id": holder, "to_name": holder_name}]
            if not clean:
                return [{"kind": "nothing", "reason": "dirty-tree"}]
            if _ready_meta_valid(lease, target_name, target_id):
                return [{"kind": "handback", "to_id": target_id, "to_name": target_name,
                         "from_id": holder, "from_name": holder_name}]
            # Pending-target change: readiness (if any) was acked for a different target.
            # Persist the new candidate and clear readiness so the checkpoint request is
            # reissued bound to the new target ID/name - a bare handback-request addressed
            # to the holder (writer keys on the old stored handback_target) would strand
            # the fence on the stale candidate.
            stored_name = lease.get("handback_target")
            stored_id = lease.get("handback_target_id")
            if stored_name != target_name or stored_id != target_id:
                return [{"kind": "handback-pending", "to_id": target_id, "to_name": target_name,
                         "target_changed": True}]
            return [{"kind": "handback-request", "to_id": holder, "to_name": holder_name}]
        if state == "handback-pending":
            # pending target is no longer verified: cancel back to active so recovery can
            # progress again next pass instead of stranding on a dead pending state
            return [{"kind": "handback-cancel", "to_id": holder, "to_name": holder_name,
                     "reason": "handback-target-unavailable"}]

    # -- a quota-stopped higher-priority member stays `errored` until a message wakes it:
    #    probe bounded per target and epoch --
    probe = None
    if holder_role == "backup" and state == "active":
        tried_names = _tried_names(lease, sequence_only=True)
        probe = _bounded_probe([n for n in _candidates_above(holder_name, cfg)
                                if n not in tried_names],
                               surface_gated=quota_resets_by_name is not None)

    # -- ack pending / undelivered activation: try the next verified target once --
    # A confirmed terminal delivery failure advances immediately; a queued/held/unknown
    # delivery waits for the acknowledgement deadline (architecture decision, 2026-12-12).
    delivery = failed_activation.get("delivery") if failed_this_epoch else None
    terminal_failed = bool(failed_this_epoch and delivery in ("terminal", None))
    queued_failed = bool(failed_this_epoch and delivery in ("queued", "held", "unknown"))
    activation_failed = terminal_failed
    if lease.get("acked_epoch", lease.get("epoch")) != lease.get("epoch") or failed_this_epoch:
        if not terminal_failed and not _ack_pending(lease, now, cfg):
            return [{"kind": "nothing", "reason": "ack-pending"}]
        tried = _tried_names(lease)
        if failed_activation.get("to_name") and failed_activation["to_name"] not in tried:
            tried = tried + [failed_activation["to_name"]]
        if _transfers_in_window(lease, now, cfg) >= int(cfg.get("max_transfers", DEFAULTS["max_transfers"])):
            return [{"kind": "freeze", "reason": "transfer-limit"}]
        exclude = set(tried) | {holder_name} if holder_name else set(tried)
        if failed_activation.get("to_name"):
            exclude.add(failed_activation["to_name"])
        cls_name = "activation-failed" if activation_failed else "ack-timeout"
        # failover direction (holder never acked / activation undelivered): full roster sweep in
        # priority order, excluding the holder and everyone already tried this epoch
        rec = None
        for name in _roster_names(cfg):
            if name in exclude:
                continue
            sid = _find_by_name(roster_view, name)
            if sid is None:
                continue
            if _verified_available(name, roster_view, classifications, history_of_classes, now, cfg, lease, evidence_by_name=evidence_by_name) is not None:
                entry = (roster_view or {}).get(sid) or {}
                rec = (sid, name, entry.get("tool"))
                break
        if rec is not None:
            sid, rec_name, rec_tool = rec
            return [{"kind": "transfer", "to_id": sid, "to_name": rec_name, "tool": rec_tool,
                     "from_id": holder, "from_name": holder_name, "class": cls_name,
                     "reason": cls_name, "tried": tried + [rec_name]}]
        # fall back to the legacy eligible-backup sweep for revivable/idle standbys
        for name in backups:
            if name == holder_name or name in tried:
                continue
            entry = _eligible_backup(name, roster_view, classifications)
            if entry is None:
                continue
            return [{"kind": "transfer", "to_id": entry["id"], "to_name": name, "tool": entry.get("tool"),
                     "from_id": holder, "from_name": holder_name, "class": cls_name,
                     "reason": cls_name, "tried": tried + [name]}]
        return [{"kind": "no-architect", "reason": cls_name, "class": cls_name}]

    # -- holder availability: fail over only after the confirmation window --
    if _hold_active(lease, now):
        return [{"kind": "nothing", "reason": "hold"}]
    if not holder:
        return [{"kind": "nothing", "reason": "no-holder"}]
    # class history is keyed by session name: trust the live roster name over the stored one
    if not holder_failed:
        if probe:
            return [probe]
        gated = getattr(_bounded_probe, "gated", [])
        if gated:
            return gated
        return [{"kind": "nothing", "reason": "holder-available-or-brief"}]
    if _transfers_in_window(lease, now, cfg) >= int(cfg.get("max_transfers", DEFAULTS["max_transfers"])):
        return [{"kind": "freeze", "reason": "transfer-limit"}]
    tried = _tried_names(lease)
    recovered = _highest_priority_verified(holder_name, roster_view, classifications,
                                           history_of_classes, now, cfg, exclude=set(tried), lease=lease,
                                           evidence_by_name=evidence_by_name)
    if recovered is not None:
        # D8: involuntary failover preserves a dirty tree; snapshot git state in history.
        recovered.update({"from_id": holder, "from_name": holder_name, "class": holder_class,
                          "reason": holder_class, "tried": tried + [recovered["to_name"]],
                          "git": {"merge_in_progress": merge, "clean": clean}})
        return [recovered]
    for name in backups:
        if name == holder_name or name in tried:
            continue
        entry = _eligible_backup(name, roster_view, classifications)
        if entry is None:
            continue
        return [{"kind": "transfer", "to_id": entry["id"], "to_name": name, "tool": entry.get("tool"),
                 "from_id": holder, "from_name": holder_name, "class": holder_class,
                 "reason": holder_class, "tried": tried + [name]}]
    return [{"kind": "no-architect", "reason": holder_class, "class": holder_class}]


def _find_by_name(roster_view: dict, name: str) -> str | None:
    matches = [
        (sid, s) for sid, s in (roster_view or {}).items()
        if s.get("name") == name and not s.get("archived")
    ]
    live = [
        sid for sid, s in matches
        if s.get("running") and s.get("alive") is not False
    ]
    if len(live) == 1:
        return live[0]
    if len(live) > 1:
        return None
    return matches[0][0] if len(matches) == 1 else None


def activation_text(epoch: int, holder_name: str, cls_name: str, failover_class=None) -> str:
    script = os.path.realpath(__file__)
    why = failover_class or cls_name or "unavailable"
    return (f"[devweft-watchdog] You are now the DevWeft architect (epoch {epoch}), because "
            f"{holder_name} is unavailable ({why}). "
            f"1) Run: python3 {script} lease check  "
            f"2) Run: python3 {script} lease ack  "
            f"3) Read docs/operations/ARCHITECT-HANDOVER.md and continue the queue "
            f"(review, integrate, delegate). Workers keep running. "
            f"When asked for handback, reach a safe checkpoint and run "
            f"python3 {script} lease handback-ready.")


def standby_text(epoch: int, new_holder_name: str, cls_name=None) -> str:
    script = os.path.realpath(__file__)
    return (f"[devweft-watchdog] Leadership moved to {new_holder_name} at epoch {epoch}. "
            f"Do not assign, approve or integrate until `lease check` succeeds for you "
            f"(python3 {script} lease check).")


def probe_text(lease: dict, nonce: str | None = None) -> str:
    script = os.path.realpath(__file__)
    cmd = f"python3 {script} lease probe-ack --nonce {nonce}" if nonce else f"python3 {script} lease check"
    return (f"[devweft-watchdog] Availability probe. Leadership is with {lease.get('holder_name')} at epoch "
            f"{lease.get('epoch')}; you are NOT the architect. Do not assign, approve or integrate. "
            f"Run only: {cmd} and then end your turn. "
            f"A checkpoint is requested only after bounded fresh verification.")


def handback_request_text(lease: dict) -> str:
    script = os.path.realpath(__file__)
    target = lease.get("handback_target") or _lease_names(load_config())[0]
    return (f"[devweft-watchdog] {target} is available again. "
            f"Reach a safe checkpoint (no merge in progress, clean integration worktree, "
            f"finish or release your REVIEW claims), then run: python3 {script} lease handback-ready")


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
            f.write(json.dumps({"to": session_id, "text": text, "via": "send"}) + "\n")
        return "fixture"
    out = subprocess.run(["agent-manager", "send", session_id, text, "--json"],
                         capture_output=True, text=True, timeout=30)
    if out.returncode != 0:
        raise AmError(f"send exit {out.returncode}: {out.stderr.strip()[:300]}")
    return out.stdout.strip()[:200]


def am_type(session_id: str, text: str) -> str:
    """Type a prompt into a pane immediately via Agent Manager's outside-AM `type` path.

    Used for tools whose rest markers Agent Manager 0.50.0 cannot recognise, so
    `send` would leave the inbox row undelivered forever (Unified CLI / cursor shows
    "Build anything", while AM's baked-in cursor `input_placeholder` expects
    "Plan, search, build anything" | "Add a follow-up").

    AM 0.50.0 only accepts `type` from a caller with no session *here* (a script
    outside Agent Manager, e.g. another machine's quick bar). A managed terminal —
    even the un-nested `devweft-watchdog` pane — is refused and told to use `send`.
    The run loop therefore launches `type` through `systemd-run --user` so the
    child is outside every am_* pane while still using the supported CLI.
    """
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "sent.jsonl", "a") as f:
            f.write(json.dumps({"to": session_id, "text": text, "via": "type"}) + "\n")
        return "fixture-type"
    # systemd-run puts the CLI outside Agent Manager's pane attribution (required for type).
    cmd = [
        "systemd-run", "--user", "--collect", "--wait", "--pipe",
        "-p", f"WorkingDirectory={os.getcwd()}",
        "--", "/usr/bin/env", "-u", "AGENT_MANAGER_SESSION_ID", "-u", "AGENT_MANAGER_AGENT_PID",
        "agent-manager", "type", session_id, text, "--json",
    ]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        detail = (out.stderr or out.stdout or "").strip()[:300]
        raise AmError(f"type exit {out.returncode}: {detail}")
    # systemd-run prints unit status on stderr; the JSON body is on stdout.
    return out.stdout.strip()[:200]


def needs_direct_type(tool: str | None) -> bool:
    return (tool or "").lower() in DIRECT_TYPE_TOOLS


def am_deliver(session_id: str, text: str, *, tool: str | None = None) -> str:
    """Deliver text to a session using send (at-rest queue) or type (direct) as needed."""
    if needs_direct_type(tool):
        return am_type(session_id, text)
    return am_send(session_id, text)


def session_tool(session_id: str | None, roster_view: dict | None = None,
                 sessions: list | None = None) -> str | None:
    """Resolve the Agent Manager tool name for a session id."""
    if not session_id:
        return None
    if roster_view and session_id in roster_view:
        t = roster_view[session_id].get("tool")
        if t:
            return t
    for s in sessions or []:
        if s.get("id") == session_id:
            return s.get("tool")
    return None


def am_spawn_worker(name: str, directory: str, prompt: str) -> str:
    """Spawn one OpenCode worker on the fixed free route; returns the session id.

    The tool and model are module constants (R-B08) - never config, entry or
    task text. In fixture mode the spawn is recorded only."""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    argv = ["agent-manager", "spawn", "--name", name, "--tool", DISPATCH_TOOL,
            "--model", DISPATCH_MODEL, "--group", "", "--directory", directory,
            "--prompt", prompt]
    if fixture:
        with open(Path(fixture) / "spawned.jsonl", "a") as f:
            f.write(json.dumps({"name": name, "tool": DISPATCH_TOOL, "model": DISPATCH_MODEL,
                                "directory": directory, "prompt": prompt}) + "\n")
        return "fixture-session"
    out = subprocess.run([*argv, "--json"], capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise AmError(f"spawn exit {out.returncode}: {out.stderr.strip()[:300]}")
    try:
        doc = json.loads(out.stdout)
    except ValueError:
        return ""
    for key in ("id", "session_id", "sessionId"):
        if isinstance(doc.get(key), str) and doc[key]:
            return doc[key]
    return ""


def am_kill(session_id: str) -> None:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "killed.jsonl", "a") as f:
            f.write(json.dumps({"id": session_id}) + "\n")
        return
    out = subprocess.run(["agent-manager", "kill", session_id, "--json"], capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise AmError(f"kill exit {out.returncode}: {out.stderr.strip()[:300]}")


def am_archive(session_id: str) -> None:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "archived.jsonl", "a") as f:
            f.write(json.dumps({"id": session_id}) + "\n")
        return
    out = subprocess.run(["agent-manager", "archive", session_id, "--json"],
                         capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise AmError(f"archive exit {out.returncode}: {out.stderr.strip()[:300]}")


def am_read_screen(session_id: str) -> str | None:
    """Raw screen text for a session (fixture: screen-<id>.txt), or None."""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(fixture) / f"screen-{session_id}.txt"
        return p.read_text() if p.exists() else None
    try:
        out = subprocess.run(["agent-manager", "read", session_id],
                             capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return out.stdout if out.returncode == 0 else None


# Footer/composer label: "Build · <model> · ..." (composer line) or
# "Build · <model> <provider>" (header line); the Plan-mode prefix is accepted
# as well (review correction). Anchored so echoed prompt text (which contains
# the requested model string) can never satisfy verification.
_FOOTER_SEP_RE = re.compile(r"(?:Build|Plan)\s*[·|]\s*(.+?)\s*[·|]")
_FOOTER_END_RE = re.compile(r"(?:Build|Plan)\s*[·|]\s*(.+?)\s*$")


def _is_transient_footer_label(label: str) -> bool:
    """Transient spawn-time footer labels seen before the routed model
    settles: 'No provider selected ...' and '... (unavailable)' (observed
    2026-12-15 with the fallback route itself, muse-ember-1.1-free, and a
    local qwen3 fallback — all marked unavailable, i.e. not runnable).
    These are explicitly NOT treated as a wrong-model verdict during the
    spawn verify window (polling continues); they still fail closed if they
    persist past the timeout. Runtime checks do not use this helper."""
    return label.startswith("No provider selected") or "(unavailable)" in label


def _normalize_footer_label(text: str) -> str:
    """Drop trailing provider tokens only when the remainder is exactly a
    known label (primary dispatch label or an approved runtime fallback,
    e.g. "Coding Free Fallback OmniRoute" → "Coding Free Fallback", or
    "Kilo Auto (Free) D SH ..." → "Kilo Auto (Free)"). The footer carries
    the provider name in both the separator form and the end-of-line form;
    leaving it attached in the separator form compared unequal and killed
    correctly-routed workers at spawn (R-P03f, 2026-12-15). Any other label
    keeps its full text, so wrong models still mismatch."""
    known = DISPATCH_FALLBACK_LABELS | {DISPATCH_MODEL_LABEL}
    if text in known:
        return text
    words = text.split()
    for n in range(1, len(words)):
        candidate = " ".join(words[:-n])
        if candidate in known:
            return candidate
    return text


def extract_footer_model_label(screen_text: str | None) -> str | None:
    """Model label from the OpenCode footer lines only, else None.

    With a separator the model is the segment before it; without one the last
    token is the provider (e.g. "Coding Free Fallback OmniRoute") and is dropped.
    Both forms are normalized the same way (see _normalize_footer_label).
    """
    if not screen_text:
        return None
    candidates = []
    for line in screen_text.splitlines():
        stripped = line.strip().lstrip("┃| ").strip()
        m = _FOOTER_SEP_RE.match(stripped)
        if m:
            candidates.append(_normalize_footer_label(m.group(1).strip()))
            continue
        m = _FOOTER_END_RE.match(stripped)
        if m:
            # No unconditional trailing-token drop here: it would mangle
            # multi-token fallback labels that carry no provider suffix
            # (e.g. "Kilo Auto (Free)"). _normalize_footer_label drops
            # trailing tokens only when the remainder is a known label.
            candidates.append(_normalize_footer_label(m.group(1).strip()))
    return candidates[-1] if candidates else None


def verify_worker_model(session_id: str, cfg: dict) -> tuple[bool, str]:
    """Bounded wait for the spawned worker's footer model label (R-N17).

    Returns (ok, observed_label): ok only on an exact match with
    DISPATCH_MODEL_LABEL. A wrong label fails at once — EXCEPT the transient
    spawn labels ("No provider selected", "... (unavailable)"): at spawn the
    footer can briefly show those before the routed model settles, while the
    worker is in fact on the free route (observed repeatedly 2026-12-15).
    Transient labels are neither ok nor a verdict: polling continues until
    the timeout, after which the last transient label is returned as not-ok
    (fail closed, but only after the settle window). No label within the
    timeout fails closed as "unobservable". In fixture mode an absent screen
    file defaults to the correct label (backwards compatibility with
    pre-R-N17 fixture tests); a present file is matched strictly.
    """
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture and (Path(fixture) / f"screen-{session_id}.txt").exists() is False:
        return True, DISPATCH_MODEL_LABEL
    try:
        timeout = float(cfg.get("model_verify_timeout_s", DEFAULTS["model_verify_timeout_s"]))
    except (TypeError, ValueError):
        timeout = float(DEFAULTS["model_verify_timeout_s"])
    deadline = time.monotonic() + max(timeout, 0.0)
    last_transient: str | None = None
    while True:
        observed = extract_footer_model_label(am_read_screen(session_id))
        if observed is not None:
            if observed == DISPATCH_MODEL_LABEL:
                return True, observed
            if _is_transient_footer_label(observed):
                last_transient = observed
            else:
                return False, observed
        if time.monotonic() >= deadline:
            return False, last_transient or "unobservable"
        if MODEL_VERIFY_POLL_S > 0:
            time.sleep(MODEL_VERIFY_POLL_S)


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


def is_opencode_service(argv: list[str]) -> bool:
    """True for `opencode serve --service ...` (the shared OpenCode service)."""
    return is_opencode(argv) and argv[1:3] == ["serve", "--service"]


def classify_service_servers(procs: dict[int, dict], me: int, now_ticks: float, cfg: dict,
                             env_of=proc_env) -> list[dict]:
    """Verdict per OpenCode `serve --service` process. Only the orphan verdict
    ('abandoned-service') is actionable: same uid, AM attribution naming an
    agent pid that is gone (or now belongs to a different session) for at least
    orphan_min_age_s, and no live process of that session remaining (a sibling
    stdio/agent process still carrying the session). An unattributed service is
    observe-only ('unattributed-service') and is never killed: without an agent
    pid there is no proof it leaked from a dead pane rather than being started
    deliberately. A shared service that lost its launcher keeps answering for
    its dead session identity and spawns `agent-manager mcp` children into
    other worktrees (2026-12-15, R-J10 pane leak), so only a provably leaked
    one is reaped here; a healthy service whose agent is alive is protected.

    Assumes the caller already passed the same-session sibling scan: the
    classification is a pure per-process verdict; sibling liveness is decided
    by the caller collecting verdicts and calling classify_service_servers with
    the sibling pid set."""
    out = []
    for p in procs.values():
        if p["uid"] != me or not is_opencode_service(p["argv"]):
            continue
        env = env_of(p["pid"])
        p = {**p, "env": env}
        sid = env.get("AGENT_MANAGER_SESSION_ID")
        apid = env.get("AGENT_MANAGER_AGENT_PID", "")
        age = (now_ticks - p["start"]) / CLK_TCK
        if not sid or not apid.isdigit():
            verdict = "unattributed-service"
        else:
            agent = procs.get(int(apid))
            alive = (agent is not None and agent["uid"] == me
                     and env_of(agent["pid"]).get("AGENT_MANAGER_SESSION_ID") == sid)
            if alive:
                verdict = "protected:agent-alive"
            elif age < cfg["orphan_min_age_s"]:
                verdict = "protected:too-young"
            else:
                verdict = "abandoned-service"
        out.append({"proc": p, "verdict": verdict, "age_s": int(age), "session": sid})
    return out


def collect_service_orphans(procs: dict[int, dict], me: int, now_ticks: float, cfg: dict,
                            env_of=proc_env) -> list[dict]:
    """Abandoned `--service` servers with no live sibling carrying their
    session identity (a live agent/stdio of the same session protects every
    server of that session, including a service that outlived its launcher
    while the session's own agent is still running)."""
    classified = classify_service_servers(procs, me, now_ticks, cfg, env_of=env_of)
    live_sessions: set[str] = set()
    for p in procs.values():
        if p["uid"] != me:
            continue
        if not is_opencode(p["argv"]):
            continue
        if is_opencode_service(p["argv"]):
            continue  # a service never protects itself or a sibling service
        env = env_of(p["pid"])
        sid = env.get("AGENT_MANAGER_SESSION_ID")
        if sid:
            live_sessions.add(sid)
    return [c for c in classified
            if c["verdict"] == "abandoned-service" and c["session"] not in live_sessions]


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


def load_completion_evidence() -> dict:
    """Architect-recorded completion evidence register; {} when absent/unreadable."""
    doc = load_json(home() / COMPLETION_EVIDENCE_FILE, {})
    return doc if isinstance(doc, dict) else {}


def load_roadmap_evidence() -> dict | None:
    """Architect-recorded roadmap evidence register; None when absent/unreadable.

    Shape: {"checkpoint": ..., "eligible": [...], "t": ...}. Only the architect
    writes it; the watchdog only reads it (no Markdown scraping). None/absent
    means no automatic empty-queue wake."""
    doc = load_json(home() / ROADMAP_EVIDENCE_FILE, None)
    return doc if isinstance(doc, dict) else None


def _valid_roadmap_evidence(evidence) -> dict | None:
    """The active checkpoint evidence, or None = no empty-queue wake allowed.

    Requires a non-empty checkpoint id AND a non-empty eligible id list; a
    withdrawn checkpoint (complete or owner-blocked roadmap) records an empty
    eligible list and must stay silent."""
    if not isinstance(evidence, dict):
        return None
    checkpoint = evidence.get("checkpoint")
    eligible = evidence.get("eligible")
    if not isinstance(checkpoint, str) or not checkpoint.strip():
        return None
    if not isinstance(eligible, list) or not eligible:
        return None
    ids = [x for x in eligible if isinstance(x, str) and x.strip()]
    if not ids:
        return None
    return {"checkpoint": checkpoint, "eligible": ids}


def ready_kind(t: dict) -> str:
    return "review-waiting" if t["title"].startswith("REVIEW") else "ready-not-started"


def assess(snapshot: dict, tasks: list[dict], state: dict, cfg: dict, now: float,
           avail_gib: float, stdio: list[dict], tree_cpu=lambda sid: None, digest=lambda sid: None,
           agent_alive=lambda sid, tool: None, lease=None, completion_evidence=None,
           roadmap_evidence=None, footer=lambda sid: None) -> dict:
    """Pure decision step. Returns findings (keyed for de-duplication), lease and cleanup proposals.

    The architect is the holder of the lease file (ADR-040); the queue task `LEASE architect`
    is ignored. `lease=None` means no lease file exists yet (blocker 'no-lease-file').
    """
    sessions = {s["id"]: s for s in snapshot.get("sessions", [])}
    hist = state.setdefault("sessions", {})
    first = state.setdefault("first_seen", {})
    live_timers: set[str] = set()
    findings: list[dict] = []

    def persist(key: str) -> float:
        live_timers.add(key)
        first.setdefault(key, now)
        return now - first[key]

    architect = lease.get("holder") if lease else None
    arch = sessions.get(architect) if architect else None
    blockers = []
    if lease is None:
        blockers.append("no-lease-file")
    elif lease.get("state") == "no-architect":
        blockers.append("no-architect")
    elif not architect:
        blockers.append("no-lease-file")
    elif not arch or not arch.get("running") or arch.get("status") in FAIL_STATES \
            or agent_alive(architect, arch.get("tool")) is False:
        blockers.append(f"architect-unavailable:{architect}")

    # only the lease holder may hold a REVIEW claim (ADR-039 §2, ADR-040 fencing); any other
    # session (a stale architect, a worker, a drill session) holding one is reported
    for t in tasks:
        if t.get("state") != "in_progress" or not t.get("owner"):
            continue
        if not t.get("title", "").startswith("REVIEW"):
            continue
        owner = sessions.get(t["owner"])
        # D7: a REVIEW claimed by a dead/quota/non-holder architect is ALSO a stale-claim
        # for the live holder this pass (surfaced alongside unrelated ready work).
        if architect and t["owner"] != architect and owner is not None \
                and (owner.get("status") in FAIL_STATES or not owner.get("running")):
            findings.append({"key": f"stale-claim:{t['id']}:{t['owner']}", "kind": "stale-claim", "task": t["id"],
                             "session": t["owner"],
                             "text": (f"{t['title'][:60]} ({t['id']}) is claimed by "
                                      f"{owner.get('name', 'unknown session')} ({t['owner']}), "
                                      f"which is {owner.get('status')}; the lease holder must reassign it.")})
        if architect and t["owner"] != architect:
            findings.append({"key": f"non-holder-review-claim:{t['id']}:{t['owner']}", "kind": "non-holder-review-claim",
                             "task": t["id"], "session": t["owner"],
                             "text": (f"{t['title'][:60]} ({t['id']}) is claimed by "
                                      f"{(owner or {}).get('name', 'unknown session')} ({t['owner']}) who is not the lease holder ({architect}"
                                      f"{', epoch ' + str(lease.get('epoch')) if lease else ''}); it must not review, "
                                      f"approve or integrate until `lease check` succeeds.")})

    work = [t for t in tasks if t.get("title") != cfg["lease_title"]]
    held = {t["owner"]: t for t in work if t.get("state") == "in_progress" and t.get("owner")}

    # a worker holds one task at a time (WORKER-PROCEDURE step 2); a second claim (e.g. a
    # `claim` without an id) blocks other dispatch entries. The architect's REVIEW claims are exempt.
    claims: dict[str, list[str]] = {}
    for t in work:
        if t.get("state") == "in_progress" and t.get("owner") and t["owner"] != architect \
                and not t.get("title", "").startswith("REVIEW"):
            claims.setdefault(t["owner"], []).append(t["id"])
    for owner, ids in claims.items():
        if len(ids) > 1:
            ids = sorted(ids)
            name = (sessions.get(owner) or {}).get("name", "unknown session")
            findings.append({"key": f"multi-claim:{owner}:{','.join(ids)}", "kind": "multi-claim",
                             "session": owner, "task": ids[0],
                             "text": (f"worker {name} ({owner}) holds {len(ids)} claims ({', '.join(ids)}); "
                                      f"a worker holds one task. Have it release the ones that are not its own.")})

    # -- workers holding tasks
    for owner, t in held.items():
        s = sessions.get(owner)
        h = hist.get(owner, {})
        tag = f"task {t['id']} ({t['title'][:60]})"
        if not s or (s.get("archived") and not s.get("running")):
            findings.append({"key": f"stale-claim:{t['id']}:{owner}", "kind": "stale-claim", "task": t["id"],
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
            pw = (state.get("provider_wait") or {}).get(owner)
            if st == "errored" and pw and not pw.get("expired"):
                continue  # transient provider error: provider_error_waits() nudges it
            if not intentionally_stopped(h, cfg["event_grace_s"]):
                findings.append({"key": f"worker-failed:{owner}:{h.get('last_fail', st)}", "kind": "worker-failed",
                                 "task": t["id"], "session": owner,
                                 "text": f"worker {name} is {st} while holding {tag}. Revive it (revive_session) or replace it per WORKER-PROCEDURE."})
            else:
                findings.append({"key": f"stale-claim:{t['id']}:{owner}", "kind": "stale-claim", "task": t["id"],
                                 "text": f"worker {name} was stopped on purpose but still holds {tag}; revive it to release or finish the claim."})
        elif st == "waiting":
            waited = persist(f"waiting:{owner}")
            if waited >= cfg["stall_s"]:
                findings.append({"key": f"worker-waiting:{owner}", "kind": "worker-waiting", "task": t["id"], "session": owner,
                                 "text": f"worker {name} has waited for input for {int(waited / 60)} min while holding {tag}."})
        elif st in REST_STATES:
            pw = (state.get("provider_wait") or {}).get(owner)
            if pw and not pw.get("expired"):
                continue  # provider error on screen: provider_error_waits() nudges it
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

    # -- every live OpenCode worker must run on the free route (owner 2026-12-25). Covers
    # sessions the architect starts directly, which the dispatch model check never sees.
    # Alert only: the architect decides whether to relaunch.
    for sid, s in sessions.items():
        if sid == architect or s.get("archived") or not s.get("running") or s.get("tool") != "opencode" \
                or not relevant(s, cfg):
            continue
        label = footer(sid)
        if label is None or label == DISPATCH_MODEL_LABEL or label in DISPATCH_FALLBACK_LABELS \
                or FREE_LABEL_RE.search(label):
            continue
        # spawn labels ("No provider selected", "… (unavailable)") may settle; alert if they persist
        if persist(f"model:{sid}:{label}") >= WRONG_MODEL_SETTLE_S:
            findings.append({"key": f"worker-wrong-model:{sid}:{label}", "kind": "worker-wrong-model", "session": sid,
                             "text": f"session {s.get('name')} ({sid}) runs on '{label}', not {DISPATCH_MODEL} "
                                     f"(free fallback). Kill and relaunch it with --model {DISPATCH_MODEL}."})

    # -- relevant sessions without a claim: startup failures and stalls
    for sid, s in sessions.items():
        if sid in held or sid == architect or s.get("archived") or not relevant(s, cfg):
            continue
        h = hist.get(sid, {})
        if s.get("status") in FAIL_STATES and "last_fail" in h and h.get("last_start", -1) < h["last_fail"] \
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
        # standby architects sit idle by design until the watchdog activates them
        if h.get("last_start") is not None and h.get("spawned_by") and not h.get("working_since_start") \
                and s.get("name") not in _roster_names(cfg) \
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
    # An empty queue is not completion, but it is not evidence either (review):
    # the roadmap-check wake requires explicit architect-recorded roadmap evidence
    # - an active checkpoint with eligible item ids (roadmap-evidence.json,
    # written only by the architect). Absent/malformed evidence, an empty eligible
    # list (roadmap complete or owner-blocked), or all-work-blocked queues never
    # wake on an empty queue. No Markdown is scraped. A fully blocked queue stays
    # the consolidated blocker above.
    queue_state = "empty" if not pending and not in_prog else \
        "fully-blocked" if pending and not ready and not in_prog else "active"
    active_evidence = _valid_roadmap_evidence(roadmap_evidence)
    if queue_state == "empty" and active_evidence is not None \
            and not arch_busy and arch is not None:
        waited = persist("roadmap-check")
        if waited >= cfg["stall_s"]:
            findings.append({"key": "roadmap-check", "kind": "roadmap-check",
                             "text": (f"the queue is empty but roadmap checkpoint "
                                      f"{active_evidence['checkpoint']} has active eligible work "
                                      f"({', '.join(active_evidence['eligible'])}): resume the next "
                                      f"eligible item from DEVELOPMENT-PLAN / ROADMAP.md "
                                      f"(an empty queue is not roadmap completion).")})
    # A holder reported `finished` has ended its turn: that is verified turn-end
    # evidence, not idle inference (design: idle alone proves nothing). Ready work is
    # therefore immediately actionable for a finished holder, while an idle holder
    # still takes the stall threshold and a working holder is never woken.
    arch_finished = arch is not None and arch.get("status") == "finished" and bool(arch.get("running"))
    if not arch_busy:
        for t in ready:
            kind = ready_kind(t)
            waited = persist(f"{kind}:{t['id']}")
            if arch_finished or waited >= cfg["stall_s"]:
                findings.append({"key": f"{kind}:{t['id']}", "kind": kind, "task": t["id"],
                                 "text": f"{t['title'][:70]} ({t['id']}) has been ready for {int(waited / 60)} min and the architect is not working."})
    # Structured continuation evidence (ops-nonblocking-development 1.1): sibling
    # blocked workers, ready work and completed implementations are surfaced
    # together, independently of any blocked dependant. No prose scraping: this is
    # built only from the Manager task/session records.
    blocked_workers = [{"task": f["task"], "session": f.get("session"), "kind": f["kind"]}
                       for f in findings if f["kind"] in ("worker-waiting", "worker-idle-holding")
                       and f.get("task")]
    continuation = {
        "queue_state": queue_state,
        "ready": [{"task": t["id"], "title": t.get("title", "")[:70], "kind": ready_kind(t)} for t in ready],
        "blocked_workers": blocked_workers,
        "completed": [{"task": t["id"], "title": t.get("title", "")[:70]}
                      for t in work if t.get("state") == "done"],
        # roadmap wake only on explicit checkpoint evidence (absent = silent)
        "roadmap_check": queue_state == "empty" and active_evidence is not None,
        "checkpoint": active_evidence["checkpoint"] if active_evidence else None,
        "eligible": list(active_evidence["eligible"]) if active_evidence else [],
    }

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
    # Worker cleanup requires completion evidence (delta): a running, unarchived worker
    # with matching architect-recorded integration/audit evidence and no outstanding
    # claim is flagged for the holder to verify, then stop and archive. Alert only -
    # the watchdog never kills or archives an unarchived worker, and finished status
    # alone never flags anyone. Archived-running cleanup above is unchanged.
    evidence = completion_evidence or {}
    cleanup_candidates = []
    for sid, ev in evidence.items():
        s = sessions.get(sid)
        if not isinstance(ev, dict) or not ev.get("kind") or not ev.get("revision"):
            continue
        if s is None or sid == architect or not s.get("running") or s.get("archived") \
                or not relevant(s, cfg) or sid in held:
            continue
        cleanup_candidates.append({"session": sid, "name": s.get("name"),
                                   "kind": ev.get("kind"), "revision": ev.get("revision")})
        findings.append({"key": f"cleanup-candidate:{sid}", "kind": "cleanup-candidate",
                         "session": sid,
                         "text": (f"worker {s.get('name')} ({sid}) has architect-recorded "
                                  f"{ev.get('kind')} completion evidence ({ev.get('revision')}) "
                                  f"and no outstanding claim: verify, then stop and archive it "
                                  f"(worker-lifecycle reconciliation; keep its worktree and "
                                  f"conversation). This is an alert only - nothing was stopped.")})
    # -- held Agent Manager deliveries (R-B03): parked `held` tracked messages are
    # an architect-visible finding, not only an internal wait. Pure: reads the
    # durable state view refreshed by check() before assessment; never sends.
    held_records = _tracked_held_records(state, lease)
    held_deliveries = []
    for held_rec in held_records:
        held_deliveries.append({"session": held_rec.get("session"),
                                "message_id": held_rec.get("message_id"),
                                "key": held_rec.get("key"),
                                "reason": held_rec.get("reason")})
        if not held_rec.get("parked"):
            continue  # visible in held_deliveries/status; not yet a wake (dwell)
        sid_h = held_rec.get("session") or "unknown session"
        mid_h = held_rec.get("message_id")
        mid_text = str(mid_h) if mid_h is not None else "message id unavailable"
        reason_h = held_rec.get("reason")
        if held_rec.get("source") == "continuation":
            what_h = "continuation wake-up"
        else:
            what_h = f"{held_rec.get('kind_label') or 'message'} message"
        findings.append({
            "key": f"held-delivery:{held_rec.get('key')}:{mid_h if mid_h is not None else 'none'}:{sid_h}",
            "kind": "held-delivery",
            "session": held_rec.get("session"),
            "message_id": mid_h,
            "delivery_key": held_rec.get("key"),
            "reason": reason_h,
            "text": (f"watchdog {what_h} ({held_rec.get('key')}) to {sid_h} "
                     f"(message {mid_text}) is held by Agent Manager and has not "
                     f"reached its pane."
                     + (f" Reason: {reason_h}" if reason_h else "")
                     + " Reconcile with agent-manager message-status; the watchdog "
                       "will not resend while held.")})
    state["held_deliveries"] = [dict(e) for e in held_deliveries]

    # -- instruction revision (R-B04, MM-02): a holder whose acked digest is stale
    # gets exactly one finding per new digest (keyed by the current digest, so
    # plan_notifications never repeats it for the same digest). Finding only:
    # never a blocker, never a failover/revocation trigger. Pure: reads the tree,
    # never writes the lease.
    _instr = _instructions_state(lease)
    state["instructions"] = {"state": _instr["state"], "acked": _instr["acked"],
                             "current": _instr["current"], "changed": list(_instr["changed"])}
    if _instr["state"] == "mismatch" and _instr["current"]:
        _changed = ", ".join(_instr["changed"]) or ", ".join(INSTRUCTION_FILES)
        findings.append({
            "key": f"instructions-mismatch:{_instr['current']}",
            "kind": "instructions-mismatch",
            "session": architect,
            "acked_instructions": _instr["acked"],
            "current_instructions": _instr["current"],
            "changed_files": list(_instr["changed"]),
            "text": (f"instructions changed since your ack: re-read {_changed} and re-ack "
                     f"(python3 {os.path.realpath(__file__)} instructions digest; "
                     f"python3 {os.path.realpath(__file__)} lease ack --instructions "
                     f"{_instr['current']})")})

    for k in list(first):  # timers of conditions that cleared start again next time
        if k not in live_timers:
            del first[k]
    for o in list(state.get("progress", {})):
        if o not in held or sessions.get(o, {}).get("status") != "working":
            del state["progress"][o]

    return {"architect": architect, "architect_status": arch.get("status") if arch else None,
            "blockers": blockers, "findings": findings,
            "lease": ({"epoch": lease.get("epoch"), "holder": lease.get("holder"),
                       "holder_name": lease.get("holder_name"), "role": lease.get("role"),
                       "state": lease.get("state")} if lease else None),
            "memory": {"available_gib": round(avail_gib, 2), "level": level, "policy": LAUNCH_POLICY[level]},
            "archived_running": archived_running,
            "cleanup_candidates": cleanup_candidates,
            "abandoned": [c for c in stdio if c["verdict"] == "abandoned"],
            "unattributed": [c for c in stdio if c["verdict"] == "unattributed"],
            "queue": {"pending": len(pending), "ready": len(ready), "in_progress": len(in_prog)},
            "held_deliveries": held_deliveries,
            "continuation": continuation,
            "done_tasks": [t["id"] for t in work if t.get("state") == "done"]}


# ----------------------------------------------------------------------------- dispatch decision (R-B08)

def _load1() -> float:
    try:
        return float(os.getloadavg()[0])
    except (AttributeError, OSError):
        return 0.0


def _dispatch_cfg(cfg: dict, key: str):
    return cfg.get(key, DEFAULTS[key])


def _dispatch_live_workers(sessions: list[dict]) -> int:
    """Live OpenCode workers: unarchived, running, working/idle/waiting."""
    return sum(1 for s in sessions
               if s.get("tool") == "opencode" and s.get("running") and not s.get("archived")
               and s.get("status") in ("working", "idle", "waiting"))


def _dispatch_ended(session: dict | None) -> bool:
    return (session is None or not session.get("running")
            or session.get("status") in FAIL_STATES | REST_STATES | {"starting"})


def _dispatch_session_ended_since(state: dict, session_id: str, now: float) -> float | None:
    """Epoch when a session last ended (dead/errored/finished), from hook history."""
    hist = ((state.get("sessions") or {}).get(session_id) or {})
    ends = [t for t in (hist.get("fails") or []) if isinstance(t, (int, float))]
    if hist.get("last_fail") is not None:
        ends.append(hist["last_fail"])
    if not ends:
        return None
    return max(ends)


def _dispatch_idle_since(state: dict, session_id: str, now: float) -> float:
    """First-seen time of the current idle spell (persisted by dispatch_decision)."""
    first = (state.get("first_seen") or {}).get(f"idle-release:{session_id}")
    return first if isinstance(first, (int, float)) else now


def dispatch_decision(snapshot: dict, tasks: list[dict], entries: list[dict], state: dict,
                      cfg: dict, now: float, avail_gib: float, load1: float, ncpu: int,
                      lease=None, paused=False, dispatch_paused=False) -> dict:
    """Pure dispatch decision (R-B08): launch/relaunch/revive/escalate/idle-release.

    Mirrors assess()/plan_lease(): decides only; check() executes. Records, in
    ``state``, the first-seen markers for idle spells and ended claim holders
    (the same durable-timer pattern assess() uses). Returns ``actions`` (at
    most one launch/relaunch per check; revives and idle releases are separate
    rows), ``reasons``/``deferred`` (why a launch did not happen) and
    ``live_workers``. Never claims, finishes or releases a task.
    """
    sessions = {s["id"]: s for s in snapshot.get("sessions", []) if isinstance(s.get("id"), str)}
    by_id = {t.get("id"): t for t in tasks}
    held = {t["owner"]: t for t in tasks if t.get("state") == "in_progress" and t.get("owner")}
    first = state.setdefault("first_seen", {})
    actions: list[dict] = []
    reasons: list[str] = []
    deferred: list[dict] = []
    live_workers = _dispatch_live_workers(list(sessions.values()))
    max_workers = int(_dispatch_cfg(cfg, "max_workers"))
    reserve = float(_dispatch_cfg(cfg, "worker_reserve_gib"))
    spacing = float(_dispatch_cfg(cfg, "dispatch_spacing_s"))
    stall_grace = float(_dispatch_cfg(cfg, "stall_grace_s"))
    idle_release_s = float(_dispatch_cfg(cfg, "idle_release_s"))
    level = memory_level(avail_gib, cfg)
    lease_valid = bool(lease and lease.get("holder") and lease.get("state") != "no-architect")

    def defer(impl, reason):
        reasons.append(reason)
        deferred.append({"impl": impl, "reason": reason})

    def gate_reasons(impl):
        """Every launch gate that currently fails, as deferral reasons ([] = open)."""
        out = []
        if cfg.get("mode") != "active":
            out.append("mode is not active: auto-launch disabled")
        if paused:
            out.append("watchdog paused: auto-launch disabled")
        if dispatch_paused:
            out.append("dispatch paused: auto-launch disabled")
        if not lease_valid:
            out.append("lease invalid: no valid architect lease")
        if level != "normal":
            out.append(f"memory level {level} is not normal")
        if avail_gib - reserve < float(cfg.get("mem_reduce_gib", DEFAULTS["mem_reduce_gib"])):
            out.append(f"memory reserve: {avail_gib:.1f} GiB free minus {reserve:.1f} GiB reserve "
                       "is below the reduce threshold")
        if ncpu and load1 >= ncpu:
            out.append(f"load {load1:.2f} is not below the CPU count {ncpu}")
        if live_workers >= max_workers:
            out.append(f"max_workers reached: {live_workers} live workers (limit {max_workers})")
        last = state.get("dispatch_last_launch")
        if isinstance(last, (int, float)) and now - last < spacing:
            out.append(f"dispatch spacing: last launch {int(now - last)}s ago "
                       f"(minimum {int(spacing)}s)")
        return out

    ordered = sorted([e for e in entries if isinstance(e, dict)], key=_dispatch_entry_order)
    launched_this_check = False

    for entry in ordered:
        impl = entry.get("impl")
        task = by_id.get(impl)
        est = entry.get("state") or "queued"
        if est in ("done", "escalated", "paused"):
            continue
        if task is None:
            defer(impl, f"task {impl} not found in the queue")
            continue
        tstate = task.get("state")
        recoveries = (int(entry.get("launches") or 0) - 1 if est == "launched" else 0) \
            + int(entry.get("revives") or 0) + int(entry.get("model_mismatches") or 0)

        # -- done entries: mark done once the task is finished (no launch).
        if tstate == "done":
            if est != "done":
                actions.append({"kind": "done", "impl": impl})
            continue

        # -- continuation: session ended while holding the claim -> revive (row 2).
        if tstate == "in_progress" and est == "launched":
            holder = task.get("owner")
            hs = sessions.get(holder) if holder else None
            pw = (state.get("provider_wait") or {}).get(holder) if holder else None
            if pw and not pw.get("expired"):
                defer(impl, f"claim holder {holder} hit a provider error: nudged, not revived")
                continue
            if holder and _dispatch_ended(hs):
                ended_at = _dispatch_session_ended_since(state, holder, now)
                if ended_at is None:
                    if f"ended-claim:{holder}" not in first:
                        first[f"ended-claim:{holder}"] = now
                    ended_at = first[f"ended-claim:{holder}"]
                if now - ended_at >= stall_grace:
                    if int(entry.get("revives") or 0) >= DISPATCH_MAX_RECOVERIES or recoveries >= DISPATCH_MAX_RECOVERIES:
                        actions.append({"kind": "escalate", "impl": impl, "session": holder,
                                        "reason": "recovery limit reached (2 relaunches/revives)"})
                    else:
                        actions.append({"kind": "revive", "impl": impl, "session": holder,
                                        "running": bool(hs and hs.get("running")),
                                        "reason": "claim holder ended while holding the task"})
                else:
                    defer(impl, f"claim holder {holder} ended {int(now - ended_at)}s ago: "
                                f"waiting for the {int(stall_grace)}s stall grace before revive")
            continue

        # -- relaunch: task returned to pending after a worker released it (row 1).
        if tstate == "pending" and est == "launched":
            known = [sid for sid in (entry.get("sessions") or []) if isinstance(sid, str)]
            prev_ended = all(_dispatch_ended(sessions.get(sid)) for sid in known) if known else True
            if not prev_ended:
                defer(impl, "previous worker session is still running")
                continue
            if recoveries >= DISPATCH_MAX_RECOVERIES or int(entry.get("launches") or 0) > DISPATCH_MAX_RECOVERIES \
                    or int(entry.get("model_mismatches") or 0) >= DISPATCH_MAX_RECOVERIES:
                actions.append({"kind": "escalate", "impl": impl,
                                "reason": "recovery limit reached (2 relaunches/revives)"})
                continue
            if launched_this_check:
                defer(impl, "one launch per check already used")
                continue
            gates = gate_reasons(impl)
            if gates:
                for g in gates:
                    defer(impl, g)
                continue
            actions.append({"kind": "relaunch", "impl": impl,
                            "session": (known[-1] if known else None),
                            "reason": "task returned to pending after release"})
            launched_this_check = True
            continue

        # -- fresh launch: oldest queued entry, pending, dependencies done.
        if tstate == "pending" and est == "queued":
            deps = task.get("depends_on") or task.get("blocked_by") or []
            unmet = [d for d in deps if (by_id.get(d) or {}).get("state") != "done"]
            if task.get("blocked") or unmet:
                why = ", ".join(str(d) for d in unmet) or "blocked flag set"
                defer(impl, f"dependencies not done ({why})")
                continue
            if launched_this_check:
                defer(impl, "one launch per check already used")
                continue
            gates = gate_reasons(impl)
            if gates:
                for g in gates:
                    defer(impl, g)
                continue
            actions.append({"kind": "launch", "impl": impl,
                            "reason": "all launch gates pass"})
            launched_this_check = True
            continue

        # in_progress under a queued entry, or other transient states: nothing to do.
        continue

    # -- idle release (decision 5): stop finished/no-claim impl-* processes.
    # The idle spell is measured from the first observation of this pass sequence:
    # a session first seen idle in this call starts its grace now (never released
    # on first sight), so the timer is seeded here and honoured next checks.
    roster = set(_roster_names(cfg))
    architect_ids = {s["id"] for s in sessions.values() if s.get("name") in roster}
    if lease and lease.get("holder"):
        architect_ids.add(lease["holder"])
    dispatched_done: dict[str, str] = {}
    for entry in ordered:
        t = by_id.get(entry.get("impl"))
        if t and t.get("state") == "done":
            for sid in entry.get("sessions") or []:
                if isinstance(sid, str):
                    dispatched_done[sid] = entry.get("impl")
    for sid, s in sessions.items():
        name = s.get("name") or ""
        if s.get("archived") or not s.get("running"):
            first.pop(f"idle-release:{sid}", None)
            continue
        if sid in architect_ids or name in roster:
            continue  # never stop architect sessions or terminals named for them
        if s.get("status") == "working":
            continue  # a working session is never stopped
        if sid in held:
            continue  # holds an unfinished claim
        impl_id = dispatched_done.get(sid)
        if impl_id is None and not (name.startswith("impl-") and s.get("tool") == "opencode"):
            continue
        if s.get("status") not in ("idle", "finished", "waiting"):
            first.pop(f"idle-release:{sid}", None)
            continue
        key = f"idle-release:{sid}"
        if key not in first:
            first[key] = now
        if now - first[key] >= idle_release_s:
            actions.append({"kind": "idle-release", "session": sid, "impl": impl_id,
                            "name": name,
                            "reason": "dispatched task done, session idle" if impl_id
                            else "no-claim impl worker idle"})

    return {"actions": actions, "reasons": reasons, "deferred": deferred,
            "live_workers": live_workers, "max_workers": max_workers,
            "memory_level": level, "available_gib": round(avail_gib, 2),
            "load1": load1, "ncpu": ncpu}


def _dispatch_session_name(entry: dict, n: int) -> str:
    base = f"impl-{entry.get('slug') or entry.get('impl') or 'worker'}"
    return base if n <= 1 else f"{base}-{n}"


def _dispatch_launch_name(entry: dict) -> str:
    """First unused impl-<slug>[-N] session name for this entry (design 3.2)."""
    known = {str(s) for s in (entry.get("sessions") or [])}
    n = 1
    while _dispatch_session_name(entry, n) in known:
        n += 1
    return _dispatch_session_name(entry, n)


def _dispatch_worktree_exists(path: str) -> bool:
    return bool(path) and (Path(path) / ".git").exists()


def _dispatch_repo_root(cfg: dict) -> str:
    roots = cfg.get("roots") or []
    if roots:
        return roots[0]
    return os.path.realpath(os.path.expanduser("~/Projects/DevWeft"))


def _dispatch_ensure_worktree(entry: dict, cfg: dict) -> None:
    """Create the entry worktree from dev when missing (never --force)."""
    wt = entry.get("worktree") or ""
    if _dispatch_worktree_exists(wt):
        return
    repo = _dispatch_repo_root(cfg)
    branch = entry.get("branch") or ""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(wt)
        p.mkdir(parents=True, exist_ok=True)
        (p / ".git").write_text("gitdir: /tmp/x\n")
        return
    branch_exists = False
    if branch:
        probe = subprocess.run(["git", "-C", repo, "rev-parse", "--verify", "-q",
                                f"refs/heads/{branch}"],
                               capture_output=True, text=True, timeout=30)
        branch_exists = probe.returncode == 0
    cmd = ["git", "-C", repo, "worktree", "add"]
    if branch and not branch_exists:
        cmd += ["-b", branch]
    cmd += [wt, "dev"]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise AmError(f"worktree add exit {out.returncode}: {out.stderr.strip()[:300]}")


def _kill_stale_entry_sessions(entry: dict, sessions: list[dict] | None,
                               keep: str | None = None) -> list[str]:
    """Kill earlier sessions recorded for this entry that are still live (R-N17).

    Guarantees at most one live session per IMPL task across relaunch/revive:
    a session the watchdog believed ended (the 3c2ae347 incident) may still be
    running. Logs dispatch-stale-session-killed per session; returns the ids.
    """
    live = {s.get("id") for s in sessions or []
            if isinstance(s, dict) and s.get("running") and not s.get("archived")}
    killed: list[str] = []
    for sid in list(entry.get("sessions") or []):
        if not isinstance(sid, str) or sid == keep or sid not in live:
            continue
        try:
            am_kill(sid)
        except AmError as exc:
            log("dispatch-stale-session-kill-failed", impl=entry.get("impl"),
                session=sid, error=str(exc))
            continue
        killed.append(sid)
        log("dispatch-stale-session-killed", impl=entry.get("impl"), session=sid)
    return killed


def _handle_model_mismatch(entry: dict, state: dict, sid: str, observed: str,
                           holder, now: float, holder_tool: str | None = None,
                           phase: str = "spawn") -> None:
    """Fail closed on a wrong-model worker (R-N17): kill+archive, log, spend a
    recovery, escalate the entry, and notify the lease holder once per
    mismatched session. A first spawn-phase mismatch re-queues once instead."""
    impl = entry.get("impl")
    try:
        am_kill(sid)
    except AmError as exc:
        log("dispatch-model-mismatch", impl=impl, session=sid, expected=DISPATCH_MODEL,
            observed=observed, phase=phase, error=f"kill failed: {exc}")
    try:
        am_archive(sid)
    except AmError as exc:
        log("dispatch-model-mismatch-archive-failed", impl=impl, session=sid,
            phase=phase, error=str(exc))
    log("dispatch-model-mismatch", impl=impl, session=sid, expected=DISPATCH_MODEL,
        observed=observed, phase=phase)
    entry["model_mismatches"] = int(entry.get("model_mismatches") or 0) + 1
    # A first mismatch at spawn is OpenCode's intermittent start on its last-used
    # model: the worker has not claimed yet, so re-queue once through the normal
    # launch gates. A repeat, or any runtime mismatch, escalates (fail closed).
    retry = phase == "spawn" and entry["model_mismatches"] <= DISPATCH_MODEL_MISMATCH_RETRIES
    entry["state"] = "queued" if retry else "escalated"
    if retry:
        log("dispatch-model-mismatch-retry", impl=impl, session=sid,
            attempt=entry["model_mismatches"])
    notified = state.setdefault("dispatch_model_mismatch_notified", {})
    if sid not in notified:
        notified[sid] = now
        tail = ("re-queued for one automatic retry through the normal launch gates."
                if retry else
                "not relaunched automatically. Investigate the model route before relaunching.")
        text = (f"[devweft-watchdog] dispatch-model-mismatch: task {impl} worker "
                f"{sid} ran model {observed!r}, not {DISPATCH_MODEL!r}; session "
                f"killed and archived, {tail}")
        if holder:
            try:
                am_deliver(holder, text, tool=holder_tool)
            except AmError as exc:
                log("dispatch-model-mismatch-notify-failed", impl=impl, session=sid,
                    error=str(exc))


def provider_error_waits(sessions: list[dict], tasks: list[dict], state: dict, now: float,
                         send: bool) -> list[tuple]:
    """Errored workers whose screen ends in a provider capacity error wait instead of
    counting a recovery: one continue nudge per PROVIDER_NUDGE_S, for at most
    PROVIDER_WAIT_MAX_S. assess() skips `worker-failed` for sessions recorded here."""
    waits = state.setdefault("provider_wait", {})
    owners = {t.get("owner") for t in tasks if t.get("state") == "in_progress"
              and t.get("owner") and not t.get("title", "").startswith("REVIEW")}
    # errored, or finished/idle after the failover plugin switched model but the
    # re-queued prompt never ran (seen after a failed compaction, 2026-12-22)
    errored = {s["id"] for s in sessions if s.get("id") in owners
               and s.get("status") in ("errored", "finished", "idle") and s.get("running")}
    for sid in list(waits):
        if sid not in errored:
            waits.pop(sid)  # recovered (or gone): the episode ends
    done: list[tuple] = []
    status = {s["id"]: s.get("status") for s in sessions}
    for sid in sorted(errored):
        rec = waits.get(sid)
        if rec and now - rec["since"] >= PROVIDER_WAIT_MAX_S:
            if not rec.get("expired"):
                rec["expired"] = True
                log("provider-wait-expired", session=sid, waited_s=int(now - rec["since"]))
            continue
        screen = am_read_screen(sid) or ""
        # a finished/idle holder counts only if the error is its last output (else it is a real finish)
        depth = 30 if status.get(sid) == "errored" else 12
        # count output lines only: skip blank padding and OpenCode's prompt box (┃ / ╹▀▀)
        out = [ln for ln in screen.splitlines()
               if ln.strip() and ln.strip() != "┃" and not ln.strip().startswith("╹")]
        tail = "\n".join(out[-depth:])
        if not PROVIDER_ERROR_RE.search(tail):
            waits.pop(sid, None)
            continue
        rec = waits.setdefault(sid, {"since": now, "last_nudge": 0.0, "nudges": 0})
        if send and now - rec["last_nudge"] >= PROVIDER_NUDGE_S:
            try:
                am_send(sid, "[devweft-watchdog] The model provider returned a capacity error "
                             "(413/429/all models failed), not a fault in your work. Continue the task "
                             "from where you stopped. If your context is above 75%, write the progress "
                             "note and release the task instead.")
                rec["last_nudge"], rec["nudges"] = now, rec["nudges"] + 1
                log("provider-wait-nudge", session=sid, nudge=rec["nudges"])
                done.append(("provider-wait-nudge", sid))
            except AmError as exc:
                log("provider-wait-nudge-failed", session=sid, error=str(exc))
    return done


def verify_runtime_worker_models(entries: list[dict], sessions: list[dict] | None,
                                 state: dict, lease: dict | None, now: float,
                                 holder_tool: str | None = None) -> list[tuple]:
    """Continuous model verification (R-N17 review correction).

    On every check, each live session recorded on a launched dispatch entry
    has its footer label read. An observed wrong label (e.g. a mid-session
    switch to a local model at compaction/failover) fails closed exactly like
    the spawn check, with phase=runtime. An unobservable label on a periodic
    check is NOT killed: screens scroll, and only the spawn check treats
    'unobservable' as a mismatch. Returns (event, impl, session) rows.
    """
    holder = (lease or {}).get("holder")
    handled: list[tuple] = []
    by_id = {s.get("id"): s for s in sessions or [] if isinstance(s, dict)}
    for entry in entries or []:
        if not isinstance(entry, dict) or entry.get("state") != "launched":
            continue
        for sid in list(entry.get("sessions") or []):
            if not isinstance(sid, str):
                continue
            session = by_id.get(sid)
            if not session or not session.get("running") or session.get("archived"):
                continue
            observed = extract_footer_model_label(am_read_screen(sid))
            if (observed is None or observed == DISPATCH_MODEL_LABEL
                    or observed in DISPATCH_FALLBACK_LABELS or FREE_LABEL_RE.search(observed)):
                continue
            _handle_model_mismatch(entry, state, sid, observed, holder, now,
                                   holder_tool=holder_tool, phase="runtime")
            handled.append(("dispatch-model-mismatch", entry.get("impl"), sid))
            break  # entry escalated; further sessions are not auto-started anyway
    return handled


def _apply_dispatch_decision(decision: dict, entries: list[dict], state: dict, cfg: dict,
                             lease: dict | None, now: float, *, dry_run: bool = False,
                             holder_tool: str | None = None,
                             sessions: list[dict] | None = None) -> list[tuple]:
    """Execute a dispatch_decision() (active mode only; check() enforces that).

    Launch/relaunch create the worktree when missing and spawn OpenCode on the
    fixed free route with the standard/continuation prompt; revive restarts the
    claim-holding session and sends the continue message (the claim stays with
    that session); escalate marks the entry and notifies the lease holder once;
    idle-release stops the process with am_kill (never archives). Logs
    dispatch-launch / dispatch-relaunch / dispatch-revive / dispatch-escalate /
    idle-release. Mutates ``entries``/``state`` in place; dry-run changes
    nothing and spawns nothing.
    """
    if dry_run:
        return []
    by_impl = {e.get("impl"): e for e in entries if isinstance(e, dict)}
    holder = (lease or {}).get("holder")
    done: list[tuple] = []
    for action in decision.get("actions") or []:
        kind = action.get("kind")
        impl = action.get("impl")
        entry = by_impl.get(impl) if impl else None
        try:
            if kind in ("launch", "relaunch"):
                if entry is None:
                    continue
                _kill_stale_entry_sessions(entry, sessions)
                _dispatch_ensure_worktree(entry, cfg)
                name = _dispatch_launch_name(entry)
                # Any earlier launch (release, or a spawn model-mismatch retry) may have left saved work.
                if kind == "relaunch" or int(entry.get("launches") or 0) > 0:
                    prompt = _dispatch_continue_prompt(str(impl))
                else:
                    prompt = _dispatch_worker_prompt(str(impl), holder)
                sid = am_spawn_worker(name, entry.get("worktree") or "", prompt)
                entry["sessions"] = list(entry.get("sessions") or []) + ([sid] if sid else [])
                entry["launches"] = int(entry.get("launches") or 0) + 1
                entry["state"] = "launched"
                state["dispatch_last_launch"] = now
                done.append((f"dispatch-{kind}", impl, sid or "spawned"))
                log(f"dispatch-{kind}", impl=impl, session=sid, name=name,
                    worktree=entry.get("worktree"), branch=entry.get("branch"))
                if sid:
                    ok, observed = verify_worker_model(sid, cfg)
                    if not ok:
                        _handle_model_mismatch(entry, state, sid, observed, holder,
                                               now, holder_tool=holder_tool)
                        done.append(("dispatch-model-mismatch", impl, sid))
            elif kind == "revive":
                sid = action.get("session")
                if not sid:
                    continue
                if entry is not None:
                    _kill_stale_entry_sessions(entry, sessions, keep=sid)
                # Count the attempt first so a failing revive still reaches the
                # recovery limit instead of retrying every check.
                if entry is not None:
                    entry["revives"] = int(entry.get("revives") or 0) + 1
                if not action.get("running"):
                    _am_revive(sid)  # only a stopped session is revived; a live one is nudged
                try:
                    am_deliver(sid, "continue from your progress note; if near context "
                                    "exhaustion write the note, release the task "
                                    f"(agent-manager task release {impl}) and stop",
                               tool=DISPATCH_TOOL)
                except AmError as exc:
                    log("dispatch-revive-message-failed", impl=impl, session=sid, error=str(exc))
                    if entry is not None and action.get("running") and "identical message" in str(exc):
                        # the same nudge to a live session is still pending: no new attempt was made
                        entry["revives"] = max(0, int(entry.get("revives") or 0) - 1)
                        continue
                done.append(("dispatch-revive", impl, sid))
                log("dispatch-revive", impl=impl, session=sid)
            elif kind == "escalate":
                if entry is None:
                    continue
                if entry.get("state") != "escalated":
                    entry["state"] = "escalated"
                    notified = state.setdefault("dispatch_escalated", {})
                    if impl not in notified:
                        notified[impl] = now
                        text = (f"[devweft-watchdog] dispatch escalate: task {impl} "
                                f"exhausted its relaunches/revives; stop retrying and "
                                f"record an OWNER-ACTIONS item.")
                        if holder:
                            try:
                                am_deliver(holder, text, tool=holder_tool)
                            except AmError as exc:
                                log("dispatch-escalate-notify-failed", impl=impl, error=str(exc))
                done.append(("dispatch-escalate", impl, "ok"))
                log("dispatch-escalate", impl=impl, reason=action.get("reason"))
            elif kind == "done":
                if entry is not None:
                    entry["state"] = "done"
                done.append(("dispatch-done", impl, "ok"))
                log("dispatch-done", impl=impl)
            elif kind == "idle-release":
                sid = action.get("session")
                if not sid:
                    continue
                am_kill(sid)
                done.append(("idle-release", sid, "ok"))
                log("idle-release", session=sid, impl=impl, name=action.get("name"))
        except (AmError, OSError) as exc:
            log("dispatch-action-failed", kind=kind, impl=impl, error=str(exc))
    return done


def _condition_fingerprint(cond: dict) -> str:
    """Stable fingerprint of the actionable condition behind a continuation wake-up.

    Built from structured evidence only (ready ids, blocked-worker task+session
    pairs, queue state, and the roadmap checkpoint + eligible ids) - never from
    prose. An unchanged fingerprint is one unchanged condition: the watchdog
    does not repeat its wake-up for it. A changed checkpoint is a new condition
    and wakes afresh."""
    payload = json.dumps({
        "ready": [x["task"] for x in cond.get("ready", [])],
        "blocked": [[x["task"], x.get("session")] for x in cond.get("blocked_workers", [])],
        "queue_state": cond.get("queue_state"),
        "checkpoint": cond.get("checkpoint"),
        "eligible": cond.get("eligible", []),
    }, sort_keys=True)
    return hashlib.sha256(payload.encode()).hexdigest()[:16]


def _continuation_line(cond: dict) -> str:
    """One aggregated, length-bounded Continuation line (D6).

    Item lists collapse to task ids/counts (no full titles) so a multi-item
    condition stays within DEFAULTS["continuation_max_len"] (<=500 chars)."""
    bound = int(DEFAULTS.get("continuation_max_len", 500))
    parts = []
    ready = cond.get("ready", []) or []
    if ready:
        ids = [str(x.get("task", "?")) for x in ready]
        shown = ids[:3]
        extra = f" +{len(ids) - len(shown)} more" if len(ids) > len(shown) else ""
        parts.append("ready " + ", ".join(shown) + extra)
    blocked = cond.get("blocked_workers", []) or []
    if blocked:
        ids = [str(x.get("task", "?")) for x in blocked]
        shown = ids[:3]
        extra = f" +{len(ids) - len(shown)} more" if len(ids) > len(shown) else ""
        parts.append("workers waiting " + ", ".join(shown) + extra)
    completed = cond.get("completed", []) or []
    if completed:
        ids = [str(x.get("task", "?")) for x in completed]
        shown = ids[:2]
        extra = f" +{len(ids) - len(shown)} more" if len(ids) > len(shown) else ""
        parts.append("completed " + ", ".join(shown) + extra)
    if cond.get("roadmap_check"):
        ids = ", ".join(str(x) for x in cond.get("eligible", [])[:5])
        parts.append(f"queue empty: roadmap checkpoint {cond.get('checkpoint')} eligible: {ids or 'none'} "
                     f"(DEVELOPMENT-PLAN / ROADMAP.md)")
    line = ("Continuation: " + ("; ".join(parts) or "no actionable items") +
            ". An individual completed report is not roadmap completion; "
            "resume the next eligible task while blocked items stay blocked.")
    if len(line) > bound:
        suffix = " … (+ more; see status)"
        keep = max(0, bound - len(suffix))
        line = line[:keep].rstrip() + suffix
    return line[:bound]


def _record_continuation_send(state: dict, message_id, delivery: str, now: float) -> dict:
    """Persist a continuation wake-up send against its condition fingerprint."""
    rec = dict(state.get("continuation") or {})
    rec.update({"last_message_id": message_id, "delivery": delivery, "last_sent": now,
                "attempts": rec.get("attempts", 0) + 1, "acked": False})
    state["continuation"] = rec
    return rec


def _reconcile_continuations(state: dict, result: dict, cfg: dict, now: float,
                             fixture: str | None = None) -> dict:
    """Reconcile the persisted continuation wake-up with actual message-status.

    Delivery and acknowledgement are separate (review correction): message-status
    `answered` is the acknowledgement; `delivered` is receipt only and keeps being
    refreshed so delivered->answered is observed. `dropped` is terminal for that
    send: retryable only after the bounded cooldown (`wake_cooldown_s`), up to
    `wake_max_retries` attempts per condition. `queued`/`held` are never flipped to
    `send-failed` on the ack deadline alone - that would enqueue a duplicate copy
    while the original is still pending. Epoch fencing: a record from another epoch
    is never acknowledged by this holder's activity; `plan_notifications` re-wakes
    the new holder once. A working holder also acknowledges by observed progress.
    The record itself persists across working->finished turns until the actionable
    condition actually changes (`plan_notifications` clears it then)."""
    rec = state.get("continuation")
    if not isinstance(rec, dict) or not rec:
        return state
    lease = (result.get("lease") or {})
    epoch = lease.get("epoch")
    holder = lease.get("holder")
    if rec.get("epoch") != epoch or rec.get("holder") != holder:
        return state  # foreign epoch/holder: fence; plan_notifications handles the new holder
    if result.get("architect_status") == "working" and not rec.get("acked"):
        rec["progress_observed"] = True
        rec["acked"] = True
    if rec.get("delivery") == "answered":
        rec["acked"] = True
        return state
    if rec.get("delivery") == "dropped":
        return state  # retryable via plan_notifications after cooldown
    mid = rec.get("last_message_id")
    if mid is not None:
        refreshed = _message_delivery_state(mid, fixture=fixture)
        if refreshed == "dropped":
            rec["delivery"] = "dropped"
            return state
        if refreshed == "answered":
            rec["delivery"] = "answered"
            rec["acked"] = True
            return state
        if refreshed == "delivered":
            rec["delivery"] = "delivered"  # receipt only; keep refreshing for answered
            return state
        if refreshed not in ("unknown", "queued", "held"):
            rec["delivery"] = refreshed
            return state
    # queued/held/unknown (or delivered with no id): still pending - never duplicate
    # the send merely because the ack deadline elapsed (review correction).
    return state


def _continuation_pending(state: dict, fingerprint: str, epoch, holder, now: float, cfg: dict) -> bool:
    """True when an unchanged condition must not be (re)sent now: it was already
    delivered/answered/acked, is still queued or held, is inside the retry cooldown,
    or has exhausted its bounded retries."""
    rec = state.get("continuation")
    if not isinstance(rec, dict) or not rec:
        return False
    if rec.get("fingerprint") != fingerprint:
        return False
    if rec.get("epoch") != epoch or rec.get("holder") != holder:
        return False  # new holder/epoch is woken once for the same unchanged condition
    if rec.get("acked"):
        return True
    delivery = rec.get("delivery")
    if delivery in ("delivered", "answered"):
        return True  # receipt pending reconciliation; never duplicate the send
    if delivery in ("queued", "held", "unknown"):
        return True  # a send is still pending; never duplicate while pending
    if delivery == "send-failed" and rec.get("attempts", 0) >= cfg.get("wake_max_retries", 3):
        return True
    if rec.get("attempts", 0) >= cfg.get("wake_max_retries", 3):
        return True
    last_sent = rec.get("last_sent") or 0
    if now - last_sent < cfg.get("wake_cooldown_s", 900):
        return True  # bounded cooldown between retries of a failed wake-up
    return False


RECOVERY_KINDS = {"worker-failed", "worker-stalled", "startup-stall"}


def plan_notifications(result: dict, state: dict, cfg: dict, now: float | None = None) -> tuple[list[str], list[dict]]:
    """De-duplicate: one message per new problem; recovery attempts capped per task, then escalate.

    Continuation continuity (ops-nonblocking-development 1.2, review correction): one
    aggregated continuation line is planned per unchanged condition fingerprint and
    lease epoch, gated on actual actionable evidence - a ready/review finding past
    its stall threshold (or a just-finished holder), or the `roadmap-check` finding
    (the durable roadmap checkpoint). Blocked workers alone, an empty queue below
    threshold, and a fully blocked queue never wake. The durable record persists
    across working->finished turns until the actionable condition actually changes;
    the line is suppressed while the same condition's wake-up is pending/delivered/
    answered/acked, inside the retry cooldown, or past its bounded retries."""
    now = time.time() if now is None else now
    notified = state.setdefault("notified", {})
    recov = state.setdefault("recoveries", {})
    for t in result.get("done_tasks", []):
        recov.pop(t, None)
    lines, escalations = [], []
    live = {f["key"] for f in result["findings"]}
    cond = result.get("continuation") or {}
    finding_kinds = {f["kind"] for f in result.get("findings", [])}
    actionable = bool(finding_kinds & {"ready-not-started", "review-waiting", "roadmap-check"})
    cont_active = actionable and cond.get("queue_state") != "fully-blocked" \
        and result.get("architect_status") != "working"
    lease = result.get("lease") or {}
    epoch, holder = lease.get("epoch"), lease.get("holder")
    fingerprint = _condition_fingerprint(cond) if cont_active else None
    if cont_active and fingerprint and not _continuation_pending(state, fingerprint, epoch, holder, now, cfg):
        # fresh episode (or a new holder for the same condition): reset the record
        rec = state.get("continuation") or {}
        if rec.get("fingerprint") != fingerprint or rec.get("epoch") != epoch or rec.get("holder") != holder \
                or rec.get("delivery") in ("dropped", "send-failed"):
            state["continuation"] = {"fingerprint": fingerprint, "epoch": epoch, "holder": holder,
                                     "attempts": rec.get("attempts", 0) if rec.get("fingerprint") == fingerprint
                                     and rec.get("epoch") == epoch and rec.get("holder") == holder else 0,
                                     "delivery": "pending", "last_message_id": None, "last_sent": None,
                                     "acked": False}
        lines.append(_continuation_line(cond))
    if not actionable and result.get("architect_status") != "working" \
            and cond.get("queue_state") != "fully-blocked":
        # The actionable condition is gone (or never fired): clear the durable
        # record. Holder working alone does NOT clear it (review): the same ready
        # ids returning to `finished` must not re-wake in a self-prompt loop.
        state.pop("continuation", None)
    for f in result["findings"]:
        if f["key"] in notified:
            continue
        notified[f["key"]] = now
        if f["kind"] in RECOVERY_KINDS:
            subject = f.get("task") or f.get("session")
            recov[subject] = recov.get(subject, 0) + 1
            if recov[subject] > cfg["max_recoveries"]:
                escalations.append(f)
                lines.append(f"ESCALATE ({subject}): recovery attempts exhausted ({cfg['max_recoveries']}); "
                             f"stop retrying and record an OWNER-ACTIONS item. {f['text']}")
                continue
            lines.append(f"[recovery {recov[subject]}/{cfg['max_recoveries']}] {f['text']}")
        elif f["kind"] in ("ready-not-started", "review-waiting", "roadmap-check") and cont_active:
            continue  # folded into the single aggregated continuation line
        else:
            lines.append(f["text"])
    for k in list(notified):  # an episode ends when its condition clears
        if k not in live:
            del notified[k]
    return lines, escalations


# ----------------------------------------------------------------------------- held deliveries (R-B03)

def _tracked_held_records(state: dict, lease: dict | None) -> list[dict]:
    """Held tracked deliveries visible to the current lease scope (R-B03).

    Scope: lease-message keys recorded against the current holder session or
    belonging to the current epoch (activate/standby/probe/handback-request),
    plus the persisted continuation record when it belongs to the current
    epoch/holder. Foreign-epoch records never wake the new holder (epoch
    fencing). Each record carries session/message/key/reason(episode reason
    staged by the refresh or recorded at send time) and `parked` (dwell or
    acknowledged holder)."""
    if not isinstance(state, dict):
        return []
    epoch = (lease or {}).get("epoch")
    holder = (lease or {}).get("holder")
    acked = lease is not None and lease.get("acked_epoch", epoch) == epoch
    dwell = int(DEFAULTS.get("held_dwell_s", 60))
    now = time.time()
    held_since = state.get("held_since") or {}
    targets = state.get("lease_message_targets") or {}
    ids = state.get("lease_message_ids") or {}
    delivery = state.get("lease_message_delivery") or {}
    reasons = state.get("lease_message_reasons") or {}
    records: list[dict] = []

    def _parse_key(k):
        s = str(k)
        parts = s.split(":")
        try:
            ep = int(parts[0]) if parts and parts[0].isdigit() else None
        except ValueError:
            ep = None
        kind = parts[1] if len(parts) > 1 else s
        return ep, kind

    for key, dstate in delivery.items():
        if dstate != "held":
            continue
        ep, kind = _parse_key(key)
        session_id = targets.get(key)
        # current-scope test: recorded against the current holder, or an
        # activation/probe/handback key of the current epoch. Foreign-epoch
        # non-holder keys are fenced out.
        in_scope = False
        if session_id and holder and session_id == holder:
            in_scope = True
        if not in_scope and epoch is not None and ep == epoch and kind in (
                "activate", "probe", "handback-request", "standby"):
            in_scope = True
        if not in_scope:
            continue
        if not session_id:
            # fall back to the lease holder for current-epoch keys (the
            # activation recipient), else unknown session -> skip labelling
            session_id = holder if (epoch is not None and ep == epoch) else None
        mid = ids.get(key)
        try:
            mid = int(mid) if mid is not None and str(mid) != "" else None
        except (TypeError, ValueError):
            mid = None
        since = held_since.get(key)
        parked = bool(acked) or (isinstance(since, (int, float))
                                 and now - since >= dwell)
        records.append({"session": session_id, "message_id": mid,
                        "key": key, "kind_label": kind,
                        "reason": reasons.get(key), "parked": parked,
                        "source": "lease"})
    rec = state.get("continuation")
    if isinstance(rec, dict) and rec:
        if rec.get("delivery") == "held" and epoch is not None \
                and rec.get("epoch") == epoch and rec.get("holder") == holder:
            mid = rec.get("last_message_id")
            try:
                mid = int(mid) if mid is not None and str(mid) != "" else None
            except (TypeError, ValueError):
                mid = None
            since = held_since.get("__continuation__")
            parked = bool(acked) or (isinstance(since, (int, float))
                                     and now - since >= dwell)
            records.append({"session": holder, "message_id": mid,
                            "key": "continuation", "kind_label": "continuation",
                            "reason": rec.get("reason") or reasons.get("__continuation__"),
                            "parked": parked, "source": "continuation"})
    return records


def _refresh_tracked_deliveries(state: dict, now: float,
                                fixture: str | None = None) -> dict:
    """Refresh every live tracked delivery through message-status (R-B03, D1/D5).

    Runs before assessment: for each lease-message key whose persisted delivery
    is still live (queued/held/unknown/delivered) and for the continuation
    record, re-query the manager; a proven verdict overwrites the persisted
    one, `unknown` never overwrites (last proven state wins). Maintains the
    durable `held_since` dwell anchors and staged held reasons. Never sends."""
    if not isinstance(state, dict):
        return state
    ids = state.get("lease_message_ids") or {}
    delivery = state.setdefault("lease_message_delivery", {})
    held_since = state.setdefault("held_since", {})
    reasons = state.setdefault("lease_message_reasons", {})

    def _note(key, refreshed):
        if refreshed == "held":
            held_since.setdefault(key, now)
        else:
            held_since.pop(key, None)
            if refreshed != "unknown":
                reasons.pop(key, None)

    for key in list(ids.keys()):
        cur = delivery.get(key, "queued")
        if cur in ("dropped", "answered"):
            continue  # terminal/receipt owned by the existing reconcile paths
        mid = ids.get(key)
        if mid is None or str(mid) == "":
            _note(key, cur)
            continue
        refreshed, reason = _message_delivery_state_with_reason(mid, fixture=fixture)
        if refreshed == "unknown":
            _note(key, cur)
            continue
        delivery[key] = refreshed
        if reason:
            reasons[key] = reason
        _note(key, refreshed)
    # persisted held records without an id entry still anchor their dwell
    for key, dstate in list(delivery.items()):
        if dstate == "held" and key not in ids:
            held_since.setdefault(key, now)
    rec = state.get("continuation")
    if isinstance(rec, dict) and rec:
        cur = rec.get("delivery")
        ckey = "__continuation__"
        if cur in ("dropped", "answered"):
            held_since.pop(ckey, None)
        else:
            mid = rec.get("last_message_id")
            refreshed, reason = ("unknown", None)
            if mid is not None and str(mid) != "":
                refreshed, reason = _message_delivery_state_with_reason(
                    mid, fixture=fixture)
            if refreshed == "held":
                rec["delivery"] = "held"
                rec["reason"] = reason or rec.get("reason")
                reasons[ckey] = rec["reason"]
                held_since.setdefault(ckey, now)
            elif refreshed != "unknown":
                # delivered/queued/dropped leave held: clear the anchor; the
                # existing _reconcile_continuations owns ack/retry semantics.
                if refreshed in ("delivered", "queued", "dropped"):
                    rec["delivery"] = refreshed
                held_since.pop(ckey, None)
                reasons.pop(ckey, None)
                if refreshed == "held":
                    held_since.setdefault(ckey, now)
            else:
                _note(ckey, cur or "unknown")
    return state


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


# Process-tree argv[0] basenames that prove a session's agent is running, per
# Agent Manager tool. Native Grok runs as `agent-host` (`grok` and the legacy
# `cursor-agent` symlink to the same binary); legacy Cursor runs as
# `cursor-agent`. The symlink targets are indistinguishable on disk, so the
# tool-keyed sets overlap deliberately: a Grok pane showing `agent-host` reads
# alive, and so does a legacy Cursor pane still pointing at the Unified CLI.
AGENT_HOST_BINARIES = {
    "cursor": frozenset({"cursor", "cursor-agent", "agent-host"}),
    "grok": frozenset({"grok", "agent-host", "cursor-agent"}),
}


def agent_alive_fn(procs: dict, panes: dict[str, int]):
    """True/False when the pane's process tree does/does not contain the session's CLI; None if unknown."""
    def alive(sid: str, tool: str | None):
        root = panes.get(sid)
        if not tool or root is None or root not in procs:
            return None
        names = AGENT_HOST_BINARIES.get(tool.lower(), frozenset({tool}))
        return any(
            any(os.path.basename(a) in names for a in d["argv"][:2])
            for d in descendants(procs, root)
        )
    return alive


def _am_revive(session_id: str) -> None:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "revived.jsonl", "a") as f:
            f.write(json.dumps({"id": session_id}) + "\n")
        return
    out = subprocess.run(["agent-manager", "revive", session_id, "--json"],
                         capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise AmError(f"revive exit {out.returncode}: {out.stderr.strip()[:300]}")


def _am_spawn_cursor(name: str, directory: str) -> None:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "spawned.jsonl", "a") as f:
            f.write(json.dumps({"name": name, "tool": "cursor", "directory": directory}) + "\n")
        return
    out = subprocess.run(["agent-manager", "spawn", "--name", name, "--tool", "cursor",
                          "--directory", directory, "--json"],
                         capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise AmError(f"spawn exit {out.returncode}: {out.stderr.strip()[:300]}")


def gemini_available() -> bool:
    """True when the Gemini CLI binary is on PATH (R-N21). `agent-manager spawn
    --tool gemini` is nominally supported, but without the binary on PATH the
    spawn would have nothing to launch: treat Gemini as unavailable (not
    installed) and skip it in failover with a clear log reason — never crash."""
    return shutil.which("gemini") is not None


def _backup_spawn_tool(name: str, backup_tools: dict) -> str | None:
    """The tool to auto-spawn for a missing roster backup, or None to never spawn it.

    Previous behaviour (pre-R-N21): ONLY Cursor auto-spawned (legacy spawn);
    Grok was logged-and-skipped; Codex was never auto-spawned. R-N21 review
    restores that exactly — Codex and native Grok are NEVER auto-spawned (a
    fresh spawn would silently replace verified conversation history) — and
    the only NEW auto-spawn is Gemini, gated on the `gemini` binary being on
    PATH (absent => not installed: skipped with a clear log reason)."""
    tool = (backup_tools or {}).get(name)
    if tool == "cursor":
        return tool
    if tool == "codex":
        return None  # never auto-spawned before R-N21; restored by review
    if tool == "gemini":
        if gemini_available():
            return "gemini"
        log("lease-spawn-refused", name=name, tool="gemini",
            reason="gemini-not-installed")
        return None
    if tool == "grok":
        log("lease-spawn-refused", name=name, tool="grok",
            reason="native-grok-never-auto-spawned")
        return None
    return None


def _am_spawn_backup_tool(name: str, directory: str, tool: str) -> None:
    """Spawn one missing roster backup with `agent-manager spawn --tool <tool>`
    (R-N21 review: only Gemini is new here; Cursor keeps its legacy spawn path
    via _am_spawn_cursor; Codex/Grok are never auto-spawned). Raises AmError on
    failure; in fixture mode the spawn is only recorded."""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        with open(Path(fixture) / "spawned.jsonl", "a") as f:
            f.write(json.dumps({"name": name, "tool": tool, "directory": directory}) + "\n")
        return
    out = subprocess.run(["agent-manager", "spawn", "--name", name, "--tool", tool,
                          "--directory", directory, "--json"],
                         capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise AmError(f"spawn exit {out.returncode}: {out.stderr.strip()[:300]}")


def _cursor_ready(roster_view: dict, name: str) -> bool:
    """Cursor backup may be spawned only when configured, `cursor-agent status` exits 0,
    and no session with that name exists. In fixture runs nothing is spawned."""
    if os.environ.get("DEVWEFT_WATCHDOG_FIXTURE"):
        return False
    if _find_by_name(roster_view, name):
        return False
    try:
        out = subprocess.run(["cursor-agent", "status"], capture_output=True, text=True, timeout=15)
    except (OSError, subprocess.TimeoutExpired):
        return False
    return out.returncode == 0


def _git_state_for_integration(cfg: dict) -> dict:
    """merge_in_progress / clean for the integration worktree (never the cwd of the watchdog)."""
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(fixture) / "git.json"
        if p.exists():
            try:
                return json.loads(p.read_text())
            except (OSError, ValueError):
                pass
        return {"merge_in_progress": False, "clean": True}
    roots = cfg.get("roots") or []
    repo = os.path.realpath(os.path.expanduser(roots[0])) if roots else os.getcwd()
    git = {}
    try:
        merge_head = subprocess.run(["git", "-C", repo, "rev-parse", "--verify", "-q", "MERGE_HEAD"],
                                    capture_output=True, text=True, timeout=10)
        git["merge_in_progress"] = merge_head.returncode == 0
        st = subprocess.run(["git", "-C", repo, "status", "--porcelain"], capture_output=True, text=True, timeout=10)
        git["clean"] = st.returncode == 0 and not st.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        git = {"merge_in_progress": False, "clean": True}
    return git


def _roster_view(sessions: list[dict], agent_alive_fn_) -> dict:
    view = {}
    for s in sessions:
        entry = dict(s)
        entry["alive"] = agent_alive_fn_(s["id"], s.get("tool"))
        view[s["id"]] = entry
    return view


def _pane_text(session_id: str) -> str:
    fixture = os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(fixture) / f"pane-{session_id}.txt"
        return p.read_text() if p.exists() else ""
    try:
        out = subprocess.run(["agent-manager", "read", session_id], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return out.stdout if out.returncode == 0 else ""


def _record_classifications(state: dict, roster_view: dict, classifications: dict, now: float,
                             pane_texts: dict | None = None, cfg: dict | None = None) -> dict:
    """Persist per-architect class history ({name: [(ts, class), ...]}) and return it.

    Also tracks durable quota evidence per session ID (state["quota_evidence"][sid] =
    {last_ts, reset_ts}) so a historical banner can be told from a fresh one and probes can be
    gated until a known reset. Only quota-classified observations update the evidence; the
    reset is parsed from that session's pane tail.

    Hardening D3: the authoritative record is name-keyed
    (state["quota_evidence_by_name"][roster_name]); the legacy per-session-ID map is
    kept read-compatible and lazily migrated (state["roster"] resolves old IDs to names,
    falling back to the current roster_view when called from check())."""
    hist = state.setdefault("lease_class_history", {})
    # lazy migration hint used before the roster cache is refreshed by check()
    if roster_view:
        cached = state.setdefault("roster", {})
        for _sid, _entry in roster_view.items():
            if isinstance(_entry, dict) and _entry.get("name"):
                cached.setdefault(_sid, {"name": _entry.get("name"), "tool": _entry.get("tool")})
    by_name = {}
    for sid, entry in (roster_view or {}).items():
        name = entry.get("name")
        by_name[name] = _find_by_name(roster_view, name)
    for name, sid in by_name.items():
        if not name or sid is None:
            continue
        cls_name = classifications.get(sid)
        if cls_name is None:
            continue
        # D3: migrate any legacy per-session record for this name before touching evidence,
        # so a respawned session (new ID, same roster name) inherits the anchored deadline.
        migrated = _quota_evidence_for_name(state, name, sid)
        if migrated is not None:
            by_name_store = state.setdefault("quota_evidence_by_name", {})
            if name not in by_name_store:
                by_name_store[name] = dict(migrated)
        # session_id always tracks the live session resolving to this roster name
        if name in (state.get("quota_evidence_by_name") or {}):
            state["quota_evidence_by_name"][name]["session_id"] = sid
        # R-N21: an exempt member never records quota evidence from a banner,
        # even when a caller supplies a legacy "quota" classification for it.
        if cls_name == "quota" and name in _quota_exempt_names(cfg or {}):
            cls_name = "available"
        # R-N21 review: visibility without failover. An exempt member showing a
        # usage-limit banner does not fail over (classify() never returns
        # "quota" for it), but the banner must be visible to the owner: log
        # `exempt-quota-banner-ignored` once per banner hash. The seen-hash set
        # lives in durable state so repeated passes never re-log the same
        # banner; a different banner is a new event. Banner identity hashes
        # only the last quota-banner line, never the whole pane.
        if name in _quota_exempt_names(cfg or {}):
            _pane = (pane_texts or {}).get(sid, "")
            _banner = _quota_banner(_pane)
            if _banner:
                _sig = hashlib.sha256(_banner.encode()).hexdigest()[:12]
                _seen = state.setdefault("exempt_quota_banner_seen", {})
                _seen_names = _seen.setdefault(name, [])
                if _sig not in _seen_names:
                    _seen_names.append(_sig)
                    del _seen_names[:-50]
                    log("exempt-quota-banner-ignored", name=name, session_id=sid,
                        banner_hash=_sig)
        if cls_name == "quota":
            ev = state.setdefault("quota_evidence", {}).setdefault(sid, {})
            # mirror the by-name record into the legacy entry so both stay consistent
            _bn_prior = (state.get("quota_evidence_by_name") or {}).get(name) or {}
            # Anchor at the first valid parse of this active quota episode only. An
            # "episode" is a run of consecutive quota classifications for this session:
            # repeated identical banners neither move the reset forward (relative forms
            # would drift every pass) nor roll a clock banner to tomorrow after the
            # anchored instant has passed. A fresh episode (quota again after a non-quota
            # observation) or a prior invalid/missing parse anchors anew; invalid parses
            # never overwrite a good anchor (parse_quota_reset returns None for them).
            series_before = hist.get(name) or []
            in_active_episode = bool(series_before and series_before[-1][1] == "quota"
                                      and ev.get("reset_ts") is not None)
            prior_observed = ev.get("last_ts")
            if prior_observed is None and _bn_prior.get("last_ts") is not None:
                prior_observed = _bn_prior.get("last_ts")
            if ev.get("reset_ts") is None and _bn_prior.get("reset_ts") is not None:
                ev["reset_ts"] = _bn_prior["reset_ts"]
                ev["banner_hash"] = _bn_prior.get("banner_hash", ev.get("banner_hash"))
                ev["first_ts"] = _bn_prior.get("first_ts", ev.get("first_ts"))
                if _bn_prior.get("verified_ts") is not None:
                    ev["verified_ts"] = _bn_prior["verified_ts"]
            ev["last_ts"] = now
            pane = (pane_texts or {}).get(sid, "")
            banner = _quota_banner(pane) or pane.strip()
            signature = hashlib.sha256(banner.encode()).hexdigest() if banner else None
            continuing = bool(series_before and series_before[-1][1] == "quota")
            changed = bool(ev.get("banner_hash") and signature and ev["banner_hash"] != signature)
            # Upgrade legacy state using the original episode time. A different
            # valid error starts a new deadline; repeating the same error does not.
            first = series_before[-1][0] if continuing and not changed and prior_observed is not None else now
            reset = parse_quota_reset(pane, first, (cfg or {}).get("quota_timezone"))
            if reset is not None and (not in_active_episode or changed):
                ev.pop("verified_ts", None)
                ev["reset_ts"] = reset
                ev["banner_hash"] = signature
                ev["first_ts"] = first
            elif not ev.get("banner_hash") and signature:
                ev["banner_hash"] = signature
            if not continuing and reset is None:
                # Fresh episode with no parseable banner: clear stale verification, but
                # preserve a previously anchored deadline from either store (D3) - an
                # overlay-forced quota observation (no live banner) must not destroy it.
                _had_anchor = ev.get("reset_ts") is not None or _bn_prior.get("reset_ts") is not None
                ev.pop("verified_ts", None)
                if not _had_anchor:
                    ev.pop("reset_ts", None)
            # D3: persist the authoritative by-name record (session_id tracks the live ID)
            _bn = state.setdefault("quota_evidence_by_name", {}).setdefault(name, {})
            _bn["last_ts"] = ev.get("last_ts", now)
            _bn["session_id"] = sid
            for _k in ("reset_ts", "banner_hash", "first_ts", "verified_ts"):
                if _k in ev:
                    _bn[_k] = ev[_k]
                else:
                    _bn.pop(_k, None)
        series = hist.setdefault(name, [])
        if series and series[-1][1] == cls_name:
            continue
        series.append([now, cls_name])
        del series[:-50]
    return hist


def _quota_resets(state: dict) -> dict:
    """{session_id: reset epoch} from the durable quota evidence store (future resets only)."""
    out = {}
    for sid, ev in (state.get("quota_evidence") or {}).items():
        if isinstance(ev, dict) and isinstance(ev.get("reset_ts"), (int, float)):
            out[sid] = float(ev["reset_ts"])
    return out


def _quota_resets_by_name(state: dict) -> dict:
    """{roster_name: reset epoch} — the planner's deadline view (D3)."""
    out = {}
    for name, rec in _quota_evidence_by_name(state).items():
        if isinstance(rec, dict) and isinstance(rec.get("reset_ts"), (int, float)):
            out[name] = float(rec["reset_ts"])
    return out


def _review_claims(tasks: list[dict]) -> list[dict]:
    return [t for t in tasks if t.get("title", "").startswith("REVIEW") and t.get("state") == "in_progress"]


def _revalidate_handback(current: dict, action: dict) -> tuple[dict | None, str]:
    """Locked revalidation of writer-side state (explicit readiness against this epoch/target)."""
    if not _ready_meta_valid(current, action.get("to_name") or "", action.get("to_id")):
        return None, "refused: handback readiness is stale for this epoch/target; preserving the lease"
    # a holder that already moved on (epoch advanced) invalidates the pending readiness
    if current.get("holder") != action.get("from_id"):
        return None, "refused: handback holder changed; preserving the lease"
    return current, "ok"


def _apply_lease_action(action: dict, lease: dict, done: list, sent: list, dry_run: bool, cfg=None):
    """Perform one plan_lease action: mutate the lease file and message via am_send.

    Messages are de-duplicated per (epoch, kind): sent_lease_messages in state records them.
    """
    kind = action.get("kind")
    epoch = lease.get("epoch", 1)
    role = "primary" if action.get("to_name") == _lease_names(cfg or DEFAULTS)[0] else "backup"
    if kind == "transfer":
        new_epoch = epoch + 1
        old_holder, old_name = lease.get("holder"), lease.get("holder_name")
        entry = {"t": iso_ts(time.time()), "epoch": new_epoch, "event": "transfer", "from": old_holder,
                 "from_name": old_name, "to": action.get("to_id"), "to_name": action.get("to_name"),
                 "class": action.get("class"), "reason": action.get("reason") or action.get("class"),
                 "tried": action.get("tried") or [],
                 "git": action.get("git") or {"merge_in_progress": False, "clean": True}}
        new_lease = {**lease, "epoch": new_epoch, "holder": action.get("to_id"),
                     "holder_name": action.get("to_name"), "role": role, "state": "active",
                     "since": iso_ts(time.time()), "reason": action.get("reason") or action.get("class"),
                     "acked_epoch": lease.get("acked_epoch", epoch), "hold_until": lease.get("hold_until"),
                     "activation_failed": {}, "handback_ready": False, "handback_ready_meta": None}
        _lease_record(new_lease, entry["event"], **{k: v for k, v in entry.items() if k not in ("event", "t")})
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-transfer", action.get("to_id"), new_epoch))
            log("lease-transfer", **{k: v for k, v in entry.items() if k not in ("event", "t")})
        key_act = f"{new_epoch}:activate:{action.get('to_name')}"
        key_std = f"{new_epoch}:standby:{old_name}"
        return key_act, key_std, new_lease, entry
    if kind == "handback":
        new_epoch = epoch + 1
        old_holder, old_name = lease.get("holder"), lease.get("holder_name")
        entry = {"t": iso_ts(time.time()), "epoch": new_epoch, "event": "handback", "from": old_holder,
                 "from_name": old_name, "to": action.get("to_id"), "to_name": action.get("to_name"),
                 "class": "handback", "reason": "handback"}
        new_lease = {**lease, "epoch": new_epoch, "holder": action.get("to_id"),
                     "holder_name": action.get("to_name"), "role": role, "state": "active",
                     "since": iso_ts(time.time()), "reason": "handback",
                     "acked_epoch": lease.get("acked_epoch", epoch), "handback_ready": False,
                     "handback_ready_meta": None, "activation_failed": {}}
        _lease_record(new_lease, entry["event"], **{k: v for k, v in entry.items() if k not in ("event", "t")})
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-handback", action.get("to_id"), new_epoch))
            log("lease-handback", **{k: v for k, v in entry.items() if k not in ("event", "t")})
        key_act = f"{new_epoch}:activate:{action.get('to_name')}"
        key_std = f"{new_epoch}:standby:{old_name}"
        return key_act, key_std, new_lease, entry
    if kind == "handback-cancel":
        # pending target disappeared/unverified: return to active (readiness invalidated) so
        # ordered recovery can progress again instead of stranding in handback-pending
        new_lease = {**lease, "state": "active", "reason": action.get("reason") or "handback-cancelled",
                     "handback_ready": False, "handback_ready_meta": None,
                     "handback_target": None, "handback_target_id": None}
        _lease_record(new_lease, "handback-cancel", reason=action.get("reason") or "handback-cancelled")
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-handback-cancel", lease.get("holder"), epoch))
            log("lease-handback-cancel", epoch=epoch, reason=action.get("reason"))
        return None, None, new_lease, {"event": "handback-cancel"}
    if kind == "handback-pending":
        # preserve any existing readiness metadata and per-target probe budgets across a
        # replan (e.g. a restart re-emitting the pending action must not reset the budget);
        # a changed target invalidates prior readiness and the request is reissued (deduped
        # per epoch+target key) for the new target only
        new_lease = {**lease, "state": "handback-pending",
                     "handback_target": action.get("to_name"),
                     "handback_target_id": action.get("to_id"),
                     "since": iso_ts(time.time())}
        prior_target = lease.get("handback_target") or lease.get("handback_target_id")
        changed = action.get("target_changed") or (
            prior_target is not None and prior_target != action.get("to_name")
            and lease.get("handback_target_id") != action.get("to_id"))
        if changed or not lease.get("handback_ready"):
            new_lease["handback_ready"] = False
            new_lease["handback_ready_meta"] = None
        _lease_record(new_lease, "handback-pending", **{"from": lease.get("holder"),
                                                        "from_name": lease.get("holder_name"),
                                                        "to": action.get("to_id"),
                                                        "to_name": action.get("to_name")})
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-handback-pending", action.get("to_id"), epoch))
            log("lease-handback-pending", epoch=epoch, to_name=action.get("to_name"))
        key_req = f"{epoch}:handback-request:{lease.get('holder_name')}:{action.get('to_name')}"
        return key_req, None, new_lease, {"event": "handback-pending"}
    if kind == "handback-request":
        # key on the action's explicit target when supplied, else the stored pending
        # target (persisted by the preceding handback-pending retarget)
        target_name = action.get("target_name") or lease.get("handback_target")
        key_req = f"{epoch}:handback-request:{lease.get('holder_name')}:{target_name or ''}"
        return key_req, None, lease, {"event": "handback-request"}
    if kind == "freeze":
        new_lease = {**lease, "state": "frozen", "reason": action.get("reason", "transfer-limit")}
        _lease_record(new_lease, "freeze", reason=action.get("reason", "transfer-limit"))
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-freeze", lease.get("holder"), epoch))
            log("lease-freeze", epoch=epoch, reason=action.get("reason"))
        return None, None, new_lease, {"event": "freeze"}
    if kind == "no-architect":
        new_lease = {**lease, "state": "no-architect", "reason": action.get("reason") or action.get("class"),
                     "activation_failed": {}}
        _lease_record(new_lease, "no-architect", reason=action.get("reason") or action.get("class"))
        if not dry_run:
            save_lease(new_lease)
            done.append(("lease-no-architect", lease.get("holder"), epoch))
            log("lease-no-architect", epoch=epoch, reason=action.get("reason") or action.get("class"))
        return None, None, new_lease, {"event": "no-architect"}
    return None, None, lease, {"event": kind or "nothing"}


def _delivery_terminal(state_name: str | None) -> bool:
    """Terminal delivery failure states (message-status): only dropped is proven terminal.
    Per live `message-status 288` (state answered with non-null delivered_at), `answered`
    is receipt, not terminal failure: it must not trigger reassignment/advance."""
    return state_name == "dropped"


def _message_delivery_state_with_reason(message_id, fixture: str | None = None) -> tuple[str, str | None]:
    """Actual queued delivery state plus the manager's held reason, when reported.
    Returns (queued|held|delivered|dropped|answered|unknown, reason|None).
    Fixtures may stage message-status.json: {"<id>": "dropped"},
    {"<id>": {"state": "held", "reason": "..."}} (or a default "state")."""
    if message_id is None:
        return "unknown", None
    fixture = fixture or os.environ.get("DEVWEFT_WATCHDOG_FIXTURE")
    if fixture:
        p = Path(fixture) / "message-status.json"
        if p.exists():
            try:
                doc = json.loads(p.read_text())
                state_name = doc.get(str(message_id)) or doc.get(message_id) or doc.get("state")
                if isinstance(state_name, dict):
                    # real message-status entries: {"state": "answered", "delivered_at": ...}
                    inner = state_name.get("state")
                    reason = state_name.get("reason")
                    return (inner if isinstance(inner, str) else "unknown",
                            reason if isinstance(reason, str) and reason else None)
                if isinstance(state_name, str):
                    return state_name, None
            except (OSError, ValueError, AttributeError):
                pass
        return "unknown", None
    try:
        out = subprocess.run(["agent-manager", "message-status", str(message_id), "--json"],
                             capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return "unknown", None
    if out.returncode != 0:
        return "unknown", None
    try:
        doc = json.loads(out.stdout)
        if isinstance(doc, dict):
            state_name = doc.get("state") or "unknown"
            reason = doc.get("reason")
            return state_name, reason if isinstance(reason, str) and reason else None
        return "unknown", None
    except ValueError:
        return "unknown", None


def _message_delivery_state(message_id, fixture: str | None = None) -> str:
    """Actual queued delivery state for a sent message via `agent-manager message-status`.
    Returns queued|held|delivered|dropped|answered|unknown. Fixtures may stage
    message-status.json: {"<id>": "dropped"} (or a default "state")."""
    return _message_delivery_state_with_reason(message_id, fixture=fixture)[0]


def am_message_id(session_id: str, text: str, *, tool: str | None = None) -> int | None:
    """Send via am_deliver and return the queued message id when Agent Manager reports one.
    am_send's --json body carries message_id; fixture sends carry none (None)."""
    result = am_deliver(session_id, text, tool=tool)
    if not result or result in ("fixture", "fixture-type"):
        return None
    try:
        doc = json.loads(result)
        mid = doc.get("message_id")
        return int(mid) if mid is not None else None
    except (ValueError, TypeError, AttributeError):
        return None


def _send_lease_message(state: dict, key: str | None, session_id, text: str, done: list, dry_run: bool,
                        tool: str | None = None) -> tuple[bool, str]:
    """Deliver a lease message (deduplicated per epoch+kind key).

    Returns (accepted, delivery_state): accepted means Agent Manager accepted the send without
    an error (the dedupe key is recorded, so retries never resend). The delivery_state is the
    actual queued state from message-status: queued/held wait for the ack deadline; dropped is
    terminal failure. Direct-type (cursor) delivery has no message id: state is `delivered`.
    """
    if not key or not session_id:
        return False, "unknown"
    # Durable recipient per dedupe key (R-B03): lets held-delivery surfacing
    # name the affected session after a watchdog restart, when only state
    # survives. Recorded before the dedupe branch (backfills pre-R-B03 sends).
    _tmap = state.setdefault("lease_message_targets", {})
    if not _tmap.get(key):
        _tmap[key] = session_id
    sent_msgs = state.setdefault("sent_lease_messages", {})
    if key in sent_msgs:
        # Durable recipient per dedupe key (R-B03): lets held-delivery surfacing
        # name the affected session after a watchdog restart, when only state
        # survives. Recorded on dedupe hits too (backfills pre-R-B03 sends).
        state.setdefault("lease_message_targets", {})[key] = session_id
    if key in sent_msgs:
        # Dedupe hit (possibly after a watchdog restart): never resend, but refresh the
        # persisted queued delivery via message-status so a queued->dropped/answered
        # transition is observed by reconciliation instead of freezing the first snapshot.
        current = state.get("lease_message_delivery", {}).get(key, "queued")
        mid = (state.get("lease_message_ids") or {}).get(key)
        if isinstance(mid, (int, str)) and str(mid) != "":
            refreshed = _message_delivery_state(mid)
            if refreshed != "unknown":
                state.setdefault("lease_message_delivery", {})[key] = refreshed
                return False, refreshed
        return False, current
    if dry_run:
        return False, "unknown"
    try:
        mid = am_message_id(session_id, text, tool=tool)
    except AmError as exc:
        log("lease-message-failed", key=key, error=str(exc), tool=tool)
        return False, "terminal"
    dstate = "delivered" if mid is None and needs_direct_type(tool) else (
        _message_delivery_state(mid) if mid is not None else "unknown")
    sent_msgs[key] = iso_ts(time.time())
    state.setdefault("lease_message_delivery", {})[key] = dstate
    state.setdefault("lease_message_ids", {})[key] = mid
    state.setdefault("lease_message_targets", {})[key] = session_id
    via = "type" if needs_direct_type(tool) else "send"
    done.append(("lease-message", key, session_id, via))
    log("lease-message-sent", key=key, to=session_id, via=via, tool=tool, delivery=dstate)
    return True, dstate


def _record_activation_failure(lease: dict | None, epoch: int, to_name: str | None,
                               reason: str, now: float | None = None,
                               delivery: str = "terminal") -> dict | None:
    """Persist an activation delivery failure against this epoch/target under the lease lock.
    `delivery` is `terminal` for a confirmed dropped/terminal failure (advances immediately) or
    `queued`/`held`/`unknown` when Agent Manager has not confirmed delivery (waits for the
    acknowledgement deadline). Persists in the lease file, so it survives watchdog restarts."""
    if lease is None or not to_name:
        return lease

    def _fail(current):
        if current is None or current.get("epoch") != epoch:
            return current, "stale-or-absent"
        current = dict(current)
        current["activation_failed"] = {"epoch": epoch, "to_name": to_name, "reason": reason,
                                        "delivery": delivery,
                                        "t": iso_ts(now if now is not None else time.time())}
        _lease_record(current, "activation-failed", to_name=to_name, reason=reason, delivery=delivery)
        return current, "recorded"

    new_lease, _ = _mutate_lease(_fail)
    return new_lease or lease


def _reconcile_activation_delivery(lease: dict | None, state: dict, now: float,
                                   fixture: str | None = None) -> dict | None:
    """Reconcile the persisted activation message while its ack is still pending.

    The activation key (epoch:activate:target) carries a persisted message id; refresh it
    via message-status. Only a proven terminal `dropped` becomes the terminal failure
    record (delivery=terminal) that advances failover; `answered`/`delivered` are receipt
    and change nothing - the epoch keeps waiting for its ack deadline. A lease with no
    pending activation, an already-terminal/acked epoch, or no usable state returns
    unchanged. Never resends: the dedupe key still guards the original send."""
    if lease is None or not isinstance(state, dict):
        return lease
    epoch = lease.get("epoch")
    if lease.get("acked_epoch", epoch) == epoch or epoch is None:
        return lease  # holder already acked: receipt/terminal bookkeeping no longer applies
    failed = lease.get("activation_failed")
    if not isinstance(failed, dict) or not failed:
        return lease
    if failed.get("epoch") != epoch or failed.get("delivery") == "terminal":
        return lease  # stale, foreign, or already terminally recorded
    to_name = failed.get("to_name")
    if not to_name:
        return lease
    key = f"{epoch}:activate:{to_name}"
    delivery_map = state.setdefault("lease_message_delivery", {})
    ids = state.get("lease_message_ids") or {}
    mid = ids.get(key)
    refreshed = _message_delivery_state(mid, fixture=fixture) if mid is not None else "unknown"
    if refreshed == "unknown":
        return lease
    delivery_map[key] = refreshed
    if _delivery_terminal(refreshed):
        # proven dropped: record the terminal activation failure under the lease lock
        return _record_activation_failure(lease, epoch, to_name, "activation-undelivered",
                                          now=now, delivery="terminal") or lease
    # answered/delivered/queued/held: receipt or still pending - the ack deadline governs
    return lease


def _record_probe_ack(lease: dict | None, target_name: str | None,
                      now: float | None = None) -> dict | None:
    """Record a correlated successful probe acknowledgement for this epoch/target under the lock.
    Called when a freshly probed session is observed working; the ack is what lets quota-history
    recovery verify without waiting for a further working observation."""
    if lease is None or not target_name:
        return lease
    epoch = lease.get("epoch", 1)

    def _ack(current):
        if current is None or current.get("epoch") != epoch:
            return current, "stale-or-absent"
        current = dict(current)
        probes = dict(current.get("probe") or {})
        if probes.get("epoch") is not None and target_name not in probes:
            probes = {}
        rec = dict(probes.get(target_name) or {})
        rec.setdefault("t", iso_ts(now if now is not None else time.time()))
        rec["epoch"] = epoch
        rec["ack_t"] = iso_ts(now if now is not None else time.time())
        rec["ack_epoch"] = epoch
        probes[target_name] = rec
        current["probe"] = probes
        _lease_record(current, "probe-ack", to_name=target_name)
        return current, "recorded"

    new_lease, _ = _mutate_lease(_ack)
    return new_lease or lease


def _apply_lease_plan(actions: list[dict], lease: dict | None, state: dict, roster_view: dict,
                      cfg: dict, dry_run: bool, done: list) -> dict | None:
    """Perform plan_lease actions: revive/spawn, transfer the lease, de-duplicated messages."""
    if lease is None or not actions:
        return lease
    for action in actions:
        kind = action.get("kind")
        if kind == "nothing":
            continue
        if kind in ("transfer", "handback", "handback-pending"):
            if kind == "transfer":
                entry = roster_view.get(action.get("to_id")) or {}
                if entry.get("running") is False and not dry_run:
                    try:
                        _am_revive(action["to_id"])
                        done.append(("revived", action["to_id"]))
                    except AmError as exc:
                        log("lease-revive-failed", session=action.get("to_id"), error=str(exc))
                if (entry.get("tool") == "cursor" or action.get("to_name") == "architect-backup-cursor") \
                        and not _find_by_name(roster_view, action["to_name"]):
                    pass  # covered below by the spawn attempt
                if not _find_by_name(roster_view, action["to_name"]) and not dry_run:
                    # A configured backup that does not exist yet: spawn it once.
                    # Previous behaviour restored by R-N21 review: ONLY Cursor
                    # auto-spawns (legacy path); Codex and native Grok are NEVER
                    # auto-spawned — their value is the verified local conversation
                    # history, and a fresh spawn would silently replace that
                    # history. A missing Codex/Grok target is logged by
                    # _backup_spawn_tool and left for the planner/operator
                    # (rollback restores the former slot instead); Gemini (R-N21)
                    # is the only NEW auto-spawn, gated on its binary being on
                    # PATH (absent => not installed, logged and skipped).
                    tools = cfg.get("backup_tools") or DEFAULTS["backup_tools"]
                    spawn_tool = _backup_spawn_tool(action["to_name"], tools)
                    if spawn_tool:
                        directory = (roster_view.get(lease.get("holder")) or {}).get("directory") or os.getcwd()
                        try:
                            _am_spawn_backup_tool(action["to_name"], directory, spawn_tool)
                            done.append((f"spawned-{spawn_tool}", action["to_name"]))
                        except AmError as exc:
                            log("lease-spawn-failed", name=action["to_name"], error=str(exc))
            if kind == "handback" and not dry_run:
                # locked revalidation: explicit readiness + holder must still match before
                # the transition writer moves the lease (stale epoch/target preserves it)
                def _reval(current, _action=action):
                    checked, msg = _revalidate_handback(current, _action)
                    return (checked, msg) if checked is not None else (None, msg)
                checked, message = _mutate_lease(_reval)
                if checked is None:
                    log("lease-handback-refused", to_name=action.get("to_name"),
                        epoch=lease.get("epoch"), reason=message)
                    continue
                lease = checked
            key1, key2, new_lease, entry = _apply_lease_action(action, lease, done, [], dry_run, cfg)
            lease = new_lease
            if kind == "transfer":
                new_epoch = lease.get("epoch", 1)
                backup_cfg = cfg.get("backup_tools") or {}
                if action.get("to_name") == "architect-backup-cursor" and backup_cfg.get(action["to_name"]) == "cursor" \
                        and entry.get("to") and not _find_by_name(roster_view, action["to_name"]):
                    # session may now exist because we spawned it; nothing more to do here
                    pass
                to_tool = action.get("tool") or session_tool(action.get("to_id"), roster_view) \
                    or (backup_cfg.get(action.get("to_name")) if action.get("to_name") else None)
                from_id = entry.get("from") or action.get("from_id")
                from_tool = session_tool(from_id, roster_view)
                activated, dstate = _send_lease_message(state, key1, action.get("to_id"),
                                    activation_text(new_epoch, entry.get("from_name") or action.get("from_name"),
                                                    action.get("class"), entry.get("class")), done, dry_run,
                                    tool=to_tool)
                if not dry_run and (not activated or _delivery_terminal(dstate)):
                    # confirmed terminal failure for this target (queued/held waits for ack)
                    lease = _record_activation_failure(lease, new_epoch, action.get("to_name"),
                                                       "activation-undelivered", delivery="terminal") or lease
                elif not dry_run and not activated:
                    pass  # dedupe hit: delivery already recorded for this key
                _send_lease_message(state, key2, from_id,
                                    standby_text(new_epoch, action.get("to_name"),
                                                 entry.get("class")), done, dry_run,
                                    tool=from_tool)
            elif kind == "handback":
                new_epoch = lease.get("epoch", 1)
                to_tool = session_tool(action.get("to_id"), roster_view)
                from_id = entry.get("from") or action.get("from_id")
                from_tool = session_tool(from_id, roster_view)
                activated, dstate = _send_lease_message(state, key1, action.get("to_id"),
                                    activation_text(new_epoch, entry.get("from_name") or action.get("from_name"),
                                                    "handback", "handback"), done, dry_run,
                                    tool=to_tool)
                if not dry_run and (not activated or _delivery_terminal(dstate)):
                    lease = _record_activation_failure(lease, new_epoch, action.get("to_name"),
                                                       "activation-undelivered", delivery="terminal") or lease
                _send_lease_message(state, key2, from_id,
                                    standby_text(new_epoch, action.get("to_name"),
                                                 entry.get("class")), done, dry_run,
                                    tool=from_tool)
            elif kind == "handback-pending":
                holder = lease.get("holder")
                _send_lease_message(state, key1, holder,
                                    handback_request_text(lease), done, dry_run,
                                    tool=session_tool(holder, roster_view))
        elif kind == "handback-request":
            key_req, _, _, _ = _apply_lease_action(action, lease, done, [], dry_run, cfg)
            _send_lease_message(state, key_req, action.get("to_id"), handback_request_text(lease), done, dry_run,
                                tool=session_tool(action.get("to_id"), roster_view))
        elif kind == "handback-cancel":
            _, _, lease, _ = _apply_lease_action(action, lease, done, [], dry_run, cfg)
        elif kind in ("freeze", "no-architect"):
            _, _, lease, _ = _apply_lease_action(action, lease, done, [], dry_run, cfg)
        elif kind == "probe-primary":
            if dry_run:
                continue
            target_name, target_id = action["to_name"], action["to_id"]
            epoch = lease.get("epoch", 1)
            nonce = secrets.token_hex(16)
            key = f"{epoch}:probe:{target_name}:{action['n']}"
            def _reserve(current):
                if not current or current.get("epoch") != epoch or current.get("holder") != lease.get("holder"):
                    return None, "lease changed"
                probes = dict(current.get("probe") or {})
                if "epoch" in probes:
                    probes = {"architect": probes}  # previous implementation probed Claude only
                probes[target_name] = {"epoch": epoch, "n": action["n"], "t": iso_ts(time.time()),
                                       "session_id": target_id, "nonce": nonce}
                return {**current, "probe": probes}, "reserved"
            reserved, _ = _mutate_lease(_reserve)
            if reserved is None:
                continue
            lease = reserved
            # R-B02 safety (a): a probe for a target that is currently `working`
            # must never be typed into its pane mid-turn. Force queued `send`
            # delivery (Agent Manager holds it until the next rest) regardless
            # of tool; idle/finished targets keep their existing routing.
            _target_status = (roster_view.get(target_id) or {}).get("status")
            _probe_tool = session_tool(target_id, roster_view)
            if _target_status == "working":
                _probe_tool = None  # am_deliver routes None tool to queued send
            _send_lease_message(state, key, target_id, probe_text(lease, nonce), done, False,
                                tool=_probe_tool)
            # A fast response may have written the ack before send returned.
            lease = load_lease() or lease
    return lease


REPORT_STATE_KEY = "worker_report_mtimes"
REPORT_GATE_TIMEOUT_S = 15 * 60  # 15 minutes


def check_reports(state: dict) -> None:
    """Monitor WORKER-REPORT.md changes under ~/Projects/DevWeft-wt/* worktrees.

    When a report is new or its mtime changed since the last recorded run,
    run `node scripts/ops/worker-gate.ts --worktree <dir> --base dev --no-browser`
    once (15 min timeout), send one message to the lease holder via am_deliver
    with PASS/FAIL lines, and record path + mtime in state so it never repeats.
    """
    mtimes = state.setdefault(REPORT_STATE_KEY, {})
    worktrees_root = Path(os.path.expanduser(os.environ.get(
        "DEVWEFT_WATCHDOG_WORKTREES_ROOT", "~/Projects/DevWeft-wt")))
    # fixture mode: never touch real worktrees unless a temp root override is set
    if os.environ.get("DEVWEFT_WATCHDOG_FIXTURE") and \
            "DEVWEFT_WATCHDOG_WORKTREES_ROOT" not in os.environ:
        return
    if not worktrees_root.exists():
        return
    lease = load_lease()
    holder = lease.get("holder") if lease else None
    for wt_dir in sorted(worktrees_root.iterdir()):
        if not wt_dir.is_dir():
            continue
        report_path = wt_dir / "WORKER-REPORT.md"
        if not report_path.exists():
            continue
        try:
            mtime = report_path.stat().st_mtime
        except OSError:
            continue
        key = str(report_path)
        if key in mtimes and mtimes[key] == mtime:
            continue
        # New or changed: run the gate once.
        # The main checkout's gate, not the worktree's copy (older branches may lack it).
        repo = Path(__file__).resolve().parents[2]
        cmd = ["node", str(repo / "scripts" / "ops" / "worker-gate.ts"), "--worktree", str(wt_dir),
               "--base", "dev", "--no-browser"]
        status_lines: list[str] = []
        prefix = "FAIL"
        try:
            res = subprocess.run(cmd, cwd=str(repo), capture_output=True,
                                 text=True, timeout=REPORT_GATE_TIMEOUT_S)
            status_lines = [ln for ln in res.stdout.splitlines()
                            if ln.strip()][:15]
            prefix = "PASS" if res.returncode == 0 else "FAIL"
        except subprocess.TimeoutExpired:
            status_lines = ["FAIL gate: timed out after 15 min"]
        except OSError as exc:
            status_lines = [f"FAIL gate: could not run: {exc}"]
        body = ("[devweft-watchdog] WORKER-REPORT.md changed in %s: %s\n%s"
                % (wt_dir.name, prefix, "\n".join(status_lines)))
        if holder:
            try:
                am_deliver(holder, body)
            except AmError as exc:
                log("report-gate-notify-failed", worktree=wt_dir.name, error=str(exc))
        mtimes[key] = mtime

def check(dry_run: bool = False) -> dict:
    ensure_home()
    cfg = load_config()
    state = load_json(home() / "state.json", {})
    now = time.time()
    ingest_events(state, read_new_events(state))
    check_reports(state)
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
    # R-B03: refresh tracked deliveries before assessment so a message that
    # became `held` after its first observation is recorded (and surfaced by
    # assess()) this pass. Read-only; never sends.
    if not dry_run:
        _refresh_tracked_deliveries(state, now, fixture=fixture)
    # fixture runs never see (or signal) real processes
    procs = {int(k): v for k, v in load_json(Path(fixture) / "procs.json", {}).items()} if fixture else proc_table()
    me = os.getuid()
    stdio = classify_stdio(procs, me, uptime_ticks(), cfg)
    panes = {} if fixture else pane_pids()
    lease = load_lease()
    alive_fn = agent_alive_fn(procs, panes)
    _pw_send = cfg["mode"] == "active" and not dry_run and load_json(home() / "paused.json", None) is None
    provider_waits = provider_error_waits(snapshot.get("sessions") or [], tasks, state, now, send=_pw_send)
    result = assess(snapshot, tasks, state, cfg, now, mem_available_gib(), stdio,
                    tree_cpu=tree_cpu_fn(procs, panes), digest=am_screen_digest,
                    footer=lambda sid: extract_footer_model_label(am_read_screen(sid)),
                    agent_alive=alive_fn, lease=lease,
                    completion_evidence=load_completion_evidence(),
                    roadmap_evidence=load_roadmap_evidence())
    active = cfg["mode"] == "active" and not dry_run
    paused = load_json(home() / "paused.json", None)  # own file: the loop never overwrites it
    # -- worker auto-dispatch (R-B08): decide from the same fixtures check()
    # already loaded; execute once, after the lease plan settles the holder
    # (see the dispatch execution below). Dry-run prints the decision and
    # performs no action (no spawn/kill/revive/message/write).
    dispatch_doc = load_dispatch()
    dispatch_entries = dispatch_doc["entries"]
    dispatch_decision_result = dispatch_decision(
        snapshot, tasks, dispatch_entries, state, cfg, now, mem_available_gib(), _load1(),
        os.cpu_count() or 1, lease=lease, paused=bool(paused),
        dispatch_paused=bool(dispatch_doc["paused"]))
    state["dispatch"] = dispatch_decision_result
    dispatch_done: list[tuple] = []
    actions = list(provider_waits)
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
    # leaked shared services: a `serve --service` that outlived its launching
    # pane keeps the dead session's identity and spawns MCP children into other
    # worktrees (2026-12-15 R-J10 pane leak). Same evidence bar as stdio
    # orphans, plus no live sibling carrying the session; unattributed
    # services stay observe-only.
    if not fixture:
        for c in collect_service_orphans(procs, me, uptime_ticks(), cfg):
            p = c["proc"]
            if not active:
                if first_time(c):
                    log("service-orphan-observed", pid=p["pid"], session=c["session"],
                        age_s=c["age_s"], note="abandoned --service server; cleanup needs active mode")
                continue
            tree = [d for d in descendants(procs, p["pid"]) if d["uid"] == me]
            done = []
            for d in reversed(tree):
                d = {**d, "env": proc_env(d["pid"])}
                if d["env"].get("AGENT_MANAGER_SESSION_ID") == c["session"]:
                    done.append(("child", d["pid"], terminate(d, cfg["term_wait_s"])))
            done.append(("service-orphan", p["pid"], terminate(p, cfg["term_wait_s"])))
            actions += done
            log("service-orphan-cleanup", pid=p["pid"], session=c["session"],
                age_s=c["age_s"], results=done)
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

    # -- architect lease failover (ADR-040): classify the roster, plan, then perform --
    lease_actions: list[dict] = []
    classifications: dict[str, str] = {}
    lease_before = lease
    roster_view = _roster_view(snapshot.get("sessions", []), alive_fn)
    # Dispatch execution deferred until the lease plan settles the holder (the
    # holder id in worker prompts must be the current one). Decision already.
    if active and not paused:
        holder_tool = session_tool((lease or {}).get("holder"), roster_view,
                                   snapshot.get("sessions") or [])
        # Continuous model verification (R-N17 review): a mid-session switch
        # (compaction/failover) on a live dispatched worker fails closed.
        runtime_mismatches = verify_runtime_worker_models(
            dispatch_entries, snapshot.get("sessions") or [], state, lease, now,
            holder_tool=holder_tool)
        if runtime_mismatches:
            actions.extend(runtime_mismatches)
        dispatch_done = _apply_dispatch_decision(
            dispatch_decision_result, dispatch_entries, state, cfg, lease, now,
            holder_tool=holder_tool, sessions=snapshot.get("sessions") or [])
        if dispatch_done:
            actions.extend(dispatch_done)
    if lease is None:
        if "no-lease-file" not in [str(b) for b in result["blockers"]]:
            pass
        log("lease-blocker", blocker="no-lease-file")
    else:
        # Holder already acked after an ack-timeout freeze (activation never typed in):
        # restore active so plan_lease is not stuck forever on no-architect. The ack itself
        # is the epoch acknowledgement; a failed-activation record is cleared by the ack.
        if (not dry_run and lease.get("state") == "no-architect"
                and lease.get("reason") in ("ack-timeout", "activation-failed")
                and lease.get("acked_epoch") == lease.get("epoch")
                and lease.get("holder")):
            def _recover(current):
                current = dict(current)
                current["state"] = "active"
                current["reason"] = "ack"
                _lease_record(current, "ack-recover", reason="acked-after-ack-timeout")
                return current, "recovered"
            lease, _ = _mutate_lease(_recover)
            log("lease-ack-recover", epoch=lease.get("epoch"), holder=lease.get("holder"))
        roster_names = _roster_names(cfg)
        pane_texts: dict[str, str] = {}
        for sid, entry in roster_view.items():
            if entry.get("name") not in roster_names:
                continue
            pane = _pane_text(sid) if entry.get("status") in ("errored", "idle", "finished", "waiting") else ""
            pane_texts[sid] = pane
            classifications[sid] = classify(entry, pane, entry.get("alive"), cfg)
        lease = _reconcile_activation_delivery(lease, state, now, fixture=fixture)
        # A completed explicit probe is durable evidence even if the brief
        # working state was missed. Only suppress an unchanged, expired banner
        # with a newer acknowledgement and no later manager error event.
        lease = load_lease() or lease
        # Seed the roster cache so legacy per-session evidence migrates by name (D3).
        state["roster"] = {s: {"name": e.get("name"), "tool": e.get("tool")}
                           for s, e in roster_view.items()}
        # R-N21 startup scrub: quota-exempt members never carry a durable quota
        # deadline. Clearing here (every pass, idempotent) means a pre-exemption
        # Codex/Grok banner stops blocking recovery the moment this code runs.
        _scrubbed = _clear_stale_quota_exempt_evidence(state, cfg)
        if _scrubbed:
            log("quota-exempt-evidence-cleared",
                names=sorted(_quota_exempt_names(cfg)),
                targets=[n for n in _roster_names(cfg) if n in _quota_exempt_names(cfg)])
        evidence_by_name = _quota_evidence_by_name(state)
        # persist the lazy migration view so respawned sessions inherit anchors
        if evidence_by_name:
            state.setdefault("quota_evidence_by_name", {}).update(evidence_by_name)
        pane_texts_full: dict[str, str] = {}
        for name in roster_names:
            sid = _find_by_name(roster_view, name)
            if not sid:
                continue
            pr = _probe_entry(lease, name)
            ev = evidence_by_name.get(name) or state.get("quota_evidence", {}).get(sid, {})
            # pane for working/unknown sessions was not read above; read it for banner checks
            raw_pane = pane_texts.get(sid) or ""
            if not raw_pane and (roster_view.get(sid) or {}).get("status") in ("working", "errored", "idle", "finished", "waiting"):
                raw_pane = _pane_text(sid)
                pane_texts[sid] = raw_pane
            banner = _quota_banner(raw_pane)
            sig = hashlib.sha256(banner.encode()).hexdigest() if banner else None
            reset = ev.get("reset_ts")
            last_fail = (state.get("sessions", {}).get(sid) or {}).get("last_fail", 0) or 0
            # Correlated recovery verification (D5): probe-this-epoch ack (session+nonce+epoch
            # via _probe_acked) at/after reset, unchanged banner hash, no later last_fail.
            # Bare working never verifies. Pre-reset acks record a structured refusal.
            # R-N21: exempt members carry no quota episode at all; reset was scrubbed
            # above, so none of the deadline machinery below ever engages for them.
            ack_t = parse_ts(pr.get("ack_t")) if _probe_acked(lease, name) and pr.get("session_id") == sid else None
            if ack_t is None:
                ack_t = _holder_epoch_ack_t(lease, name, sid)
            if ack_t is not None and isinstance(reset, (float, int)):
                if ack_t < reset:
                    _record_quota_refusal(state, name, sid, "probe-ack-before-reset", now,
                                          detail=f"ack {iso_ts(ack_t)} < reset {reset}")
                # R-B01: a scrolled-away banner (sig None) is recovery evidence, not its
                # absence; only a NEW banner (different signature) withholds verification.
                elif (sig is None or sig == ev.get("banner_hash")) and last_fail <= ack_t:
                    ev["verified_ts"] = ack_t
            # also honour probe-correlated working recorded via _record_probe_ack in a later epoch
            verified = ev.get("verified_ts", 0) or 0
            if last_fail > verified and verified:
                ev.pop("verified_ts", None)
                verified = 0
            # verified-banner reconciliation (existing): idle/finished + expired banner
            if (classifications.get(sid) == "quota"
                    and (roster_view.get(sid) or {}).get("status") in ("idle", "finished", "working")
                    and isinstance(reset, (float, int)) and reset <= verified
                    and sig and sig == ev.get("banner_hash") and last_fail <= verified):
                classifications[sid] = "available"
            # D1 overlay: uncleared confirmed episode dominates `working` (and any status).
            # R-B02 sustained-working backstop: a member observed `working` with its
            # reset passed, no new banner, and no later failure for at least
            # handback_stable_s has durable recovery evidence even if no probe was
            # ever delivered/acked. The working run is tracked durably in
            # state["working_runs"] because this overlay rewrites the class
            # history every pass, so class history alone can never show the run.
            # A NEW banner signature withholds verification (R-B01 safety b).
            elif isinstance(reset, (float, int)) and reset <= now and not (isinstance(ev.get("verified_ts"), (int, float))
                                                          and ev["verified_ts"] >= reset):
                _wruns = state.setdefault("working_runs", {})
                _is_working = (roster_view.get(sid) or {}).get("status") == "working"
                _no_new_banner = sig is None or sig == ev.get("banner_hash")
                if _is_working and _no_new_banner and last_fail <= (reset or 0):
                    if name not in _wruns:
                        _wruns[name] = now
                    _stable = int(cfg.get("handback_stable_s", DEFAULTS["handback_stable_s"]))
                    _run_start = _wruns.get(name)
                    # Evidence window is the post-reset portion of the working run:
                    # busy-before-reset proves nothing (the limit may still stand).
                    _eff_start = max(_run_start, reset) if isinstance(_run_start, (int, float)) else None
                    if _eff_start is not None and now - _eff_start >= _stable:
                        ev["verified_ts"] = _eff_start
                        verified = _eff_start
                        if classifications.get(sid) in ("available", "unknown"):
                            classifications[sid] = "available"
                        log("working-recovery", target_name=name, session_id=sid,
                            verified_ts=iso_ts(_eff_start), run_start=iso_ts(_run_start))
                    elif classifications.get(sid) in ("available", "unknown"):
                        classifications[sid] = "quota"
                else:
                    _wruns.pop(name, None)
                    if classifications.get(sid) in ("available", "unknown"):
                        classifications[sid] = "quota"
            elif isinstance(reset, (float, int)) and not (isinstance(ev.get("verified_ts"), (int, float))
                                                          and ev["verified_ts"] >= reset):
                if classifications.get(sid) in ("available", "unknown"):
                    _since = _since_of(state.get("lease_class_history") or {}, name)
                    _stable = int(cfg.get("handback_stable_s", DEFAULTS["handback_stable_s"]))
                    _sustained_recovered = (_since is not None and now - _since >= _stable
                                            and (roster_view.get(sid) or {}).get("status") == "working")
                    if not _sustained_recovered:
                        classifications[sid] = "quota"
            # keep the shared by-name record authoritative for the legacy mirror below
            evidence_by_name[name] = ev
            state.setdefault("quota_evidence_by_name", {})[name] = ev
            legacy = state.setdefault("quota_evidence", {}).setdefault(sid, {})
            for _k in ("last_ts", "reset_ts", "banner_hash", "first_ts", "verified_ts"):
                if _k in ev:
                    legacy[_k] = ev[_k]
                else:
                    legacy.pop(_k, None)
        hist_classes = _record_classifications(state, roster_view, classifications, now, pane_texts, cfg)
        evidence_by_name = _quota_evidence_by_name(state)
        if not dry_run:
            # correlate a working observation on a freshly probed quota member with its probe
            for _name in _roster_names(cfg):
                _sid = _find_by_name(roster_view, _name)
                if _sid is None or (roster_view.get(_sid) or {}).get("status") != "working":
                    continue
                if _probe_entry(lease, _name) and not _probe_entry(lease, _name).get("nonce") and not _probe_acked(lease, _name):
                    lease = _record_probe_ack(lease, _name) or lease
        review_claims = _review_claims(tasks)
        git_state = _git_state_for_integration(cfg)
        planned = plan_lease(lease, roster_view, classifications, hist_classes, bool(paused), now,
                             git_state, review_claims, cfg, quota_resets=_quota_resets_filtered(state, cfg),
                             quota_resets_by_name=_quota_resets_by_name_filtered(state, cfg),
                             evidence_by_name=evidence_by_name)
        # structured refusal records for planner probe gates (D9)
        for _a in planned:
            if _a.get("kind") == "probe-gated":
                _record_quota_refusal(state, _a.get("to_name"), _a.get("to_id"),
                                      "probe-gated", now, detail=str(_a.get("reason") or ""))
        lease_actions = planned
        if not dry_run:
            lease = _apply_lease_plan(planned, lease, state, roster_view, cfg, dry_run, actions)
        else:
            # dry-run: report what would happen without writing the lease or sending messages
            lease = lease_before

    if not dry_run:
        # Reconcile the previous continuation wake-up against actual message-status
        # before planning: delivered/answered ack it, dropped makes it retryable.
        _reconcile_continuations(state, result, cfg, now, fixture=fixture)
    lines, escalations = plan_notifications(result, state, cfg, now=now)
    # R-B03 (D3): never post a notification to the very session whose pane holds
    # the delivery - it could only queue behind the same dialog. Record the
    # refusal and leave the finding un-notified for a later unblocked pass.
    _held_blocked_target = None
    for _hd in (result.get("held_deliveries") or []):
        if _hd.get("session") and _hd.get("session") == result.get("architect"):
            _held_blocked_target = (_hd.get("session"), _hd.get("message_id"),
                                    _hd.get("key"))
            break
    has_continuation = any(l.startswith("Continuation:") for l in lines)
    holder_acked = lease is not None and lease.get("acked_epoch") == lease.get("epoch")
    for b in result["blockers"]:
        if b not in state.get("blockers", []):
            log("blocker", blocker=b)
    for f in escalations:
        log("escalation", finding=f)
    sent = None
    if lines:
        target = result["architect"]
        target_class = classifications.get(target) if target else None
        exhausted = target_class in EXHAUSTED_CLASSES
        if (paused or dry_run or not target or result["blockers"] or not holder_acked
                or target != (lease or {}).get("holder") or exhausted
                or _held_blocked_target is not None):
            reason = "paused" if paused else "dry-run" if dry_run else \
                "held-delivery" if _held_blocked_target is not None else \
                "notify-suppressed" if exhausted else \
                "architect-unavailable" if not target or result["blockers"] else "holder-unacked"
            log("notify-suppressed", reason=reason, target=target,
                classification=target_class, target_name=(lease or {}).get("holder_name"),
                held_session=(_held_blocked_target[0] if _held_blocked_target else None),
                held_message_id=(_held_blocked_target[1] if _held_blocked_target else None),
                held_key=(_held_blocked_target[2] if _held_blocked_target else None),
                lines=lines)
            if _held_blocked_target is not None:
                for _f in result["findings"]:
                    if _f.get("kind") == "held-delivery":
                        state.get("notified", {}).pop(_f["key"], None)
            if exhausted and target:
                _tname = ((roster_view.get(target) or {}).get("name")
                          or (lease or {}).get("holder_name"))
                rec = (state.get("quota_evidence_by_name") or {}).get(_tname) or {}
                _record_quota_refusal(state, _tname, target, "notify-suppressed", now,
                                      detail=f"classification={target_class} reset_ts={rec.get('reset_ts')}")
            if has_continuation:
                state.pop("continuation", None)  # never sent: plan afresh next pass
        else:
            body = ("[devweft-watchdog] needs the architect:\n- " + "\n- ".join(lines) +
                    "\nPolicy: docs/operations/WORKER-PROCEDURE.md (Recovery). The watchdog will not repeat these.")
            try:
                tool = session_tool(target, roster_view, snapshot.get("sessions") or [])
                if needs_direct_type(tool):
                    sent = am_deliver(target, body[:7000], tool=tool)
                    mid, dstate = None, "delivered"
                else:
                    try:
                        mid = am_message_id(target, body[:7000], tool=tool)
                    except AmError:
                        sent = am_deliver(target, body[:7000], tool=tool)
                        raise
                    sent = "send"
                    dstate = _message_delivery_state(mid, fixture=fixture) if mid is not None else "unknown"
                log("notified", target=target, lines=lines, result=sent,
                    via="type" if needs_direct_type(tool) else "send")
                if has_continuation and not dry_run:
                    _record_continuation_send(state, mid, dstate, now)
            except AmError as exc:
                for f in result["findings"]:  # retry on the next pass
                    state.get("notified", {}).pop(f["key"], None)
                if has_continuation:
                    state.pop("continuation", None)
                log("notify-failed", target=target, error=str(exc))
    for f in result["findings"]:
        if f["key"] not in state.get("open_findings", []):
            log("finding", kind=f["kind"], key=f["key"], text=f["text"])

    if state.get("memory_level") != result["memory"]["level"]:
        log("memory-level", **result["memory"])
    # the roster cache lets `lease git-guard` resolve names without calling the manager
    state["roster"] = {
        sid: {"name": e.get("name"), "tool": e.get("tool")}
        for sid, e in roster_view.items()
    }
    state.update({"memory_level": result["memory"]["level"], "last_check": now, "last_error": None,
                  "architect": result["architect"], "architect_status": result["architect_status"],
                  "blockers": result["blockers"], "queue": result["queue"],
                  "held_deliveries": result.get("held_deliveries") or [],
                  "open_findings": [f["key"] for f in result["findings"]], "resource": result["memory"],
                  "lease": ({"epoch": (lease or {}).get("epoch"), "holder": (lease or {}).get("holder"),
                             "holder_name": (lease or {}).get("holder_name"), "state": (lease or {}).get("state")}
                            if lease else None),
                  "lease_actions": lease_actions, "architect_classifications": classifications,
                  "dispatch": dispatch_decision_result})
    if not dry_run:
        save_dispatch(dispatch_doc)
        save_json(home() / "state.json", state)
    return {k: v for k, v in result.items() if k not in ("archived_running", "abandoned", "unattributed", "cleanup_candidates")} | {
        "actions": actions, "notify_lines": lines, "sent": sent, "paused": bool(paused),
        "lease_actions": lease_actions,
        "dispatch": dispatch_decision_result,
        "cleanup_candidates": [c["session"] for c in result["cleanup_candidates"]],
        "archived_running": [s["id"] for s in result["archived_running"]],
        "abandoned": [c["proc"]["pid"] for c in result["abandoned"]],
        "unattributed": [c["proc"]["pid"] for c in result["unattributed"]]}


# ----------------------------------------------------------------------------- lease CLI (ADR-040)

def _current_session(args) -> str | None:
    sid = getattr(args, "session", None) or os.environ.get("AGENT_MANAGER_SESSION_ID")
    return sid or None


def _require_holder(lease: dict | None, sid: str | None) -> str | None:
    """Error text when sid is not the lease holder, else None."""
    if lease is None:
        return "no lease file: run `lease init --session <id>` first"
    if not sid or lease.get("holder") != sid:
        return (f"refused: the DevWeft architect is {lease.get('holder_name')} ({lease.get('holder')}) "
                f"at epoch {lease.get('epoch')}; you are not the holder")


def _require_acknowledged(lease: dict | None, sid: str | None) -> str | None:
    """Ack fence for authoritative CLI operations: the holder must have acknowledged the
    CURRENT epoch (`lease ack` succeeded at least once for it) before hold/handover/
    handback-ready may mutate the lease. `lease check` stays read-only and usable
    pre-ack - it is how a holder confirms itself; `lease ack` itself is exempt (it is
    the fence-raising operation). Returns an error string to refuse with, else None.
    Assumes _require_holder already passed (holder identity established)."""
    if lease is None:
        return "no lease file: run `lease init --session <id>` first"
    if lease.get("acked_epoch", lease.get("epoch")) != lease.get("epoch"):
        return (f"refused: epoch {lease.get('epoch')} is not yet acknowledged "
                f"(acked_epoch {lease.get('acked_epoch')}); run `lease ack` first")
    return None


def _git_common_dir(repo: str) -> Path:
    out = subprocess.run(["git", "-C", repo, "rev-parse", "--git-common-dir"],
                         capture_output=True, text=True, timeout=15)
    if out.returncode != 0:
        raise AmError(f"git rev-parse --git-common-dir in {repo}: {out.stderr.strip()[:200]}")
    p = Path(out.stdout.strip())
    if not p.is_absolute():
        p = Path(repo) / p
    return Path(os.path.realpath(p))


def _hook_body(script: str, chained: str | None) -> str:
    lines = ["#!/bin/sh", "# devweft-watchdog lease guard (ADR-040)"]
    if chained:
        lines.append(f'"{chained}" "$@" || exit $?')
    lines.append(f'exec python3 "{script}" lease git-guard')
    return "\n".join(lines) + "\n"


def _install_one_hook(hooks_dir: Path, name: str, script: str) -> str:
    path = hooks_dir / name
    existing = path.read_text() if path.exists() else ""
    if "lease git-guard" in existing and script in existing:
        return "already-installed"
    if existing.strip():
        hooks_dir.mkdir(parents=True, exist_ok=True)
        chained = path.with_name(name + ".devweft-prev")
        if not chained.exists():
            chained.write_text(existing)
            os.chmod(chained, 0o755)
        path.write_text(_hook_body(script, str(chained)))
        os.chmod(path, 0o755)
        return "chained"
    hooks_dir.mkdir(parents=True, exist_ok=True)
    path.write_text(_hook_body(script, None))
    os.chmod(path, 0o755)
    return "installed"


def _parse_hook_body(body: str) -> tuple[str | None, list[str]]:
    """Return (previous_hook_path_or_None, other_lines) for a guard hook body."""
    chained = None
    others = []
    for line in body.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#!") or stripped.startswith("# devweft-watchdog"):
            continue
        m = re.match(r'"([^"]+)"\s+"\$@"', stripped)
        if m:
            chained = m.group(1)
            continue
        if "lease git-guard" in stripped:
            continue
        others.append(line)
    return chained, others


def _uninstall_one_hook(hooks_dir: Path, name: str) -> str:
    path = hooks_dir / name
    if not path.exists():
        return "absent"
    body = path.read_text()
    if "lease git-guard" not in body:
        return "untouched"
    chained, others = _parse_hook_body(body)
    prev = path.with_name(name + ".devweft-prev")
    if chained and Path(chained).exists():
        os.replace(chained, path)
        os.chmod(path, 0o755)
        return "restored"
    if prev.exists():
        os.replace(prev, path)
        os.chmod(path, 0o755)
        return "restored"
    if others:
        # unexpected extra lines: keep the file, drop only our guard line
        kept = [ln for ln in body.splitlines() if "lease git-guard" not in ln]
        path.write_text("\n".join(kept) + "\n")
        os.chmod(path, 0o755)
        return "guard-removed"
    path.unlink()
    return "removed"


def _resolve_session_name(sid: str, roster_cache: dict, cfg: dict) -> str | None:
    entry = (roster_cache or {}).get(sid) or {}
    if entry.get("name"):
        return entry["name"]
    # fall back to the manager (read-only)
    for s in _load_am_sessions():
        if s.get("id") == sid:
            return s.get("name")
    return None


def _load_am_sessions() -> list[dict]:
    """Read-only Agent Manager sessions (prefer snapshot; fixture-safe)."""
    try:
        snap = am_json("snapshot")
        if isinstance(snap, dict):
            sessions = snap.get("sessions") or []
            return sessions if isinstance(sessions, list) else []
    except (AmError, ValueError, KeyError, TypeError):
        pass
    try:
        sessions = am_json("sessions")
        return sessions if isinstance(sessions, list) else []
    except (AmError, ValueError, KeyError, TypeError):
        return []


def _architect_roster_view() -> dict:
    """Merge state.json roster cache with live AM sessions for handover resolution."""
    view: dict = {}
    cache = (load_json(home() / "state.json", {}) or {}).get("roster") or {}
    for sid, entry in cache.items():
        if not isinstance(entry, dict) or not entry.get("name"):
            continue
        view[sid] = {"id": sid, "name": entry["name"], "tool": entry.get("tool"),
                     "running": True, "archived": False, "alive": True, "status": entry.get("status") or "idle"}
    for s in _load_am_sessions():
        sid = s.get("id")
        if not sid:
            continue
        merged = {**view.get(sid, {}), **s}
        if "alive" not in merged:
            merged["alive"] = True if merged.get("running") else merged.get("alive", True)
        view[sid] = merged
    return view


def _resolve_architect_session(name: str, cfg: dict) -> tuple[str | None, dict | None, str | None]:
    """Return (session_id, entry, error). error set => refuse without writing the lease."""
    primary, backups = _lease_names(cfg)
    roster = [primary] + list(backups)
    if name not in roster:
        return None, None, f"lease handover: {name!r} is not a roster architect {roster}"
    view = _architect_roster_view()
    matches = [(sid, s) for sid, s in view.items()
               if s.get("name") == name and not s.get("archived")]
    live = [sid for sid, s in matches
            if s.get("running") and s.get("alive") is not False]
    if len(live) > 1:
        return None, None, (f"lease handover: duplicate live sessions named {name}: "
                            f"{', '.join(live)}")
    if len(live) == 1:
        return live[0], view[live[0]], None
    if len(matches) == 1:
        return matches[0][0], matches[0][1], None
    if len(matches) > 1:
        return None, None, f"lease handover: ambiguous sessions named {name}"
    return None, None, f"lease handover: no Agent Manager session named {name}"


def _holder_open_review_claims(holder_id: str) -> list[dict]:
    try:
        tasks = am_json("task", "list")
    except (AmError, ValueError, KeyError, TypeError):
        return []
    if isinstance(tasks, dict):
        tasks = tasks.get("tasks") or tasks.get("items") or []
    if not isinstance(tasks, list):
        return []
    return [t for t in tasks
            if str(t.get("title") or "").startswith("REVIEW")
            and t.get("state") == "in_progress"
            and t.get("owner") == holder_id]


def cmd_lease(args) -> int:
    cfg = load_config()
    sub = args.lease_cmd
    script = os.path.realpath(__file__)

    if sub == "init":
        sid = args.session or os.environ.get("AGENT_MANAGER_SESSION_ID")
        if not sid:
            print("lease init: --session ID (or AGENT_MANAGER_SESSION_ID) is required", file=sys.stderr)
            return 2

        name = _resolve_session_name(sid, load_json(home() / "state.json", {}).get("roster") or {}, cfg)
        if name not in _roster_names(cfg):
            print(f"lease init: session {sid} ({name}) is not a roster architect {_roster_names(cfg)}", file=sys.stderr)
            return 2
        role = "primary" if name == _lease_names(cfg)[0] else "backup"

        def _init(lease):
            if lease is None:
                return _lease_fresh(sid, name, role), f"lease initialised: holder {name} ({sid}, {role}, epoch 1)"
            if lease.get("holder") == sid:
                return lease, f"lease already held by {sid} (epoch {lease.get('epoch')})"
            return None, (f"refused: a lease file already exists (holder {lease.get('holder_name')}, "
                          f"epoch {lease.get('epoch')}); only the holder may re-initialise")

        new_lease, message = _mutate_lease(_init)
        if new_lease is None:
            print(message, file=sys.stderr)
            return 3
        print(message)
        log("lease-init", holder=sid, epoch=new_lease.get("epoch"))
        return 0

    if sub == "show":
        lease = load_lease()
        if lease is None:
            print("no lease file", file=sys.stderr)
            return 1
        print(json.dumps(lease, indent=1, default=str))
        return 0

    if sub == "check":
        sid = _current_session(args)
        lease = load_lease()
        if lease is None:
            print("lease check: no lease file exists", file=sys.stderr)
            return 3
        if sid and lease.get("holder") == sid:
            print(lease.get("epoch"))
            _ist = _instructions_state(lease)
            if _ist["state"] == "matched":
                print("instructions: matched")
            elif _ist["state"] == "mismatch":
                _ch = ", ".join(_ist["changed"]) or ", ".join(INSTRUCTION_FILES)
                print(f"instructions: mismatch (changed: {_ch})")
            else:
                print("instructions: not acknowledged")
            return 0
        print(f"lease check: you are not the DevWeft architect; the holder is "
              f"{lease.get('holder_name')} ({lease.get('holder')}) at epoch {lease.get('epoch')}",
              file=sys.stderr)
        return 3

    if sub == "probe-ack":
        sid = os.environ.get("AGENT_MANAGER_SESSION_ID")
        def _accept(current):
            if not current or not sid:
                return None, "probe acknowledgement requires a managed session"
            for name in _roster_names(cfg):
                pr = _probe_entry(current, name)
                if pr.get("session_id") == sid and pr.get("nonce") == args.nonce:
                    probes = dict(current.get("probe") or {})
                    if pr.get("ack_t") is None:
                        probes[name] = {**pr, "ack_t": datetime.fromtimestamp(time.time(), timezone.utc).isoformat(), "ack_epoch": current["epoch"]}
                    return {**current, "probe": probes}, "availability probe acknowledged"
            return None, "no matching current probe"
        updated, message = _mutate_lease(_accept)
        print(message)
        if updated is not None:
            log("lease-probe-ack", session=sid, epoch=updated["epoch"])
        return 0 if updated is not None else 3

    if sub == "ack":
        sid = _current_session(args)
        lease = load_lease()
        err = _require_holder(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3

        _instr_arg = getattr(args, "instructions", None)

        def _ack(current):
            current = dict(current)
            current["acked_epoch"] = current.get("epoch")
            current["activation_failed"] = {}
            # Activation never reaching the pane (AM rest-detect miss) can expire into
            # no-architect; a late holder ack recovers leadership without reset-freeze.
            if current.get("state") == "no-architect" and current.get("reason") in ("ack-timeout", "activation-failed"):
                current["state"] = "active"
                current["reason"] = "ack"
            _kw = {}
            if _instr_arg:
                current["acked_instructions"] = _instr_arg
                # Record per-file hashes when the acked digest matches the tree
                # now, so a later mismatch can name exactly the changed files.
                # Legacy/foreign digests keep only the aggregate (R-B04).
                try:
                    _cur, _per = instruction_digest()
                except OSError:
                    _cur, _per = None, []
                if _cur == _instr_arg:
                    current["acked_instructions_files"] = {rel: hx for rel, hx in _per}
                else:
                    current.pop("acked_instructions_files", None)
                _kw["acked_instructions"] = _instr_arg
            _lease_record(current, "ack", **_kw)
            return current, f"acked epoch {current.get('epoch')}"

        _, message = _mutate_lease(_ack)
        print(message)
        if _instr_arg:
            log("lease-ack", session=sid, epoch=lease.get("epoch"),
                acked_instructions=_instr_arg)
        else:
            log("lease-ack", session=sid, epoch=lease.get("epoch"))
        return 0

    if sub in ("hold", "release-hold"):
        sid = _current_session(args)
        lease = load_lease()
        err = _require_holder(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        err = _require_acknowledged(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        if sub == "hold":
            until = args.until
            if parse_ts(until) is None:
                print(f"lease hold: --until must be an ISO timestamp, got {until!r}", file=sys.stderr)
                return 2

            def _hold(current):
                current = dict(current)
                current["hold_until"] = until
                current["reason"] = args.reason
                # Cancel in-flight voluntary handback so owner holds take effect
                # immediately (ops-watchdog-past-reset-quota-hold).
                if current.get("state") == "handback-pending":
                    current["state"] = "active"
                current["handback_ready"] = False
                current["handback_ready_meta"] = None
                current["handback_target"] = None
                current["handback_target_id"] = None
                current["handback_requested"] = False
                _lease_record(current, "hold", reason=args.reason, hold_until=until,
                              cancelled_handback=True)
                return current, f"hold until {until} ({args.reason})"

            _, message = _mutate_lease(_hold)
            print(message)
            log("lease-hold", session=sid, until=until, reason=args.reason)
            return 0

        def _release(current):
            current = dict(current)
            current["hold_until"] = None
            _lease_record(current, "release-hold")
            return current, "hold released"

        _, message = _mutate_lease(_release)
        print(message)
        log("lease-release-hold", session=sid)
        return 0

    if sub == "handover":
        sid = _current_session(args)
        lease = load_lease()
        err = _require_holder(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        err = _require_acknowledged(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        target_name = args.to
        primary, backups = _lease_names(cfg)
        role = "primary" if target_name == primary else "backup"
        if lease.get("holder_name") == target_name and lease.get("holder") == sid:
            print(f"lease handover: already held by {target_name} ({sid})", file=sys.stderr)
            return 2

        target_id, target_entry, resolve_err = _resolve_architect_session(target_name, cfg)
        if resolve_err:
            print(resolve_err, file=sys.stderr)
            return 2
        if target_id == sid:
            print(f"lease handover: already held by {target_name} ({sid})", file=sys.stderr)
            return 2

        git = _git_state_for_integration(cfg)
        if git.get("merge_in_progress"):
            print("lease handover: refused — merge in progress in the integration worktree",
                  file=sys.stderr)
            return 3
        if not git.get("clean", True):
            print("lease handover: refused — integration worktree is dirty; commit or stash first",
                  file=sys.stderr)
            return 3
        open_reviews = _holder_open_review_claims(sid)
        if open_reviews:
            ids = ", ".join(t.get("id", "?") for t in open_reviews)
            print(f"lease handover: refused — finish or release REVIEW claims first ({ids})",
                  file=sys.stderr)
            return 3

        old_holder = lease.get("holder")
        old_name = lease.get("holder_name")

        def _handover(current):
            # Re-check holder under the lock; do not write a null holder.
            if not current or current.get("holder") != sid:
                return None, (f"refused: lease holder changed under lock "
                              f"(expected {sid}, got {(current or {}).get('holder')})")
            current = dict(current)
            new_epoch = int(current.get("epoch", 1)) + 1
            current["epoch"] = new_epoch
            current["holder"] = target_id
            current["holder_name"] = target_name
            current["role"] = role
            current["state"] = "active"
            current["since"] = iso_ts(time.time())
            current["reason"] = "handover"
            current["acked_epoch"] = new_epoch - 1
            current["handback_ready"] = False
            current["handback_ready_meta"] = None
            current["activation_failed"] = {}
            _lease_record(current, "handover",
                          **{"from": old_holder, "from_name": old_name,
                             "to": target_id, "to_name": target_name, "class": "handover",
                             "reason": "handover"})
            return current, (f"handover complete: {target_name} ({target_id}) is the architect at "
                             f"epoch {new_epoch} (acked_epoch {current['acked_epoch']})")

        new_lease, message = _mutate_lease(_handover)
        if new_lease is None:
            print(message, file=sys.stderr)
            return 3
        print(message)
        new_epoch = new_lease.get("epoch")
        log("lease-handover", **{"from": old_holder, "to": target_id, "to_name": target_name,
                                 "epoch": new_epoch})
        # Activation / standby (same delivery rules as automatic failover). Message
        # failure is logged; the lease write is not rolled back.
        state = load_json(home() / "state.json", {}) or {}
        done: list = []
        to_tool = (target_entry or {}).get("tool") or session_tool(target_id) \
            or (cfg.get("backup_tools") or {}).get(target_name)
        from_tool = session_tool(old_holder)
        _send_lease_message(state, f"{new_epoch}:activate:{target_name}", target_id,
                            activation_text(new_epoch, old_name or "previous-holder",
                                            "handover", "handover"), done, False, tool=to_tool)
        _send_lease_message(state, f"{new_epoch}:standby:{old_name}", old_holder,
                            standby_text(new_epoch, target_name, "handover"), done, False,
                            tool=from_tool)
        save_json(home() / "state.json", state)
        return 0

    if sub == "handback-ready":
        sid = _current_session(args)
        lease = load_lease()
        err = _require_holder(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        err = _require_acknowledged(lease, sid)
        if err:
            print(err, file=sys.stderr)
            return 3
        if lease.get("role") != "backup" or lease.get("state") != "handback-pending":
            print("lease handback-ready: only a backup holder in handback-pending may signal ready",
                  file=sys.stderr)
            return 3

        def _ready(current):
            current = dict(current)
            current["handback_ready"] = True
            current["handback_requested"] = True
            # explicit checkpoint acknowledgement bound to source epoch and exact target session
            current["handback_ready_meta"] = {
                "epoch": current.get("epoch"),
                "to_name": lease.get("handback_target") or _lease_names(cfg)[0],
                "to_id": lease.get("handback_target_id"),
                "from_name": current.get("holder_name"),
                "t": iso_ts(time.time()),
            }
            _lease_record(current, "handback-ready",
                          to_name=current["handback_ready_meta"]["to_name"],
                          from_name=current["handback_ready_meta"]["from_name"])
            return current, "handback ready signalled"

        _, message = _mutate_lease(_ready)
        print(message)
        log("lease-handback-ready", session=sid, epoch=lease.get("epoch"))
        return 0

    if sub == "reset-freeze":
        sid = _current_session(args)
        lease = load_lease()
        if lease is None:
            print("lease reset-freeze: no lease file", file=sys.stderr)
            return 1
        if sid and lease.get("holder") != sid:
            print(f"refused: only the holder ({lease.get('holder_name')}) or the owner's shell "
                  f"(no AGENT_MANAGER_SESSION_ID) may reset a freeze", file=sys.stderr)
            return 3

        def _reset(current):
            current = dict(current)
            current["state"] = "active"
            _lease_record(current, "reset-freeze")
            return current, "freeze reset; state active"

        _, message = _mutate_lease(_reset)
        print(message)
        log("lease-reset-freeze", session=sid)
        return 0

    if sub == "git-guard":
        sid = os.environ.get("AGENT_MANAGER_SESSION_ID")
        if not sid:
            return 0  # the owner's own shell
        state = load_json(home() / "state.json", {})
        name = _resolve_session_name(sid, state.get("roster") or {}, cfg)
        if name is None or name not in _roster_names(cfg):
            return 0  # a worker (or unknown session): unaffected
        lease = load_lease()
        if lease is None:
            return 0  # no lease file yet: nothing to fence against
        if lease.get("holder") == sid:
            return 0
        print(f"devweft-watchdog: refused: roster architect '{name}' ({sid}) is not the lease holder; "
              f"the holder is {lease.get('holder_name')} ({lease.get('holder')}) at epoch {lease.get('epoch')}. "
              f"Run `python3 {script} lease check` to confirm.", file=sys.stderr)
        return 1

    if sub in ("install-git-hooks", "uninstall-git-hooks"):
        repo = os.path.realpath(os.path.expanduser(args.repo)) if getattr(args, "repo", None) else os.getcwd()
        try:
            common = _git_common_dir(repo)
        except AmError as exc:
            print(f"lease {sub}: {exc}", file=sys.stderr)
            return 2
        hooks_dir = common / "hooks"
        results = {}
        for name in ("pre-commit", "pre-merge-commit", "pre-push"):
            if sub.startswith("install"):
                results[name] = _install_one_hook(hooks_dir, name, script)
            else:
                results[name] = _uninstall_one_hook(hooks_dir, name)
        print(json.dumps({"repo": repo, "hooks_dir": str(hooks_dir), "results": results}, indent=1))
        log(f"lease-{sub}", repo=repo, results=results)
        return 0

    print(f"lease {sub}: unknown subcommand", file=sys.stderr)
    return 2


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
        _flock(lock.fileno(), blocking=False)
    except BlockingIOError:
        print("devweft-watchdog: already running", file=sys.stderr)
        return 3
    (h / "watchdog.pid").write_text(str(os.getpid()))
    signal.signal(signal.SIGTERM, _on_term)
    signal.signal(signal.SIGINT, _on_term)
    cfg = load_config()
    log("start", pid=os.getpid(), mode=cfg["mode"], interval_s=cfg["interval_s"],
        source_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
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
        _funlock(lock.fileno())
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


def cmd_instructions(args) -> int:
    """Read-only instruction-revision digest (R-B04, MM-02): prints the aggregate
    sha256 and one `<sha256>  <relative path>` line per listed file. Writes
    nothing (no lease, state, or Agent Manager record)."""
    sub = getattr(args, "instructions_cmd", None)
    if sub != "digest":
        print("instructions: expected subcommand `digest`", file=sys.stderr)
        return 2
    root = _instructions_root()
    try:
        digest, per_file = instruction_digest(root)
    except OSError as exc:
        print(f"instructions digest: cannot read instruction files under {root}: {exc}",
              file=sys.stderr)
        return 2
    print(f"digest: {digest}")
    for rel, hx in per_file:
        print(f"{hx}  {rel}")
    return 0


def cmd_status(_args) -> int:
    state = load_json(home() / "state.json", {})
    cfg = load_config()
    avail = mem_available_gib()
    level = memory_level(avail, cfg)
    last = state.get("last_check")
    lease = load_lease()
    # per-roster-name quota view (D9): classification, deadline, hash prefix,
    # probe budget/state, verification, last structured refusal.
    _budget = int(cfg.get("max_probes", DEFAULTS.get("max_probes", 12)))
    _class_by_sid = state.get("architect_classifications") or {}
    _arch_quota: dict = {}
    for _name in _roster_names(cfg):
        _rec = _quota_evidence_for_name(state, _name) or {}
        _sid = _rec.get("session_id")
        if not _sid and lease and (lease.get("holder_name") == _name):
            _sid = lease.get("holder")
        _pr = _probe_entry(lease, _name) if lease else {}
        _arch_quota[_name] = {
            "quota_exempt": _name in _quota_exempt_names(cfg),
            "classification": _class_by_sid.get(_sid) if _sid else None,
            "session_id": _sid,
            "reset_ts": _rec.get("reset_ts"),
            "banner_hash_prefix": (str(_rec.get("banner_hash"))[:12] if _rec.get("banner_hash") else None),
            "first_ts": _rec.get("first_ts"),
            "last_ts": _rec.get("last_ts"),
            "probe": {"n": (_pr.get("n") if isinstance(_pr, dict) else None),
                      "budget": _budget,
                      "last_t": (_pr.get("t") if isinstance(_pr, dict) else None),
                      "acked": bool(_probe_acked(lease, _name)) if lease else False},
            "verified_ts": _rec.get("verified_ts"),
            "last_refusal": _rec.get("last_refusal"),
        }
    print(json.dumps({"running_pid": running_pid(), "mode": cfg["mode"], "paused": load_json(home() / "paused.json", None),
                      "last_check": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(last)) if last else None,
                      "last_error": state.get("last_error"), "architect": state.get("architect"),
                      "lease_actions": state.get("lease_actions"),
                      "architect_quota": _arch_quota,
                      "quota_evidence": state.get("quota_evidence"),
                      "architect_classifications": state.get("architect_classifications"),
                      "architect_status": state.get("architect_status"), "blockers": state.get("blockers"),
                      "held_deliveries": state.get("held_deliveries") or [],
                      "queue": state.get("queue"), "open_findings": state.get("open_findings"),
                      "dispatch": _dispatch_status_view(cfg),
                      "lease": ({"epoch": lease.get("epoch"), "holder": lease.get("holder"),
                                 "holder_name": lease.get("holder_name"), "role": lease.get("role"),
                                 "state": lease.get("state"), "acked_epoch": lease.get("acked_epoch"),
                                 "acked_instructions": lease.get("acked_instructions"),
                                 "instructions": _instructions_state(lease)["state"],
                                 "instructions_changed": _instructions_state(lease)["changed"]} if lease else None),
                      "memory": {"available_gib": round(avail, 2), "level": level, "launch_policy": LAUNCH_POLICY[level]},
                      "home": str(home())}, indent=1))
    return 0


def _dispatch_status_view(cfg: dict) -> dict:
    """`status` dispatch block (R-B08): entries, last decision, worker count."""
    doc = load_dispatch()
    state = load_json(home() / "state.json", {})
    last = state.get("dispatch") if isinstance(state.get("dispatch"), dict) else {}
    sessions = []
    try:
        sessions = _load_am_sessions()
    except Exception:
        sessions = []
    live = (_dispatch_live_workers(sessions) if sessions
            else last.get("live_workers"))
    return {"entries": doc["entries"], "paused": doc["paused"],
            "last_decision": {"actions": last.get("actions") or [],
                              "reasons": last.get("reasons") or [],
                              "deferred": last.get("deferred") or [],
                              "live_workers": live},
            "live_workers": live,
            "max_workers": int(_dispatch_cfg(cfg, "max_workers"))}


def cmd_dispatch(args) -> int:
    """dispatch add|list|remove|pause|resume (R-B08): edit the dispatch list only.

    ``add`` validates against the live task list (fixture tasks in tests): the
    IMPL task must exist and not be done, the slug/branch must match their
    patterns, and the worktree must sit under the configured worktrees root.
    Refusals exit non-zero and leave the list unchanged. Nothing is launched,
    claimed, finished or released here.
    """
    sub = getattr(args, "dispatch_cmd", None)
    cfg = load_config()
    doc = load_dispatch()
    if sub == "list":
        print(json.dumps(doc, indent=1, sort_keys=True))
        return 0
    if sub in ("pause", "resume"):
        doc["paused"] = sub == "pause"
        save_dispatch(doc)
        log("dispatch-paused" if doc["paused"] else "dispatch-resumed")
        print(json.dumps({"paused": doc["paused"]}))
        return 0
    if sub == "remove":
        impl = args.impl
        before = len(doc["entries"])
        doc["entries"] = [e for e in doc["entries"] if e.get("impl") != impl]
        if len(doc["entries"]) == before:
            print(f"dispatch remove: no entry for task {impl}", file=sys.stderr)
            return 1
        save_dispatch(doc)
        log("dispatch-remove", impl=impl)
        print(json.dumps({"removed": impl}))
        return 0
    if sub == "add":
        impl = args.impl
        if any(e.get("impl") == impl for e in doc["entries"]):
            print(f"dispatch add: task {impl} is already on the dispatch list",
                  file=sys.stderr)
            return 1
        try:
            tasks = am_json("task", "list")
        except (AmError, ValueError) as exc:
            print(f"dispatch add: cannot read the task list: {exc}", file=sys.stderr)
            return 1
        try:
            entry = _validate_dispatch_entry(impl, args.review, args.slug, args.branch,
                                             args.worktree, cfg, tasks)
        except ValueError as exc:
            print(f"dispatch add: {exc}", file=sys.stderr)
            return 1
        doc["entries"] = list(doc["entries"]) + [entry]
        save_dispatch(doc)
        log("dispatch-add", impl=impl, slug=entry["slug"], branch=entry["branch"],
            worktree=entry["worktree"])
        print(json.dumps(entry, indent=1, sort_keys=True))
        return 0
    print("dispatch: expected add|list|remove|pause|resume", file=sys.stderr)
    return 2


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
    lease_p = sub.add_parser("lease", help="architect lease file (ADR-040)")
    lease_sub = lease_p.add_subparsers(dest="lease_cmd", required=True)
    p_init = lease_sub.add_parser("init")
    p_init.add_argument("--session", required=False)
    p_check = lease_sub.add_parser("check")
    p_check.add_argument("--session", required=False)
    lease_sub.add_parser("show")
    lease_sub.add_parser("probe-ack").add_argument("--nonce", required=True)
    p_ack = lease_sub.add_parser("ack")
    p_ack.add_argument("--session", required=False)
    p_ack.add_argument("--instructions", required=False,
                       help="instruction-revision digest from `instructions digest` (R-B04)")
    for _n in ("handback-ready", "reset-freeze"):
        lease_sub.add_parser(_n).add_argument("--session", required=False)
    inst_p = sub.add_parser("instructions", help="instruction-revision digest (R-B04, read-only)")
    inst_sub = inst_p.add_subparsers(dest="instructions_cmd", required=True)
    inst_sub.add_parser("digest")
    p_rel = lease_sub.add_parser("release-hold")
    p_rel.add_argument("--session", required=False)
    p_hold = lease_sub.add_parser("hold")
    p_hold.add_argument("--reason", required=True)
    p_hold.add_argument("--until", required=True)
    p_hold.add_argument("--session", required=False)
    p_hand = lease_sub.add_parser("handover")
    p_hand.add_argument("--to", required=True)
    p_hand.add_argument("--session", required=False)
    lease_sub.add_parser("git-guard")
    p_inst = lease_sub.add_parser("install-git-hooks")
    p_inst.add_argument("--repo", required=False)
    p_uninst = lease_sub.add_parser("uninstall-git-hooks")
    p_uninst.add_argument("--repo", required=False)
    disp_p = sub.add_parser("dispatch", help="worker auto-dispatch list (R-B08)")
    disp_sub = disp_p.add_subparsers(dest="dispatch_cmd", required=True)
    p_add = disp_sub.add_parser("add")
    p_add.add_argument("impl")
    p_add.add_argument("--review", required=False)
    p_add.add_argument("--slug", required=True)
    p_add.add_argument("--branch", required=False)
    p_add.add_argument("--worktree", required=False)
    disp_sub.add_parser("list")
    disp_sub.add_parser("remove").add_argument("impl")
    disp_sub.add_parser("pause")
    disp_sub.add_parser("resume")
    args = ap.parse_args(argv)
    if args.cmd == "check":
        print(json.dumps(check(dry_run=args.dry_run), indent=1, default=str))
        return 0
    if args.cmd == "lease":
        return cmd_lease(args)
    if args.cmd == "instructions":
        return cmd_instructions(args)
    if args.cmd == "dispatch":
        return cmd_dispatch(args)
    return {"hook": cmd_hook, "run": cmd_run, "start": cmd_start, "stop": cmd_stop, "pause": cmd_pause,
            "resume": cmd_pause, "mode": cmd_mode, "status": cmd_status, "logs": cmd_logs}[args.cmd](args)


if __name__ == "__main__":
    sys.exit(main())
