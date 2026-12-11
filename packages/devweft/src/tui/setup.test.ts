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
    recipes: { recipes: [{ id: 'free-student' }, { id: 'offline' }] },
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
