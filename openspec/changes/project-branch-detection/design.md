# Design: Fix Branch Detection in `devweft project add`

## Architecture
The fix adds a private helper method `getDefaultBranch(gitPath: string)` to the `ServeHandler` class that:
1. Runs `git symbolic-ref --short HEAD` to get the current branch
2. Falls back to `git rev-parse --abbrev-ref origin/HEAD` to get the remote's default branch
3. Returns `null` if neither works (for non-git paths or uninitialized repos)

## Implementation Details

### Code Location
- `packages/devweft/src/cli/serve.ts` lines ~5457-5482: New `getDefaultBranch` helper
- `packages/devweft/src/cli/serve.ts` lines ~5499-5508: Modified `handleProjectAdd` to use detection

### Branch Detection Logic
```typescript
private getDefaultBranch(gitPath: string): string | null {
  try {
    const headRef = execFileSync('git', ['-C', gitPath, 'symbolic-ref', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (headRef !== '') return headRef;
  } catch {
    // Not a git repo or symbolic-ref failed; fall through
  }
  try {
    const originHead = execFileSync('git', ['-C', gitPath, 'rev-parse', '--abbrev-ref', 'origin/HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (originHead !== '') return originHead;
  } catch {
    // No remote or origin/HEAD not set
  }
  return null;
}
```

### Modified Logic in handleProjectAdd
```typescript
let targetBranchRaw = stringField(body.targetBranch);
let targetBranch: string;
if (targetBranchRaw.trim() !== '') {
  targetBranch = targetBranchRaw;
} else {
  const defaultBranch = this.getDefaultBranch(resolved);
  targetBranch = (defaultBranch !== null ? defaultBranch : 'main');
}
```

## Testing
Added new test case in `serve-project-create.test.ts`:
- Creates a repository with `develop` as the default branch
- Registers the project WITHOUT `--target-branch`
- Asserts the recorded branch is `develop` (not `main`)

## Security
- Uses `execFileSync` with argv array form (no shell interpolation)
- Path is validated as absolute before use
- git command runs in the resolved directory context