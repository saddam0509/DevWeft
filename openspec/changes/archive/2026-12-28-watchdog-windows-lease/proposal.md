# Proposal — watchdog-windows-lease

## Why

AGENTS.md requires `scripts/ops/devweft_watchdog.py lease check` before any authoritative architect action. The owner now develops on Windows, where the script failed at import (`import fcntl`, then `os.sysconf`), so no architect could check the lease there.

## What changes

- File locks go through `_flock`/`_funlock`: `fcntl.flock` where available (Linux, macOS — unchanged), else a one-byte `msvcrt.locking` lock.
- `CLK_TCK` falls back to 100 when `os.sysconf` is missing (only `/proc` readers use it).
- Result: the module imports on Windows and `lease check` works there.

## Out of scope

- `status`, `run` and the other supervisor commands on Windows (they read `/proc`, use POSIX signals/uids and Agent Manager managed terminals); they stay Linux/macOS only.

## Traceability

- PRD: none (development operations). ADR: ADR-040 (architect failover), ADR-023 (cross-platform). GitHub issue: none yet. EXECUTION.md: none.

## Owner approval

None required.
