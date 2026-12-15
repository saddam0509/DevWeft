// Portfolio no-upload guarantee (learning-assessment-portfolio task 3.2,
// DW-023/DW-026; ADR-035 no unconfigured network, ADR-022 privacy; design
// D5). The portfolio export path makes no network call and works with
// GitHub declined or absent (QA-09): the local Markdown+JSON bundle is
// written only to caller-chosen local paths, no destination exists in the
// flow, and any later push still needs its own separate explicit approval.
//
// Scope honesty: the 3.1 export writer (`exportPortfolio`, parallel task)
// is not in this base, so this module deliberately does NOT duplicate it.
// It provides (a) the counting network seam the proof is asserted
// against — every egress primitive records an attempt and refuses — and
// (b) a minimal offline export envelope over the landed 2.1 assessment
// records and 2.3 attribution manifest copy, carrying `github`
// declined/absent/connected without ever contacting a destination.
// When the 3.1 writer lands, the same seam wraps its provider/network
// injectables and this envelope is superseded by that writer under review.
//
// This module imports no egress primitive at all (ADR-035): its only I/O
// is the local bundle write. Outcomes are values, never throws out of the
// export, mirroring assessment.ts / explain-back.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { buildExportManifest } from './attribution.ts';
import type { ArtefactAttribution } from './attribution.ts';
import type { StoredLearningAssessment } from '../store/index.ts';

/** One attempted egress through the counting seam. */
export interface NetworkAttempt {
  kind:
    | 'http-request'
    | 'tcp-connect'
    | 'dns-lookup'
    | 'provider-call'
    | 'git-push'
    | 'shell-run';
  /** Human-readable description of what the caller tried to reach. */
  target: string;
  /** Injected-clock timestamp of the attempt. */
  at: number;
}

/** Thrown by every egress primitive on the counting seam. */
export class NetworkDisabledError extends Error {
  readonly attempt: NetworkAttempt;

  constructor(attempt: NetworkAttempt) {
    super(`network disabled: refused ${attempt.kind} to "${attempt.target}" (no-upload guarantee, ADR-035)`);
    this.name = 'NetworkDisabledError';
    this.attempt = attempt;
  }
}

/**
 * The counting network seam an export path is proven against: every
 * method records exactly one attempt (stamped by the injected clock) and
 * then refuses with `NetworkDisabledError`. A caller that reaches zero
 * attempts has made no network call; any attempt fails loudly instead of
 * silently succeeding, so the zero count can never be an inert stub.
 */
export interface CountingNetworkSeam {
  fetch(url: string, init?: unknown): Promise<never>;
  connect(host: string, port: number): never;
  lookup(hostname: string): never;
  providerCall(provider: string, model: string, prompt: string): Promise<never>;
  gitPush(remote: string, branch: string): never;
  runCommand(command: string, args: readonly string[]): never;
  /** Total recorded attempts so far. */
  count(): number;
  /** The recorded attempts, in order (a copy). */
  attempts(): NetworkAttempt[];
}

/** Create the throwing counting seam. `now` defaults to a fixed epoch so
 *  attempt stamps stay deterministic in tests. */
export function createCountingNetworkSeam(now: () => number = () => 0): CountingNetworkSeam {
  const recorded: NetworkAttempt[] = [];
  function refuse(kind: NetworkAttempt['kind'], target: string): never {
    const attempt: NetworkAttempt = { kind, target, at: now() };
    recorded.push(attempt);
    throw new NetworkDisabledError(attempt);
  }
  return {
    fetch: (url) => Promise.reject(new NetworkDisabledError(record(url))) as Promise<never>,
    connect: (host, port) => refuse('tcp-connect', `${host}:${port}`),
    lookup: (hostname) => refuse('dns-lookup', hostname),
    providerCall: (provider, model) =>
      Promise.reject(new NetworkDisabledError(record(`${provider}/${model}`, 'provider-call'))) as Promise<never>,
    gitPush: (remote, branch) => refuse('git-push', `${remote} ${branch}`),
    runCommand: (command, args) => refuse('shell-run', [command, ...args].join(' ')),
    count: () => recorded.length,
    attempts: () => [...recorded],
  };
  function record(target: string, kind: NetworkAttempt['kind'] = 'http-request'): NetworkAttempt {
    const attempt: NetworkAttempt = { kind, target, at: now() };
    recorded.push(attempt);
    return attempt;
  }
}

/** Whether GitHub is connected — declined and absent both keep the local
 *  portfolio fully usable (QA-09); connected still uploads nothing here. */
export type GithubState = 'declined' | 'absent' | 'connected';

/** Why an offline export refused — closed set, stable for callers. */
export type OfflineExportRefusalReason = 'invalid-input';

/** Outcome of an offline export: a value, or a refusal with its reason. */
export type OfflineExportOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: OfflineExportRefusalReason; detail: string };

/** Input for `exportPortfolioOffline`: the landed assessment records and
 *  attribution manifest section, written to caller-chosen local paths. */
export interface OfflineExportInput {
  assessments: readonly StoredLearningAssessment[];
  attributions: readonly ArtefactAttribution[];
  markdownPath: string;
  jsonPath: string;
  /** Counting seam the caller asserts at zero after the export. */
  network?: CountingNetworkSeam | null;
  /** GitHub connection state; never a prerequisite (default `absent`). */
  github?: GithubState;
  /** Injected clock for the bundle's exported-at stamp. */
  now?: () => number;
}

/** The export report: destinations are always empty — export contacts
 *  nothing, whatever the GitHub state. */
export interface OfflineExportReport {
  status: 'exported';
  markdownPath: string;
  jsonPath: string;
  /** Artefact ids carried into the bundle (the selected set, in order). */
  includedArtefactIds: string[];
  /** Network attempts recorded by the seam during the export. */
  networkAttempts: number;
  /** Always empty: there is no upload destination in this flow. */
  destinations: string[];
  github: GithubState;
  /** GitHub is never required to complete an export. */
  githubActionRequired: false;
  /** Declining/absent GitHub never forces a sharing prompt. */
  sharingPromptForced: false;
  /** Any later push needs a separate explicit approval (spec). */
  laterPushRequiresSeparateApproval: true;
  /** Injected-clock export timestamp. */
  exportedAt: number;
}

function ok<T>(value: T): OfflineExportOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: OfflineExportRefusalReason, detail: string): OfflineExportOutcome<T> {
  return { status: 'refused', reason, detail };
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function renderMarkdown(
  assessments: readonly StoredLearningAssessment[],
  manifest: ReturnType<typeof buildExportManifest>,
  exportedAt: number,
): string {
  const lines: string[] = [
    '# Learning portfolio (local export)',
    '',
    `Exported at ${exportedAt}.`,
    'Local bundle: nothing was uploaded and no network destination was contacted (ADR-035).',
    '',
    '## Competencies',
    '',
  ];
  if (assessments.length === 0) lines.push('_No assessment records selected._', '');
  for (const record of assessments) {
    lines.push(
      `- ${record.competencyId}: level \`${record.level}\`, criterion \`${record.criterionId}\`, evidence ${record.evidenceHashes.length} record(s)${record.gapReason ? `, gap: ${record.gapReason}` : ''}`,
    );
  }
  lines.push('', '## Artefacts and contribution attribution', '');
  if (manifest.attributions.length === 0) lines.push('_No artefacts selected._', '');
  for (const entry of manifest.attributions) {
    lines.push(`### ${entry.artefactId} — learner contribution: ${entry.learnerContribution}`, '');
    for (const part of entry.learner) lines.push(`- learner: ${part.source}`);
    for (const part of entry.aiGenerated) lines.push(`- AI-generated: ${part.source}`);
    for (const part of entry.toolResult) lines.push(`- tool result: ${part.source}`);
    for (const part of entry.unattributed) lines.push(`- unattributed: ${part.source}`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Write the local portfolio bundle (Markdown + JSON manifest) for the
 * selected assessment records and attributions. This function makes no
 * network call by construction — it imports only local file writing and
 * reads nothing beyond its inputs — and it never consults `github` for
 * anything but reporting: declined, absent and connected all export
 * identically. Callers proving the guarantee pass their counting seam as
 * `network` and assert `report.networkAttempts === 0` afterwards.
 */
export function exportPortfolioOffline(input: OfflineExportInput): OfflineExportOutcome<OfflineExportReport> {
  if (!input || typeof input !== 'object') return refused('invalid-input', 'export needs an input');
  if (!Array.isArray(input.assessments)) return refused('invalid-input', 'export needs assessments as an array');
  if (!Array.isArray(input.attributions)) return refused('invalid-input', 'export needs attributions as an array');
  for (const field of ['markdownPath', 'jsonPath'] as const) {
    if (!nonEmpty(input[field])) return refused('invalid-input', `export needs a non-empty ${field}`);
  }
  if (input.markdownPath === input.jsonPath) {
    return refused('invalid-input', 'export needs distinct markdown and JSON paths');
  }
  const github: GithubState = input.github ?? 'absent';
  if (github !== 'declined' && github !== 'absent' && github !== 'connected') {
    return refused('invalid-input', `export: unknown github state "${String(input.github)}"`);
  }

  const exportedAt = (input.now ?? (() => Date.now()))();
  const manifest = buildExportManifest(input.attributions);
  const markdown = renderMarkdown(input.assessments, manifest, exportedAt);
  const json = `${JSON.stringify(
    {
      exportedAt,
      github,
      assessments: [...input.assessments],
      manifest,
    },
    null,
    2,
  )}\n`;

  try {
    mkdirSync(dirname(input.markdownPath), { recursive: true });
    mkdirSync(dirname(input.jsonPath), { recursive: true });
    writeFileSync(input.markdownPath, markdown, 'utf8');
    writeFileSync(input.jsonPath, json, 'utf8');
  } catch (err) {
    return refused('invalid-input', `export write failed: ${errText(err)}`);
  }

  return ok<OfflineExportReport>({
    status: 'exported',
    markdownPath: input.markdownPath,
    jsonPath: input.jsonPath,
    includedArtefactIds: manifest.attributions.map((entry) => entry.artefactId),
    networkAttempts: input.network?.count() ?? 0,
    destinations: [],
    github,
    githubActionRequired: false,
    sharingPromptForced: false,
    laterPushRequiresSeparateApproval: true,
    exportedAt,
  });
}
