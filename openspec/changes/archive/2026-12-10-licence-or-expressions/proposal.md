## Why

The ADR-028 licence gate requires every option of an `OR` licence expression to be on the allowlist, and it cannot parse an expression in brackets. In SPDX an `OR` expression lets the user choose one of the licences, so a package licensed `(MIT OR CC0-1.0)` can be used under MIT alone. The current reading refused `type-fest@5.10.0` (an Ink dependency, M5-03 #65) and `dompurify@3.5.1` (`(MPL-2.0 OR Apache-2.0)`, where both options are allowed). The owner decided on 2026-12-10 to accept a disjunction when at least one option is allowed. Traces: DW-001, ADR-028, GitHub #65.

## What Changes

- An `OR` expression passes when at least one of its options passes; an `AND` expression passes only when every part passes; brackets group sub-expressions.
- Expressions with no allowed option still fail and name the dependency and its licence; malformed expressions and unrecognised ids still fail as undetectable.
- Owner exceptions, undetectable values (`NOASSERTION`, `UNLICENSED`, empty) and the notices and SBOM output are unchanged; notices keep the full expression.

## Capabilities

### New Capabilities

### Modified Capabilities

- `third-party-transparency`: the licence check evaluates SPDX `OR`, `AND` and brackets.

## Impact

`scripts/release.ts` (`checkLicences`) and `scripts/release.test.ts`; ADR-028 gains an amendment note; `docs/licensing/README.md` explains the rule.
