# Tasks

- [x] 1.1 Regression test: post-reset correlated ack with no visible banner verifies recovery
- [x] 1.2 Regression test: post-reset ack with a different banner does not verify
- [x] 2.1 Fix verification condition in `check()` (accept missing or unchanged banner)
- [x] 2.2 Holder epoch ack after reset counts as correlated evidence (`_holder_epoch_ack_t`) + 2 tests
- [x] 3.1 Full watchdog suite green; `openspec validate --strict`
- [ ] 4.1 Integrate, restart only the watchdog, verify running source checksum
