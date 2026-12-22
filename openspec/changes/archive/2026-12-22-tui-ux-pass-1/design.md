## Decisions
- Reproduce T09/T10 under the PTY harness before fixing; fix the focus or key-routing cause, not the symptom.
- Status wording comes from the same task facts the web uses (retries exhausted ⇒ failed, no retry).
- Glyphs: Unicode set by default, the existing ASCII fallback only under DEVWEFT_ASCII; never mixed.
- Re-run the same harness and steps for after captures; keep the idle-repaint behaviour (no new per-second state).
