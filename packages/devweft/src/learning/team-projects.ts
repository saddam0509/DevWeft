// Team projects (learning-collaboration-and-educator tasks 3.1+3.2,
// DW-026/DW-022; EDU-15; AC-36; ADR-013/017/026; design D4).
//
// One shared local Git repository and one shared OpenSpec change surface on
// one machine (a LAN file remote is plain Git over a configured local path).
// Members are local profile labels — no account, server or network call.
// Scope is declared per profile; only the owning profile writes its scoped
// paths, a different profile records review before merge, and rotation is an
// explicit recorded handover. An unreachable LAN remote degrades to local
// work with honest divergence (reusing the settled offline posture).
//
// This slice is the record/decision core: it validates proposals and records
// writes/reviews/handovers as data over the injected store. It never shells
// out to git and never opens the network — the caller applies accepted
// writes through the settled checkout seams. Outcomes are values, never
// throws, mirroring contribution.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

/** The three rotating team roles (closed set, design D4). */
export const TEAM_PROFILE_ROLES = ['owner', 'reviewer', 'qa'] as const;

export type TeamProfileRole = (typeof TEAM_PROFILE_ROLES)[number];

/** Honest label: local profiles only, never accounts or a server. */
export const TEAM_LOCAL_ONLY_LABEL = 'local profiles only (no account, server or network)' as const;

/** Why a team operation refused — closed set, stable for callers. */
export type TeamRefusalReason =
  | 'invalid-input'
  | 'non-local-repo'
  | 'unknown-project'
  | 'unknown-profile'
  | 'unknown-change'
  | 'cross-scope-write'
  | 'self-review'
  | 'missing-review'
  | 'not-role-holder'
  | 'duplicate';

export type TeamOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: TeamRefusalReason; detail: string };

/** One local profile and the path scopes it owns. */
export interface TeamProfile {
  profileId: string;
  scopes: string[];
}

/** Role assignment: exactly one holder per role. */
export interface TeamRoles {
  owner: TeamProfileRoleHolder;
  reviewer: TeamProfileRoleHolder;
  qa: TeamProfileRoleHolder;
}

export interface TeamProfileRoleHolder {
  profileId: string;
}

/** The shared local project record (task 3.1). */
export interface TeamProject {
  projectId: string;
  /** Shared local Git repository path (plain local path, never a URL). */
  repoPath: string;
  /** Optional LAN file remote (plain local path); unreachable degrades locally. */
  lanRemotePath: string | null;
  /** Shared OpenSpec change reference (e.g. `openspec/changes/...`). */
  changeRef: string;
  profiles: TeamProfile[];
  roles: TeamRoles;
  localOnly: true;
  label: typeof TEAM_LOCAL_ONLY_LABEL;
  createdAt: number;
}

export interface CreateTeamProjectInput {
  projectId: string;
  repoPath: string;
  lanRemotePath?: string | null;
  changeRef: string;
  profiles: readonly { profileId: string; scopes: readonly string[] }[];
  roles?: Partial<Record<TeamProfileRole, string>> | undefined;
}

/** A recorded scoped write: one change a profile made inside its scope. */
export interface TeamChange {
  changeId: string;
  projectId: string;
  profileId: string;
  paths: string[];
  state: 'pending-review' | 'merged';
  recordedAt: number;
}

export interface RecordWriteInput {
  projectId: string;
  profileId: string;
  paths: readonly string[];
}

export type TeamReviewVerdict = 'approved' | 'changes-requested' | 'commented';

export interface TeamReviewRecord {
  projectId: string;
  changeId: string;
  reviewerProfileId: string;
  verdict: TeamReviewVerdict;
  recordedAt: number;
}

export interface RecordReviewInput {
  projectId: string;
  changeId: string;
  reviewerProfileId: string;
  verdict: TeamReviewVerdict;
}

export interface TeamHandover {
  projectId: string;
  role: TeamProfileRole;
  fromProfileId: string;
  toProfileId: string;
  recordedByProfileId: string;
  recordedAt: number;
}

export interface RotateRoleInput {
  projectId: string;
  role: TeamProfileRole;
  fromProfileId: string;
  toProfileId: string;
  recordedByProfileId: string;
}

export interface TeamSyncResult {
  projectId: string;
  state: 'remote-reachable' | 'diverged-local-only';
  localAhead: boolean;
  detail: string;
}

/** Persistence port: memory and JSON-file stores bind the same shape. */
export interface TeamStore {
  loadProject(projectId: string): TeamProject | null;
  saveProject(project: TeamProject): void;
  loadChange(projectId: string, changeId: string): TeamChange | null;
  saveChange(change: TeamChange): void;
  listChanges(projectId: string): TeamChange[];
  saveReview(review: TeamReviewRecord): void;
  listReviews(projectId: string): TeamReviewRecord[];
  saveHandover(handover: TeamHandover): void;
  listHandovers(projectId: string): TeamHandover[];
}

export interface TeamProjects {
  createProject(input: CreateTeamProjectInput): TeamOutcome<TeamProject>;
  getProject(projectId: string): TeamProject | null;
  loadManifestFile(path: string): TeamOutcome<TeamProject>;
  recordWrite(input: RecordWriteInput): TeamOutcome<TeamChange>;
  getChange(projectId: string, changeId: string): TeamChange | null;
  listWrites(projectId: string): TeamChange[];
  recordReview(input: RecordReviewInput): TeamOutcome<TeamReviewRecord>;
  listReviews(projectId: string): TeamReviewRecord[];
  merge(input: { projectId: string; changeId: string; byProfileId: string }): TeamOutcome<TeamChange>;
  rotateRole(input: RotateRoleInput): TeamOutcome<TeamHandover>;
  listHandovers(projectId: string): TeamHandover[];
  sync(input: { projectId: string; probe: () => boolean | Promise<boolean> }): Promise<TeamOutcome<TeamSyncResult>>;
}

export interface TeamProjectsDeps {
  store: TeamStore;
  now?: () => number;
}

const SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_PROFILES = 32;
const MAX_SCOPES = 64;
const MAX_PATHS = 100;
const MAX_SCOPE_LEN = 500;

function ok<T>(value: T): TeamOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: TeamRefusalReason, detail: string): TeamOutcome<T> {
  return { status: 'refused', reason, detail };
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function validSegment(value: unknown): value is string {
  return typeof value === 'string' && SEGMENT_RE.test(value) && !value.includes('..') && !value.endsWith('.');
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Local only: a plain local path. Anything carrying a URL scheme, scp-like
 * `host:path`, or credential-bearing authority is not a local file remote.
 */
function isLocalPath(p: string): boolean {
  if (p.trim() === '') return false;
  if (/^[A-Za-z]:[\\/]/.test(p)) return true; // bare Windows drive
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(p)) return false;
  if (p.includes('://')) return false;
  if (/^[^/\s\\]+:/.test(p)) return false;
  if (p.includes('@')) return false;
  return true;
}

/** Normalise a repo-relative path: forward slashes, no drive/absolute/`..`. */
function normaliseRelPath(input: string): string | null {
  if (typeof input !== 'string' || input === '') return null;
  if (/^[A-Za-z]:/.test(input)) return null;
  if (isAbsolute(input)) return null;
  const posix = input.replace(/\\/g, '/');
  const parts = posix.split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (part === '' || part === '.') continue;
    if (part === '..') return null;
    out.push(part);
  }
  return out.length === 0 ? null : out.join('/');
}

/**
 * Whether `path` (repo-relative, normalised) is inside `scope`.
 * A scope is a directory prefix (`src/alice`, `src/alice/`, `src/alice/**`)
 * or an exact file (`docs/alice.md`). Segment-boundary aware: `src/alice`
 * does not match `src/aliceevil/x`.
 */
function pathInScope(path: string, scope: string): boolean {
  const s = scope.endsWith('/**') ? scope.slice(0, -3) : scope.endsWith('/') ? scope.slice(0, -1) : scope;
  if (s === '') return false;
  return path === s || path.startsWith(`${s}/`);
}

function copyProject(p: TeamProject): TeamProject {
  return {
    ...p,
    profiles: p.profiles.map((pr) => ({ profileId: pr.profileId, scopes: [...pr.scopes] })),
    roles: {
      owner: { ...p.roles.owner },
      reviewer: { ...p.roles.reviewer },
      qa: { ...p.roles.qa },
    },
  };
}

function copyChange(c: TeamChange): TeamChange {
  return { ...c, paths: [...c.paths] };
}

function copyReview(r: TeamReviewRecord): TeamReviewRecord {
  return { ...r };
}

function copyHandover(h: TeamHandover): TeamHandover {
  return { ...h };
}

/** In-memory store: deep copies both ways, so records cannot be mutated through returns. */
export function createMemoryTeamStore(): TeamStore {
  const projects = new Map<string, TeamProject>();
  const changes = new Map<string, TeamChange>();
  const reviews = new Map<string, TeamReviewRecord>();
  const handovers = new Map<string, TeamHandover>();
  const key = (projectId: string, id: string) => `${projectId}::${id}`;
  return {
    loadProject(projectId) {
      const found = projects.get(projectId);
      return found ? copyProject(found) : null;
    },
    saveProject(project) {
      projects.set(project.projectId, copyProject(project));
    },
    loadChange(projectId, changeId) {
      const found = changes.get(key(projectId, changeId));
      return found ? copyChange(found) : null;
    },
    saveChange(change) {
      changes.set(key(change.projectId, change.changeId), copyChange(change));
    },
    listChanges(projectId) {
      return [...changes.values()].filter((c) => c.projectId === projectId).map(copyChange);
    },
    saveReview(review) {
      reviews.set(key(review.projectId, `${review.changeId}::${review.reviewerProfileId}::${review.recordedAt}`), copyReview(review));
    },
    listReviews(projectId) {
      return [...reviews.values()].filter((r) => r.projectId === projectId).map(copyReview);
    },
    saveHandover(handover) {
      handovers.set(key(handover.projectId, `${handover.role}::${handover.recordedAt}::${handover.toProfileId}`), copyHandover(handover));
    },
    listHandovers(projectId) {
      return [...handovers.values()].filter((h) => h.projectId === projectId).map(copyHandover);
    },
  };
}

interface TeamFileState {
  projects: TeamProject[];
  changes: TeamChange[];
  reviews: TeamReviewRecord[];
  handovers: TeamHandover[];
}

/** JSON-file store binding the same port (survives restart; corrupt reads empty). */
export function createJsonFileTeamStore(path: string): TeamStore {
  const state: TeamFileState = { projects: [], changes: [], reviews: [], handovers: [] };
  try {
    if (existsSync(path)) {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<TeamFileState>;
      if (Array.isArray(parsed.projects)) state.projects = parsed.projects as TeamProject[];
      if (Array.isArray(parsed.changes)) state.changes = parsed.changes as TeamChange[];
      if (Array.isArray(parsed.reviews)) state.reviews = parsed.reviews as TeamReviewRecord[];
      if (Array.isArray(parsed.handovers)) state.handovers = parsed.handovers as TeamHandover[];
    }
  } catch {
    // Corrupt store file: start empty; the next save rewrites it wholesale.
  }

  function flush(): void {
    mkdirSync(dirname(resolve(path)), { recursive: true });
    writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  }

  return {
    loadProject(projectId) {
      const found = state.projects.find((p) => p.projectId === projectId);
      return found ? copyProject(found) : null;
    },
    saveProject(project) {
      const copy = copyProject(project);
      const at = state.projects.findIndex((p) => p.projectId === copy.projectId);
      if (at >= 0) state.projects[at] = copy;
      else state.projects.push(copy);
      flush();
    },
    loadChange(projectId, changeId) {
      const found = state.changes.find((c) => c.projectId === projectId && c.changeId === changeId);
      return found ? copyChange(found) : null;
    },
    saveChange(change) {
      const copy = copyChange(change);
      const at = state.changes.findIndex((c) => c.projectId === copy.projectId && c.changeId === copy.changeId);
      if (at >= 0) state.changes[at] = copy;
      else state.changes.push(copy);
      flush();
    },
    listChanges(projectId) {
      return state.changes.filter((c) => c.projectId === projectId).map(copyChange);
    },
    saveReview(review) {
      state.reviews.push(copyReview(review));
      flush();
    },
    listReviews(projectId) {
      return state.reviews.filter((r) => r.projectId === projectId).map(copyReview);
    },
    saveHandover(handover) {
      state.handovers.push(copyHandover(handover));
      flush();
    },
    listHandovers(projectId) {
      return state.handovers.filter((h) => h.projectId === projectId).map(copyHandover);
    },
  };
}

function validateProfiles(
  profiles: readonly { profileId: string; scopes: readonly string[] }[] | undefined,
): { profiles: TeamProfile[] } | { refused: TeamOutcome<never> } {
  if (!Array.isArray(profiles) || profiles.length === 0 || profiles.length > MAX_PROFILES) {
    return { refused: refused('invalid-input', 'createProject needs 1..32 local profiles') };
  }
  const seen = new Set<string>();
  const out: TeamProfile[] = [];
  for (const profile of profiles) {
    if (!profile || !validSegment(profile.profileId)) {
      return { refused: refused('invalid-input', `createProject: profileId "${String(profile?.profileId)}" must be a single segment`) };
    }
    if (seen.has(profile.profileId)) {
      return { refused: refused('duplicate', `createProject: duplicate local profile "${profile.profileId}"`) };
    }
    seen.add(profile.profileId);
    if (!Array.isArray(profile.scopes) || profile.scopes.length === 0 || profile.scopes.length > MAX_SCOPES) {
      return { refused: refused('invalid-input', `createProject: profile "${profile.profileId}" needs 1..64 scopes`) };
    }
    const scopes: string[] = [];
    for (const scope of profile.scopes) {
      if (typeof scope !== 'string' || scope.trim() === '' || scope.length > MAX_SCOPE_LEN) {
        return { refused: refused('invalid-input', `createProject: profile "${profile.profileId}" has an invalid scope`) };
      }
      const norm = normaliseRelPath(scope.replace(/\/\*\*$/, '').replace(/\/$/, ''));
      if (norm === null) {
        return { refused: refused('invalid-input', `createProject: profile "${profile.profileId}" scope "${scope}" must be a repo-relative path or prefix`) };
      }
      scopes.push(scope.trim());
    }
    out.push({ profileId: profile.profileId, scopes });
  }
  return { profiles: out };
}

function validateRoles(
  roles: Partial<Record<TeamProfileRole, string>> | undefined,
  profiles: TeamProfile[],
): { roles: TeamRoles } | { refused: TeamOutcome<never> } {
  const ids = new Set(profiles.map((p) => p.profileId));
  const owner = roles?.owner ?? profiles[0]?.profileId;
  const reviewer = roles?.reviewer ?? profiles[1]?.profileId ?? owner;
  const qa = roles?.qa ?? owner;
  for (const [role, profileId] of [['owner', owner], ['reviewer', reviewer], ['qa', qa]] as const) {
    if (!profileId || !ids.has(profileId)) {
      return { refused: refused('unknown-profile', `createProject: role "${role}" names unknown profile "${String(profileId)}"; roles must name declared local profiles`) };
    }
  }
  return {
    roles: {
      owner: { profileId: owner as string },
      reviewer: { profileId: reviewer as string },
      qa: { profileId: qa as string },
    },
  };
}

/** Create the team-projects port over an injected store (design D4). */
export function createTeamProjects(deps: TeamProjectsDeps): TeamProjects {
  const now = deps.now ?? Date.now;
  let changeSeq = 0;

  function loadProject(projectId: string): TeamProject | null {
    if (!nonEmpty(projectId)) return null;
    try {
      const found = deps.store.loadProject(projectId);
      return found ? copyProject(found) : null;
    } catch {
      return null;
    }
  }

  function createProject(input: CreateTeamProjectInput): TeamOutcome<TeamProject> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'createProject needs a project record');
    if (!validSegment(input.projectId)) {
      return refused('invalid-input', `createProject: projectId "${String(input.projectId)}" must be a single segment`);
    }
    if (!nonEmpty(input.repoPath) || typeof input.repoPath !== 'string') {
      return refused('invalid-input', 'createProject needs a non-empty repoPath');
    }
    if (!isLocalPath(input.repoPath)) {
      return refused('non-local-repo', `createProject: "${input.repoPath}" is not a local path; team projects share a local Git repository only — no account, server or network call`);
    }
    const lanRemotePath = input.lanRemotePath ?? null;
    if (lanRemotePath !== null && (!nonEmpty(lanRemotePath) || !isLocalPath(lanRemotePath))) {
      return refused('non-local-repo', `createProject: LAN remote "${String(lanRemotePath)}" is not a local path; a LAN file remote is plain Git over a configured local path`);
    }
    if (!nonEmpty(input.changeRef)) return refused('invalid-input', 'createProject needs a non-empty changeRef (the shared OpenSpec change)');
    const checked = validateProfiles(input.profiles);
    if ('refused' in checked) return checked.refused;
    const rolesChecked = validateRoles(input.roles, checked.profiles);
    if ('refused' in rolesChecked) return rolesChecked.refused;
    if (loadProject(input.projectId)) {
      return refused('duplicate', `createProject: team project "${input.projectId}" already exists`);
    }
    const project: TeamProject = {
      projectId: input.projectId,
      repoPath: resolve(input.repoPath),
      lanRemotePath: lanRemotePath ? resolve(lanRemotePath) : null,
      changeRef: input.changeRef.trim(),
      profiles: checked.profiles,
      roles: rolesChecked.roles,
      localOnly: true,
      label: TEAM_LOCAL_ONLY_LABEL,
      createdAt: now(),
    };
    try {
      deps.store.saveProject(project);
    } catch (err) {
      return refused('invalid-input', `createProject failed: ${errText(err)}`);
    }
    return ok(copyProject(project));
  }

  function getProject(projectId: string): TeamProject | null {
    return loadProject(projectId);
  }

  function loadManifestFile(path: string): TeamOutcome<TeamProject> {
    if (!nonEmpty(path)) return refused('invalid-input', 'loadManifestFile needs a manifest path');
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(resolve(path), 'utf8')) as unknown;
    } catch (err) {
      return refused('invalid-input', `loadManifestFile: cannot read shared manifest at ${path}: ${errText(err)}`);
    }
    if (!raw || typeof raw !== 'object') return refused('invalid-input', 'loadManifestFile: manifest must be a JSON object');
    const m = raw as CreateTeamProjectInput;
    return createProject({
      projectId: m.projectId,
      repoPath: m.repoPath,
      lanRemotePath: m.lanRemotePath ?? null,
      changeRef: m.changeRef,
      profiles: m.profiles,
      roles: m.roles ?? undefined,
    });
  }

  function recordWrite(input: RecordWriteInput): TeamOutcome<TeamChange> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'recordWrite needs a write record');
    const project = loadProject(input.projectId);
    if (!project) return refused('unknown-project', `recordWrite: no team project "${String(input.projectId)}"`);
    const profile = project.profiles.find((p) => p.profileId === input.profileId);
    if (!profile) {
      return refused('unknown-profile', `recordWrite: profile "${String(input.profileId)}" is not a member of team project "${project.projectId}"`);
    }
    if (!Array.isArray(input.paths) || input.paths.length === 0 || input.paths.length > MAX_PATHS) {
      return refused('invalid-input', 'recordWrite needs 1..100 paths');
    }
    const normalised: string[] = [];
    for (const rawPath of input.paths) {
      const path = typeof rawPath === 'string' ? normaliseRelPath(rawPath) : null;
      if (path === null) {
        const owner = project.profiles.find((p) => p.profileId !== profile.profileId);
        return refused(
          'cross-scope-write',
          `recordWrite: path "${String(rawPath)}" is outside the scope owned by "${profile.profileId}" (scopes: ${profile.scopes.join(', ')}); ` +
            (owner ? `another profile "${owner.profileId}" owns its scope` : 'no profile owns that path'),
        );
      }
      const insideOwn = profile.scopes.some((s) => pathInScope(path, s));
      if (!insideOwn) {
        const owner = project.profiles.find((p) => p.profileId !== profile.profileId && p.scopes.some((s) => pathInScope(path, s)));
        return refused(
          'cross-scope-write',
          owner
            ? `recordWrite: "${path}" is inside the scope owned by "${owner.profileId}" (${owner.scopes.join(', ')}), not "${profile.profileId}"; only the owning profile writes its scope`
            : `recordWrite: "${path}" is outside every declared scope (writer "${profile.profileId}" owns: ${profile.scopes.join(', ')}); writes stay inside the writer's scope, and the shared history is unchanged`,
        );
      }
      normalised.push(path);
    }
    changeSeq += 1;
    const change: TeamChange = {
      changeId: `${project.projectId}-change-${changeSeq}`,
      projectId: project.projectId,
      profileId: profile.profileId,
      paths: normalised,
      state: 'pending-review',
      recordedAt: now(),
    };
    try {
      deps.store.saveChange(change);
    } catch (err) {
      return refused('invalid-input', `recordWrite failed: ${errText(err)}`);
    }
    return ok(copyChange(change));
  }

  function getChange(projectId: string, changeId: string): TeamChange | null {
    if (!nonEmpty(projectId) || !nonEmpty(changeId)) return null;
    try {
      const found = deps.store.loadChange(projectId, changeId);
      return found ? copyChange(found) : null;
    } catch {
      return null;
    }
  }

  function listWrites(projectId: string): TeamChange[] {
    if (!nonEmpty(projectId)) return [];
    try {
      return deps.store.listChanges(projectId).map(copyChange);
    } catch {
      return [];
    }
  }

  function recordReview(input: RecordReviewInput): TeamOutcome<TeamReviewRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'recordReview needs a review record');
    const project = loadProject(input.projectId);
    if (!project) return refused('unknown-project', `recordReview: no team project "${String(input.projectId)}"`);
    if (!project.profiles.some((p) => p.profileId === input.reviewerProfileId)) {
      return refused('unknown-profile', `recordReview: reviewer "${String(input.reviewerProfileId)}" is not a member of team project "${project.projectId}"`);
    }
    const change = getChange(input.projectId, input.changeId);
    if (!change) return refused('unknown-change', `recordReview: no change "${String(input.changeId)}" in team project "${project.projectId}"`);
    if (!(['approved', 'changes-requested', 'commented'] as readonly string[]).includes(input.verdict)) {
      return refused('invalid-input', `recordReview: verdict "${String(input.verdict)}" must be one of approved/changes-requested/commented`);
    }
    if (change.profileId === input.reviewerProfileId) {
      return refused('self-review', `recordReview: a different profile must review change "${change.changeId}" before merge; self-review by "${change.profileId}" is refused`);
    }
    const record: TeamReviewRecord = {
      projectId: project.projectId,
      changeId: change.changeId,
      reviewerProfileId: input.reviewerProfileId,
      verdict: input.verdict,
      recordedAt: now(),
    };
    try {
      deps.store.saveReview(record);
    } catch (err) {
      return refused('invalid-input', `recordReview failed: ${errText(err)}`);
    }
    return ok(copyReview(record));
  }

  function listReviews(projectId: string): TeamReviewRecord[] {
    if (!nonEmpty(projectId)) return [];
    try {
      return deps.store.listReviews(projectId).map(copyReview);
    } catch {
      return [];
    }
  }

  function merge(input: { projectId: string; changeId: string; byProfileId: string }): TeamOutcome<TeamChange> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'merge needs a change record');
    const project = loadProject(input.projectId);
    if (!project) return refused('unknown-project', `merge: no team project "${String(input.projectId)}"`);
    const change = getChange(input.projectId, input.changeId);
    if (!change) return refused('unknown-change', `merge: no change "${String(input.changeId)}" in team project "${project.projectId}"`);
    if (change.state === 'merged') {
      return refused('invalid-input', `merge: change "${change.changeId}" is already merged`);
    }
    const reviews = listReviews(input.projectId).filter((r) => r.changeId === change.changeId);
    const approving = reviews.find((r) => r.verdict === 'approved' && r.reviewerProfileId !== change.profileId);
    const changesRequested = reviews.some((r) => r.verdict === 'changes-requested');
    if (!approving || changesRequested) {
      return refused(
        'missing-review',
        changesRequested
          ? `merge: change "${change.changeId}" has a changes-requested review from another profile; resolve it and record an approving cross-profile review before merge`
          : `merge: change "${change.changeId}" has no recorded review by a different profile; record a cross-profile review before merge (unreviewed merge refused)`,
      );
    }
    const merged: TeamChange = { ...copyChange(change), state: 'merged' };
    try {
      deps.store.saveChange(merged);
    } catch (err) {
      return refused('invalid-input', `merge failed: ${errText(err)}`);
    }
    return ok(copyChange(merged));
  }

  function rotateRole(input: RotateRoleInput): TeamOutcome<TeamHandover> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'rotateRole needs a handover record');
    const project = loadProject(input.projectId);
    if (!project) return refused('unknown-project', `rotateRole: no team project "${String(input.projectId)}"`);
    if (!(TEAM_PROFILE_ROLES as readonly string[]).includes(input.role)) {
      return refused('invalid-input', `rotateRole: role "${String(input.role)}" must be one of ${TEAM_PROFILE_ROLES.join('/')}`);
    }
    if (!project.profiles.some((p) => p.profileId === input.toProfileId)) {
      return refused('unknown-profile', `rotateRole: new holder "${String(input.toProfileId)}" is not a member of team project "${project.projectId}"`);
    }
    if (!project.profiles.some((p) => p.profileId === input.recordedByProfileId)) {
      return refused('unknown-profile', `rotateRole: recorder "${String(input.recordedByProfileId)}" is not a member of team project "${project.projectId}"`);
    }
    const current = project.roles[input.role].profileId;
    if (current !== input.fromProfileId) {
      return refused('not-role-holder', `rotateRole: "${input.fromProfileId}" does not hold role "${input.role}"; the current holder is "${current}"`);
    }
    if (input.toProfileId === current) {
      return refused('invalid-input', `rotateRole: "${input.toProfileId}" already holds role "${input.role}"; rotation must name a new holder`);
    }
    const handover: TeamHandover = {
      projectId: project.projectId,
      role: input.role,
      fromProfileId: current,
      toProfileId: input.toProfileId,
      recordedByProfileId: input.recordedByProfileId,
      recordedAt: now(),
    };
    const updated: TeamProject = {
      ...copyProject(project),
      roles: { ...project.roles, [input.role]: { profileId: input.toProfileId } },
    };
    try {
      deps.store.saveHandover(handover);
      deps.store.saveProject(updated);
    } catch (err) {
      return refused('invalid-input', `rotateRole failed: ${errText(err)}`);
    }
    return ok(copyHandover(handover));
  }

  function listHandovers(projectId: string): TeamHandover[] {
    if (!nonEmpty(projectId)) return [];
    try {
      return deps.store.listHandovers(projectId).map(copyHandover);
    } catch {
      return [];
    }
  }

  async function sync(input: { projectId: string; probe: () => boolean | Promise<boolean> }): Promise<TeamOutcome<TeamSyncResult>> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'sync needs a project id and a probe');
    const project = loadProject(input.projectId);
    if (!project) return refused('unknown-project', `sync: no team project "${String(input.projectId)}"`);
    if (typeof input.probe !== 'function') return refused('invalid-input', 'sync needs an injected probe for the LAN remote');
    let reachable = false;
    try {
      reachable = await input.probe();
    } catch {
      reachable = false;
    }
    if (reachable) {
      return ok({
        projectId: project.projectId,
        state: 'remote-reachable',
        localAhead: false,
        detail: `LAN file remote ${project.lanRemotePath ?? project.repoPath} is reachable; local history is the shared history`,
      });
    }
    return ok({
      projectId: project.projectId,
      state: 'diverged-local-only',
      localAhead: true,
      detail: 'LAN file remote is unreachable; work continues locally and divergence is shown honestly — local commits are ahead until the remote is reachable again',
    });
  }

  return {
    createProject,
    getProject,
    loadManifestFile,
    recordWrite,
    getChange,
    listWrites,
    recordReview,
    listReviews,
    merge,
    rotateRole,
    listHandovers,
    sync,
  };
}
