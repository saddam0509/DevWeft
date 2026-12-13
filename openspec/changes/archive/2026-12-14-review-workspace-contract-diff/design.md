## Decisions

- The diff is computed through an injected `taskDiff` seam (absent seam keeps checkpoint-only behaviour). Serve binds it to `checkout/diff.ts`.
- The checkout is agent-writable: realpath containment under the checkouts root, argv-only `execFile` with the hardened git prefix and env, no `GIT_*` overrides, 10 s timeout, 512 KiB cap with a truncation marker.
- Errors yield an empty diff with `source: none`; never an error to the reviewer.
