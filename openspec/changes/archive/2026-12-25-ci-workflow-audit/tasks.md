# Tasks

## 1. Fix findings

- [x] 1.1 [A] `persist-credentials: false` on every `actions/checkout` in `ci.yml` and `release.yml`
- [x] 1.2 [A] Release workflow without npm cache (cache-poisoning findings)
- [x] 1.3 [A] Local `zizmor 1.33.1` run reports no medium/high findings

## 2. Gate

- [x] 2.1 [A] `workflow-audit` job in `ci.yml` (pinned zizmor via pipx, read-only token, fails on medium+)
- [x] 2.2 [A] Record owner approval (OA-49) and the tool in the technology register
  - 1.2 note: also `package-manager-cache: false` on both release setup-node steps (zizmor assumes setup-node v5 auto-caching; harmless on v4.4.0). 1.3: offline and online runs clean.
