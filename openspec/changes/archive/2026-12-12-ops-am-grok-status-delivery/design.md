## Context

The live Cursor alias launches Unified CLI 2.0.15. The native Grok probe verified working and finished status and automatic delivery of message 251. The obsolete Cursor inbox contains completed reports and superseded handover instructions. Leave that history attached to the old session and do not execute obsolete messages.

## Decisions

Keep Codex authoritative throughout cutover. Stage the native replacement under a non-roster name using the locally verified conversation reference and the existing subscription. Confirm that supported resume actually opened the expected history. If resume cannot be verified, keep Cursor eligible and record the observed limitation.

Verify the new session's identity, process, status, one targeted delivery and lease check refusal in standby. Retarget the existing tertiary slot to exactly one verified session while the lease holder remains unchanged. Use supported settings and session operations. Preserve the former session by stopping then archiving after cutover verification. Roll back by restoring the former slot and session if replacement validation fails.

Sequence edits to scripts/ops/devweft_watchdog.py after the priority-recovery and non-blocking supervision lanes. Use the existing delivery reconciliation and process checks. Do not use the Cursor direct-input fallback for native Grok. Verify on Ubuntu and use deterministic fixtures for OS-independent logic.
