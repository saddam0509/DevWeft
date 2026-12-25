# Contributing

DevWeft is in M1 development (walking skeleton). Contributions to requirements, architecture research, compatibility evidence and documentation are welcome. Before substantial implementation, discuss scope and proposed dependencies with maintainers.

Branches: `main` holds releases, `dev` is where work is integrated, and `website` holds the site. Open pull requests against `dev`, from a dedicated branch with focused changes; explain the user benefit, identify requirements affected, include relevant evidence and disclose unknowns. Preserve third-party copyright and licence obligations. Never include credentials, private project code, account data or raw sensitive logs. Human maintainers approve integration. See [agent instructions](AGENTS.md) and [security guidance](SECURITY.md).

## Code layout and checks

- **Packages.** `packages/devweft` is the product package ([ADR-029](docs/decisions/ADR-029-SOURCE-LAYOUT.md)). Its modules are folders under `src/`, named after the ports in [TECHNICAL-ARCHITECTURE](docs/architecture/TECHNICAL-ARCHITECTURE.md) §2. A module's `index.ts` is its port: other modules import only that file.
- **TypeScript.** Node 24 runs the sources directly, so no build step and no installed packages are needed.
  - Use erasable syntax only: no `enum`, no `namespace`, no parameter properties.
  - Write relative imports with the `.ts` extension.
- **Commands.**
  - `npm test` runs every `*.test.ts` with `node:test`.
  - `npm run check` adds the module-boundary and undeclared-package check.
  - Typecheck and lint are added when their dependencies are approved (owner item OA-1).
