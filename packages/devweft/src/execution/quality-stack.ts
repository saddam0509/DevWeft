// Default quality-stack prompt guidance (default-quality-stack-and-deploy-lifecycle;
// DW-008, DW-012, DW-013, DW-022; ADR-036, ADR-037). Pure, provider-neutral,
// bounded. Injected into every worker prompt; never changes global tool config.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ponytailRule, type PonytailLevel } from './ponytail.ts';
import { findOnPath } from './quality-tools.ts';

export interface QualityStackInput {
  hasOpenSpec: boolean;
  hasGraphify: boolean;
  /** Per-project level; default full. */
  ponytail?: PonytailLevel | undefined;
  approvedSkills?: readonly string[] | undefined;
}

/** Detect project capabilities from the checkout root (read-only existence checks). */
export function qualityStackForProject(root: string | null | undefined): QualityStackInput {
  if (root === null || root === undefined || root === '') return { hasOpenSpec: false, hasGraphify: false };
  return {
    hasOpenSpec: existsSync(join(root, 'openspec')),
    hasGraphify: existsSync(join(root, 'graphify-out', 'graph.json')) && findOnPath('graphify') !== null,
  };
}

export const QUALITY_STACK_MAX_CHARS = 2000;

/**
 * Build the concise default quality-stack section. Missing capabilities are
 * omitted honestly (no Graphify instruction when the graph does not exist).
 * Returns '' when no rule applies.
 */
export function buildQualityStack(input: QualityStackInput): string {
  const rules: string[] = [];
  if (input.hasOpenSpec) {
    rules.push('- OpenSpec: follow the linked change under openspec/changes/; tick a task only after you verify it.');
  }
  if (input.hasGraphify) {
    rules.push('- Graphify: before broad source reads, run `graphify query "<question>"` against graphify-out/graph.json; verify every finding in the source file.');
  }
  const ponytail = ponytailRule(input.ponytail ?? 'full');
  if (ponytail !== '') rules.push(`- ${ponytail}`);
  const skills = (input.approvedSkills ?? []).map((s) => s.trim()).filter((s) => s !== '').slice(0, 12);
  if (skills.length > 0) {
    rules.push(`- Approved skills only: ${skills.join(', ')}.`);
  }
  rules.push('- Completion evidence: list `Skills applied:` with evidence, and the exact test commands and results.');
  const text = ['Default quality stack:', ...rules].join('\n');
  return text.length > QUALITY_STACK_MAX_CHARS ? `${text.slice(0, QUALITY_STACK_MAX_CHARS - 20)}\n[quality stack cut]` : text;
}
