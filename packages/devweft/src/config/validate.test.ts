import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConfigObject } from './validate.ts';

const FILE = 'config.json';

test('valid object passes with no issues', () => {
  const issues = validateConfigObject(FILE, {
    $schema: 'urn:devweft:schema:config:v1',
    allowedRunners: ['claude'],
    budgetCeiling: 10,
    spendPolicy: 'budget',
  });
  assert.deepEqual(issues, []);
});

test('missing $schema is an error naming the file', () => {
  const issues = validateConfigObject(FILE, { budgetCeiling: 1 });
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.file, FILE);
  assert.equal(issues[0]?.key, '$schema');
  assert.equal(issues[0]?.code, 'missing-schema');
});

test('unknown $schema identifier is rejected naming the file', () => {
  const issues = validateConfigObject(FILE, { $schema: 'https://example.com/other.json', budgetCeiling: 1 });
  assert.equal(issues[0]?.code, 'schema-mismatch');
  assert.equal(issues[0]?.file, FILE);
  assert.equal(issues[0]?.key, '$schema');
});

test('unknown key is an error naming file and key path', () => {
  const issues = validateConfigObject(FILE, {
    $schema: 'urn:devweft:schema:config:v1',
    budgetCeling: 5,
  });
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.code, 'unknown-key');
  assert.equal(issues[0]?.key, 'budgetCeling');
  assert.equal(issues[0]?.file, FILE);
});

test('secret and token keys are rejected as forbidden', () => {
  for (const key of ['token', 'password', 'apiKey', 'secret']) {
    const issues = validateConfigObject(FILE, {
      $schema: 'urn:devweft:schema:config:v1',
      [key]: 'x',
    });
    assert.equal(issues[0]?.code, 'forbidden-key', key);
    assert.equal(issues[0]?.key, key);
  }
});

test('remote-access and pairing keys are rejected as forbidden', () => {
  for (const [key, value] of [['remoteAccess', true], ['pairing', 'abc'], ['remote', { allowedHosts: ['phone.example.test'] }]] as const) {
    const issues = validateConfigObject(FILE, {
      $schema: 'urn:devweft:schema:config:v1',
      [key]: value,
    });
    assert.equal(issues[0]?.code, 'forbidden-key', key);
    assert.equal(issues[0]?.file, FILE);
  }
});

test('runtime-state keys are rejected as forbidden', () => {
  for (const key of ['taskStatus', 'lease', 'currentTask']) {
    const issues = validateConfigObject(FILE, {
      $schema: 'urn:devweft:schema:config:v1',
      [key]: 'running',
    });
    assert.equal(issues[0]?.code, 'forbidden-key', key);
  }
});

test('negative budget ceiling is an invalid value naming the key path', () => {
  const issues = validateConfigObject('.devweft/config.json', {
    $schema: 'urn:devweft:schema:config:v1',
    budgetCeiling: -1,
  });
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.code, 'invalid-value');
  assert.equal(issues[0]?.key, 'budgetCeiling');
  assert.equal(issues[0]?.file, '.devweft/config.json');
});

test('wrong types, bad enum values and non-string array items are invalid values', () => {
  const base = { $schema: 'urn:devweft:schema:config:v1' };
  assert.equal(validateConfigObject(FILE, { ...base, budgetCeiling: '5' })[0]?.code, 'invalid-value');
  assert.equal(validateConfigObject(FILE, { ...base, spendPolicy: 'unlimited' })[0]?.key, 'spendPolicy');
  const items = validateConfigObject(FILE, { ...base, allowedRunners: ['claude', 7] });
  assert.equal(items[0]?.code, 'invalid-value');
  assert.equal(items[0]?.key, 'allowedRunners[1]');
});

test('non-loopback gatewayBaseUrl is rejected naming the key (M2-08a scenario)', () => {
  const base = { $schema: 'urn:devweft:schema:config:v1' };
  const issues = validateConfigObject(FILE, { ...base, gatewayBaseUrl: 'https://example.com' });
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.code, 'invalid-value');
  assert.equal(issues[0]?.key, 'gatewayBaseUrl');
});

test('loopback gatewayBaseUrl and empty gateway pass validation (M2-08a)', () => {
  const base = { $schema: 'urn:devweft:schema:config:v1' };
  assert.deepEqual(validateConfigObject(FILE, { ...base, gatewayBaseUrl: 'http://127.0.0.1:20128' }), []);
  assert.deepEqual(validateConfigObject(FILE, { ...base, gatewayBaseUrl: '' }), []);
  assert.deepEqual(validateConfigObject(FILE, { ...base, catalogueRefresh: true }), []);
});

test('non-object top level and unparseable JSON fail closed', () => {
  assert.equal(validateConfigObject(FILE, [1, 2])[0]?.code, 'not-an-object');
  assert.equal(validateConfigObject(FILE, 'text')[0]?.code, 'not-an-object');
  assert.equal(validateConfigObject(FILE, null)[0]?.code, 'not-an-object');
});
