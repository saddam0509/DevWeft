# Learning path packs: write and bundle the six packs

## Why
Owner 2026-12-24: "write the learning path packs too". All five learning paths show "Missing locally" because their six packs (pack.local-projects, pack.web-foundations, pack.data-sql, pack.testing-release, pack.security-foundations, pack.ai-engineering) were only planned. A learner cannot follow any path (product purpose: learning for juniors; DW-025, DW-026; ADR-013).

## What Changes
- Author the six packs as original content in the existing pack manifest format (openspec/specs/pack-manifest), each with lessons and at least one hands-on mission in the same format as apartment-maintenance-001 (chapters with evidence and deterministic checks: file-exists, tests-pass, openspec-valid, learner-confirms), all synthetic data, zero cost, local route.
- Bundle them with DevWeft (packages/devweft/packs/<packId>/) and add an Install action in web Learn and TUI Learn that installs from the bundled folder through the existing pack install path (digest-checked, local only; nothing is downloaded).
- The catalogue marks these packs as bundled instead of planned; paths become available after install.

## Impact
- Specs: learning-paths (ADDED). Code: learning/path-catalogue.ts, pack install path, web learning-paths view, TUI learn; new content under packages/devweft/packs/.
