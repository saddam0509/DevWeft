# Licence exceptions (ADR-028)

`EXCEPTIONS.json` records owner-reviewed exceptions to the ADR-028 licence
allowlist (MIT, Apache-2.0, BSD, ISC, MPL-2.0). The release licence check
(`scripts/release.ts`, `checkLicences`) passes a bundled dependency outside
the allowlist only when an entry here names exactly that package, version and
licence, with a reason and an ISO date. A new version of the same package
fails again until it is re-reviewed and a new entry recorded.

Dual licences (ADR-028 amendment, 2026-12-10): an SPDX `OR` expression passes
when at least one option is on the allowlist, so `(MIT OR CC0-1.0)` needs no
exception. `AND` needs every part allowed. Unknown ids, `WITH` clauses and
malformed expressions fail as undetectable.

**Only the local owner records an exception. No agent ever records one.**
This file ships empty. Entries are added by the owner alone, by hand, after
reviewing the licence text for that exact version.

Shape:

```json
{
  "exceptions": [
    {
      "package": "pkg-x",
      "version": "1.0.0",
      "licence": "GPL-3.0-only",
      "reason": "Owner-reviewed: <why this version is accepted>",
      "date": "2026-12-10"
    }
  ]
}
```

The check is fail-closed: a malformed file, a missing field, or a non-ISO
date fails the release gate naming the problem, rather than being ignored.
