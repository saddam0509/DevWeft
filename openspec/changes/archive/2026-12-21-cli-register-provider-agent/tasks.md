## 1. Build

- [x] 1.1 Tests first: `providers.test.ts` and `agents.test.ts` cover add, remove, defaults, usage errors and a vault key id in `keyId`.
- [x] 1.2 `providers add|remove` and `agents add|remove` in `cli/providers.ts` and `cli/agents.ts`; usage text in `cli/index.ts`.

## 2. Verify

- [x] 2.1 Focused tests, typecheck, lint, boundary check pass.
- [x] 2.2 `validate cli-register-provider-agent --strict`, archive, `validate --all --strict`.
