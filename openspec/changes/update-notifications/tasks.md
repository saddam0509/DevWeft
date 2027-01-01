## 1. Version check
- [ ] 1.1 `update/check.ts`: fetch latest release, 24 h cache, offline-silent, opt-out via config/env; tests with a fake fetch.
- [ ] 1.2 `GET /v1/update` returns {current, latest, updateAvailable, url}.
## 2. Notices
- [ ] 2.1 Web banner with What's new and How to update; dismiss per version.
- [ ] 2.2 TUI one-line note; CLI stderr line (not with --json, not when CI is set).
## 3. devweft upgrade (no path)
- [ ] 3.1 Detect install method; npm prints the command; Windows prints the verified copy step.
- [ ] 3.2 Download the platform asset, SHA256 verify, hand to the existing runUpgradeCommand.
- [ ] 3.3 Tests: checksum mismatch installs nothing; existing rollback tests still pass.
## 4. Docs
- [ ] 4.1 Website (website branch): new page "Updating DevWeft" (the notice, `devweft upgrade`, npm and Windows steps, turning the check off); update Install and Troubleshooting. Every UI string grep-checked; site build + link check.
- [ ] 4.2 Wiki: same pages; publish.
