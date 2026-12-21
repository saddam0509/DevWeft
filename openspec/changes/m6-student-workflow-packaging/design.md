# Design: M6 Student Workflow and Packaging

## Approach
- Configure the student mode to enforce free-only provider routing and block paid requests.
- Use existing scripts in `scripts/sea.ts` and packaging configs for standalone executables.
- Document setup instructions under `docs/operations/`.

## Affected Components
- `packages/devweft/src/learning/no-upload.ts`
- `scripts/sea.ts`
- Documentation files
