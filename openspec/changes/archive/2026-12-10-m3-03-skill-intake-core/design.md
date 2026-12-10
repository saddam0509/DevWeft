# Design: M3-03 skill intake core

## Context

The living `openspec/specs/skill-intake/spec.md` (approved) defines quarantine landing, non-executing inspection, Agent Skills validation, file-inventory findings, licence detection, and the tree digest (ADR-024). The research gate (`docs/research/evidence/skill_intake_gate.mjs`) proved the same checks deterministically; this design ports that behaviour into the product module with persistence. M3-04 owns scanner execution, the incomplete-scan rule, final risk classification, and approval/override policy; M3-05 owns the registry (migration 10).

## Goals / Non-Goals

**Goals:** a `packages/devweft/src/skills/` module that lands skills in quarantine, inspects them by reading files only, computes the tree digest, detects the licence, and persists intakes/findings through the Store port (migration 7). Every in-scope spec scenario has a named test.

**Non-Goals:** no scanner behaviour, no risk policy beyond a provisional built-in-only value, no approvals, no CLI/API, no network, no execution of skill content in any form.

## Decisions

**D1. Module layout and API.** `skills/types.ts` (finding/limit/result types, the M3-04 scanner-port types, `SkillsError`), `skills/inspect.ts` (pure read-only inspection of a folder), `skills/intake.ts` (`landSkill`, `inspectIntake`), `skills/index.ts` (the only import surface, ADR-029). Tests sit next to the code (`inspect.test.ts`, `intake.test.ts`) plus `store/skills.test.ts` for migration 7. All APIs are synchronous, matching the Store port and the gate.

**D2. Quarantine landing.** `landSkill(store, { dataRoot, sourceDir, intakeId?, origin?, actor })` copies the source tree to `<data>/quarantine/<intake-id>/` (default id: `randomUUID()`; a supplied id must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`). The copy walks with `lstat`, recreates symlinks with their original target text, copies regular files, and creates directories; it never follows a symlink and refuses entry types other than file/dir/symlink. Landing caps (defaults: 10,000 entries, 100 MiB total) bound disk use; exceeding them, a pre-existing destination, or a source inside the destination aborts the copy and removes the partial tree. On success it inserts the intake row (`status: 'quarantined'`, source folder basename recorded as `sourceName`) and appends the `skill.quarantined` event in one transaction. Nothing is ever written to `<data>/skills/` or any agent path (registry/sync is M3-05).

**D3. Inspection walk and caps.** `inspectSkill(root, options?)` reads only: every entry is `lstat`-ed, symlinks are never followed, and regular files are read into memory once (reused for the binary check, `package.json` parsing, and hashing). Root-relative paths in findings are POSIX-style. Default caps (from the gate): 1 MiB per file, 10 MiB total; exceeding the entry safety bound (10,000) throws `SkillsError` rather than inventing a finding code. Caps are injectable via `InspectionLimits` so tests stay small. The folder-name check compares `SKILL.md` `name` against the expected folder name: `basename(root)` by default, or the recorded `sourceName` when `inspectIntake` runs on a quarantine folder (whose basename is the intake id, not the skill name).

**D4. Agent Skills validation.** A small line-based frontmatter parser (first line `---`, closing `---`, `key: value` lines, CRLF-tolerant, one pair of surrounding quotes stripped, keys lower-cased). Missing `SKILL.md` or missing/unparsable frontmatter records high `no-skill-manifest`. The name must be 1–64 chars matching `^[a-z0-9]+(-[a-z0-9]+)*$` and equal the expected folder name, else high `invalid-name`. Description missing/empty or over 1024 chars records high `invalid-description`. Root lookups (`SKILL.md`, `package.json`, licence files) match case-insensitively so behaviour is identical on case-insensitive filesystems (macOS/Windows defaults).

**D5. File-inventory findings.** Deterministic codes identical to the evidence gate: high `symlink-escape` (resolved target outside the skill root), `binary` (NUL in the first 8192 bytes), `install-script` (basename case-insensitively `setup.py`/`install.sh`/`install.ps1`, any depth), `lifecycle-<hook>` for `preinstall|install|postinstall|prepare` truthy values in any `package.json`, `unparsable-package-json`, `oversize-file`, `oversize-total`; medium `executable` (any exec bit), `symlink` (target inside), `pre-approved-tools` (non-empty `allowed-tools`, message `allowed-tools: <declared value>`). The provisional risk is high if any high finding exists, else medium if any medium exists, else low — built-in findings only; M3-04 owns the final classification.

**D6. Licence detection.** Root licence files (`LICENSE`/`LICENCE`/`COPYING` and dotted variants, regular files only, first 8192 chars) are matched in a fixed order (LGPL/AGPL before GPL, then Apache-2.0, MPL, BSD-3/2-Clause, MIT, ISC, Unlicense, CC0) yielding an SPDX-style identifier; otherwise a root `package.json` `license` string (or legacy `{type}` object) matching `^[A-Za-z0-9][A-Za-z0-9.+\-]*$` is accepted as-is. No match stores licence `NULL` (unknown) and records a medium `unknown-licence` finding, which routes the skill to human review under the D5 rule; an unknown licence is never treated as known (the M3-04 one-click gate re-checks this).

**D7. Tree digest.** Entries are collected without following symlinks and sorted by relative POSIX path; the digest is SHA-256 over newline-joined lines `D <path>`, `F <path> <exec 0|1> <sha256(content)>`, `L <path> <target text>`. The skill root itself contributes no line. This is the gate's format with a global path sort; it changes on any content edit, exec-bit change, added entry, or symlink retarget, and is stable across copies.

**D8. Store migration 7.** Four tables, `STRICT`, forward-only: `skill_intakes` (id, quarantine_path, source_name, origin, licence NULL=unknown, tree_digest NULL until inspected, provisional_risk NULL until inspected, status, timestamps), `skill_findings` (the single findings table of ADR-024: scanner, scanner_version, severity high/medium/low, code, file_path NULL for whole-skill findings, line, message), `skill_scan_runs` and `skill_approvals` (defined now so M3-04 needs no migration). Accessors follow the existing join-the-caller-transaction pattern: `insertSkillIntake`, `getSkillIntake`, `listSkillIntakes`, `updateSkillInspection`, `replaceSkillFindings`, `listSkillFindings`, `recordSkillScanRun`, `listSkillScanRuns`, `recordSkillApproval`, `listSkillApprovals`. `inspectIntake` recomputes from the quarantine folder (the stored path is verified against `<data>/quarantine/<intake-id>/`, never trusted for reading), then replaces findings and updates licence/digest/provisional risk in one transaction; intake `status` stays `quarantined` in this task.

**D9. Deferred M3-04 surface (types only).** `SkillScannerPort { name, version, scan(quarantinePath): Promise<ScanOutcome> }`, `ScanOutcome { scanner, scannerVersion, completed, findings[] }`, and `NormalisedScannerFinding { severity, code, filePath, line, message }` are exported with no implementation; scan-run/approval rows and accessors above exist for M3-04 to record into. No adapter, no sealing, no policy.

**D10. Platform differences (ADR-023).** Linux/macOS: POSIX exec bits drive the `executable` finding and the digest exec component. Windows: Node reports no exec bits for files, so neither fires and the digest exec component is constant 0 (contents, paths, entry types, and link targets still pin); junctions report as symlinks and get the same escape check. Case-insensitive root lookups (D4) keep macOS/Windows behaviour identical to Linux. Folder modes 0700 are applied on POSIX only, mirroring `platform/roots.ts`. Digests are therefore per-platform values; M3-05 must re-verify on the machine that syncs.

## Scenario coverage

In scope, each with a named test in `inspect.test.ts` / `intake.test.ts` / `store/skills.test.ts`:

- Quarantine landing (2 scenarios): `landSkill` writes only under `<data>/quarantine/<intake-id>/`, writes the `skill.quarantined` event, and writes nothing to `<data>/skills/`; a landed+inspected skill is still not synchronised anywhere.
- Inspection never executes skill code (2): a `postinstall` marker and an `install.sh` marker are never created during inspection; the install script still records its high finding.
- Agent Skills validation (5): missing manifest, folder-name mismatch, invalid name formats (65 chars, uppercase, underscore, double hyphen), missing description, oversize description — each high with the spec's code.
- High-severity inventory (7): symlink escape, binary, install script, lifecycle hook, unparsable `package.json`, oversize file, oversize total.
- Medium inventory and allowed-tools (4): executable bit, internal symlink, `allowed-tools` surfaced with its declared value, and no finding when absent.
- Licence (2): unknown licence stored as NULL with an `unknown-licence` medium finding; MIT file and `package.json` licence recorded. (The "one-click approval is not offered" consequence is enforced by M3-04's gate.)
- Tree digest (5): stable across copies; changes on content edit, exec-bit change, added file, symlink retarget.

Deferred to M3-04 (types defined, no behaviour, per task scope): External scanners behind the port (3 scenarios — JSON/SARIF normalisation, no-scanner completion), Incomplete scan is never clean (3), Sealed scanner execution (3, ADR-022 `SandboxBackend.run(spec, 'L2')`), Risk classification (3 — M3-04 finalises the provisional value defined in D5), High blocked / owner override (4), Medium human review (3), Low one-click approval (3), Local-only approval and override (4), Never labelled safe (3).

## Risks / Trade-offs

- [Inspection reads whole files into memory] → bounded by landing caps (100 MiB total) for quarantine trees; direct `inspectSkill` callers are internal only.
- [Digest differs between OSes via the exec component] → documented in D10; re-verification happens on the syncing machine (M3-05).
- [Licence heuristics can misread] → conservative patterns, unknown stays NULL and review-flagged; never auto-approved.
- [Tree changes between digest computation and persistence] → digest is recomputed and compared before registration/sync in M3-05; inspection is a snapshot.
- [Case-insensitive lookups shadow a second `SKILL.md` variant] → first sorted case-insensitive match wins, deterministically.

## Migration Plan

Migration 7 is additive (four new tables, no changes to existing tables). Forward-only per ADR-017; rollback is "deploy the previous build" (older code refuses a newer schema, by design). Verified by `store/skills.test.ts` against `LATEST_SCHEMA_VERSION` (never a pinned number) plus the existing migration tests.
