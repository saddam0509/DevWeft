// Install picker data + copy state (M8, R-J05f).
// Pure data/helpers live here (not in the .tsx) so the node test
// runner can import and verify them (commands verbatim against the
// README/install-doc corpus) without a DOM or JSX transform;
// InstallPicker.tsx renders from this module and re-exports it.

export type InstallOptionId = 'linux' | 'macos' | 'windows';

export interface InstallOption {
  id: InstallOptionId;
  label: string;
  /** Sandbox disclosure restated for the selected OS (README honesty). */
  note: string;
  /** Commands shown (and copied) for this OS — verbatim corpus lines. */
  commands: readonly string[];
}

// Every command below appears verbatim in the repository README quick
// start (source build) — `npm ci --ignore-scripts`, `npm run
// web:build`, the `dw` alias, the scratch DEVWEFT_HOME export,
// `dw doctor`, `dw serve`. Windows uses the same lines because the
// documented sandboxed path on Windows is WSL2 (treated as Linux,
// ADR-022/023); no PowerShell syntax is claimed.
export const INSTALL_OPTIONS: readonly InstallOption[] = [
  {
    id: 'linux',
    label: 'Linux',
    note: 'Verified on real hardware. Workers run under bubblewrap at L1 (ADR-022); prerequisites: Node.js 24, Git, bubblewrap on Linux for L1.',
    commands: [
      'npm ci --ignore-scripts',
      'npm run web:build',
      'alias dw="node $PWD/packages/devweft/src/main.ts"',
      'export DEVWEFT_HOME=$(mktemp -d)',
      'dw doctor',
      'dw serve',
    ],
  },
  {
    id: 'macos',
    label: 'macOS',
    note: 'Seatbelt at L1 with L2 where supported — exercised on GitHub macOS runners in CI, not yet on a real Mac (README known limits). Prerequisites: Node.js 24 and Git.',
    commands: [
      'npm ci --ignore-scripts',
      'npm run web:build',
      'alias dw="node $PWD/packages/devweft/src/main.ts"',
      'export DEVWEFT_HOME=$(mktemp -d)',
      'dw doctor',
      'dw serve',
    ],
  },
  {
    id: 'windows',
    label: 'Windows',
    note: 'Native Windows runs at sandbox L0 only — reduced isolation (ADR-022). For the sandboxed path, use WSL2 (treated as Linux) with the same commands below. Prerequisites: Node.js 24 and Git.',
    commands: [
      'npm ci --ignore-scripts',
      'npm run web:build',
      'alias dw="node $PWD/packages/devweft/src/main.ts"',
      'export DEVWEFT_HOME=$(mktemp -d)',
      'dw doctor',
      'dw serve',
    ],
  },
];

export type CopyState = 'idle' | 'copied';

export const initialCopyState: CopyState = 'idle';

/** Copy feedback transition: only a successful write reaches 'copied'. */
export function markCopied(_state: CopyState): CopyState {
  return 'copied';
}

/** The clipboard payload for an option: its commands, newline-joined. */
export function copyCommandText(option: InstallOption): string {
  return option.commands.join('\n');
}
