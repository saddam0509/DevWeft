## Decisions

- **Module folders are created by the task that implements them**, not up front. They are named after the TECHNICAL-ARCHITECTURE §2 ports: `store`, `api`, `execution`, `mcp`, `checkout`, `sandbox`, `limits`, `models`, `accounts`, `secrets`, `gateway`, `platform`, `config`, `log`, `cli`, `controller`, and later `skills`, `knowledge`, `browser` and `evidence`.
- **A module's `index.ts` is its port file**; other modules import only that file. The checker enforces this rule, standing in for the ADR-029 lint rule until OA-1 is approved.
- **Erasable syntax only:** no `enum`, `namespace` or parameter properties. Relative imports carry the `.ts` extension, because Node's type stripping needs it.

## Open questions

None.
