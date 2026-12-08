# ADR-024 — Skill intake: DevWeft-owned quarantine and digest pinning, external scanners behind a port

Date: 2026-12-08 | Status: **Proposed — awaiting owner ratification** (recorded under the owner's instruction to keep developing while away; resolves the skill-scanner part of DW-ADR-011) | Decision owner: DevWeft product owner.

## Context

DW-012 requires a central capability library: discover, quarantine, scan, licence-review, pin, register, flag uncertainty for humans, sync agent-specific paths. SKILLS-AND-SECURITY.md fixes the lifecycle, says scanner findings are fallible, forbids running untrusted install scripts during inspection and forbids global injection of all skills. The Agent Skills specification is the preferred format. No unapproved paid calls (ADR-021 eligibility).

## Evidence

- NVIDIA SkillSpector (GitHub API and README, read 2026-12-08): Apache-2.0, Python ≥3.12 <3.16, last push 2026-12-04.
  - 71 patterns in 17 categories (prompt injection, exfiltration, supply chain, dangerous code via AST, YARA, MCP least privilege and tool poisoning); static stage plus optional LLM stage.
  - `--no-llm` static mode needs no provider; the LLM stage defaults to hosted providers and needs an API key.
  - SC4 queries OSV.dev live and falls back to a small built-in list offline.
  - Outputs terminal, JSON, Markdown, SARIF; exit codes documented as a stable contract (`1` when risk score > 50 or a `--fail-on-*` gate trips); fail-closed size caps; baseline suppression.
  - Installation pulls third-party packages (YARA, langgraph); prebuilt `yara-python` wheels only for CPython 3.12/3.13 (this host has 3.14.4); Windows WDAC blocks its unsigned native modules.
  - Not installed or run here: installation needs downloads (parked for owner approval).
- Agent Skills specification (agentskills.io, read 2026-12-08): `name` 1–64 chars, lowercase alphanumerics and single hyphens, must match the parent folder; `description` required, 1–1024 chars; optional `allowed-tools` pre-approves tools; optional `scripts/`, `references/`, `assets/`.
- [Skill intake gate](../research/evidence/skill_intake_gate.mjs), 2026-12-08, Node v24.21.0, no installs, no network, no model calls: 18/18 checks, 5/5 mutants killed (exec bit in digest, symlinks not followed, lifecycle hooks, name rule, binary detection).
  - Tree digest is stable across copies and changes on content edit, exec-bit change, added file and symlink retarget.
  - Clean skill: no findings. Symlink escaping the skill folder, npm lifecycle hook, `setup.py`, binary file, oversize file, invalid name/description, missing `SKILL.md` → high. Executable script, `allowed-tools` → medium.
  - Inspection never executed skill code (a `postinstall` marker was never created).
  - A prompt-injection line appended after approval changed the pinned digest.

## Alternatives

A. **DevWeft-owned intake (quarantine, spec validation, inventory, digest pin, policy) + optional external scanners behind a `SkillScanner` port; SkillSpector first adapter. Chosen.**
B. SkillSpector as the mandatory gate. Rejected: Python toolchain and native wheels on every machine, WDAC problems on Windows, LLM stage implies provider cost; still fallible.
C. Trust discovery catalogues (skills.sh, SkillsClaude, AI Templates). Rejected: external trust is not evidence (SKILLS-AND-SECURITY).
D. Write a full DevWeft pattern scanner. Rejected for now: duplicates SkillSpector's maintained rules; DevWeft keeps only deterministic, structural checks.

## Decision

- **Quarantine:** every new or upgraded skill lands in a DevWeft quarantine folder outside every agent's skill paths; nothing in it is executed, installed or synced.
- **Built-in inspector (always, all OSes):** Agent Skills validation, file inventory (symlinks, executables, binaries, install scripts, npm lifecycle hooks, size caps), licence detection (unknown → review), `allowed-tools` surfaced, tree digest (paths, types, exec bit, content hashes, link targets).
- **External scanners (optional):** `SkillScanner` port, JSON/SARIF normalised into one findings table. SkillSpector adapter runs `scan --no-llm --format json --fail-on-incomplete` inside an L2 sealed sandbox (ADR-022): no network, so SC4 uses its offline list unless the user enables network for that scan. The LLM stage runs only on a model that passes ADR-021 eligibility; never paid without approval.
- **Risk policy:** high → blocked; the owner may override per skill **and digest** with a recorded reason. Medium → human review with findings shown. Low → one-click human approval. No skill is ever labelled "safe": the UI says "no findings by <scanners, versions> on <date>".
- **Registry and pinning:** approved skills are recorded in the store (ADR-017) with origin, licence, digest, scanner versions, findings, approver and time. Before every sync the digest is re-verified; a mismatch re-quarantines the skill. An upgrade is a new digest and a full re-intake.
- **Activation:** skills are copied (not symlinked) into the agent-specific path of a task's checkout only when selected for that task (no global injection); agent paths come from runner adapters and are marked unverified until tested per ADR-023.

## Consequences

- Students get structural protection with zero extra installs; deeper pattern scanning needs the optional Python scanner.
- False negatives remain likely (prompt injection in plain prose); isolation (ADR-022) and approvals stay the real boundary.
- Not verified: SkillSpector installed and run (parked: needs downloads and Python 3.12/3.13), SARIF mapping, licence detection accuracy, per-agent skill paths, Windows file-mode semantics for the exec bit.

## Reversal

Scanners sit behind the `SkillScanner` port; adding, replacing or removing one does not change the registry, digest pinning or activation.
