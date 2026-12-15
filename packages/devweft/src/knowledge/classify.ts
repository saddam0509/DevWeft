// Pure classification and exclusion predicates for index paths
// (knowledge-index spec; ADR-025). Paths here are always forward-slash
// relative paths (see sync.ts), so matching is platform-identical.

import type { KnowledgeKind } from './types.ts';

/** Directory segment names never descended into (spec: `.git`, dependency folders). */
const EXCLUDED_DIR_NAMES: ReadonlySet<string> = new Set([
  '.git',
  'node_modules',
  'vendor',
  'dist',
  'build',
  'target',
  '__pycache__',
  '.venv',
  'venv',
  '.next',
  '.cache',
  '.tox',
  '.pytest_cache',
  '.mypy_cache',
]);

export function isExcludedDirName(name: string): boolean {
  return EXCLUDED_DIR_NAMES.has(name);
}

/**
 * Secret-pattern paths (spec: `.env*`, private keys, certificates; ADR-025).
 * These files are never read and never stored.
 */
export function isSecretPath(relPath: string): boolean {
  const base = relPath.slice(relPath.lastIndexOf('/') + 1);
  if (base.startsWith('.env')) return true;
  if (/^id_(rsa|dsa|ecdsa|ed25519)(\..*)?$/.test(base)) return true;
  if (/\.(pem|key|crt|cer|p12|pfx|der)$/i.test(base)) return true;
  if (/\.keystore$/i.test(base)) return true;
  return false;
}

/** Code extensions indexed as kind `code` (gate-proven set plus common source trees). */
const CODE_EXTENSIONS: ReadonlySet<string> = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs',
  'py', 'rb', 'php', 'java', 'kt', 'kts', 'scala', 'swift', 'lua', 'pl', 'pm',
  'go', 'rs', 'c', 'h', 'cpp', 'hpp', 'cc', 'hh', 'cs', 'ex', 'exs', 'erl', 'hrl', 'hs',
  'sh', 'bash', 'zsh', 'ps1', 'sql', 'css', 'scss', 'less', 'html', 'htm', 'xml', 'vue', 'svelte',
  'json', 'toml', 'yaml', 'yml',
]);

const DOC_EXTENSIONS: ReadonlySet<string> = new Set(['md', 'markdown', 'rst', 'txt', 'adoc', 'csv', 'tsv']);

/**
 * Classify a forward-slash relative path into its content kind, or `null`
 * when the file matches no indexed class (spec: "Unknown content is not
 * indexed"). First match wins: spec > adr > doc > code.
 */
export function classifyPath(relPath: string): KnowledgeKind | null {
  const segments = relPath.split('/');
  const base = segments[segments.length - 1] ?? '';

  // Specs: an OpenSpec specs tree (root or nested change) or any `specs/` tree.
  for (let i = 0; i + 1 < segments.length; i += 1) {
    const seg = segments[i] as string;
    const next = segments[i + 1] as string;
    if (seg === 'specs' && next !== undefined) return 'spec';
    if (seg === 'openspec' && next === 'specs') return 'spec';
    if (seg === 'openspec' && next === 'changes') {
      // openspec/changes/<name>/specs/<capability>/spec.md
      for (let j = i + 2; j + 1 < segments.length; j += 1) {
        if (segments[j] === 'specs') return 'spec';
      }
    }
  }
  if (base === 'spec.md' && segments.length >= 2) return 'spec';

  // ADRs: a decisions directory, or the ADR-<n>- name convention.
  if (segments.includes('decisions') && /\.md$/i.test(base)) return 'adr';
  if (/^ADR-\d+-.*\.md$/i.test(base)) return 'adr';

  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  const ext = base.slice(dot + 1).toLowerCase();
  if (DOC_EXTENSIONS.has(ext)) return 'doc';
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  return null;
}
