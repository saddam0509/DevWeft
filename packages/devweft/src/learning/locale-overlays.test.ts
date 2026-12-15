// R-Q04f task 3.3 (learning-primitives-and-progress; DW-026; ADR-013/017/041;
// design D8; brief §7 Translation primitive): locale overlays keyed by stable
// primitive id with per-primitive labelled fallback. AC-30: a mid-instance
// switch keeps the same instance, ids and verified progress, the untranslated
// question shows the English fallback labelled as fallback, and no second
// copy of the base pack is installed. AC-15: with the registry unreachable and
// no model eligible, local content + deterministic validators work, cached
// metadata is labelled stale, and only network activities show unavailable.
// Tests run against a real temporary Store; no network, no inference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, type Store } from '../store/index.ts';
import { createLearningInstances, type LearningInstanceOutcome } from './instances.ts';
import { validatePrimitives, type PrimitivePack } from './primitives.ts';
import {
  BASE_LOCALE_FALLBACK_LABEL,
  LOCALIZED_LABEL,
  STALE_CACHE_LABEL,
  createLocaleOverlays,
  resolveLocaleView,
  validateLocaleOverlay,
  type LocaleOverlay,
  type LocaleOverlayValidation,
} from './locale-overlays.ts';
import type { CheckRunContext } from './checks.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-prim-locale-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function basePack(): PrimitivePack {
  const result = validatePrimitives({
    schemaVersion: 1,
    id: 'test.git-basics',
    primitives: [
      { id: 'git-basics.intro', kind: 'content-block', body: { title: 'Introduction', text: 'Welcome to git.' } },
      { id: 'git-basics.q1', kind: 'question', requires: ['git-basics.intro'], body: { responseType: 'choice', prompt: 'How do you save work?', validatorRef: 'git-basics.check1' } },
      { id: 'git-basics.check1', kind: 'validator-ref', body: { ref: 'learner-confirms' } },
      { id: 'git-basics.online', kind: 'lab', body: { title: 'Online lab', text: 'Fetch from the network.', network: 'true' } },
    ],
  });
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) throw new Error('fixture pack must validate');
  return result.pack;
}

/** The Bangla overlay: intro translated, q1 deliberately untranslated. */
function banglaOverlay(): LocaleOverlay {
  const result = validateLocaleOverlay({
    schemaVersion: 1,
    baseId: 'test.git-basics',
    locale: 'bn',
    entries: [
      { primitiveId: 'git-basics.intro', body: { title: 'ভূমিকা', text: 'গিটে স্বাগতম।' } },
    ],
  });
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) throw new Error('fixture overlay must validate');
  return result.overlay;
}

function pin(over: Record<string, unknown> = {}) {
  return {
    instanceId: 'inst-1',
    packId: 'test.git-basics',
    packVersion: '1.0.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: 'practice-with-hints' as const,
    projectRef: 'proj-1',
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' as const },
      { id: 'git-basics.q1', kind: 'question' as const },
      { id: 'git-basics.check1', kind: 'validator-ref' as const },
      { id: 'git-basics.online', kind: 'lab' as const },
    ],
    checkpointPrimitiveIds: ['git-basics.check1'],
    ...over,
  };
}

function okValue<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function setup(over: Record<string, unknown> = {}) {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  const instances = createLearningInstances(store);
  const pack = basePack();
  const overlays = createLocaleOverlays({
    instances,
    pack,
    overlays: [banglaOverlay()],
    checkpoint: (instanceId, patch) => {
      store.setLearningInstanceCheckpoint(instanceId, patch);
    },
  });
  okValue(instances.createInstance(pin(over)));
  return { dir, store, instances, pack, overlays };
}

function teardown(s: ReturnType<typeof setup>): void {
  s.store.close();
  cleanup(s.dir);
}

function checkContext(dir: string): CheckRunContext {
  return {
    projectDir: dir,
    runCommand: () => {
      throw new Error('deterministic stub: no command expected');
    },
    exists: () => false,
    fetchUrl: async () => ({ status: 200 }),
  };
}

/** Paths of every issue in a refused overlay validation (field-path style). */
function issuePaths(result: LocaleOverlayValidation): string[] {
  assert.equal(result.ok, false);
  if (result.ok) return [];
  return (result as { issues: Array<{ path: string }> }).issues.map((i) => i.path);
}

test('a valid overlay validates: stable-id keys, base and locale carried', () => {
  const result = validateLocaleOverlay({
    schemaVersion: 1,
    baseId: 'test.git-basics',
    locale: 'bn',
    entries: [
      { primitiveId: 'git-basics.intro', body: { title: 'ভূমিকা', text: 'গিটে স্বাগতম।' } },
      { primitiveId: 'git-basics.q1', body: { responseType: 'choice', prompt: 'আপনি কীভাবে কাজ সংরক্ষণ করেন?', validatorRef: 'git-basics.check1' } },
    ],
  }, basePack());
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.equal(result.overlay.baseId, 'test.git-basics');
  assert.equal(result.overlay.locale, 'bn');
  assert.equal(result.overlay.entries.length, 2);
});

test('overlay validation refuses bad language tags, wrong schema and unknown fields at their paths', () => {
  assert.ok(issuePaths(validateLocaleOverlay({ schemaVersion: 2, baseId: 'test.git-basics', locale: 'bn', entries: [] })).includes('schemaVersion'));
  assert.ok(issuePaths(validateLocaleOverlay({ schemaVersion: 1, baseId: 'test.git-basics', locale: 'BN!', entries: [] })).includes('locale'));
  assert.ok(issuePaths(validateLocaleOverlay({ schemaVersion: 1, baseId: 'not-namespaced', locale: 'bn', entries: [] })).includes('baseId'));
  assert.ok(issuePaths(validateLocaleOverlay({ schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn', entries: [], extra: 1 })).includes('extra'));
  assert.ok(issuePaths(validateLocaleOverlay({ schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn' })).includes('entries'));
});

test('overlay validation refuses malformed entries, duplicate and non-stable ids, executable bodies', () => {
  const dup = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [
      { primitiveId: 'git-basics.intro', body: { title: 'A' } },
      { primitiveId: 'git-basics.intro', body: { title: 'B' } },
    ],
  });
  assert.ok(issuePaths(dup).some((p) => p.includes('entries[1].primitiveId')));
  const badId = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'Intro', body: { title: 'A' } }],
  });
  assert.ok(issuePaths(badId).includes('entries[0].primitiveId'));
  const exec = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.intro', body: { title: 'A', script: 'alert(1)' } }],
  });
  assert.ok(issuePaths(exec).some((p) => p.includes('script')), JSON.stringify(exec));
  const emptyBody = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.intro', body: {} }],
  });
  assert.equal(emptyBody.ok, false);
});

test('a question overlay that changes responseType or validatorRef is refused (locale changes words, never behaviour)', () => {
  const changedType = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.q1', body: { responseType: 'ordering', prompt: 'প্রশ্ন', validatorRef: 'git-basics.check1' } }],
  }, basePack());
  assert.ok(issuePaths(changedType).some((p) => p.includes('responseType')), JSON.stringify(changedType));
  const changedRef = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.q1', body: { responseType: 'choice', prompt: 'প্রশ্ন', validatorRef: 'git-basics.other' } }],
  }, basePack());
  assert.ok(issuePaths(changedRef).some((p) => p.includes('validatorRef')), JSON.stringify(changedRef));
});

test('overlays for ref-carrying primitives are refused; unknown ids are refused when the base pack is known', () => {
  const refOverlay = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.check1', body: { ref: 'tests-pass' } }],
  }, basePack());
  assert.ok(issuePaths(refOverlay).some((p) => p.includes('entries[0].primitiveId')), JSON.stringify(refOverlay));
  const unknown = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'test.git-basics', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.nope', body: { title: 'A' } }],
  }, basePack());
  assert.ok(issuePaths(unknown).includes('entries[0].primitiveId'));
});

test('an overlay that does not name the base pack is refused when the base is known', () => {
  const wrongBase = validateLocaleOverlay({
    schemaVersion: 1, baseId: 'other.pack', locale: 'bn',
    entries: [{ primitiveId: 'git-basics.intro', body: { title: 'A' } }],
  }, basePack());
  assert.ok(issuePaths(wrongBase).includes('baseId'), JSON.stringify(wrongBase));
});

test('resolveLocaleView: translated primitive is localized, untranslated is the labelled base fallback (AC-30)', () => {
  const pack = basePack();
  const view = resolveLocaleView(pack, [banglaOverlay()], 'bn');
  assert.equal(view.locale, 'bn');
  assert.equal(view.overlaid, true);
  const byId = new Map(view.primitives.map((p) => [p.id, p] as const));
  assert.equal(byId.get('git-basics.intro')?.source, 'localized');
  assert.equal(byId.get('git-basics.intro')?.label, LOCALIZED_LABEL);
  const intro = byId.get('git-basics.intro');
  assert.equal((intro?.body as { title: string } | undefined)?.title, 'ভূমিকা');
  const q1 = byId.get('git-basics.q1');
  assert.equal(q1?.source, 'fallback');
  assert.equal(q1?.label, BASE_LOCALE_FALLBACK_LABEL);
  assert.equal(q1?.fallbackLocale, 'en');
  assert.equal((q1?.body as { prompt?: string } | undefined)?.prompt, 'How do you save work?', 'the English body is shown, labelled');
  assert.deepEqual(view.missingTranslationIds, ['git-basics.q1', 'git-basics.check1', 'git-basics.online']);
  assert.deepEqual(view.primitives.map((p) => p.id), pack.primitives.map((p) => p.id), 'ids and order are the base pack ids');
});

test('resolveLocaleView at the base locale (or an uninstalled locale) is plain base, no fallback labels', () => {
  const pack = basePack();
  assert.ok(BASE_LOCALE_FALLBACK_LABEL.includes('fallback'));
  const base = resolveLocaleView(pack, [banglaOverlay()], 'en');
  assert.equal(base.overlaid, false);
  assert.ok(base.primitives.every((p) => p.source === 'base'));
  assert.deepEqual(base.missingTranslationIds, []);
  const uninstalled = resolveLocaleView(pack, [banglaOverlay()], 'fr');
  assert.equal(uninstalled.overlaid, false);
  assert.ok(uninstalled.primitives.every((p) => p.source === 'base'));
});

test('AC-30: switching locale mid-instance keeps instance, ids and verified progress; no duplicate base installed', async () => {
  const s = setup();
  try {
    okValue(s.instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro', evidenceRefs: ['ev-intro-1'], verified: true,
    }));
    okValue(s.instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.q1', assistanceMode: 'practice-with-hints', outcome: 'attempted',
    }));
    const before = okValue(s.instances.getInstance('inst-1'));

    const switched = okValue(s.overlays.switchLocale('inst-1', 'bn'));
    assert.equal(switched.previousLocale, 'en');
    assert.equal(switched.locale, 'bn');
    assert.deepEqual(switched.progress, before.derived.progress);

    const after = okValue(s.instances.getInstance('inst-1'));
    assert.equal(after.instance.instanceId, before.instance.instanceId, 'same instance');
    assert.equal(after.instance.packId, before.instance.packId);
    assert.equal(after.instance.packDigest, before.instance.packDigest);
    assert.equal(after.instance.rubricVersion, before.instance.rubricVersion);
    assert.equal(after.instance.locale, 'en', 'the creation pin keeps its locale; the switch is display state');
    assert.deepEqual(after.evidence, before.evidence, 'evidence rows untouched by a locale switch');
    assert.deepEqual(after.attempts, before.attempts, 'attempt rows untouched by a locale switch');
    assert.deepEqual(after.primitives, before.primitives, 'pinned primitives identical: no duplicate base, no reset');
    assert.deepEqual(after.derived.progress, before.derived.progress, 'verified progress continues');
    assert.equal(after.derived.nextEligiblePrimitiveId, before.derived.nextEligiblePrimitiveId);
    assert.equal(s.overlays.effectiveLocale('inst-1'), 'bn');

    // The Bangla view: intro localized, the untranslated question labelled fallback.
    const view = okValue(s.overlays.viewFor('inst-1'));
    assert.equal(view.locale, 'bn');
    const q1 = view.primitives.find((p) => p.id === 'git-basics.q1');
    assert.equal(q1?.source, 'fallback');
    assert.equal(q1?.label, BASE_LOCALE_FALLBACK_LABEL);
    assert.ok(view.missingTranslationIds.includes('git-basics.q1'));

    // Switching back restores the base view; progress still intact.
    okValue(s.overlays.switchLocale('inst-1', 'en'));
    assert.equal(s.overlays.effectiveLocale('inst-1'), 'en');
    const back = okValue(s.instances.getInstance('inst-1'));
    assert.deepEqual(back.derived.progress, before.derived.progress);
    assert.deepEqual(back.evidence, before.evidence);
  } finally {
    teardown(s);
  }
});

test('switchLocale refuses honestly: unknown instance/locale, archived instance, missing checkpoint writer', () => {
  const s = setup();
  try {
    const missing = s.overlays.switchLocale('nope', 'bn');
    assert.equal(missing.status, 'refused');
    if (missing.status === 'refused') assert.equal(missing.reason, 'no-instance');

    const unknown = s.overlays.switchLocale('inst-1', 'xx' as never);
    assert.equal(unknown.status, 'refused');
    assert.equal(s.overlays.effectiveLocale('inst-1'), 'en', 'a refused switch changes nothing');

    okValue(s.instances.setLifecycleOverlay('inst-1', 'archived'));
    const archived = s.overlays.switchLocale('inst-1', 'bn');
    assert.equal(archived.status, 'refused');
    if (archived.status === 'refused') assert.equal(archived.reason, 'invalid-transition');
  } finally {
    teardown(s);
  }
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    const noWriter = createLocaleOverlays({ instances, pack: basePack(), overlays: [banglaOverlay()] });
    const refused = noWriter.switchLocale('inst-1', 'bn');
    assert.equal(refused.status, 'refused');
    if (refused.status === 'refused') assert.equal(refused.reason, 'invalid-input');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('AC-15: offline deterministic run from local content — validators work, stale cache labelled, network unavailable', async () => {
  const s = setup();
  try {
    const ctx = checkContext(s.dir);
    // Registry unreachable, no model eligible, overlays served from the local
    // cache: the view says so, explicitly.
    const offline = okValue(s.overlays.viewFor('inst-1', { online: false, cachedAt: 1_700_000_000_000 }));
    assert.equal(offline.stale, true);
    assert.equal(offline.staleLabel, STALE_CACHE_LABEL);
    assert.match(STALE_CACHE_LABEL, /stale/i);
    assert.equal(offline.cachedAt, 1_700_000_000_000);
    // Deterministic reading + authored question work from local content.
    const intro = offline.primitives.find((p) => p.id === 'git-basics.intro');
    assert.ok(intro, 'local reading is present offline');
    const q1 = offline.primitives.find((p) => p.id === 'git-basics.q1');
    assert.equal(q1?.source, 'base', 'the base locale question is local content, not a network fetch');
    // Only the network activity shows unavailable.
    const lab = offline.primitives.find((p) => p.id === 'git-basics.online');
    assert.equal(lab?.availability, 'unavailable');
    assert.ok(lab?.unavailableReason?.includes('network'));
    assert.equal(intro?.availability, 'available');
    // The deterministic validator runs offline against local content.
    const run = await s.overlays.runDeterministicValidator(
      { instanceId: 'inst-1', primitiveId: 'git-basics.check1', ref: 'learner-confirms', params: { confirmed: true }, checkContext: ctx },
    );
    assert.equal(run.status, 'ok', JSON.stringify(run));
    if (run.status === 'ok') assert.equal(run.verified, true);
    // Online, the same view is not stale and the lab is available.
    const online = okValue(s.overlays.viewFor('inst-1', { online: true }));
    assert.equal(online.stale, false);
    assert.equal(online.primitives.find((p) => p.id === 'git-basics.online')?.availability, 'available');
  } finally {
    teardown(s);
  }
});

test('the effective locale comes from the checkpoint switch, else the creation pin', () => {
  const s = setup({ locale: 'bn' });
  try {
    assert.equal(s.overlays.effectiveLocale('inst-1'), 'bn', 'the pin locale applies before any switch');
    okValue(s.overlays.switchLocale('inst-1', 'en'));
    assert.equal(s.overlays.effectiveLocale('inst-1'), 'en');
    assert.throws(() => s.overlays.effectiveLocale('nope'), /no learning instance/);
  } finally {
    teardown(s);
  }
});
