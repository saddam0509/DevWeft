import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_PROTOCOL_MAJOR,
  checkProtocol,
  parseProtocolMajor,
  validateManifest,
  type PluginManifest,
} from './index.ts';

// M7-01 (DW-005; ADR-034): manifest schema validation before use and protocol
// major-version refusal. Scenarios named after openspec/specs/plugin-host.

function validKind2(): PluginManifest {
  return {
    name: 'demo-scanner',
    version: '1.2.3',
    licence: 'Apache-2.0',
    port: 'SkillScanner',
    protocol: '1.x',
    entry: ['/usr/bin/demo-scanner'],
    capabilities: {
      paths: { read: ['/tmp/demo-in'], write: ['/tmp/demo-out'] },
      origins: [],
      maxMemoryMb: 256,
      maxTimeMs: 5000,
    },
  };
}

function validKind1(): PluginManifest {
  return {
    ...validKind2(),
    name: 'demo-runner',
    port: 'SkillScanner',
    kind: 'manifest',
  };
}

test('valid Kind 2 manifest passes validation (scenario: Kind 2 plugin runs as a separate process)', () => {
  const result = validateManifest(validKind2());
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.manifest.name, 'demo-scanner');
    assert.equal(result.manifest.port, 'SkillScanner');
    assert.equal(result.manifest.kind, undefined);
  }
});

test('Kind 1 manifest is data only (scenario: Kind 1 manifest is data only)', () => {
  const result = validateManifest(validKind1());
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.manifest.kind, 'manifest');
  }
});

test('Kind 1 manifest failing schema validation is rejected (scenario)', () => {
  const bad = { ...validKind1(), entry: [] };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'entry'), `issues: ${JSON.stringify(result.issues)}`);
  }
});

test('Manifest with a missing field or invalid port is rejected: licence (scenario)', () => {
  const missing = { ...validKind2() } as Record<string, unknown>;
  delete missing['licence'];
  const result = validateManifest(missing);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'licence'));
  }
});

test('Manifest with a missing field or invalid port is rejected: port (scenario)', () => {
  const bad = { ...validKind2(), port: 'SomethingElse' };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'port'));
  }
});

test('Manifest with missing capabilities is rejected', () => {
  const bad = { ...validKind2(), capabilities: { origins: [], maxMemoryMb: 1, maxTimeMs: 1 } };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'capabilities.paths'));
  }
});

test('Manifest with a non-absolute or traversing path is rejected', () => {
  const bad = {
    ...validKind2(),
    capabilities: {
      paths: { read: ['relative/path', '../escape'], write: [] },
      origins: [],
      maxMemoryMb: 256,
      maxTimeMs: 5000,
    },
  };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'capabilities.paths.read'));
  }
});

test('Manifest with an invalid origin is rejected', () => {
  const bad = {
    ...validKind2(),
    capabilities: {
      paths: { read: [], write: [] },
      origins: ['not-a-url', 'ftp://example.com'],
      maxMemoryMb: 256,
      maxTimeMs: 5000,
    },
  };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'capabilities.origins'));
  }
});

test('Manifest with non-positive limits is rejected', () => {
  const bad = {
    ...validKind2(),
    capabilities: {
      paths: { read: [], write: [] },
      origins: [],
      maxMemoryMb: 0,
      maxTimeMs: -5,
    },
  };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'capabilities.maxMemoryMb'));
    assert.ok(result.issues.some((i) => i.path === 'capabilities.maxTimeMs'));
  }
});

test('Manifest with an unknown top-level field is rejected (fail-closed schema)', () => {
  const bad = { ...validKind2(), surprise: true };
  const result = validateManifest(bad);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'surprise'));
  }
});

test('Unsupported major version is refused (scenario)', () => {
  assert.equal(SUPPORTED_PROTOCOL_MAJOR, 1);
  assert.equal(parseProtocolMajor('2.x'), 2);
  const result = checkProtocol(validKind2());
  assert.equal(result.ok, true);

  const future = { ...validKind2(), protocol: '2.x' };
  const refused = checkProtocol(future);
  assert.equal(refused.ok, false);
  if (!refused.ok) {
    assert.equal(refused.declaredMajor, 2);
  }
});

test('Supported major with a different minor passes (scenario)', () => {
  assert.equal(parseProtocolMajor('1.1'), 1);
  assert.equal(parseProtocolMajor('1.2.3'), 1);
  assert.equal(parseProtocolMajor('1.x'), 1);
  const result = checkProtocol({ ...validKind2(), protocol: '1.1' });
  assert.equal(result.ok, true);
});

test('Unparseable protocol is refused', () => {
  assert.equal(parseProtocolMajor('latest'), null);
  assert.equal(parseProtocolMajor(''), null);
  const result = checkProtocol({ ...validKind2(), protocol: 'latest' });
  assert.equal(result.ok, false);
});

test('Non-object manifest input is rejected', () => {
  for (const bad of [null, undefined, 42, 'manifest', []]) {
    const result = validateManifest(bad);
    assert.equal(result.ok, false, `input ${JSON.stringify(bad)}`);
  }
});

// --- M7-04 specialist block (DW-025; living `specialist-integrations`) ---

test('Valid specialist block is a matching candidate (scenario: Valid specialist block is a matching candidate)', () => {
  const result = validateManifest({
    ...validKind2(),
    name: 'lit-search',
    port: 'KnowledgeIndex',
    specialist: { category: 'research', provides: ['literature-search'], needsModel: false },
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.manifest.specialist, {
      category: 'research',
      provides: ['literature-search'],
      needsModel: false,
    });
    assert.equal(result.manifest.kind, undefined, 'a specialist is a Kind 2 process plugin');
  }
});

test('Invalid category is rejected (scenario: Invalid category is rejected)', () => {
  const result = validateManifest({
    ...validKind2(),
    specialist: { category: 'marketing', provides: ['seo'], needsModel: false },
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'specialist.category'), 'rejection names the category');
  }
});

test('Missing specialist field is rejected (scenario: Missing specialist field is rejected)', () => {
  const missingProvides = validateManifest({
    ...validKind2(),
    specialist: { category: 'design', needsModel: true },
  });
  assert.equal(missingProvides.ok, false);
  const missingNeedsModel = validateManifest({
    ...validKind2(),
    specialist: { category: 'design', provides: ['diagram'] },
  });
  assert.equal(missingNeedsModel.ok, false);
});

test('Kind 1 manifest declaring a specialist block is rejected', () => {
  const result = validateManifest({
    ...validKind1(),
    specialist: { category: 'media', provides: ['render'], needsModel: false },
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.issues.some((i) => i.path === 'specialist'), 'rejection names the specialist block');
  }
});

test('Empty provides and unknown specialist fields are rejected', () => {
  const empty = validateManifest({
    ...validKind2(),
    specialist: { category: 'security', provides: [], needsModel: false },
  });
  assert.equal(empty.ok, false);
  const extra = validateManifest({
    ...validKind2(),
    specialist: { category: 'security', provides: ['scan'], needsModel: false, rating: 5 },
  });
  assert.equal(extra.ok, false);
});
