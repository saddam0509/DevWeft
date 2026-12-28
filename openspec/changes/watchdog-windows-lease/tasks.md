# Tasks

- [x] 1.1 `scripts/ops/devweft_watchdog.py`: optional `fcntl` import, `_flock`/`_funlock` helpers, `CLK_TCK` fallback; proof: live `lease check` on Windows 11 exits 0 ("no lease file exists"); unit tests on Windows import and run (306 run, 247 pass; failures are POSIX-only fixtures)
- [ ] 1.2 CI watchdog job (Ubuntu) green; `openspec validate watchdog-windows-lease --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md
