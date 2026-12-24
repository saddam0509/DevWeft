# Design

- zizmor runs with `pipx run zizmor==1.33.1` (pipx is preinstalled on
  ubuntu-latest), so no third-party action is added. The version is pinned;
  bumping it is a reviewed change.
- The job gets `GH_TOKEN: ${{ github.token }}` with `contents: read` only, so
  zizmor's online audits (known-vulnerable and impostor action commits) run.
- `--min-severity medium`: low and informational findings are shown, not fatal.
- No job pushes to git, so `persist-credentials: false` breaks nothing. The
  release upload uses its own `GITHUB_TOKEN` env, not the checkout credential.
