import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from '../config/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import {
  createLearning,
  SCRIPTED_INTERVIEW_LABEL,
  type ExplanationModel,
  type ScriptedAnswer,
} from './index.ts';

// Task 2.1 (DW-026; ADR-021/029; design D4): stakeholder interviews run only
// on a model eligible under the spend policy; with no eligible model the
// scripted answers are shown, labelled exactly
// "scripted (no free model available)", and no provider call is made.
// Every model/config/knowledge input is a stubbed seam: no network, no
// inference, and nothing ever fails open to an ineligible/paid model.

const SCHEMA = 'urn:devweft:schema:config:v1';
const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture(user?: object): { userFile: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-interview-'));
  dirs.push(dir);
  const userFile = join(dir, 'config', 'config.json');
  mkdirSync(join(dir, 'config'), { recursive: true });
  writeFileSync(userFile, JSON.stringify(user ?? { $schema: SCHEMA, preset: 'student' }));
  return { userFile, dir };
}

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const noCostEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };

const candidate = (entry: ModelEntry, over: Partial<Candidate> = {}): Candidate => ({
  provider: 'acme',
  model: 'free-1',
  entry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
  ...over,
});

const freeCandidate = candidate(freeEntry);
const paidCandidate = candidate(paidEntry, { provider: 'acme', model: 'paid-1' });
const unknownCandidate = candidate(noCostEntry, { provider: 'acme', model: 'unknown-1' });

function stubModel(text = 'As manager: we log repairs in the group chat.', throwError?: unknown): { model: ExplanationModel; calls: Array<{ provider: string; model: string; prompt: string }> } {
  const calls: Array<{ provider: string; model: string; prompt: string }> = [];
  const model: ExplanationModel = {
    async generate(input) {
      calls.push(input);
      if (throwError !== undefined) throw throwError;
      return text;
    },
  };
  return { model, calls };
}

function learningWith(userFile: string, dir: string, model?: ExplanationModel) {
  const config = loadConfig({ userFile });
  const knowledge = createKnowledgeIndex({
    dataRoot: join(dir, 'data'),
    projectRoot: (projectId) => (projectId === 'p1' ? join(dir, 'repo') : undefined),
  });
  const learning = createLearning({ config, knowledge, ...(model ? { explanation: model } : {}), now: () => 1_700_000_000_000 });
  return { learning, knowledge, config };
}

// The building-manager scripted brief (design D4; shipped briefs are task
// 4.2 — this is the test-local fixture).
const SCRIPTED: ScriptedAnswer[] = [
  { question: 'How are repairs logged today?', answer: 'Residents message the group chat; I keep a mental list.' },
  { question: 'What happens when a visit is missed?', answer: 'We find out only when the resident complains again.' },
];

function interviewInput(candidates: readonly Candidate[]) {
  return {
    personaId: 'building-manager',
    personaName: 'Tomasz Nowak (Manager)',
    topic: 'What happens when a repair visit is missed?',
    scriptedAnswers: SCRIPTED,
    candidates,
  };
}

test('(2.1) no eligible model: scripted answers shown, labelled exactly, zero provider calls', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.interview(interviewInput([]));
  assert.equal(outcome.status, 'scripted');
  assert.equal(calls.length, 0, 'no provider call is made');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, 'scripted (no free model available)');
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
  assert.equal(outcome.personaId, 'building-manager');
  assert.deepEqual(outcome.answers, SCRIPTED, 'the scripted answers are shown verbatim');
});

test('(2.1) paid/unknown-only candidates under free-only never reach the model seam', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.interview(interviewInput([paidCandidate, unknownCandidate]));
  assert.equal(outcome.status, 'scripted');
  assert.equal(calls.length, 0, 'an ineligible/paid model is never called');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
});

test('(2.1) no model seam configured: scripted fallback, zero egress by construction', async () => {
  const { userFile, dir } = fixture();
  const { learning } = learningWith(userFile, dir);
  const outcome = await learning.interview(interviewInput([freeCandidate]));
  assert.equal(outcome.status, 'scripted', 'an unconfigured seam can never call a model');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
});

test('(2.1) eligible free model exists: interview routes through it exactly once, labelled generated', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.interview(interviewInput([paidCandidate, freeCandidate]));
  assert.equal(outcome.status, 'generated');
  assert.equal(calls.length, 1, 'exactly one call, to the eligible model only');
  assert.equal(calls[0]?.provider, 'acme');
  assert.equal(calls[0]?.model, 'free-1', 'the paid candidate ahead of it is skipped');
  assert.match(calls[0]?.prompt ?? '', /Tomasz Nowak/, 'the prompt names the persona');
  assert.match(calls[0]?.prompt ?? '', /missed/, 'the prompt carries the topic');
  if (outcome.status !== 'generated') return;
  assert.equal(outcome.label, 'generated');
  assert.equal(outcome.model, 'acme/free-1');
  assert.equal(outcome.personaId, 'building-manager');
  assert.equal(outcome.text, 'As manager: we log repairs in the group chat.');
  assert.equal(outcome.generatedAt, 1_700_000_000_000);
});

test('(2.1) limit-paused candidate falls back to scripted answers, no paid retry', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const paused = candidate(freeEntry, { account: { signedIn: true, pausedUntil: 1_700_000_060_000 } });
  const outcome = await learning.interview(interviewInput([paused, paidCandidate]));
  assert.equal(outcome.status, 'scripted');
  assert.equal(calls.length, 0, 'the paused model is never called and the paid one is not a fallback');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
});

test('(2.1) provider rejecting generation falls back to scripted answers instead of throwing or failing open', async () => {
  const { userFile, dir } = fixture();
  const { model, calls } = stubModel('unused', new Error('429 quota exhausted'));
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.interview(interviewInput([freeCandidate, paidCandidate]));
  assert.equal(calls.length, 1, 'exactly the one eligible model was tried; no paid retry');
  assert.equal(outcome.status, 'scripted', 'the rejection resolves to the labelled fallback, never a throw');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
  assert.deepEqual(outcome.answers, SCRIPTED);
});

test('(2.1) scripted answers are deep-copied: mutating the outcome cannot corrupt the brief', async () => {
  const { userFile, dir } = fixture();
  const { model } = stubModel();
  const { learning } = learningWith(userFile, dir, model);
  const outcome = await learning.interview(interviewInput([]));
  assert.equal(outcome.status, 'scripted');
  if (outcome.status !== 'scripted') return;
  outcome.answers[0]!.answer = 'tampered';
  assert.equal(SCRIPTED[0]?.answer, 'Residents message the group chat; I keep a mental list.');
});
