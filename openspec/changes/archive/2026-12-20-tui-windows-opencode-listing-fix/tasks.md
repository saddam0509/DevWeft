## 1. Windows opencode listing fix

- [x] 1.1 Use bare binary name with shell on Windows in defaultRunner (`packages/devweft/src/listing/listing.ts`).
- [x] 1.2 Remove broken opencode.cmd retry in createOpenCodeListing.
- [x] 1.3 Run listing tests (6 pass) and TUI app tests (29 pass).
- [x] 1.4 Verify createOpenCodeListing returns models on Windows.
- [x] 1.5 `openspec validate --strict` and update PROJECT-STATUS.md and SESSION-HANDOVER.md.