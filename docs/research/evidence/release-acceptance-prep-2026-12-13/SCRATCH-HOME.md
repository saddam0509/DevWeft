# Scratch home — safe isolated paths for owner acceptance

**Pack:** IMPL-AUDIT-03 prep (2026-12-13). Base: `origin/docs/foundation`
@ `3e31d5e` ("docs: reject BLA for SEA hardening; record assessment
evidence"). This file is a template: it records no run results and marks
no acceptance passed. The owner substitutes their own `$USER` and port
values before running anything.

## Principle

Every acceptance step runs with `DEVWEFT_HOME` pointing at a fresh
scratch root under `/tmp/devweft-oa11-*`. The real user roots
(`~/.local/share/devweft`, `~/.config/devweft`, i.e. the roots printed
by `devweft doctor` *without* an override) are never written to during
acceptance. Deleting the scratch root deletes all acceptance state;
nothing to migrate back.

## Layout (one root per scenario, so evidence stays separable)

```bash
export OA11_ROOT=/tmp/devweft-oa11-$USER          # owner: replace $USER with your login name
mkdir -p "$OA11_ROOT"/{home,repo,logs,evidence}
# home/     DEVWEFT_HOME for the controller under test
# repo/     disposable scratch git repository (git init -b main; one commit)
# logs/     captured transcripts (serve.log, scenario-*.log)
# evidence/ files to attach to GitHub #29 (see EXPECTED.md)
```

Variants used by the earlier agent prechecks (same pattern, different
suffixes) — do not reuse a live agent root; always use a fresh
`/tmp/devweft-oa11-$USER` root for the owner run:

| Precheck | Root used | Home | Port used |
|---|---|---|---|
| Ubuntu packaged install (2026-12-12) | `/tmp/devweft-install-test-$USER` | `<root>/home` | ephemeral (read from `livedata.json`) |
| SEA notices retest (2026-12-13) | `/tmp/devweft-sea-notices-retest-$USER` | `<root>/home` | `44872` |
| App E2E (2026-12-13) | `/tmp/devweft-app-e2e-$USER` | `<root>/home` | `4199` |

## Rules

1. **Never** point `DEVWEFT_HOME` at `~/.local/share/devweft` or
   `~/.config/devweft` for acceptance. The scratch `api-token`,
   `data/devweft.db` and `logs/controller.jsonl` are created inside
   `<root>/home` only (verified shape in the Ubuntu install evidence,
   §5).
2. **Ports:** bind loopback only (`127.0.0.1`). Pick a free port, or let
   `serve` choose an ephemeral one and read it from
   `<root>/home/data/livedata.json` (`{"port":…,"pid":…}`). Do not kill
   whatever is on `:4173` (website preview) or any other pre-existing
   listener. If in doubt, `ss -ltnp` first and record the chosen port.
3. **Stop only your own child:** stop the controller by the pid in
   `livedata.json` / `serve.pid`, never by pattern-matching other
   `devweft serve` processes.
4. **Secrets never leave the scratch root:** the one-time UI bootstrap
   token, the `dw_session` cookie and the scratch `api-token` are
   redacted (`REDACTED`) in every transcript before attaching. The
   `reviewed-overlay.json` file (owner-written, `chmod 600`) lives at
   `<root>/home/config/reviewed-overlay.json` and is never committed.
5. **Cleanup is destructive to the scratch root only:**
   `rm -rf "$OA11_ROOT"` removes the acceptance home, scratch repo and
   logs. There is nothing to restore in the real roots because they
   were never touched.
6. **Verify untouched real roots (optional, recommended):** record
   `stat` mtimes of the real `devweft.db` / `api-token` before the run
   and confirm they are byte-identical afterwards (method used in the
   Ubuntu packaged-install evidence, §5).
