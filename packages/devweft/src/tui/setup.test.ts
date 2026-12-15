// Terminal setup wizard model tests (M9-06): 404 steps degrade to
// "available after update" and never throw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoveryStep, recipesStep, rolesStep, vaultStep, wizardLine, wizardStepsToTuiState } from './setup.ts';

test('missing routes degrade to available after update (scenario: Missing setup route degrades gracefully)', () => {
  assert.equal(discoveryStep(null, true).detail, 'available after update');
  assert.equal(discoveryStep(null, true).status, 'unavailable');
  assert.equal(vaultStep(null, true).detail, 'available after update');
  assert.equal(recipesStep(null, true).detail, 'available after update');
  assert.equal(rolesStep(null, true).detail, 'available after update');
  const steps = wizardStepsToTuiState({
    discovery: null, discoveryNotFound: true,
    vault: null, vaultNotFound: true,
    recipes: null, recipesNotFound: true,
    roles: null, rolesNotFound: true,
  });
  assert.equal(steps.length, 4);
  assert.match(wizardLine(steps), /available after update/);
});

test('present steps walk in order (scenario: Present setup steps walk in order)', () => {
  const steps = wizardStepsToTuiState({
    discovery: {
      agents: [{ id: 'opencode', installed: true }, { id: 'codex', installed: false }],
      gateways: [{ id: 'omniroute' }],
      localServers: [],
    },
    discoveryNotFound: false,
    vault: { backend: 'secret-service', locked: false },
    vaultNotFound: false,
    recipes: { rows: [{ id: 'free-student' }, { id: 'offline' }], total: 2 },
    recipesNotFound: false,
    roles: { assignments: [{ role: 'coder', enabled: true }, { role: 'docs', enabled: false }] },
    rolesNotFound: false,
  });
  assert.deepEqual(steps.map((s) => s.id), ['discovery', 'vault', 'recipes', 'roles']);
  assert.match(steps[0]?.detail ?? '', /1 agent\(s\) installed/);
  assert.match(steps[1]?.detail ?? '', /secret-service/);
  assert.match(steps[2]?.detail ?? '', /2 recipe\(s\)/);
  assert.match(steps[3]?.detail ?? '', /1 role\(s\) enabled/);
  assert.match(wizardLine(steps), /Discovery:/);
});

// --- Palette setup seam (m12-tui-setup-web-settings-doctor, task 3.2):
// the palette `setup` action name exists and maps to the local Setup
// intent; the wizard line built from the four routes carries only
// non-secret fields. (The full Ink palette flow is covered by the
// app.test.ts harness test below the model checks here.)
import { paletteActionToIntent, PALETTE_ACTIONS } from './model.ts';

test('palette includes setup mapped to the local Setup wizard intent (m12 scenario: Palette Setup uses the same walk)', () => {
  assert.ok((PALETTE_ACTIONS as readonly string[]).includes('setup'));
  assert.deepEqual(paletteActionToIntent('setup'), { kind: 'local', label: 'Setup wizard' });
});

test('wizard line from live-shaped routes shows only non-secret fields (m12 scenario: Setup walk never shows secrets)', () => {
  const steps = wizardStepsToTuiState({
    discovery: { agents: [{ id: 'opencode', installed: true }], gateways: [], localServers: [] },
    discoveryNotFound: false,
    vault: { backend: 'keychain', locked: true, secret: 'sk-LEAK', keys: [{ name: 'omniroute' }] },
    vaultNotFound: false,
    recipes: { rows: [{ id: 'free-student' }], total: 1 },
    recipesNotFound: false,
    roles: { assignments: [{ role: 'coder', enabled: true }] },
    rolesNotFound: false,
  });
  const line = wizardLine(steps);
  assert.ok(!line.includes('sk-LEAK'), 'secret value never in the wizard line');
  assert.match(line, /Key vault: keychain · locked/);
  // No step detail carries a secret-shaped field.
  for (const step of steps) assert.ok(!/secret|token|password/i.test(step.detail), `${step.id} detail is secret-free`);
});
