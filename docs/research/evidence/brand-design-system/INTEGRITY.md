# Brand asset integrity (R-G01, OpenSpec `brand-design-system`)

## Original logo PNG — record before any asset work (task 1.1)

- File: `DevWeft Logo.png` (repository root)
- Recorded: 2026-12-13, before copying
- SHA-256: `39cbd985ba825e57b955b2dbb8aff48316f4527c07eba4b955753d4794020b1c`
- Dimensions/format: 1254×1254, 8-bit/color RGBA, non-interlaced PNG

Recompute with:

```sh
sha256sum "DevWeft Logo.png"
```

The digest above was recomputed immediately after recording and matched.
The original is preserved byte-for-byte and is never recoloured, re-glowed,
stretched, reduced to a favicon, or presented as an editable SVG (root
`DESIGN.md` §02). Copies under `packages/*/public/` must be byte-identical;
parity is checked by comparing SHA-256 digests (task 5.3).

## Font decision (Geist) — local check + licence evidence

- Local check (2026-12-13): no Geist font is installed on this host
  (`fc-list` returns nothing for Geist; no Geist package or directory in the
  repo), and no font files are vendored.
- Licence: Geist is licensed under the SIL Open Font License 1.1
  (upstream `vercel/geist-font`, `LICENSE.txt`: "This Font Software is
  licensed under the SIL Open Font License, Version 1.1"; FAQ at
  <https://scripts.sil.org/OFL>). OFL-1.1 permits bundling/embedding with
  the copyright and licence notice retained, but primary-source fetches of
  `vercel/geist/LICENSE` returned 404 in this session, so provenance is
  treated as **not fully verified from this environment**.
- Decision: token stacks name Geist first with Inter/system-ui and
  ui-monospace fallbacks, but **nothing is bundled now**; effective runtime
  stacks remain the existing system fallbacks. No CDN (`fonts.googleapis.com`
  / `fonts.gstatic.com`) is used (ADR-028/035). Self-hosting Geist is a
  separate licence-reviewed follow-on (owner action), not part of R-G01.
