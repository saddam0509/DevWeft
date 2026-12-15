// The one shared redactor (ADR-033). Exact-match registered secrets first,
// then the built-in token shapes; every match becomes `[REDACTED:<kind>]`.

export interface Redactor {
  registerSecret(value: string): void;
  redact(text: string): string;
}

const SHAPES: ReadonlyArray<{ kind: string; re: RegExp }> = [
  { kind: 'private-key', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g },
  { kind: 'bearer', re: /Authorization:\s*Bearer\s+[A-Za-z0-9._~+/=-]+/gi },
  { kind: 'openai-key', re: /\bsk-[A-Za-z0-9_-]{10,}/g },
  { kind: 'github-token', re: /\bgithub_pat_[A-Za-z0-9_]{20,}/g },
  { kind: 'github-token', re: /\bghp_[A-Za-z0-9]{20,}/g },
  { kind: 'slack-token', re: /\bxox[A-Za-z0-9-]{10,}/g },
  { kind: 'aws-access-key', re: /\bAKIA[A-Z0-9]{16}\b/g },
  // Failure Academy reserved fake format (design D9, ADR-033/041): the
  // host-generated synthetic lab credential — no real vendor prefix — redacted
  // as its own kind so lab evidence and exports never carry its value.
  { kind: 'synthetic-fake-secret', re: /\bdwfake_[A-Za-z0-9]{16,}\b/g },
];

export function createRedactor(): Redactor {
  const secrets = new Set<string>();

  function registerSecret(value: string): void {
    if (typeof value !== 'string') return;
    if (value.trim() === '') return;
    secrets.add(value);
  }

  function redact(text: string): string {
    let out = text;
    // Exact-match registered secrets, longest first so overlapping secrets
    // redact deterministically.
    const ordered = [...secrets].sort((a, b) => b.length - a.length);
    for (const secret of ordered) {
      if (out.includes(secret)) {
        out = out.split(secret).join('[REDACTED:secret]');
      }
    }
    for (const { kind, re } of SHAPES) {
      out = out.replace(re, `[REDACTED:${kind}]`);
    }
    return out;
  }

  return { registerSecret, redact };
}
