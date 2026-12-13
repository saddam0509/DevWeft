// Secret leak guard (ADR-041 decision 2; DW-023): before a task may move
// `running → awaiting-review`, its branch diff is scanned for exact vault
// secrets and known key patterns. A hit names only the file and line —
// never the secret value. Tests use fake keys only. Node built-ins only.
import { existsSync } from 'node:fs';
import { hardenedGitArgs, hardenedGitEnv } from '../checkout/index.ts';
import { defaultVaultRunner } from './backends.ts';
import type { VaultCommandRunner } from './types.ts';

/** One leak-guard hit: where it is, never what it is. */
export interface LeakFinding {
  file: string;
  line: number;
  /** `vault-secret` for an exact stored secret, else the pattern kind. */
  kind: string;
}

/**
 * Known key patterns (the shared redactor's shapes, ADR-033, plus the
 * Google `AIza…` shape). Only added diff lines are scanned.
 */
export const SECRET_PATTERNS: ReadonlyArray<{ kind: string; re: RegExp }> = [
  { kind: 'openai-key', re: /\bsk-[A-Za-z0-9_-]{10,}/g },
  { kind: 'google-api-key', re: /\bAIza[A-Za-z0-9_-]{10,}/g },
  { kind: 'github-token', re: /\bghp_[A-Za-z0-9]{20,}/g },
  { kind: 'slack-token', re: /\bxox[A-Za-z0-9-]{10,}/g },
];

/**
 * Scan a unified diff's added lines for exact vault secrets and known
 * patterns. Removed (`-`) and context lines are never flagged: deleting a
 * secret is the fix, not a leak. Findings carry file + line only.
 */
export function scanDiffText(diff: string, secrets: readonly string[]): LeakFinding[] {
  const findings: LeakFinding[] = [];
  const exact = secrets.filter((s) => s.trim() !== '');
  let file = '';
  let newLine = 0;
  for (const rawLine of diff.split('\n')) {
    if (rawLine.startsWith('+++ ')) {
      const target = rawLine.slice(4).trim();
      file = target.startsWith('b/') ? target.slice(2) : target;
      continue;
    }
    if (rawLine.startsWith('diff --git ') || rawLine.startsWith('index ') || rawLine.startsWith('--- ')) {
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(rawLine);
    if (hunk) {
      newLine = Number(hunk[1]);
      continue;
    }
    if (rawLine.startsWith('+')) {
      const content = rawLine.slice(1);
      const lineNo = newLine;
      newLine += 1;
      if (file === '' || file === '/dev/null') continue;
      for (const secret of exact) {
        if (content.includes(secret)) {
          findings.push({ file, line: lineNo, kind: 'vault-secret' });
          break;
        }
      }
      if (findings.length > 0 && findings[findings.length - 1]?.file === file && findings[findings.length - 1]?.line === lineNo) {
        continue;
      }
      for (const { kind, re } of SECRET_PATTERNS) {
        re.lastIndex = 0;
        if (re.test(content)) {
          findings.push({ file, line: lineNo, kind });
          break;
        }
      }
      continue;
    }
    if (!rawLine.startsWith('-')) newLine += 1;
  }
  return findings;
}

/**
 * Scan a task branch's diff (`<baseRef>...HEAD`) in its checkout. No
 * checkout, no base ref, or a failed git run reports no findings — the
 * guard never invents a leak it cannot see.
 */
export function scanBranchDiff(
  checkoutPath: string,
  baseRef: string | null,
  secrets: readonly string[],
  options: { runner?: VaultCommandRunner | undefined; gitPath?: string | undefined } = {},
): LeakFinding[] {
  if (baseRef === null || baseRef.trim() === '') return [];
  if (!existsSync(checkoutPath)) return [];
  const runner = options.runner ?? defaultVaultRunner;
  const gitPath = options.gitPath ?? (existsSync('/usr/bin/git') ? '/usr/bin/git' : 'git');
  const args = hardenedGitArgs(['-C', checkoutPath, 'diff', '--no-color', `${baseRef}...HEAD`], { diff: true });
  const env = hardenedGitEnv();
  let res: { status: number; stdout: string };
  try {
    res = runner(gitPath, args, undefined, env);
  } catch {
    return [];
  }
  if (res.status !== 0) return [];
  return scanDiffText(res.stdout, secrets);
}
