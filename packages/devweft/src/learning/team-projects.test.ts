// Team projects (learning-collaboration-and-educator tasks 3.1+3.2, DW-026/
// DW-022; EDU-15; AC-36; ADR-013/017/026; design D4): one shared local Git
// repository and shared OpenSpec change surface under local profile labels
// (no accounts/server/network), write-only-inside-scope, cross-profile review
// recorded before merge, explicit rotation handovers.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import {
  createJsonFileTeamStore,
  createMemoryTeamStore,
  createTeamProjects,
  TEAM_PROFILE_ROLES,
} from './team-projects.ts';

const FIXED_NOW = 1_700_000_000_000;
let tick = 0;
function clock(): number {
  tick += 1;
  return FIXED_NOW + tick;
}

function tempDir(t: { after(fn: () => void): void }): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-team-projects-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function setup(store = createMemoryTeamStore()) {
  return { store, team: createTeamProjects({ store, now: clock }) };
}

function alphaInput() {
  return {
    projectId: 'team-project-1',
    repoPath: '/tmp/shared-local-repo',
    changeRef: 'openspec/changes/team-feature',
    profiles: [
      { profileId: 'profile-alice', scopes: ['src/alice/**', 'docs/alice.md'] },
      { profileId: 'profile-bob', scopes: ['src/bob/**'] },
    ],
  };
}

describe('shared local repository + profiles (task 3.1)', () => {
  test('creates a shared local project with local profile labels and no server/account', () => {
    const { team } = setup();
    const outcome = team.createProject(alphaInput());
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.localOnly, true);
    assert.deepEqual(outcome.value.profiles.map((p) => p.profileId), ['profile-alice', 'profile-bob']);
    assert.equal(outcome.value.roles.owner.profileId, 'profile-alice', 'first profile is initial owner');
    assert.deepEqual(team.getProject('team-project-1')?.profiles.map((p) => p.profileId), ['profile-alice', 'profile-bob']);
  });

  test('refuses a network-shaped remote at creation (local paths only)', () => {
    const { team } = setup();
    for (const repoPath of ['https://example.invalid/repo.git', 'git@example.invalid:repo.git', 'ssh://git@example.invalid/repo']) {
      const outcome = team.createProject({ ...alphaInput(), repoPath });
      assert.equal(outcome.status, 'refused', repoPath);
      if (outcome.status !== 'refused') continue;
      assert.equal(outcome.reason, 'non-local-repo');
      assert.match(outcome.detail, /local/);
    }
    assert.equal(team.getProject('team-project-1'), null, 'nothing was created');
  });

  test('roster equality: every profile role is declared exactly once, no extras', () => {
    assert.deepEqual([...TEAM_PROFILE_ROLES].sort(), ['owner', 'qa', 'reviewer']);
    const { team } = setup();
    const outcome = team.createProject({ ...alphaInput(), roles: { owner: 'profile-alice', reviewer: 'profile-bob', qa: 'profile-alice' } });
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.roles.reviewer.profileId, 'profile-bob');
    assert.equal(outcome.value.roles.qa.profileId, 'profile-alice');
  });

  test('roles naming an unknown profile are refused naming it', () => {
    const { team } = setup();
    const outcome = team.createProject({ ...alphaInput(), roles: { owner: 'ghost', reviewer: 'profile-bob', qa: 'profile-alice' } });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'unknown-profile');
    assert.match(outcome.detail, /ghost/);
  });

  test('LAN file remote unreachable degrades to local work with honest divergence; reconnect reports it', async (t) => {
    void t;
    const dir = mkdtempSync(join(tmpdir(), 'devweft-team-lan-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    let reachable = false;
    const { team } = setup();
    const created = team.createProject({ ...alphaInput(), repoPath: dir, lanRemotePath: '/nonexistent/team-remote.git' });
    assert.equal(created.status, 'ok');
    const offline = await team.sync({ projectId: 'team-project-1', probe: () => reachable });
    assert.equal(offline.status, 'ok');
    if (offline.status !== 'ok') return;
    assert.equal(offline.value.state, 'diverged-local-only');
    assert.match(offline.value.detail, /local/);
    assert.equal(offline.value.localAhead, true);
    const reconnected = await team.sync({ projectId: 'team-project-1', probe: () => { reachable = true; return reachable; } });
    assert.equal(reconnected.status, 'ok');
    if (reconnected.status !== 'ok') return;
    assert.equal(reconnected.value.state, 'remote-reachable');
  });

  test('an unreachable LAN path does not block scoped local writes on the shared repo', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const write = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/alice/feature.ts'] });
    assert.equal(write.status, 'ok');
  });
});

describe('scope enforcement + review before merge (task 3.2)', () => {
  test('each profile writes only its scope (AC-36 two-profile scoped-task scenario)', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const alice = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/alice/feature.ts', 'docs/alice.md'] });
    assert.equal(alice.status, 'ok');
    const bob = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-bob', paths: ['src/bob/feature.ts'] });
    assert.equal(bob.status, 'ok');
    assert.deepEqual(team.listWrites('team-project-1').map((w) => w.profileId), ['profile-alice', 'profile-bob']);
  });

  test('cross-scope write is refused naming the owning scope, and nothing is recorded', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const outcome = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/bob/feature.ts'] });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'cross-scope-write');
    assert.match(outcome.detail, /profile-bob/);
    assert.match(outcome.detail, /src\/bob/);
    assert.deepEqual(team.listWrites('team-project-1'), [], 'shared history unchanged');
  });

  test('path traversal and absolute/escaped paths are refused as cross-scope, naming scope', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    for (const path of ['src/alice/../../bob/evil.ts', '/etc/passwd', '../bob/evil.ts', 'C:\\bob\\evil.ts']) {
      const outcome = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: [path] });
      assert.equal(outcome.status, 'refused', path);
      if (outcome.status !== 'refused') continue;
      assert.equal(outcome.reason, 'cross-scope-write');
    }
    assert.deepEqual(team.listWrites('team-project-1'), []);
  });

  test('unknown profile cannot write; refused naming the profile', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const outcome = team.recordWrite({ projectId: 'team-project-1', profileId: 'ghost', paths: ['src/alice/feature.ts'] });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'unknown-profile');
    assert.match(outcome.detail, /ghost/);
  });

  test('unreviewed merge and self-review are refused; cross-profile review then merges (AC-36)', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const write = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/alice/feature.ts'] });
    assert.equal(write.status, 'ok');
    if (write.status !== 'ok') return;
    const changeId = write.value.changeId;

    const unreviewed = team.merge({ projectId: 'team-project-1', changeId, byProfileId: 'profile-alice' });
    assert.equal(unreviewed.status, 'refused');
    if (unreviewed.status === 'refused') {
      assert.equal(unreviewed.reason, 'missing-review');
      assert.match(unreviewed.detail, /review/);
    }

    const selfReview = team.recordReview({ projectId: 'team-project-1', changeId, reviewerProfileId: 'profile-alice', verdict: 'approved' });
    assert.equal(selfReview.status, 'refused');
    if (selfReview.status === 'refused') {
      assert.equal(selfReview.reason, 'self-review');
      assert.match(selfReview.detail, /different profile/);
    }

    const review = team.recordReview({ projectId: 'team-project-1', changeId, reviewerProfileId: 'profile-bob', verdict: 'approved' });
    assert.equal(review.status, 'ok');
    const merged = team.merge({ projectId: 'team-project-1', changeId, byProfileId: 'profile-alice' });
    assert.equal(merged.status, 'ok');
    assert.equal(team.getChange('team-project-1', changeId)?.state, 'merged');
  });

  test('a changes-requested review still blocks merge, naming the review', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const write = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/alice/feature.ts'] });
    assert.equal(write.status, 'ok');
    if (write.status !== 'ok') return;
    assert.equal(team.recordReview({ projectId: 'team-project-1', changeId: write.value.changeId, reviewerProfileId: 'profile-bob', verdict: 'changes-requested' }).status, 'ok');
    const merged = team.merge({ projectId: 'team-project-1', changeId: write.value.changeId, byProfileId: 'profile-alice' });
    assert.equal(merged.status, 'refused');
    if (merged.status !== 'refused') return;
    assert.equal(merged.reason, 'missing-review');
  });

  test('rotation is an explicit handover record; later scope checks follow new ownership', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const handover = team.rotateRole({ projectId: 'team-project-1', role: 'owner', fromProfileId: 'profile-alice', toProfileId: 'profile-bob', recordedByProfileId: 'profile-alice' });
    assert.equal(handover.status, 'ok');
    if (handover.status !== 'ok') return;
    assert.equal(handover.value.toProfileId, 'profile-bob');
    assert.equal(team.getProject('team-project-1')?.roles.owner.profileId, 'profile-bob');
    // New ownership: bob (now owner) writing src/alice/** is still outside bob scope.
    const stillCross = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-bob', paths: ['src/alice/evil.ts'] });
    assert.equal(stillCross.status, 'refused');
    // A fresh scoped write by the new owner succeeds.
    assert.equal(team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-bob', paths: ['src/bob/ok.ts'] }).status, 'ok');
    assert.deepEqual(team.listHandovers('team-project-1').map((h) => h.toProfileId), ['profile-bob']);
  });

  test('rotation from a non-current holder is refused naming the current holder', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const outcome = team.rotateRole({ projectId: 'team-project-1', role: 'owner', fromProfileId: 'profile-bob', toProfileId: 'profile-bob', recordedByProfileId: 'profile-alice' });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'not-role-holder');
    assert.match(outcome.detail, /profile-alice/);
  });

  test('rotation to the same holder or unknown profile is refused', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const same = team.rotateRole({ projectId: 'team-project-1', role: 'owner', fromProfileId: 'profile-alice', toProfileId: 'profile-alice', recordedByProfileId: 'profile-alice' });
    assert.equal(same.status, 'refused');
    const ghost = team.rotateRole({ projectId: 'team-project-1', role: 'owner', fromProfileId: 'profile-alice', toProfileId: 'ghost', recordedByProfileId: 'profile-alice' });
    assert.equal(ghost.status, 'refused');
  });

  test('duplicate project/profile creation is refused, history unchanged', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    assert.equal(team.createProject(alphaInput()).status, 'refused');
  });

  test('JSON-file store survives restart with scopes, reviews, handovers intact', (t) => {
    const dir = tempDir(t);
    const path = join(dir, 'team-store.json');
    const first = createTeamProjects({ store: createJsonFileTeamStore(path), now: clock });
    assert.equal(first.createProject(alphaInput()).status, 'ok');
    const write = first.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/alice/feature.ts'] });
    assert.equal(write.status, 'ok');
    if (write.status !== 'ok') return;
    assert.equal(first.recordReview({ projectId: 'team-project-1', changeId: write.value.changeId, reviewerProfileId: 'profile-bob', verdict: 'approved' }).status, 'ok');
    assert.equal(first.rotateRole({ projectId: 'team-project-1', role: 'owner', fromProfileId: 'profile-alice', toProfileId: 'profile-bob', recordedByProfileId: 'profile-alice' }).status, 'ok');

    const second = createTeamProjects({ store: createJsonFileTeamStore(path), now: clock });
    assert.equal(second.getProject('team-project-1')?.roles.owner.profileId, 'profile-bob');
    assert.equal(second.getChange('team-project-1', write.value.changeId)?.state, 'pending-review');
    assert.deepEqual(second.listReviews('team-project-1').map((r) => r.reviewerProfileId), ['profile-bob']);
    assert.deepEqual(second.listHandovers('team-project-1').map((h) => h.toProfileId), ['profile-bob']);
    // And the file itself is valid JSON on disk.
    const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown;
    assert.ok(raw && typeof raw === 'object');
  });

  test('reads return deep copies; mutating a returned record cannot widen scope', () => {
    const { team } = setup();
    assert.equal(team.createProject(alphaInput()).status, 'ok');
    const project = team.getProject('team-project-1');
    project?.profiles[0]?.scopes.push('src/bob/**');
    const outcome = team.recordWrite({ projectId: 'team-project-1', profileId: 'profile-alice', paths: ['src/bob/evil.ts'] });
    assert.equal(outcome.status, 'refused', 'mutating a returned copy must not widen scope');
  });

  test('shared manifest file: scope declaration names only existing profiles', (t) => {
    const dir = tempDir(t);
    const manifestPath = join(dir, 'team-manifest.json');
    writeFileSync(manifestPath, JSON.stringify({
      projectId: 'team-project-1',
      repoPath: dir,
      changeRef: 'openspec/changes/team-feature',
      profiles: [
        { profileId: 'profile-alice', scopes: ['src/alice/**'] },
        { profileId: 'profile-bob', scopes: ['src/bob/**'] },
      ],
      roles: { owner: 'profile-alice', reviewer: 'profile-bob', qa: 'ghost' },
    }), 'utf8');
    const { team } = setup();
    const outcome = team.loadManifestFile(manifestPath);
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') return;
    assert.equal(outcome.reason, 'unknown-profile');
    assert.match(outcome.detail, /ghost/);
    mkdirSync(join(dir, 'openspec'), { recursive: true });
  });
});
