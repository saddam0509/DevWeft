import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONFIG_SCHEMA_ID, loadConfig, validateConfigObject } from './index.ts';

// free-model-router 4.2 (ADR-045, ADR-031): router keys are user-only.

function files(): { dir: string; userFile: string; projectFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-config-'));
  return { dir, userFile: join(dir, 'config.json'), projectFile: join(dir, 'project.json') };
}

test('router defaults: enabled, port 42107, signals refresh off', () => {
  const { dir, userFile, projectFile } = files();
  try {
    const cfg = loadConfig({ userFile, projectFile });
    assert.equal(cfg.get('routerEnabled'), true);
    assert.equal(cfg.get('routerPort'), 42107);
    assert.equal(cfg.get('routerSignalsRefresh'), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a project file cannot move the router or turn on signals refresh', () => {
  const { dir, userFile, projectFile } = files();
  try {
    writeFileSync(projectFile, JSON.stringify({ $schema: CONFIG_SCHEMA_ID, routerPort: 43000, routerSignalsRefresh: true }));
    const cfg = loadConfig({ userFile, projectFile });
    assert.equal(cfg.get('routerPort'), 42107);
    assert.equal(cfg.get('routerSignalsRefresh'), false);
    assert.ok(cfg.widenings.some((w) => w.key === 'routerPort'));
    assert.ok(cfg.widenings.some((w) => w.key === 'routerSignalsRefresh'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('routerPort outside 1024-65535 or fractional is refused', () => {
  for (const value of [80, 1023, 65536, 4200.5]) {
    const issues = validateConfigObject('cfg.json', { $schema: CONFIG_SCHEMA_ID, routerPort: value });
    assert.ok(issues.some((i) => i.key === 'routerPort'), `value ${value}`);
  }
  assert.equal(validateConfigObject('cfg.json', { $schema: CONFIG_SCHEMA_ID, routerPort: 1024 }).length, 0);
});
