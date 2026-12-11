import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONFIG_SCHEMA_ID, configSchemaDocument, KEY_SPECS, loadConfig, validateConfigObject } from './index.ts';

// M9-03 (ADR-041 decision 5; ADR-031): discovery probe ports are user-only
// config keys with documented defaults; a project file can never move them.

const KEYS = ['discoveryOmniroutePort', 'discoveryMagpiePort', 'discoveryOllamaPort', 'discoveryLmstudioPort'] as const;

function tempFiles(): { dir: string; userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-discovery-ports-'));
  return { dir, userFile: join(dir, 'config.json'), projectFile: join(dir, 'project.json') };
}

function write(file: string, values: Record<string, unknown>): void {
  writeFileSync(file, JSON.stringify({ $schema: CONFIG_SCHEMA_ID, ...values }));
}

test('discovery port defaults apply with no config file', () => {
  const { dir, userFile, projectFile } = tempFiles();
  try {
    const cfg = loadConfig({ userFile, projectFile });
    assert.equal(cfg.get('discoveryOmniroutePort'), 20128);
    assert.equal(cfg.get('discoveryMagpiePort'), 3425);
    assert.equal(cfg.get('discoveryOllamaPort'), 11434);
    assert.equal(cfg.get('discoveryLmstudioPort'), 1234);
    for (const key of KEYS) {
      assert.equal(cfg.explain(key).source, 'default', key);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('user file overrides a discovery port; project file is ignored and reported', () => {
  const { dir, userFile, projectFile } = tempFiles();
  try {
    write(userFile, { discoveryOllamaPort: 11435 });
    write(projectFile, { discoveryOllamaPort: 9999 });
    const cfg = loadConfig({ userFile, projectFile });
    assert.equal(cfg.get('discoveryOllamaPort'), 11435);
    const explained = cfg.explain('discoveryOllamaPort');
    assert.equal(explained.source, 'user');
    assert.ok(cfg.widenings.some((w) => w.key === 'discoveryOllamaPort'), 'project widening reported');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('out-of-range and non-integer ports are rejected naming file and key', () => {
  for (const value of [0, -1, 65536, 1.5, '11434'] as unknown[]) {
    const issues = validateConfigObject('cfg.json', { $schema: CONFIG_SCHEMA_ID, discoveryOllamaPort: value });
    assert.ok(
      issues.some((i) => i.key === 'discoveryOllamaPort' && i.file === 'cfg.json'),
      `value ${String(value)} must be rejected naming the key`,
    );
  }
  assert.equal(validateConfigObject('cfg.json', { $schema: CONFIG_SCHEMA_ID, discoveryOllamaPort: 1 }).length, 0);
  assert.equal(validateConfigObject('cfg.json', { $schema: CONFIG_SCHEMA_ID, discoveryOllamaPort: 65535 }).length, 0);
});

test('schema document lists the four discovery port keys as user-only numbers', () => {
  const specKeys = new Set(KEY_SPECS.map((s) => s.key));
  const props = (configSchemaDocument()['properties'] ?? {}) as Record<string, Record<string, unknown>>;
  for (const key of KEYS) {
    assert.ok(specKeys.has(key), `${key} declared in KEY_SPECS`);
    assert.equal(props[key]?.['type'], 'number', key);
    assert.equal(props[key]?.['x-devweft-wider'], 'user-only', key);
  }
});
