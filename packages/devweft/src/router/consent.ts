// Consent checks for free-model router sources (OpenSpec change free-model-router, task 3.7).
// Pure: node:crypto only, no I/O, no network.

import { createHash } from 'node:crypto';
import type { ConsentRecord, RouterSource } from './types.ts';

function digestInput(source: RouterSource): string {
  return JSON.stringify({
    id: source.id,
    terms: source.terms,
    dataUse: source.dataUse,
    restrictions: [...source.restrictions].sort(),
    warning: source.warning ?? '',
  });
}

export function consentNeeded(source: RouterSource): boolean {
  if (source.dataUse === 'may-train' || source.dataUse === 'logged') return true;
  if (source.restrictions.length > 0) return true;
  if (source.tier === 'low-trust') return true;
  if (source.warning !== undefined) return true;
  return false;
}

export function termsDigest(source: RouterSource): string {
  return createHash('sha256').update(digestInput(source), 'utf8').digest('hex');
}

export function consentValid(record: ConsentRecord | null, source: RouterSource): boolean {
  if (!consentNeeded(source)) return true;
  if (record === null) return false;
  if (record.sourceId !== source.id) return false;
  return record.termsDigest === termsDigest(source);
}

export function consentReasons(source: RouterSource): string[] {
  const reasons: string[] = [];
  if (source.dataUse === 'may-train') reasons.push('May train on your prompts');
  if (source.dataUse === 'logged') reasons.push('Logged by the provider');
  for (const restriction of [...source.restrictions].sort()) {
    switch (restriction) {
      case 'adult-only':
        reasons.push('Adults only');
        break;
      case 'no-eea-uk-ch':
        reasons.push('Not for EU, UK or Switzerland');
        break;
      case 'non-commercial':
        reasons.push('Not for commercial use');
        break;
      case 'evaluation-only':
        reasons.push('Evaluation only');
        break;
    }
  }
  if (source.tier === 'low-trust') reasons.push('Low-trust source');
  if (source.warning !== undefined) reasons.push(source.warning);
  return reasons;
}
