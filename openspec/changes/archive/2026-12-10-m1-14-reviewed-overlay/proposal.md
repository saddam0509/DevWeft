## Why

Since the M1-11 review, a runner named in `allowedRunners` without catalogue evidence is always ineligible. That rule is correct, but it means `devweft serve` can launch no worker in M1, so release scenarios 8 and 10 (#29) cannot run. The provider-eligibility spec already names the approved route before upstream verification: a human-reviewed local overlay entry. M1 has no loader for one. GitHub #31.

## What changes

- **Loading.** `serve` loads a user-level reviewed overlay file, `<config root>/reviewed-overlay.json`, at startup and turns each entry that also appears in `allowedRunners` into an `eligible()` candidate with the facts the owner recorded: access, cost, context limit, tool calling and training statement.
- **Location.** Only the user-level file counts. A project's `.devweft/` directory can never approve a model.
- **Fail closed.** The file is refused when:
  - it is not owned by the user, or its mode is wider than 0600;
  - it fails validation;
  - an entry lacks `reviewedBy`, `reviewedAt` or `evidence`;
  - an entry declares `gateway: true` (route evidence is M2).
  A refused file yields no overlay candidates, a log line and a `doctor` failure.
- **Writer.** None. DevWeft never writes this file: the owner writing it is the human review.
- **Visibility.** `devweft doctor` lists the loaded entries and any refusal reason.

## Capabilities

- Modified `provider-eligibility`: the reviewed local overlay file contract.

## Traceability

- PRD DW-005, DW-006, DW-011, DW-023.
- ADR-015 as amended by ADR-038, ADR-021, ADR-035.
- EXECUTION scenarios 4, 8 and 10. GitHub #31, which unblocks the owner part of #29.

## Out of scope

- Catalogue sync and live listing (M2).
- Gateway route evidence (M2 priced-candidate resolution).
- Any CLI command that writes the overlay.
