import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { companionInstallGuidance, listDesignCompanions } from './index.ts';

// R-P01c task 2.3 (DW-025; ADR-021, ADR-028, ADR-035): owner-run install
// guidance text; assert no download or installer is ever spawned. Building
// guidance is a pure value — no process, no network, no writes.

test('missing OpenDesign shows owner-run steps and the Apache-2.0 licence (scenario: Missing companion)', () => {
  const guidance = companionInstallGuidance('opendesign');
  assert.equal(guidance.companionId, 'opendesign');
  assert.match(guidance.licenceLine, /Apache-2\.0/);
  assert.equal(guidance.sourceUrl, 'https://github.com/nexu-io/open-design');
  assert.ok(guidance.steps.length >= 2);
});

test('OpenDesign guidance points only at source/Docker routes and warns about telemetry', () => {
  const guidance = companionInstallGuidance('opendesign');
  const text = [guidance.title, ...guidance.steps, ...guidance.warnings].join('\n');
  assert.match(text, /source/i);
  assert.match(text, /Docker/);
  assert.match(text, /telemetry/i);
  assert.match(text, /cannot be turned off/i);
});

test('OpenDesign guidance warns the Local AI step preselects a paid CLI', () => {
  const guidance = companionInstallGuidance('opendesign');
  const text = [guidance.title, ...guidance.steps, ...guidance.warnings].join('\n');
  assert.match(text, /preselects a paid CLI/i);
  assert.match(text, /tests it immediately/i);
  assert.match(text, /Local AI → OpenCode|Local AI -> OpenCode/);
});

test('OpenDesign guidance never runs the global-config installer, but names it as forbidden', () => {
  const guidance = companionInstallGuidance('opendesign');
  const text = [...guidance.steps, ...guidance.warnings].join('\n');
  // The forbidden command may be named only inside a "never run" warning.
  const lines = text.split('\n').filter((l) => l.includes('od mcp install'));
  assert.ok(lines.length >= 1);
  for (const line of lines) assert.match(line, /never/i);
});

test('Pencil.dev guidance states proprietary terms and unknown (paid) cost', () => {
  const guidance = companionInstallGuidance('pencil');
  assert.match(guidance.licenceLine, /Proprietary/);
  const text = [...guidance.steps, ...guidance.warnings].join('\n');
  assert.match(text, /unknown/i);
  assert.match(text, /treated as paid/i);
  assert.equal(guidance.sourceUrl, 'https://www.pen.dev/');
});

test('every listed companion has guidance with licence line and source URL', () => {
  for (const view of listDesignCompanions()) {
    const guidance = companionInstallGuidance(view.id);
    assert.equal(guidance.companionId, view.id);
    assert.ok(guidance.licenceLine.length > 0, `${view.id} licence line`);
    assert.ok(guidance.sourceUrl.startsWith('http'), `${view.id} source URL`);
    assert.ok(guidance.steps.length >= 1, `${view.id} steps`);
    assert.ok(guidance.title.length > 0, `${view.id} title`);
  }
});

test('guidance for an unknown companion is refused, never invented', () => {
  assert.throws(() => companionInstallGuidance('no-such-companion'), /unknown design companion/);
});

test('building guidance spawns no download or installer (pure value, no processes, no files)', () => {
  // Guidance is a plain value: same input, identical output, no state.
  const a = companionInstallGuidance('opendesign');
  const b = companionInstallGuidance('opendesign');
  assert.deepEqual(a, b);
  assert.equal(Object.getPrototypeOf(a), Object.prototype);
  // No installer/download function rides the value.
  assert.equal('install' in a, false);
  assert.equal('download' in a, false);
  assert.equal('run' in a, false);
  assert.equal('spawn' in a, false);
});

test('companions module sources spawn no installer and fetch nothing executable', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const files = ['catalogue.ts', 'probes.ts', 'guidance.ts', 'types.ts', 'loopback.ts', 'index.ts'];
  // Process spawning and arbitrary fetch are the installer/download shapes.
  // (loopback.ts's bounded loopback GET is the read-only probe itself.)
  const forbidden = [
    /child_process/,
    /spawn\s*\(/,
    /execFile|execSync|exec\s*\(|fork\s*\(/,
    /fetch\s*\(/,
    /https\.request|https\.get/,
  ];
  for (const file of files) {
    const text = readFileSync(join(here, file), 'utf8');
    for (const pattern of forbidden) {
      assert.doesNotMatch(text, pattern, `${file} must not match ${pattern}`);
    }
  }
});
