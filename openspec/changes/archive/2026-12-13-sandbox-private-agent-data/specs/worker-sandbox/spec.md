## ADDED Requirements

### Requirement: Sandboxed agent never receives the host agent data folder writable
The system SHALL, at L1 and L2, give the sandboxed agent a private per-attempt data directory (owner-only, 0700) instead of the host agent data folder, redirecting it via the environment variable the installed agent honours so snapshot store, database, logs and repos resolve privately; auth state SHALL stay readable and never writable; the host data folder, including its snapshot git directories, SHALL NOT appear under any writable bind or grant. (ADR-022; ADR-042; PRD DW-022)

#### Scenario: Host snapshot path is outside every writable bind (Linux L1)
- **WHEN** an L1 launch spec is computed for a scratch home whose data folder contains a `snapshot/<project>/<worktree>/config`
- **THEN** no writable bind covers the host data folder or the snapshot config path, the worker env sets the honoured redirect variable to the private per-attempt base, and the private folder is the writable data mount

#### Scenario: Real sandbox refuses host snapshot writes while the private dir stays writable (Linux)
- **WHEN** an L1 worker inside real bubblewrap writes `<host data>/snapshot/x/config` and writes a file in its private data dir
- **THEN** the host snapshot write fails (EROFS/ENOENT) with no file created or changed on the host, the private write succeeds, and the host snapshot `config` stays byte-identical

#### Scenario: Host auth stays readable but never writable inside the sandbox
- **WHEN** a host `auth.json` exists in the real data folder and an L1 worker reads and tries to overwrite it inside the sandbox
- **THEN** the read succeeds, the overwrite fails (read-only bind / deny-write), and the host file is unchanged, while sibling files in the private data dir stay writable

#### Scenario: Private dir is created per attempt owner-only and removed on exit
- **WHEN** an attempt launches and then exits
- **THEN** the private data dir existed for the attempt with mode 0700 owned by the launching user, and is removed after exit; a failed removal retains it owner-only and never deletes any host path

#### Scenario: Private-dir creation failure refuses the launch fail-closed
- **WHEN** the private data dir cannot be created as a real owner-only directory (create failure, symlink, foreign owner)
- **THEN** the start is refused before any worker process spawns and no fallback to the host data folder writable occurs

#### Scenario: Definitions without a writable data folder are unchanged
- **WHEN** an agent definition declares no writable `data` home folder (e.g. read-only config only) or the run is L0
- **THEN** no private data dir is created, no redirect variable is set, and the launch spec is exactly as before

### Requirement: M10-06 protected executable subpaths are unaffected
The system SHALL keep each definition's declared protected executable subpaths (cache `bin`, `node_modules`) shielded at L1 and L2 exactly as specified by the protected-paths requirement; the private data dir substitution SHALL NOT change protected-path resolution, creation or shielding. (ADR-022; ADR-042; PRD DW-022)

#### Scenario: Protected cache folders stay read-only after the data substitution
- **WHEN** a scratch home mirrors a real install (`bin/rg`, `node_modules`) and an L1 launch spec is computed
- **THEN** both protected folders remain shielded read-only in the bubblewrap argv / Seatbelt profile after every writable bind, and the existing M10-06 tests pass unchanged
