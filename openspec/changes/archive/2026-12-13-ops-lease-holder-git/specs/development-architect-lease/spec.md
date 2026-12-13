## ADDED Requirements

### Requirement: Lease holder integrates through a checked git helper
A standby architect holding the lease SHALL commit, merge and push through a helper installed outside the repository. The helper SHALL require the caller to hold the lease with matched instructions. It SHALL allow only add, commit, no-fast-forward merge, and non-force push of `docs/foundation` or `website`, on those branches or `task/*`, never `main`. (OA-23, R-B05, ADR-040)

#### Scenario: Force push refused
- **WHEN** the lease holder runs the helper's push with `--force`, `main`, or an extra refspec
- **THEN** the helper refuses before running git
