// Secret leak guard (ADR-041 decision 2; DW-023): before a task may move
// `running → awaiting-review`, its branch diff is scanned for exact vault
// secrets and known key patterns. A hit names only the file and line —
// never the secret value. Tests use fake keys only. Node built-ins only.
import { existsSync } from 'node:fs';
import { hardenedGitArgs, hardenedGitEnv, validateCheckoutGitDir } from '../checkout/index.ts';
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
 *
 * The last entry is the Failure Academy reserved fake format (design D9,
 * ADR-041): `dwfake_…` is a host-generated synthetic credential planted only
 * inside disposable labs, with no real vendor prefix. Recognising it here
 * means the vault leak guard flags it by file/line/kind only, and packs
 * carrying it refuse admission exactly like a real-format secret — while a
 * real-format hit is still refused with its true kind (never weakened).
 */
export const SECRET_PATTERNS: ReadonlyArray<{ kind: string; re: RegExp }> = [
  { kind: 'openai-key', re: /\bsk-[A-Za-z0-9_-]{10,}/g },
  { kind: 'google-api-key', re: /\bAIza[A-Za-z0-9_-]{10,}/g },
  { kind: 'github-token', re: /\bghp_[A-Za-z0-9]{20,}/g },
  { kind: 'slack-token', re: /\bxox[A-Za-z0-9-]{10,}/g },
  { kind: 'synthetic-fake-secret', re: /\bdwfake_[A-Za-z0-9]{16,}\b/g },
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
  // Lines left in the current hunk. Inside a hunk `+++ x` is an added line `++ x`, never a header.
  let oldLeft = 0;
  let newLeft = 0;
  let afterHunk = false;
  let previous = '';
  for (const rawLine of diff.split('\n')) {
    const prev = previous;
    previous = rawLine;
    if (rawLine.startsWith('diff ')) {
      // Hunk lines always carry a prefix, so this ends even a miscounted hunk.
      oldLeft = newLeft = 0;
      afterHunk = false;
      file = '';
      continue;
    }
    const inHunk = oldLeft > 0 || newLeft > 0;
    if (!inHunk) {
      if (rawLine.startsWith('+++ ') && (!afterHunk || prev.startsWith('--- '))) {
        const target = rawLine.slice(4).trim();
        file = target.startsWith('b/') ? target.slice(2) : target;
        continue;
      }
      if (rawLine.startsWith('index ') || rawLine.startsWith('--- ')) continue;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(rawLine);
    if (hunk) {
      oldLeft = Number(hunk[1] ?? 1);
      newLine = Number(hunk[2]);
      newLeft = Number(hunk[3] ?? 1);
      afterHunk = true;
      continue;
    }
    if (rawLine.startsWith('\\')) continue;
    if (rawLine.startsWith('+')) {
      const content = rawLine.slice(1);
      const lineNo = newLine;
      newLine += 1;
      newLeft -= 1;
      if (file === '' || file === '/dev/null') {
        if (!afterHunk) continue;
        file = '(unknown file)';
      }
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
    oldLeft -= 1;
    if (!rawLine.startsWith('-')) {
      newLeft -= 1;
      newLine += 1;
    }
  }
  return findings;
}

/** Why a branch diff could not be scanned (R-M04, #115). Safe to record. */
export type LeakScanUnavailableReason =
  | 'missing-checkout'
  | 'missing-base-ref'
  | 'git-failed'
  | 'runner-threw'
  | 'invalid-checkout'
  | 'no-repository';

/**
 * Outcome of scanning a task branch diff (R-M04, #115): either the diff was
 * actually scanned (`scanned`, findings possibly empty), or it could not be
 * scanned at all (`unavailable`, with a reason code and a detail naming
 * only paths, refs and exit statuses — never a secret value, diff text, or
 * git stderr). Callers MUST fail closed on `unavailable`: an empty findings
 * list is only clean when the status is `scanned`.
 */
export type LeakScanResult =
  | { status: 'scanned'; findings: LeakFinding[] }
  | { status: 'unavailable'; reason: LeakScanUnavailableReason; detail: string };

function unavailable(reason: LeakScanUnavailableReason, detail: string): LeakScanResult {
  return { status: 'unavailable', reason, detail };
}

/**
 * Scan a task branch's diff (`<baseRef>...HEAD`) in its checkout. A missing
 * checkout, a failed or throwing git run, or a checkout whose `.git` entry
 * fails validation returns `unavailable` — never an empty findings list that
 * looks like a clean scan (R-M04, #115).
 *
 * When `options.repositoryPath` is supplied, the checkout pointer
 * validation from #114 (`validateCheckoutGitDir`) runs before any host git;
 * a tampered pointer is `unavailable`/`invalid-checkout` and no git runs.
 *
 * A null/blank `baseRef` (legacy tasks created before the resolved base SHA
 * was recorded at checkout creation) falls back to the merge-base of the
 * checkout HEAD and the repository HEAD — the repository HEAD is resolved
 * to a commit in the trusted repository first, then `git merge-base` runs
 * in the (validated) checkout through the hardened runner — and the diff
 * scans against that. Only when the fallback also cannot run is the result
 * `unavailable`/`missing-base-ref` — still fail-closed, never a silent
 * clean pass.
 */
export function scanBranchDiff(
  checkoutPath: string,
  baseRef: string | null,
  secrets: readonly string[],
  options: {
    runner?: VaultCommandRunner | undefined;
    gitPath?: string | undefined;
    repositoryPath?: string | undefined;
  } = {},
): LeakScanResult {
  if (!existsSync(checkoutPath)) {
    return unavailable('missing-checkout', `checkout not found at ${checkoutPath}`);
  }
  if (options.repositoryPath !== undefined) {
    try {
      validateCheckoutGitDir(checkoutPath, options.repositoryPath);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'checkout pointer validation failed';
      return unavailable('invalid-checkout', detail);
    }
  }
  const runner = options.runner ?? defaultVaultRunner;
  const gitPath = options.gitPath ?? (existsSync('/usr/bin/git') ? '/usr/bin/git' : 'git');
  const env = hardenedGitEnv();
  // R-M04 (#115) correction: a task created without an explicit base ref has
  // none recorded (legacy rows). Derive the branch base lazily from the
  // merge-base of the checkout HEAD and the repository HEAD; today's serve
  // path records the resolved SHA at checkout creation, so this is only the
  // legacy fallback. If derivation also fails, still fail closed as
  // missing-base-ref.
  let effectiveBase:
    | { ok: true; ref: string }
    | { ok: false; result: LeakScanResult };
  if (baseRef !== null && baseRef.trim() !== '') {
    effectiveBase = { ok: true, ref: baseRef.trim() };
  } else if (options.repositoryPath === undefined || options.repositoryPath.trim() === '') {
    effectiveBase = {
      ok: false,
      result: unavailable(
        'missing-base-ref',
        `no base ref recorded for checkout ${checkoutPath} and no repository supplied for the merge-base fallback`,
      ),
    };
  } else {
    // Merge-base of the checkout HEAD and the *repository* HEAD: first
    // resolve the repository HEAD to a commit in the trusted repository
    // (it is not on the agent-writable checkout, so no hardened argv is
    // needed), then run merge-base in the (already validated) checkout.
    // A path is never passed where git expects a commit.
    let repositoryHeadSha: string | undefined;
    let headErrorName: string | undefined;
    let headStatus: number | undefined;
    try {
      const head = runner(
        gitPath,
        ['-C', options.repositoryPath, 'rev-parse', '--verify', 'HEAD^{commit}'],
        undefined,
        env,
      );
      headStatus = head.status;
      if (head.status === 0) repositoryHeadSha = (head.stdout ?? '').trim();
    } catch (err) {
      headErrorName = err instanceof Error ? err.name : 'Error';
    }
    let mergeBase: { status: number; stdout: string } | undefined;
    let mergeBaseErrorName: string | undefined;
    if (repositoryHeadSha !== undefined && repositoryHeadSha !== '') {
      try {
        mergeBase = runner(
          gitPath,
          hardenedGitArgs(['-C', checkoutPath, 'merge-base', 'HEAD', repositoryHeadSha]),
          undefined,
          env,
        );
      } catch (err) {
        mergeBaseErrorName = err instanceof Error ? err.name : 'Error';
      }
    }
    const sha = (mergeBase?.stdout ?? '').trim();
    if (headErrorName !== undefined) {
      effectiveBase = {
        ok: false,
        result: unavailable(
          'missing-base-ref',
          `no base ref recorded for checkout ${checkoutPath}; merge-base fallback runner threw (${headErrorName})`,
        ),
      };
    } else if (repositoryHeadSha === undefined || repositoryHeadSha === '') {
      effectiveBase = {
        ok: false,
        result: unavailable(
          'missing-base-ref',
          `no base ref recorded for checkout ${checkoutPath}; repository HEAD resolution exited ${headStatus ?? 'unknown'}`,
        ),
      };
    } else if (mergeBaseErrorName !== undefined) {
      effectiveBase = {
        ok: false,
        result: unavailable(
          'missing-base-ref',
          `no base ref recorded for checkout ${checkoutPath}; merge-base fallback runner threw (${mergeBaseErrorName})`,
        ),
      };
    } else if (mergeBase?.status === 0 && sha !== '') {
      effectiveBase = { ok: true, ref: sha };
    } else {
      effectiveBase = {
        ok: false,
        result: unavailable(
          'missing-base-ref',
          `no base ref recorded for checkout ${checkoutPath}; merge-base fallback exited ${mergeBase?.status ?? 'unknown'} with no base commit`,
        ),
      };
    }
  }
  if (!effectiveBase.ok) return effectiveBase.result;
  const diffBase = effectiveBase.ref;
  const args = hardenedGitArgs(['-C', checkoutPath, 'diff', '--no-color', '--text', `${diffBase}...HEAD`], { diff: true });
  let res: { status: number; stdout: string };
  try {
    res = runner(gitPath, args, undefined, env);
  } catch (err) {
    // Only the error name: a message could quote command output (a secret).
    const name = err instanceof Error ? err.name : 'Error';
    return unavailable('runner-threw', `git runner threw (${name}) while scanning ${checkoutPath} against ${diffBase}`);
  }
  if (res.status !== 0) {
    return unavailable('git-failed', `git diff exited ${res.status} while scanning ${checkoutPath} against ${diffBase}`);
  }
  return { status: 'scanned', findings: scanDiffText(res.stdout, secrets) };
}
