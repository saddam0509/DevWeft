import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PACK_HOOK_FIELDS,
  PACK_KINDS,
  PACK_PERMISSION_KEYS,
  SUPPORTED_PACK_SCHEMA_MAJOR,
  checkPackModelUse,
  checkPackSchema,
  loadPackManifest,
  packPermissionFacts,
  shellPermittedForKind,
  validatePackManifest,
} from './index.ts';

// R-Q01b pack-manifest slice (task 1.1; DW-026; ADR-017/028): the pack.json
// envelope validator, schema-major refusal and closed kind enum. Scenarios
// named after openspec/changes/pack-manifest-and-compatibility/specs/pack-manifest.

type Raw = Record<string, unknown>;

function validMission(): Raw {
  return {
    schemaVersion: 1,
    id: 'official.apartment-management',
    version: '1.0.0',
    name: 'Apartment Management',
    type: 'mission',
    publisher: 'official',
    license: 'Apache-2.0',
    compatibility: { core: '>=0.1.0 <1.0.0' },
    locales: ['en'],
    level: 'beginner',
    estimatedMinutes: 120,
    entrypoint: 'README.md',
    dependencies: [],
    conflicts: [],
    requiresCapabilities: [],
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none' },
    resources: [{ id: 'intro', path: 'chapters/intro.md' }],
    offline: { reading: true, deterministicExercises: true, remoteAI: false },
  };
}

function paths(result: ReturnType<typeof validatePackManifest>): string[] {
  return result.ok ? [] : result.issues.map((i) => i.path);
}

test('Minimal valid mission pack (scenario: Minimal valid mission pack)', () => {
  const result = validatePackManifest(validMission());
  assert.equal(result.ok, true, JSON.stringify(result));
  if (result.ok) {
    assert.equal(result.pack.id, 'official.apartment-management');
    assert.equal(result.pack.version, '1.0.0');
    assert.equal(result.pack.type, 'mission');
    assert.equal(result.pack.compatibility.core, '>=0.1.0 <1.0.0');
    assert.deepEqual(result.pack.resources, [{ id: 'intro', path: 'chapters/intro.md' }]);
    assert.equal(result.pack.permissionsRequested.modelUse, 'none');
  }
});

test('Unknown field is refused (scenario: Unknown field is refused)', () => {
  const result = validatePackManifest({ ...validMission(), verified: true });
  assert.equal(result.ok, false);
  assert.ok(paths(result).includes('verified'), JSON.stringify(result));
});

test('Self-assigned trust is refused (scenario: Self-assigned trust is refused)', () => {
  for (const extra of [{ reviewState: 'verified' }, { sizeBytes: 1234 }, { digest: 'abc' }]) {
    const result = validatePackManifest({ ...validMission(), ...extra });
    assert.equal(result.ok, false, JSON.stringify(extra));
    assert.ok(paths(result).some((p) => p in extra), JSON.stringify(result));
  }
});

test('Non-object manifest yields a single $ issue (scenario: Non-object manifest)', () => {
  for (const bad of [null, 42, 'pack', [], [1, 2]]) {
    const result = validatePackManifest(bad);
    assert.equal(result.ok, false);
    if (!result.ok) assert.deepEqual(result.issues.map((i) => i.path), ['$']);
  }
});

test('Multiple faults, multiple issues (scenario: Multiple faults, multiple issues)', () => {
  const result = validatePackManifest({ ...validMission(), version: '1.2', surprise: true });
  assert.equal(result.ok, false);
  const ps = paths(result);
  assert.ok(ps.includes('version') && ps.includes('surprise'), ps.join(','));
});

test('Future schema refused before interpretation (scenario: Future schema)', () => {
  assert.equal(SUPPORTED_PACK_SCHEMA_MAJOR, 1);
  // Even with another field broken, the schema refusal must come alone.
  const result = validatePackManifest({ ...validMission(), schemaVersion: 2, version: 'garbage' });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(result.issues.map((i) => i.path), ['schemaVersion']);
    assert.match(result.issues[0]?.reason ?? '', /unsupported pack schema major 2 \(host supports 1\)/);
  }
  const check = checkPackSchema({ schemaVersion: 2 });
  assert.equal(check.ok, false);
  if (!check.ok) assert.equal(check.declaredMajor, 2);
});

test('Missing schema version fails at schemaVersion before other rules (scenario: Missing schema version)', () => {
  const raw = validMission();
  delete raw['schemaVersion'];
  const result = validatePackManifest({ ...raw, version: 'garbage' });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(result.issues.map((i) => i.path), ['schemaVersion']);
  }
  for (const bad of ['1', 1.5, 0, -1, null]) {
    const r = validatePackManifest({ ...validMission(), schemaVersion: bad });
    assert.equal(r.ok, false, `schemaVersion ${JSON.stringify(bad)}`);
    if (!r.ok) assert.ok(r.issues.some((i) => i.path === 'schemaVersion'));
  }
  assert.equal(checkPackSchema({ schemaVersion: 1 }).ok, true);
  assert.equal(checkPackSchema({}).ok, false);
});

test('Non-semver pack version fails at version requiring x.y.z (scenario: Non-semver pack version)', () => {
  for (const v of ['1.2', 'v1.2.3', '1.2.3-beta', '1.2.x', '']) {
    const result = validatePackManifest({ ...validMission(), version: v });
    assert.equal(result.ok, false, v);
    assert.ok(paths(result).includes('version'), v);
  }
});

test('Namespaced id required: publisher.slug lowercase (envelope)', () => {
  for (const id of ['no-dot', 'UPPER.case', 'a..b', '.slug', 'pub.', 'pub slug.x', '']) {
    const result = validatePackManifest({ ...validMission(), id });
    assert.equal(result.ok, false, id);
    assert.ok(paths(result).includes('id'), id);
  }
  assert.equal(validatePackManifest({ ...validMission(), id: 'community.team-course_v2' }).ok, true);
});

test('Malformed range fails at compatibility.core as unparseable (scenario: Malformed range)', () => {
  for (const core of ['~latest', '>=', '1.2', '>=1.0.0 || <2.0.0', '']) {
    const result = validatePackManifest({ ...validMission(), compatibility: { core } });
    assert.equal(result.ok, false, core);
    assert.ok(paths(result).includes('compatibility.core'), core);
  }
});

test('Compatibility object: unknown keys and bad learningRuntime range refused', () => {
  const unknown = validatePackManifest({
    ...validMission(),
    compatibility: { core: '>=0.1.0', runtime: '>=1.0.0' },
  });
  assert.equal(unknown.ok, false);
  assert.ok(paths(unknown).includes('compatibility.runtime'), JSON.stringify(unknown));

  const badRuntime = validatePackManifest({
    ...validMission(),
    compatibility: { core: '>=0.1.0', learningRuntime: 'latest' },
  });
  assert.equal(badRuntime.ok, false);
  assert.ok(paths(badRuntime).includes('compatibility.learningRuntime'));

  const missingCore = validatePackManifest({ ...validMission(), compatibility: {} });
  assert.equal(missingCore.ok, false);
  assert.ok(paths(missingCore).includes('compatibility.core'));
});

test('Unknown kind fails at type listing allowed kinds (scenario: Unknown kind)', () => {
  const result = validatePackManifest({ ...validMission(), type: 'hackathon' });
  assert.equal(result.ok, false);
  if (!result.ok) {
    const issue = result.issues.find((i) => i.path === 'type');
    assert.ok(issue, JSON.stringify(result));
    assert.ok(issue.reason.includes('mission') && issue.reason.includes('tool'), issue.reason);
  }
  for (const kind of PACK_KINDS) {
    const extra: Raw = kind === 'locale' ? { baseId: 'official.git-fundamentals', locale: 'bn' } : {};
    const r = validatePackManifest({ ...validMission(), type: kind, ...extra });
    assert.equal(r.ok, true, `${kind}: ${JSON.stringify(r)}`);
  }
});

test('Locale overlay references its base (scenario: Locale overlay references its base)', () => {
  const ok = validatePackManifest({
    ...validMission(),
    type: 'locale',
    baseId: 'official.git-fundamentals',
    locale: 'bn',
  });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  if (ok.ok) {
    assert.equal(ok.pack.baseId, 'official.git-fundamentals');
    assert.equal(ok.pack.locale, 'bn');
  }
  for (const bad of [
    { type: 'locale', locale: 'bn' },
    { type: 'locale', baseId: 'official.git-fundamentals' },
    { type: 'locale', baseId: 'not-namespaced', locale: 'bn' },
    { type: 'locale', baseId: 'official.git-fundamentals', locale: 'BN!' },
  ]) {
    const r = validatePackManifest({ ...validMission(), ...bad });
    assert.equal(r.ok, false, JSON.stringify(bad));
  }
  // baseId/locale are locale-kind fields; other kinds must not carry them.
  const stray = validatePackManifest({ ...validMission(), baseId: 'official.git-fundamentals' });
  assert.equal(stray.ok, false);
  assert.ok(paths(stray).includes('baseId'));
});

test('Path escaping the pack fails at entrypoint (scenario: Path escaping the pack)', () => {
  for (const entrypoint of ['../outside.md', '/abs/path.md', 'a/../../b.md', 'a\\b.md', 'C:\\win.md', '']) {
    const result = validatePackManifest({ ...validMission(), entrypoint });
    assert.equal(result.ok, false, entrypoint);
    assert.ok(paths(result).includes('entrypoint'), entrypoint);
  }
  assert.equal(validatePackManifest({ ...validMission(), entrypoint: 'chapters/deep/intro.md' }).ok, true);
});

test('Resource paths are pack-relative and entries are closed (bounds)', () => {
  const escape = validatePackManifest({
    ...validMission(),
    resources: [{ id: 'x', path: '../secret.md' }],
  });
  assert.equal(escape.ok, false);
  assert.ok(paths(escape).includes('resources[0].path'), JSON.stringify(escape));

  const unknown = validatePackManifest({
    ...validMission(),
    resources: [{ id: 'x', path: 'a.md', digest: 'abc' }],
  });
  assert.equal(unknown.ok, false);
  assert.ok(paths(unknown).includes('resources[0].digest'));
});

test('Data pack requesting a shell is refused (scenario: Data pack requesting a shell)', () => {
  const result = validatePackManifest({
    ...validMission(),
    permissionsRequested: { network: false, shell: true, externalWrite: false, modelUse: 'none' },
  });
  assert.equal(result.ok, false);
  assert.ok(paths(result).includes('permissionsRequested.shell'), JSON.stringify(result));
});

// --- Task 2.3 declared-permissions checks (one closed set, kind rules, hook
// refusal, AC-03 display facts, AC-40 fail-closed modelUse hook) ---

function withPermissions(permissionsRequested: unknown, extra: Raw = {}): ReturnType<typeof validatePackManifest> {
  return validatePackManifest({ ...validMission(), ...extra, permissionsRequested });
}

test('Closed permissionsRequested set: every listed key validates, anything else fails at its path (task 2.3)', () => {
  assert.deepEqual(PACK_PERMISSION_KEYS, ['network', 'shell', 'externalWrite', 'modelUse']);
  const ok = withPermissions({ network: true, shell: false, externalWrite: false, modelUse: 'none' });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  for (const key of ['credentials', 'admin', 'filesystem', 'paidModel', 'model']) {
    const result = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'none', [key]: true });
    assert.equal(result.ok, false, key);
    assert.ok(paths(result).includes(`permissionsRequested.${key}`), `${key}: ${JSON.stringify(result)}`);
  }
});

test('Unknown permission key refuses the whole pack, not just that key (task 2.3; fail closed)', () => {
  const result = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'none', credentials: true });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.issues.filter((i) => i.path.startsWith('permissionsRequested')).length, 1, JSON.stringify(result.issues));
    assert.match(result.issues.find((i) => i.path === 'permissionsRequested.credentials')?.reason ?? '', /unknown field/);
  }
});

test('Data-oriented kinds cannot declare shell: true (task 2.3; AC-18 kind mismatch)', () => {
  const dataKinds = PACK_KINDS.filter((k) => !shellPermittedForKind(k));
  assert.deepEqual([...dataKinds].sort(), [
    'assessment', 'asset', 'challenge', 'course', 'curriculum', 'dataset', 'design', 'incident',
    'lab', 'locale', 'mission', 'path', 'playground', 'question-bank', 'simulation', 'template',
  ]);
  for (const kind of dataKinds) {
    // locale needs its extras to reach the permissions check clean; others do not.
    const extra: Raw = kind === 'locale' ? { baseId: 'official.git-fundamentals', locale: 'bn' } : {};
    const result = withPermissions(
      { network: false, shell: true, externalWrite: false, modelUse: 'none' },
      { type: kind, ...extra },
    );
    assert.equal(result.ok, false, `${kind} shell:true must be refused: ${JSON.stringify(result)}`);
    assert.ok(paths(result).includes('permissionsRequested.shell'), `${kind}: ${JSON.stringify(result)}`);
  }
});

test('Metadata-only kinds may declare shell: true as a request (task 2.3; grants stay with plugin/skill policy)', () => {
  for (const kind of ['skill', 'integration', 'tool'] as const) {
    assert.equal(shellPermittedForKind(kind), true, kind);
    const result = withPermissions(
      { network: false, shell: true, externalWrite: false, modelUse: 'none' },
      { type: kind },
    );
    assert.equal(result.ok, true, `${kind}: ${JSON.stringify(result)}`);
    if (result.ok) assert.equal(result.pack.permissionsRequested.shell, true);
  }
  // Fail closed on anything else.
  for (const bad of ['mission', 'hackathon', undefined, null, 42, '']) {
    assert.equal(shellPermittedForKind(bad), false, String(bad));
  }
});

test('Kind mismatch: an invalid kind declaring shell is refused at both paths (task 2.3)', () => {
  const result = validatePackManifest({
    ...validMission(),
    type: 'hackathon',
    permissionsRequested: { network: false, shell: true, externalWrite: false, modelUse: 'none' },
  });
  assert.equal(result.ok, false);
  const ps = paths(result);
  assert.ok(ps.includes('type') && ps.includes('permissionsRequested.shell'), ps.join(','));
});

test('Data packs may still declare network and externalWrite requests (task 2.3; requests grant nothing)', () => {
  const result = withPermissions({ network: true, shell: false, externalWrite: true, modelUse: 'none' });
  assert.equal(result.ok, true, JSON.stringify(result));
  if (result.ok) {
    assert.deepEqual(result.pack.permissionsRequested, { network: true, shell: false, externalWrite: true, modelUse: 'none' });
  }
});

test('Install-hook fields are refused at the root and inside permissionsRequested (task 2.3; AC-18)', () => {
  for (const field of PACK_HOOK_FIELDS) {
    const atRoot = validatePackManifest({ ...validMission(), [field]: 'run.sh' });
    assert.equal(atRoot.ok, false, `${field} at root`);
    assert.ok(paths(atRoot).includes(field), `${field}: ${JSON.stringify(atRoot)}`);

    const inPerms = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'none', [field]: 'run.sh' });
    assert.equal(inPerms.ok, false, `${field} in permissions`);
    assert.ok(paths(inPerms).includes(`permissionsRequested.${field}`), `${field}: ${JSON.stringify(inPerms)}`);
  }
});

test('Display facts expose the declared requests verbatim and grant nothing (task 2.3; AC-03)', () => {
  const validated = withPermissions({ network: true, shell: false, externalWrite: true, modelUse: 'eligible-only' });
  assert.equal(validated.ok, true, JSON.stringify(validated));
  if (!validated.ok) return;
  const facts = packPermissionFacts(validated.pack);
  assert.equal(facts.packId, 'official.apartment-management');
  assert.equal(facts.packType, 'mission');
  assert.equal(facts.network, true);
  assert.equal(facts.shell, false);
  assert.equal(facts.externalWrite, true);
  assert.equal(facts.modelUse, 'eligible-only');
  assert.equal(facts.modelActivityRequiresEligibleModel, true);
  assert.equal(facts.grantsNothing, true);

  const none = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'none' });
  assert.equal(none.ok, true, JSON.stringify(none));
  if (none.ok) {
    const noneFacts = packPermissionFacts(none.pack);
    assert.equal(noneFacts.modelActivityRequiresEligibleModel, false);
    assert.equal(noneFacts.grantsNothing, true);
  }
});

test('modelUse eligible-only fails closed without an eligible model and grants nothing (task 2.3; AC-40)', () => {
  const validated = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'eligible-only' });
  assert.equal(validated.ok, true, JSON.stringify(validated));
  if (!validated.ok) return;
  // No eligible model supplied (the free-only proof the host would run): refuse.
  for (const missing of [undefined, null, '', '   '] as const) {
    const check = checkPackModelUse(validated.pack, missing);
    assert.equal(check.ok, false, JSON.stringify(missing));
    if (!check.ok) assert.match(check.reason, /no eligible free model|fail closed/);
  }
  // An eligible model id the host has already proved: allowed through the hook.
  const allowed = checkPackModelUse(validated.pack, 'omniroute/free-model');
  assert.deepEqual(allowed, { ok: true, model: 'omniroute/free-model' });
});

test('modelUse none and unsupported values fail closed in the hook (task 2.3; ADR-021)', () => {
  const nonePack = withPermissions({ network: false, shell: false, externalWrite: false, modelUse: 'none' });
  assert.equal(nonePack.ok, true, JSON.stringify(nonePack));
  if (nonePack.ok) {
    const check = checkPackModelUse(nonePack.pack, 'omniroute/free-model');
    assert.equal(check.ok, false);
    if (!check.ok) assert.match(check.reason, /modelUse "none"/);
  }
  // A hand-built (unvalidated) manifest with a paid-ish modelUse refuses too.
  const forged = checkPackModelUse(
    { id: 'official.x', permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'paid' as never } },
    'omniroute/free-model',
  );
  assert.equal(forged.ok, false);
});

test('Install-hook field is refused (permissions; envelope)', () => {
  const result = validatePackManifest({ ...validMission(), onInstall: 'run.sh' });
  assert.equal(result.ok, false);
  assert.ok(paths(result).includes('onInstall'));
});

test('Model use is eligible-only passes validation (scenario: Model use is eligible-only)', () => {
  const result = validatePackManifest({
    ...validMission(),
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'eligible-only' },
  });
  assert.equal(result.ok, true, JSON.stringify(result));
});

test('Unknown permission key fails at that key path (scenario: Unknown permission key)', () => {
  const result = validatePackManifest({
    ...validMission(),
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'none', credentials: true },
  });
  assert.equal(result.ok, false);
  assert.ok(paths(result).includes('permissionsRequested.credentials'), JSON.stringify(result));
});

test('Permissions shape: non-boolean flags and bad modelUse refused', () => {
  const badFlag = validatePackManifest({
    ...validMission(),
    permissionsRequested: { network: 'yes', shell: false, externalWrite: false, modelUse: 'none' },
  });
  assert.equal(badFlag.ok, false);
  assert.ok(paths(badFlag).includes('permissionsRequested.network'));

  const badModel = validatePackManifest({
    ...validMission(),
    permissionsRequested: { network: false, shell: false, externalWrite: false, modelUse: 'paid' },
  });
  assert.equal(badModel.ok, false);
  assert.ok(paths(badModel).includes('permissionsRequested.modelUse'));
});

test('Oversized manifest fails at $ before field rules (scenario: Oversized manifest)', () => {
  const result = validatePackManifest({ ...validMission(), name: 'x'.repeat(600) }, { manifestBytes: 1024 });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(result.issues.map((i) => i.path), ['$']);
    assert.match(result.issues[0]?.reason ?? '', /256 KiB|1024 bytes/);
  }
});

test('String bounds: long name refused at name; estimatedMinutes bounded', () => {
  const longName = validatePackManifest({ ...validMission(), name: 'n'.repeat(600) });
  assert.equal(longName.ok, false);
  assert.ok(paths(longName).includes('name'));

  for (const mins of [0, -1, 1.5, 100801]) {
    const r = validatePackManifest({ ...validMission(), estimatedMinutes: mins });
    assert.equal(r.ok, false, String(mins));
    assert.ok(paths(r).includes('estimatedMinutes'), String(mins));
  }
  assert.equal(validatePackManifest({ ...validMission(), estimatedMinutes: 100800 }).ok, true);
});

test('Array bounds: oversized dependencies refused at dependencies', () => {
  const deps = Array.from({ length: 257 }, (_, i) => ({
    id: `community.dep-${i}`,
    version: '>=1.0.0',
    optional: false,
  }));
  const result = validatePackManifest({ ...validMission(), dependencies: deps });
  assert.equal(result.ok, false);
  assert.ok(paths(result).includes('dependencies'), JSON.stringify(result).slice(0, 400));
});

test('Dependency entries are closed and typed', () => {
  const badVersion = validatePackManifest({
    ...validMission(),
    dependencies: [{ id: 'official.git-fundamentals', version: '~latest', optional: false }],
  });
  assert.equal(badVersion.ok, false);
  assert.ok(paths(badVersion).includes('dependencies[0].version'), JSON.stringify(badVersion));

  const unknown = validatePackManifest({
    ...validMission(),
    dependencies: [{ id: 'official.git-fundamentals', version: '>=1.0.0', optional: false, url: 'https://x' }],
  });
  assert.equal(unknown.ok, false);
  assert.ok(paths(unknown).includes('dependencies[0].url'));
});

test('Level is a closed set; license must be non-empty', () => {
  const badLevel = validatePackManifest({ ...validMission(), level: 'expert' });
  assert.equal(badLevel.ok, false);
  assert.ok(paths(badLevel).includes('level'));

  const badLicense = validatePackManifest({ ...validMission(), license: '  ' });
  assert.equal(badLicense.ok, false);
  assert.ok(paths(badLicense).includes('license'));

  const noLicense = validMission();
  delete noLicense['license'];
  const missing = validatePackManifest(noLicense);
  assert.equal(missing.ok, false);
  assert.ok(paths(missing).includes('license'));
});

test('Offline flags are booleans in a closed object', () => {
  const bad = validatePackManifest({
    ...validMission(),
    offline: { reading: 'yes', deterministicExercises: true, remoteAI: false },
  });
  assert.equal(bad.ok, false);
  assert.ok(paths(bad).includes('offline.reading'));

  const unknown = validatePackManifest({
    ...validMission(),
    offline: { reading: true, deterministicExercises: true, remoteAI: false, cloud: true },
  });
  assert.equal(unknown.ok, false);
  assert.ok(paths(unknown).includes('offline.cloud'));
});

test('loadPackManifest reads pack.json from a folder; archive file refused (scenario: Archive container is not an import form)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pack-manifest-'));
  try {
    writeFileSync(join(dir, 'pack.json'), JSON.stringify(validMission()), 'utf8');
    const loaded = loadPackManifest(dir);
    assert.equal(loaded.ok, true, JSON.stringify(loaded));

    // A single archive file passed as the "pack" is not an import form.
    const archivePath = join(dir, 'pack.zip');
    writeFileSync(archivePath, 'PK\x03\x04-not-a-manifest', 'utf8');
    const archive = loadPackManifest(archivePath);
    assert.equal(archive.ok, false);
    if (!archive.ok) assert.ok(archive.issues.some((i) => i.path === '$'));

    writeFileSync(join(dir, 'pack.json'), '{broken json', 'utf8');
    const broken = loadPackManifest(dir);
    assert.equal(broken.ok, false);
    if (!broken.ok) assert.ok(broken.issues.some((i) => i.path === '$'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
