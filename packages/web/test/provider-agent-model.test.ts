// R-U02b registry model: client validation mirrors the API rules
// (field-named errors, no request needed), the action policy renders no
// placeholder control, state words carry icon + label + running count
// as text, and the secret never enters a form body (key id only).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BLANK_AGENT_FIELDS,
  BLANK_PROVIDER_FIELDS,
  agentBodyFromFields,
  agentStateWord,
  fieldsFromAgent,
  fieldsFromProvider,
  parseCommandText,
  parseModelsText,
  providerBodyFromFields,
  providerEditWarnings,
  providerUpdateBodyFromFields,
  providerStateWord,
  registryActionPolicy,
  validateAgentFields,
  validateProviderFields,
} from '../src/provider-agent-model.ts';
import type { AgentRecordView, ProviderRecordView } from '../src/api.ts';

const PROVIDER: ProviderRecordView = {
  id: 'acme', kind: 'known', displayName: 'Acme',
  baseUrl: 'https://api.acme.example/v1', keyId: 'key-1', enabled: true, createdAt: 1, updatedAt: 1,
};
const AGENT: AgentRecordView = {
  id: 'opencode', kind: 'discovered', displayName: null,
  command: ['/usr/bin/opencode'], sandboxLevel: 'L1', enabled: true, createdAt: 1, updatedAt: 1,
};

test('custom provider without baseUrl names the field; no body is built from invalid fields by callers', () => {
  const issues = validateProviderFields({ ...BLANK_PROVIDER_FIELDS, id: 'x', kind: 'custom', baseUrl: ' ' }, 'create');
  assert.equal(issues.baseUrl, 'baseUrl is required for a custom provider');
});

test('local provider requires a loopback baseUrl (mirror of the API rule)', () => {
  const bad = validateProviderFields({ ...BLANK_PROVIDER_FIELDS, id: 'x', kind: 'local', baseUrl: 'https://example.com/v1' }, 'create');
  assert.equal(bad.baseUrl, 'baseUrl must be a loopback URL for a local provider');
  const good = validateProviderFields({ ...BLANK_PROVIDER_FIELDS, id: 'x', kind: 'local', baseUrl: 'http://127.0.0.1:11434/v1' }, 'create');
  assert.deepEqual(good, {});
});

test('declared models are custom-only and shell-free', () => {
  const known = validateProviderFields({ ...BLANK_PROVIDER_FIELDS, id: 'x', kind: 'known', modelsText: 'm1' }, 'create');
  assert.equal(known.models, 'models may be declared only on a custom provider');
  const dirty = validateProviderFields({ ...BLANK_PROVIDER_FIELDS, id: 'x', kind: 'custom', baseUrl: 'https://x.example/v1', modelsText: 'm1;rm -rf' }, 'create');
  assert.equal(dirty.models, 'models must be an array of non-empty model id strings');
});

test('parseModelsText trims, de-duplicates and keeps order', () => {
  assert.deepEqual(parseModelsText(' m1, m2\nm1,, '), ['m1', 'm2']);
});

test('known→custom conversion and key-unbind warnings name both effects before save', () => {
  const fields = { ...fieldsFromProvider(PROVIDER), baseUrl: 'https://other.example/v1' };
  const warnings = providerEditWarnings(fields, PROVIDER, 'wxyz');
  assert.ok(warnings.some((w) => w.includes('converts this known provider to a custom provider')));
  assert.ok(warnings.some((w) => w.includes('unbinds the bound key') && w.includes('…wxyz')));
  // A display-name-only edit warns about nothing.
  assert.deepEqual(providerEditWarnings({ ...fieldsFromProvider(PROVIDER), displayName: 'Renamed' }, PROVIDER), []);
});

test('provider body carries the key id only — the secret never enters a body', () => {
  const fields = { ...BLANK_PROVIDER_FIELDS, id: 'acme', kind: 'custom', baseUrl: 'https://x.example/v1', keySecret: 'super-secret-value' };
  const body = providerBodyFromFields(fields, 'key-42');
  assert.equal(body.keyId, 'key-42');
  assert.ok(!JSON.stringify(body).includes('super-secret-value'));
});

test('relative executable and shell metacharacters are refused by name', () => {
  const rel = validateAgentFields({ ...BLANK_AGENT_FIELDS, id: 'a', commandText: 'mycli\nrun' }, 'create');
  assert.equal(rel.command, 'command[0] must be an absolute executable path (no PATH lookup)');
  const shell = validateAgentFields({ ...BLANK_AGENT_FIELDS, id: 'a', commandText: '/bin/cli\nrun; rm -rf' }, 'create');
  assert.equal(shell.command, 'command must be an argv array of plain strings: no shell operators, template syntax or NUL bytes');
  const ok = validateAgentFields({ ...BLANK_AGENT_FIELDS, id: 'a', commandText: '/usr/bin/cli\nrun\n--fast' }, 'create');
  assert.deepEqual(ok, {});
  assert.deepEqual(parseCommandText('/usr/bin/cli\n\nrun\n'), ['/usr/bin/cli', 'run']);
  assert.deepEqual(agentBodyFromFields({ ...BLANK_AGENT_FIELDS, id: 'a', commandText: '/usr/bin/cli\nrun' }).command, ['/usr/bin/cli', 'run']);
});

test('action policy: read-only session renders no mutation actions; local session renders the wired set', () => {
  const ro = registryActionPolicy([]);
  assert.equal(ro.canCreate, false);
  assert.equal(ro.canDisable, false);
  assert.equal(ro.canEnableProvider, false);
  assert.equal(ro.canDeleteProvider, false);
  assert.equal(ro.canDeleteAgent, false);
  const local = registryActionPolicy(['local']);
  assert.equal(local.canCreate, true);
  assert.equal(local.canEnableProvider, true);
  assert.equal(local.canEnableAgent, true);
  assert.equal(local.canDisable, true);
  assert.equal(local.canEditProvider, true);
  assert.equal(local.canEditAgent, true);
  assert.equal(local.canDeleteProvider, true);
  assert.equal(local.canDeleteAgent, true);
});

test('state words are icon + label; disabled-with-running carries the count as text', () => {
  assert.deepEqual(providerStateWord(PROVIDER), { glyph: '✓', word: 'Enabled', tone: 'ok' });
  const disabled: ProviderRecordView = { ...PROVIDER, enabled: false, runningOnDisabledCount: 3 };
  const word = providerStateWord(disabled);
  assert.equal(word.word, 'Disabled · 3 running');
  assert.equal(word.glyph, '⊘');
  assert.deepEqual(agentStateWord({ ...AGENT, enabled: false }), { glyph: '⊘', word: 'Disabled', tone: 'failed' });
});

test('fields prefills never carry a secret', () => {
  const p = fieldsFromProvider(PROVIDER);
  assert.equal(p.keyId, 'key-1');
  assert.equal(p.keySecret, '');
  const a = fieldsFromAgent({ ...AGENT, kind: 'custom-cli', command: ['/bin/cli', 'run'] });
  assert.deepEqual(parseCommandText(a.commandText), ['/bin/cli', 'run']);
});

test('update body: custom records always send models (empty clears); non-custom never send models; empty key choice keeps the bound key', () => {
  const custom: ProviderRecordView = { ...PROVIDER, kind: 'custom', models: ['m1'] };
  const cleared = providerUpdateBodyFromFields({ ...fieldsFromProvider(custom), modelsText: '' }, 'key-1');
  assert.deepEqual(cleared.models, []);
  assert.equal(cleared.keyId, 'key-1');
  const listed = providerUpdateBodyFromFields({ ...fieldsFromProvider(custom), modelsText: 'm2\nm3' }, '');
  assert.deepEqual(listed.models, ['m2', 'm3']);
  assert.equal(listed.keyId, undefined, 'empty key choice omits keyId (server keeps the bound key)');
  const known = providerUpdateBodyFromFields(fieldsFromProvider(PROVIDER), 'key-1');
  assert.equal(known.models, undefined, 'known record edits never send models');
});
