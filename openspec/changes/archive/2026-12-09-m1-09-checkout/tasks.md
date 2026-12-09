## 1. Tests first

- [ ] 1.1 `packages/devweft/src/checkout/checkout.test.ts`: fixture helpers creating a throwaway git repository (config identity, initial commit on `main`); run and confirm failure (module does not exist yet).
- [ ] 1.2 Living-spec scenario tests on real git repositories: checkout created on the task branch under `<root>/<project>/<task>` with the main object store as the only read-only mount; alternates file names the main object store; invalid id/slug refused before any git run (injected runner spy); bare-repository objects path.
- [ ] 1.3 Commit-isolation tests: a commit in the clone succeeds and `main`'s SHA is unchanged; worker trying `git update-ref refs/heads/main` inside the clone cannot move main (its update lands only on the clone's own refs/remotes view, main repo ref unchanged); resume/reuse of an existing checkout keeps worker commits.
- [ ] 1.4 Cleanup tests: `remove` deletes the clone (and its alternates file), is idempotent, and leaves main refs/objects unchanged; assert no `git gc` invocation via the runner spy.
- [ ] 1.5 L1 mount proof (skip unless Linux + bubblewrap available): run a worker through the sandbox backend with the provider's mounts; writes inside the clone succeed, writes into the main working tree and main `.git` are refused, and a clone commit leaves `main` unchanged.
- [ ] 1.6 No-shell test: injected runner asserts git is spawned with an argument array (no shell string), including for a repository path containing spaces.

## 2. Implementation

- [ ] 2.1 `packages/devweft/src/checkout/index.ts`: `CheckoutProvider` port (`create`, `remove`), `Checkout`/`CreateCheckoutInput` types, `objectsPathFor()`, `createCheckoutProvider(options?)` factory with injectable git runner (argument array, no shell); branch creation in the task namespace only; idempotent create/remove. Node built-ins only, erasable TypeScript.

## 3. Verification

- [ ] 3.1 `npm run check` passes (boundary check + full `node:test` suite).
- [ ] 3.2 `openspec validate m1-09-checkout --strict` passes.

## Out of scope (later tasks)

- Controller wiring on lease/terminal transitions and fetch-back for review (M1-11 / review integration task).
- `ai/integration` merge mechanics; push to remote (M3); `devweft task checkout` CLI (M1-11).
