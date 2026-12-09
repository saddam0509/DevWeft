# Tasks: M1-03b Configuration module

## 1. Schema and validation

- [x] 1.1 Declare the v1 key inventory in `packages/devweft/src/config/schema.ts` (kinds, enums, bounds, defaults, wider directions) and generate the published JSON Schema document from it; test in `schema.test.ts` that every trust setting declares a wider direction and the identifier is the v1 constant.
- [x] 1.2 Implement the hand-written validator in `packages/devweft/src/config/validate.ts` reporting `{ file, key, code, message }`: missing/wrong `$schema`, unknown keys, forbidden secret/remote/runtime keys, invalid values (type, enum, bounds, array items); test in `validate.test.ts` with one scenario per error code, including a negative `budgetCeiling` and representative secret/remote/runtime keys.

## 2. Resolution and tighten-only

- [x] 2.1 Implement `loadConfig`/`Config` in `packages/devweft/src/config/resolve.ts`: defaults < user < project < flags; project tightening accepted, widening ignored and reported; the `(project, hash)` approval binding via the injected approver; test every precedence, tighten-only, widening, hash-change, cross-project and flag scenario in `resolve.test.ts` using temporary files.

## 3. Writers

- [x] 3.1 Implement `setConfigValue`/`unsetConfigValue` in `packages/devweft/src/config/write.ts` (validate-before-write, byte-identical file on rejection, `$schema` always written); test valid set, `--project` targeting, invalid set refused with file unchanged, and unset falling back to the next layer in `write.test.ts`.

## 4. Port and checks

- [x] 4.1 Export the port from `packages/devweft/src/config/index.ts` (only what other modules need); run `npm run check` and tick this file.
- [x] 4.2 Run `openspec validate m1-03b-configuration --strict` and tick this file. (PROJECT-STATUS.md and SESSION-HANDOVER.md are maintained by the lead architect per WORKER-PROCEDURE, not by this worker.)
