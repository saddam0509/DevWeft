// Plugin decision scope gate (M8-03 review, DW-012/DW-024; ADR-034/018):
// the plugin decision endpoint is `local`-scope only
// (POST /v1/plugins/:id/commands, scope: 'local') behind
// requireHumanPrincipal — an approve-only or remote principal is
// refused (403, no write). A real browser cookie session is admitted
// as ui + local (admit.ts), so it qualifies; an approve-only session
// must see the Plugins view read-only. Task approvals keep the wider
// canApprove gate (their routes are approve-scoped) — Skills unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canDecidePlugins } from '../src/plugin-scope.ts';
import { canApprove } from '../src/scope.ts';

test('local scope may decide plugins (scenario: Scoped plugin approval confirms before mutating)', () => {
  assert.equal(canDecidePlugins(['local']), true);
  assert.equal(canDecidePlugins(['read', 'local']), true);
});

test('approve-only session may not decide plugins (M8-03 review: approve-only remote is read-only here)', () => {
  assert.equal(canDecidePlugins(['approve']), false);
  assert.equal(canDecidePlugins(['read', 'approve']), false);
});

test('read-only and empty sessions may not decide plugins (scenario: Unscoped plugin approval sends nothing)', () => {
  assert.equal(canDecidePlugins(['read']), false);
  assert.equal(canDecidePlugins([]), false);
});

test('the wider task-approval gate is unchanged for approve-only sessions (existing Skills/task behavior preserved)', () => {
  assert.equal(canApprove(['approve']), true);
  assert.equal(canApprove(['local']), true);
  assert.equal(canApprove(['read']), false);
});
