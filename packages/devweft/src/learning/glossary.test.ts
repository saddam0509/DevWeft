// learning-retention-and-knowledge task 3.3 (DW-026/DW-021; EDU-22; AC-30;
// ADR-013/025/041; design D5): glossary lookup composed beside the settled
// translation overlay loader (locale-overlays.ts, R-Q04f) — `bn`/`en` first,
// the original technical term always shown alongside its localized rendering,
// and an unlisted term shows the original only, labelled, never an invented
// translation. Locale switching keeps the same ids/rubric with labelled
// fallback and no duplicate base pack (the settled overlay view is composed
// over, never copied). Glossary entries are inert data. No network, no model.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { validatePrimitives } from './primitives.ts';
import {
  BASE_LOCALE_FALLBACK_LABEL,
  LOCALIZED_LABEL,
  resolveLocaleView,
  validateLocaleOverlay,
} from './locale-overlays.ts';
import {
  GLOSSARY_ORIGINAL_ONLY_LABEL,
  glossaryForLocaleView,
  lookupGlossaryTerm,
  lookupGlossaryTerms,
  validateGlossaryPack,
  type GlossaryPack,
} from './glossary.ts';

function banglaGlossary(): GlossaryPack {
  const result = validateGlossaryPack({
    schemaVersion: 1,
    baseId: 'test.git-basics',
    locale: 'bn',
    entries: [
      { term: 'repository', localized: 'রিপোজিটরি' },
      { term: 'commit', localized: 'কমিট' },
      { term: 'branch', localized: 'ব্রাঞ্চ' },
    ],
  });
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) throw new Error('fixture glossary must validate');
  return result.glossary;
}

function issuePaths(input: unknown): string[] {
  const result = validateGlossaryPack(input);
  assert.equal(result.ok, false, JSON.stringify(result));
  if (result.ok) return [];
  return (result as { issues: Array<{ path: string }> }).issues.map((i) => i.path);
}

test('a valid bn glossary validates as data: base id, locale and term pairs carried', () => {
  const g = banglaGlossary();
  assert.equal(g.baseId, 'test.git-basics');
  assert.equal(g.locale, 'bn');
  assert.deepEqual(g.entries.map((e) => e.term), ['repository', 'commit', 'branch']);
});

test('glossary validation refuses bad schema, locale tag, base id and unknown fields at their paths', () => {
  assert.ok(issuePaths({ schemaVersion: 2, baseId: 'test.git-basics', locale: 'bn', entries: [] }).includes('schemaVersion'));
  assert.ok(issuePaths({ schemaVersion: 1, baseId: 'test.git-basics', locale: 'BN!', entries: [] }).includes('locale'));
  assert.ok(issuePaths({ schemaVersion: 1, baseId: 'not-namespaced', locale: 'bn', entries: [] }).includes('baseId'));
  assert.ok(issuePaths({ schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn', entries: [], extra: 1 }).includes('extra'));
});

test('glossary validation refuses duplicate, empty and executable-shaped entries (data only)', () => {
  const dup = validateGlossaryPack({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [
      { term: 'commit', localized: 'কমিট' },
      { term: 'Commit', localized: 'কমিট' },
    ],
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.ok(dup.issues.some((i) => i.path.includes('entries[1].term')), JSON.stringify(dup));

  assert.ok(issuePaths({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ term: '  ', localized: 'কমিট' }],
  }).includes('entries[0].term'));
  assert.ok(issuePaths({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ term: 'commit', localized: '' }],
  }).includes('entries[0].localized'));
  // Entries are inert text: an executable field is an unknown field, refused.
  assert.ok(issuePaths({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ term: 'commit', localized: 'কমিট', script: 'alert(1)' }],
  }).some((p) => p.includes('script')));
});

test('listed term in bn: localized rendering shown with the original term always alongside', () => {
  const hit = lookupGlossaryTerm(banglaGlossary(), 'bn', 'commit');
  assert.equal(hit.term, 'commit', 'the original term is always present in the output');
  assert.equal(hit.localized, 'কমিট');
  assert.equal(hit.source, 'glossary');
  assert.equal(hit.label, LOCALIZED_LABEL);
  assert.ok(hit.display.includes('কমিট'), 'localized form shown');
  assert.ok(hit.display.includes('commit'), 'original term shown alongside');
});

test('unlisted term in bn shows the original only, labelled — never an invented translation', () => {
  const miss = lookupGlossaryTerm(banglaGlossary(), 'bn', 'rebase');
  assert.equal(miss.term, 'rebase');
  assert.equal(miss.localized, null);
  assert.equal(miss.source, 'original-only');
  assert.equal(miss.label, GLOSSARY_ORIGINAL_ONLY_LABEL);
  assert.equal(miss.display, 'rebase');
});

test('base locale (en) shows the original with no label; a locale with no glossary is labelled original-only', () => {
  const en = lookupGlossaryTerm(banglaGlossary(), 'en', 'commit');
  assert.equal(en.source, 'original');
  assert.equal(en.label, null);
  assert.equal(en.localized, null);
  assert.equal(en.display, 'commit');

  const fr = lookupGlossaryTerm(banglaGlossary(), 'fr', 'commit');
  assert.equal(fr.source, 'original-only');
  assert.equal(fr.label, GLOSSARY_ORIGINAL_ONLY_LABEL);
  assert.equal(fr.display, 'commit');

  const none = lookupGlossaryTerm(null, 'bn', 'commit');
  assert.equal(none.source, 'original-only');
  assert.equal(none.display, 'commit');
});

test('bulk lookup reports every unlisted term once, in order, and keeps originals', () => {
  const view = lookupGlossaryTerms(banglaGlossary(), 'bn', ['repository', 'rebase', 'commit', 'rebase', 'stash']);
  assert.deepEqual(view.terms.map((t) => t.term), ['repository', 'rebase', 'commit', 'rebase', 'stash']);
  assert.deepEqual(view.unlistedTerms, ['rebase', 'stash']);
  assert.ok(view.terms.every((t) => t.display.includes(t.term)), 'original term always shown');
});

test('AC-30 composition: glossary annotates the settled bn overlay view — same ids, labelled fallback, behaviour untouched', () => {
  const packResult = validatePrimitives({
    schemaVersion: 1,
    id: 'test.git-basics',
    primitives: [
      { id: 'git-basics.intro', kind: 'content-block', body: { title: 'Introduction', text: 'Welcome to git.' } },
      { id: 'git-basics.q1', kind: 'question', requires: ['git-basics.intro'], body: { responseType: 'choice', prompt: 'How do you save work in a repository?', validatorRef: 'git-basics.check1' } },
      { id: 'git-basics.check1', kind: 'validator-ref', body: { ref: 'learner-confirms' } },
    ],
  });
  assert.equal(packResult.ok, true, JSON.stringify(packResult));
  if (!packResult.ok) throw new Error('fixture pack must validate');
  const pack = packResult.pack;

  const overlayResult = validateLocaleOverlay({
    schemaVersion: 1,
    baseId: 'test.git-basics',
    locale: 'bn',
    entries: [
      { primitiveId: 'git-basics.intro', body: { title: 'ভূমিকা', text: 'গিটে স্বাগতম।' } },
    ],
  }, pack);
  assert.equal(overlayResult.ok, true, JSON.stringify(overlayResult));
  if (!overlayResult.ok) throw new Error('fixture overlay must validate');

  // The settled mechanism untouched: bn view has the localized intro and the
  // untranslated question as labelled base fallback — no duplicate base pack.
  const view = resolveLocaleView(pack, [overlayResult.overlay], 'bn');
  const q1 = view.primitives.find((p) => p.id === 'git-basics.q1');
  assert.equal(q1?.source, 'fallback');
  assert.equal(q1?.label, BASE_LOCALE_FALLBACK_LABEL);
  assert.equal(q1?.fallbackLocale, 'en');

  const annotated = glossaryForLocaleView(view, banglaGlossary(), {
    'git-basics.intro': ['repository'],
    'git-basics.q1': ['repository', 'rebase'],
  });

  // Same stable ids, same settled source/label — glossary only adds term help.
  assert.deepEqual(annotated.primitives.map((p) => p.id), pack.primitives.map((p) => p.id));
  const aIntro = annotated.primitives.find((p) => p.id === 'git-basics.intro');
  assert.equal(aIntro?.source, 'localized');
  assert.equal(aIntro?.label, LOCALIZED_LABEL);
  assert.equal(aIntro?.glossary[0]?.source, 'glossary');
  assert.ok(aIntro?.glossary[0]?.display.includes('repository'), 'original term stays visible in bn');

  const aQ1 = annotated.primitives.find((p) => p.id === 'git-basics.q1');
  assert.equal(aQ1?.source, 'fallback', 'settled fallback labelling preserved');
  assert.equal(aQ1?.label, BASE_LOCALE_FALLBACK_LABEL);
  assert.equal(aQ1?.glossary[0]?.source, 'glossary');
  assert.equal(aQ1?.glossary[1]?.source, 'original-only');
  assert.equal(aQ1?.glossary[1]?.display, 'rebase', 'unlisted term shows original only');
  assert.deepEqual(annotated.unlistedTerms, ['rebase']);

  // The question's behaviour is byte-identical across the switch: same
  // responseType and validatorRef (the rubric seam never changes with words).
  const body = q1?.body as { responseType?: string; validatorRef?: string } | undefined;
  assert.equal(body?.responseType, 'choice');
  assert.equal(body?.validatorRef, 'git-basics.check1');
});

test('glossary annotation at the base locale keeps settled labels and shows originals unlabelled', () => {
  const packResult = validatePrimitives({
    schemaVersion: 1,
    id: 'test.git-basics',
    primitives: [
      { id: 'git-basics.intro', kind: 'content-block', body: { title: 'Introduction', text: 'Welcome to git.' } },
    ],
  });
  assert.equal(packResult.ok, true, JSON.stringify(packResult));
  if (!packResult.ok) throw new Error('fixture pack must validate');
  const view = resolveLocaleView(packResult.pack, [], 'en');
  const annotated = glossaryForLocaleView(view, banglaGlossary(), { 'git-basics.intro': ['commit', 'rebase'] });
  assert.equal(annotated.primitives[0]?.source, 'base');
  assert.equal(annotated.primitives[0]?.label, null);
  assert.ok(annotated.primitives[0]?.glossary.every((t) => t.source === 'original' && t.label === null));
  assert.deepEqual(annotated.unlistedTerms, []);
});
