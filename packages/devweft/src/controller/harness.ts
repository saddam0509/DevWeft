import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from './index.ts';
import type { ControllerOptions } from './index.ts';
import type { Candidate } from '../models/index.ts';

export interface Harness {
  store: Store;
  controller: ReturnType<typeof createController>;
  setNow(v: number): void;
  path: string;
  dir: string;
  cleanup(): void;
  freeWorker(over?: Partial<Candidate>): Candidate;
}

const NOW0 = 1_700_000_000_000;

export function freeToolEntry() {
  return { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
}

export function harness(options: {
  now?: number;
  candidates?: ControllerOptions['candidates'];
  projects?: NonNullable<Parameters<typeof createController>[1]>['projects'];
  maxConcurrentGlobal?: number;
  maxConcurrentPerProject?: number;
  maxAttempts?: number;
  leaseTtlMs?: number;
  policy?: NonNullable<Parameters<typeof createController>[1]>['policy'];
  /** M9-02: leak-guard seam for completeTask refusal tests. */
  leakGuard?: ControllerOptions['leakGuard'];
  /** M9-02: checkout locator seam for the leak guard. */
  checkoutPathFor?: ControllerOptions['checkoutPathFor'];
  /** R-N15: integration merge seam for integrate() tests. */
  integration?: ControllerOptions['integration'];
  revert?: ControllerOptions['revert'];
  findRevert?: ControllerOptions['findRevert'];
} = {}): Harness {
  let now = options.now ?? NOW0;
  const dir = mkdtempSync(join(tmpdir(), 'devweft-m106-'));
  const path = join(dir, 'store.db');
  const store = openStore(path, { now: () => now });
  const controller = createController(store, {
    now: () => now,
    candidates: options.candidates ?? [freeWorkerCandidate()],
    projects: options.projects ?? [{ id: 'p1', trainingConsent: true }],
    policy: options.policy,
    maxConcurrentGlobal: options.maxConcurrentGlobal,
    maxConcurrentPerProject: options.maxConcurrentPerProject,
    maxAttempts: options.maxAttempts,
    leaseTtlMs: options.leaseTtlMs,
    leakGuard: options.leakGuard,
    checkoutPathFor: options.checkoutPathFor,
    integration: options.integration,
    revert: options.revert,
    findRevert: options.findRevert,
  });
  return {
    store,
    controller,
    setNow: (v: number) => { now = v; },
    path,
    dir,
    cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); },
    freeWorker: (over: Partial<Candidate> = {}) => freeWorkerCandidate(over),
  };
}

export function freeWorkerCandidate(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme',
    model: 'tool-1',
    entry: freeToolEntry(),
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
    ...over,
  };
}

export function completeTaskInput(id: string, over: Record<string, unknown> = {}) {
  return {
    id,
    projectId: 'p1',
    objective: 'Build the thing',
    acceptanceCriteria: 'Tests pass',
    ...over,
  };
}
