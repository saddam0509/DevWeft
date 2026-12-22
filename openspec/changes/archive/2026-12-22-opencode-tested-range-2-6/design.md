## Decision
Widen by one minor version only, after checking every flag DevWeft passes. `--standalone` is the security-relevant flag (R-M06: without it the run goes to the user's unsandboxed background service) and is unchanged. 2.7.0 stays outside until verified.
