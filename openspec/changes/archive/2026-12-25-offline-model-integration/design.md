# Design: Offline and Free Cloud Model Integration

## Approach
- Enhance local model discovery (Ollama on port 11434, LM Studio on port 1234).
- Add support for zero-cost free cloud providers (OpenCode, OmniRoute, DSH, FreeAI).
- Automatically select free cloud routing when local hardware does not meet requirements.

## Affected Components
- `packages/devweft/src/discovery/index.ts`
- `packages/devweft/src/catalogue/index.ts`
- `packages/devweft/recipes/free-student.json`
