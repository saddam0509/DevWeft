## 1. Version check
- [ ] 1.1 `update/check.ts`: fetch latest release, 24 h cache, offline-silent, opt-out via config/env; tests with a fake fetch.
- [ ] 1.2 `GET /v1/update` returns {current, latest, updateAvailable, url}.
## 2. Notices
- [ ] 2.1 Web banner with What's new and How to update; dismiss per version.
- [ ] 2.2 TUI one-line note; CLI stderr line (not with --json, not when CI is set).
## 3. devweft update
- [ ] 3.1 Detect install method; npm prints the command.
- [ ] 3.2 Binary: download, SHA256 verify, keep .previous, atomic swap (Windows rename-aside); --rollback.
- [ ] 3.3 Tests: checksum mismatch replaces nothing; rollback restores.
## 4. Data safety and docs
- [ ] 4.1 Back up the store before a schema migration.
- [ ] 4.2 Website and wiki "Updating DevWeft" page.
