import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { loadConfig } from '../config/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { Candidate } from '../models/index.ts';
import {
  APARTMENT_CHAPTER_HINTS,
  APARTMENT_GLOSSARY,
  APARTMENT_STAKEHOLDER_BRIEFS,
  APARTMENT_STAKEHOLDER_BRIEF_IDS,
  buildApartmentFixturePack,
  chapterContentPath,
  createLearning,
  loadMissionPack,
  stakeholderBriefMarkdown,
  SCRIPTED_INTERVIEW_LABEL,
  type ExplanationModel,
  type LoadMissionOutcome,
} from './index.ts';
// Flagship pack content (learning-paths tasks 4.2 + 4.3; DW-026; design
// D3/D4/D7): stakeholder briefs for manager, resident and committee member,
// ten real chapters carrying graduated hints, a glossary and local/hosted
// route text, all fictional/synthetic and loaded through the pack loader.
// (Task 4.1's fixtures shipped earlier via apartment-maintenance-mission
// task 2.1 in apartment-fixtures.ts; this file proves the content layer on
// top of them through the same loader.)

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function loaded(outcome: LoadMissionOutcome): Extract<LoadMissionOutcome, { status: 'loaded' }> {
  assert.equal(outcome.status, 'loaded', outcome.status === 'refused' ? outcome.detail : '');
  return outcome as Extract<LoadMissionOutcome, { status: 'loaded' }>;
}

function chapterText(packDir: string, content: string): string {
  return readFileSync(join(packDir, ...content.split('/')), 'utf8');
}

const CHAPTER_IDS = [
  'problem-discovery',
  'research',
  'product-planning',
  'specification',
  'design',
  'architecture-and-resources',
  'git-and-implementation',
  'test-and-secure',
  'run-or-deploy',
  'operate',
] as const;

test('(4.2) exactly three stakeholder briefs: manager, resident, committee member', () => {
  assert.deepEqual([...APARTMENT_STAKEHOLDER_BRIEF_IDS], ['building-manager', 'resident', 'committee-member']);
  assert.deepEqual(
    APARTMENT_STAKEHOLDER_BRIEFS.map((b) => b.id),
    ['building-manager', 'resident', 'committee-member'],
  );
  assert.deepEqual(
    APARTMENT_STAKEHOLDER_BRIEFS.map((b) => b.role),
    ['manager', 'resident', 'committee'],
  );
});

test('(4.2) each brief matches its fictional fixture person and carries D4 fields', () => {
  const byId = new Map(APARTMENT_STAKEHOLDER_BRIEFS.map((b) => [b.id, b]));
  // Names match the fixture building directory (apartment-fixtures.ts).
  assert.equal(byId.get('building-manager')?.name, 'Tomasz Nowak');
  assert.equal(byId.get('resident')?.name, 'Nadia Rahman');
  assert.equal(byId.get('resident')?.apartment, '4B');
  assert.equal(byId.get('committee-member')?.name, 'Priya Nair');
  for (const brief of APARTMENT_STAKEHOLDER_BRIEFS) {
    assert.ok(brief.goals.length >= 2, `${brief.id}: at least two goals`);
    assert.ok(brief.pains.length >= 2, `${brief.id}: at least two pains`);
    assert.ok(brief.knownFacts.length >= 2, `${brief.id}: known facts stated`);
    assert.ok(brief.revealsWhenAsked.length >= 1, `${brief.id}: facts revealed only when asked (D4)`);
    assert.ok(brief.scriptedAnswers.length >= 2, `${brief.id}: scripted interview answers bundled`);
    for (const a of brief.scriptedAnswers) {
      assert.ok(a.question.length > 0 && a.answer.length > 0, `${brief.id}: scripted Q&A complete`);
    }
    for (const list of [brief.goals, brief.pains, brief.knownFacts, brief.revealsWhenAsked]) {
      for (const s of list) assert.ok(s.trim().length > 0, `${brief.id}: no empty entries`);
    }
  }
});

test('(4.2) briefs are fictional-only: no contact data, URLs or real identifiers', () => {
  const text = JSON.stringify(APARTMENT_STAKEHOLDER_BRIEFS);
  assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, 'no email addresses');
  assert.doesNotMatch(text, /\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/, 'no phone numbers');
  assert.doesNotMatch(text, /https?:\/\//i, 'no URLs');
  // The rendered pack brief files state the fictional basis to the learner.
  for (const brief of APARTMENT_STAKEHOLDER_BRIEFS) {
    assert.match(stakeholderBriefMarkdown(brief), /fictional/i, `${brief.id}: brief file states its fictional basis`);
  }
});

test('(4.2) a brief plugs into the interview seam: no eligible model serves its scripted answers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-content-'));
  dirs.push(dir);
  const userFile = join(dir, 'config', 'config.json');
  mkdirSync(join(dir, 'config'), { recursive: true });
  writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', preset: 'student' }));
  const calls: Array<{ provider: string; model: string; prompt: string }> = [];
  const model: ExplanationModel = {
    async generate(input) {
      calls.push(input);
      return 'should not be called';
    },
  };
  const config = loadConfig({ userFile });
  const knowledge = createKnowledgeIndex({
    dataRoot: join(dir, 'data'),
    projectRoot: () => undefined,
  });
  const learning = createLearning({ config, knowledge, explanation: model, now: () => 1_700_000_000_000 });
  const brief = APARTMENT_STAKEHOLDER_BRIEFS.find((b) => b.id === 'building-manager');
  assert.ok(brief);
  const outcome = await learning.interview({
    personaId: brief.id,
    personaName: brief.name,
    topic: brief.scriptedAnswers[0]?.question ?? '',
    scriptedAnswers: brief.scriptedAnswers,
    candidates: [] as readonly Candidate[],
  });
  assert.equal(calls.length, 0, 'zero provider calls on the scripted path');
  assert.equal(outcome.status, 'scripted');
  if (outcome.status !== 'scripted') return;
  assert.equal(outcome.label, SCRIPTED_INTERVIEW_LABEL);
  assert.deepEqual(outcome.answers, brief.scriptedAnswers, 'the shipped brief answers are served verbatim');
});

test('(4.3) hints: one graduated ladder per chapter, all five rungs, chapter-specific', () => {
  assert.deepEqual(
    APARTMENT_CHAPTER_HINTS.map((h) => h.chapterId),
    [...CHAPTER_IDS],
    'hints cover the ten chapters in pack order',
  );
  const rungs = ['question', 'concept', 'targetedHint', 'partialExample', 'walkthrough'] as const;
  const seen = new Set<string>();
  for (const hints of APARTMENT_CHAPTER_HINTS) {
    for (const rung of rungs) {
      const text = hints[rung];
      assert.ok(typeof text === 'string' && text.trim().length > 0, `${hints.chapterId}.${rung} present`);
      assert.ok(!seen.has(text), `${hints.chapterId}.${rung} is chapter-specific, not boilerplate`);
      seen.add(text);
    }
  }
});

test('(4.3) glossary defines the mission vocabulary learners meet', () => {
  assert.ok(APARTMENT_GLOSSARY.length >= 10, 'glossary has at least ten terms');
  const terms = APARTMENT_GLOSSARY.map((g) => g.term);
  assert.equal(new Set(terms).size, terms.length, 'glossary terms are unique');
  for (const g of APARTMENT_GLOSSARY) {
    assert.ok(g.term.trim().length > 0 && g.definition.trim().length > 0, `${g.term}: definition present`);
  }
  for (const required of ['stakeholder', 'MVP', 'lifecycle', 'deadline', 'audit trail', 'evidence', 'local route', 'hosted route', 'integer minor units', 'backup and restore', 'PWA']) {
    assert.ok(terms.includes(required), `glossary defines "${required}"`);
  }
});

test('(4.3) the pack loads through the loader and every chapter resolves', () => {
  const { packDir } = buildApartmentFixturePack();
  dirs.push(dirname(packDir));
  const mission = loaded(loadMissionPack(packDir)).mission;
  assert.equal(mission.id, 'apartment-maintenance-001');
  assert.deepEqual(mission.chapters.map((c) => c.id), [...CHAPTER_IDS]);
  for (const chapter of mission.chapters) {
    const resolved = chapterContentPath(mission, packDir, chapter.id);
    assert.ok(resolved !== null, `${chapter.id}: chapter resolves`);
    assert.ok(existsSync(resolved as string), `${chapter.id}: resolved content file exists`);
  }
  assert.equal(chapterContentPath(mission, packDir, 'no-such-chapter'), null, 'unknown chapter does not resolve');
});

test('(4.3) chapters carry real content: goal text, evidence, hints; no placeholders', () => {
  const { packDir } = buildApartmentFixturePack();
  dirs.push(dirname(packDir));
  const mission = loaded(loadMissionPack(packDir)).mission;
  const hintByChapter = new Map(APARTMENT_CHAPTER_HINTS.map((h) => [h.chapterId, h]));
  for (const chapter of mission.chapters) {
    const text = chapterText(packDir, chapter.content);
    assert.ok(text.length > 500, `${chapter.id}: real chapter body, not a stub (${text.length} chars)`);
    assert.doesNotMatch(text, /Synthetic fixture content for Sunnybank House \(fictional names only\)\.\nWork through this chapter/, `${chapter.id}: placeholder body replaced`);
    assert.match(text, /## Hints/, `${chapter.id}: hints section present`);
    const hints = hintByChapter.get(chapter.id);
    assert.ok(hints, `${chapter.id}: hints data present`);
    for (const rung of ['question', 'concept', 'targetedHint', 'partialExample', 'walkthrough'] as const) {
      assert.ok(text.includes(hints[rung]), `${chapter.id}: ${rung} hint text in chapter body`);
    }
    for (const evidence of chapter.evidence) {
      assert.ok(text.includes(evidence), `${chapter.id}: evidence "${evidence}" named in body`);
    }
    assert.match(text, /synthetic|fictional/i, `${chapter.id}: fictional basis stated`);
    assert.doesNotMatch(text, /https?:\/\//i, `${chapter.id}: no external references`);
  }
});

test('(4.2/4.3) chapter 2 carries the briefs; brief and glossary files ship in the pack', () => {
  const { packDir } = buildApartmentFixturePack();
  dirs.push(dirname(packDir));
  const mission = loaded(loadMissionPack(packDir)).mission;
  const research = mission.chapters.find((c) => c.id === 'research');
  assert.ok(research);
  const researchText = chapterText(packDir, research.content);
  const fileByRole: Record<string, string> = {
    'building-manager': 'briefs/manager.md',
    resident: 'briefs/resident.md',
    'committee-member': 'briefs/committee.md',
  };
  for (const brief of APARTMENT_STAKEHOLDER_BRIEFS) {
    assert.ok(researchText.includes(brief.name), `research chapter presents ${brief.name}`);
    for (const goal of brief.goals) {
      assert.ok(researchText.includes(goal), `research chapter carries a ${brief.id} goal`);
    }
    const rel = fileByRole[brief.id];
    assert.ok(rel, `${brief.id}: pack file mapped`);
    const briefPath = join(packDir, ...rel.split('/'));
    assert.ok(existsSync(briefPath), `${brief.id}: ${rel} ships in the pack`);
    const briefText = readFileSync(briefPath, 'utf8');
    assert.ok(briefText.includes(brief.name), `${rel}: names the persona`);
    assert.match(briefText, /Goals|goal/i, `${rel}: goals section`);
    assert.match(briefText, /revealed only when asked/i, `${rel}: reveal-when-asked facts marked`);
  }
  const glossaryPath = join(packDir, 'glossary.md');
  assert.ok(existsSync(glossaryPath), 'glossary.md ships in the pack');
  const glossaryText = readFileSync(glossaryPath, 'utf8');
  for (const g of APARTMENT_GLOSSARY) {
    assert.ok(glossaryText.includes(g.term), `glossary.md defines "${g.term}"`);
  }
});

test('(4.3/D7) local and hosted route text in architecture and run chapters', () => {
  const { packDir } = buildApartmentFixturePack();
  dirs.push(dirname(packDir));
  const mission = loaded(loadMissionPack(packDir)).mission;
  const textOf = (id: string): string => {
    const ch = mission.chapters.find((c) => c.id === id);
    assert.ok(ch, `${id} exists`);
    return chapterText(packDir, ch.content);
  };
  const architecture = textOf('architecture-and-resources');
  assert.match(architecture, /## Local route/, 'architecture chapter has a local route section');
  assert.match(architecture, /## Hosted route/, 'architecture chapter has a hosted route section');
  assert.match(architecture, /SQLite/, 'local route names SQLite (D7)');
  assert.match(architecture, /PWA/, 'reference path names the PWA (D7)');
  assert.match(architecture, /Google Drive.*backup|backup.*Google Drive/i, 'Drive is backup-only (D7)');
  assert.match(architecture, /approval/i, 'hosted route stays approval-gated');
  const run = textOf('run-or-deploy');
  assert.match(run, /## Local route/, 'run chapter has a local route section');
  assert.match(run, /## Hosted route/, 'run chapter has a hosted route section');
  assert.match(run, /completed \(local\)/, 'run chapter names the distinct local completion label');
  assert.match(run, /synthetic/i, 'run chapter keeps synthetic data');
});
