// Mission-progress API seam + route logic (DW-026, DW-023; ADR-017, ADR-018,
// ADR-028; learning-paths task 1.4, test QA-24). The api module never imports
// the learning module: serve passes this port through `createApiServer`
// options, and `handleMissionProgressRoute` (called from the api switch)
// owns the progress semantics over the injected `MissionProgress` port
// (task 1.3) and the loaded mission packs.
//
// Authorisation layers (existing precedents, no second gate invented):
//  1. `admit()` already ran before the switch (loopback Host/Origin/bearer/
//     cookie + route scope). Writes declare `local` scope, reads `read`.
//  2. Project authorisation: `projectExists` is the store project registry
//     (`store.getProject`) — an unregistered project id is refused 404
//     **before** the progress port runs, so another project's progress is
//     never served (QA-24 fail-closed; the dq/project-files precedent).
//  3. Enrolment isolation: progress is keyed (projectId, missionId); a
//     registered project with no enrolment reads 404, never a neighbour's.
// Unknown mission ids are refused 404 (never fabricated rows). Refusals from
// the progress port map onto the shared envelope: no-enrolment /
// unknown-chapter -> 404, invalid-transition / version-conflict -> 409,
// invalid-input -> 400. Verify runs only the chapter's registered checks
// through the injected context — no command is ever spawned from a request
// body (params are validated data; see checks.ts). No new dependency.
import type { Mission, MissionProgress, ProgressOutcome, ProgressRefusalReason } from './index.ts';
import type { CheckRunContext, RegisteredCheckParams } from './index.ts';
import { addMissionNote, listMissionNotes, missionChatSeed, readMissionContent, MAX_NOTE_CHARS } from './mission-content.ts';

/** Dependencies of the mission-progress seam (serve binds these). */
export interface MissionProgressSeamDeps {
  /** The progress port (task 1.3, over the durable store). */
  progress: MissionProgress;
  /** Loaded mission packs by id (serve loads them; unknown id => 404). */
  missions: ReadonlyMap<string, Mission>;
  /** Registered-check context for the learner's project (injected seams). */
  checkContext(projectId: string): CheckRunContext;
  /**
   * Project authorisation hook (QA-24): true only for a registered project.
   * Serve binds `store.getProject(id) !== null`; absent => fail closed.
   */
  projectExists?(projectId: string): boolean;
  /** Installed pack folder of a loaded mission (lesson/brief/glossary text). */
  packDir?(missionId: string): string | undefined;
  /** Folder for the learner's local research notes. */
  notesDir?: string | undefined;
  /** Seeded interview/mentor chats over the ideation sessions. */
  chat?: {
    /** Route of the person's latest chat, or null when they have none. */
    latestRoute(): Record<string, unknown> | null;
    createSession(body: Record<string, unknown>, seed: string): MissionProgressResult;
  } | undefined;
}

/**
 * The structural seam the api module calls (ADR-018 seam pattern, like the
 * companions seam): serve binds `createMissionProgressSeam(deps)` through
 * `createApiServer` options; the api module never imports this module.
 */
export interface MissionProgressApiSeam {
  handle(request: MissionProgressRequest): Promise<MissionProgressResult>;
}

/** Build the api seam over its dependencies (serve binds this). */
export function createMissionProgressSeam(deps: MissionProgressSeamDeps): MissionProgressApiSeam {
  return {
    handle: (request) => handleMissionProgressRoute(deps, request),
  };
}

/** One routed mission-progress request (already admitted by `admit()`). */
export interface MissionProgressRequest {
  /** Route action: read | enrol | start | verify | complete (+block/reopen/reset). */
  action: 'list' | 'read' | 'enrol' | 'start' | 'block' | 'verify' | 'complete' | 'reopen' | 'reset' | 'content' | 'notes' | 'add-note' | 'chat';
  projectId: string;
  missionId: string;
  chapterId?: string | undefined;
  /** Read only: no enrolment answers 200 `{snapshot: null}` instead of 404. */
  optional?: boolean | undefined;
  /** Parsed JSON body (verify params / enrol options); `null` when empty. */
  body: unknown;
}

/** Outcome: HTTP status + JSON body (error bodies use the shared envelope). */
export interface MissionProgressResult {
  status: number;
  body: unknown;
}

function envelope(code: string, message: string): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

function notFound(message: string): MissionProgressResult {
  return { status: 404, body: envelope('not-found', message) };
}

function badRequest(message: string): MissionProgressResult {
  return { status: 400, body: envelope('bad-request', message) };
}

function conflict(reason: ProgressRefusalReason, detail: string): MissionProgressResult {
  return { status: 409, body: envelope(reason, detail) };
}

/** Map a progress-port refusal onto the shared envelope (no internals leaked). */
function mapRefusal<T>(outcome: ProgressOutcome<T>): MissionProgressResult | null {
  if (outcome.status === 'ok') return null;
  switch (outcome.reason) {
    case 'no-enrolment':
    case 'unknown-chapter':
      return notFound(outcome.detail);
    case 'invalid-input':
      return badRequest(outcome.detail);
    case 'invalid-transition':
    case 'version-conflict':
      return conflict(outcome.reason, outcome.detail);
    default:
      return badRequest(outcome.detail);
  }
}

function bodyRecord(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

/** Validate + extract registered-check params from a request body (data only). */
function checkParams(body: Record<string, unknown>): RegisteredCheckParams {
  const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
  const params: RegisteredCheckParams = {};
  const change = str(body.change);
  if (change !== undefined) params.change = change;
  const remote = str(body.remote);
  if (remote !== undefined) params.remote = remote;
  const path = str(body.path);
  if (path !== undefined) params.path = path;
  const url = str(body.url);
  if (url !== undefined) params.url = url;
  if (body.confirmed === true) params.confirmed = true;
  if (Array.isArray(body.testCommand)) {
    const argv = body.testCommand.filter((a): a is string => typeof a === 'string');
    if (argv.length > 0) params.testCommand = argv;
  }
  return params;
}

/**
 * Handle one admitted mission-progress request. Pure of HTTP: the api
 * switch maps actions and writes `result` JSON. Fail-closed on every
 * unknown id; never invents a mission, chapter or enrolment.
 */
export async function handleMissionProgressRoute(
  seam: MissionProgressSeamDeps,
  request: MissionProgressRequest,
): Promise<MissionProgressResult> {
  const { projectId, missionId, chapterId, action } = request;

  // learn-mission-picker: the installed mission manifests (no project data).
  if (action === 'list') return { status: 200, body: { missions: [...seam.missions.values()] } };

  // --- Project authorisation (QA-24): refuse unregistered projects before
  // the progress port runs. Absent hook => fail closed (deny all).
  const authorised = seam.projectExists !== undefined && seam.projectExists(projectId);
  if (!authorised) {
    return notFound(`unknown project "${projectId}"`);
  }

  const mission = seam.missions.get(missionId);
  if (mission === undefined) {
    return notFound(`unknown mission "${missionId}"`);
  }

  const progress = seam.progress;
  const body = bodyRecord(request.body);

  try {
    switch (action) {
      case 'read': {
        const snapshot = progress.getProgress(projectId, missionId);
        if (snapshot === null) {
          if (request.optional === true) return { status: 200, body: { snapshot: null } };
          return notFound(`no enrolment for project "${projectId}" mission "${missionId}"`);
        }
        return { status: 200, body: { snapshot } };
      }
      case 'enrol': {
        const completionPath = typeof body.completionPath === 'string' ? body.completionPath : undefined;
        const outcome = progress.enrol(projectId, mission, completionPath !== undefined ? { completionPath } : {});
        const refusal = mapRefusal(outcome);
        if (refusal !== null) return refusal;
        if (outcome.status !== 'ok') return badRequest('enrol failed');
        return { status: 200, body: { snapshot: outcome.value } };
      }
      case 'start':
      case 'block':
      case 'complete': {
        if (chapterId === undefined || chapterId === '') return badRequest('chapter id is required');
        const outcome = action === 'start'
          ? progress.startChapter(projectId, missionId, chapterId)
          : action === 'block'
            ? progress.blockChapter(projectId, missionId, chapterId)
            : progress.completeChapter(projectId, missionId, chapterId);
        const refusal = mapRefusal(outcome);
        if (refusal !== null) return refusal;
        if (outcome.status !== 'ok') return badRequest(`${action} failed`);
        return { status: 200, body: { chapter: outcome.value } };
      }
      case 'verify': {
        if (chapterId === undefined || chapterId === '') return badRequest('chapter id is required');
        const outcome = await progress.verifyChapter(
          projectId,
          mission,
          chapterId,
          checkParams(body),
          seam.checkContext(projectId),
        );
        const refusal = mapRefusal(outcome);
        if (refusal !== null) return refusal;
        if (outcome.status !== 'ok') return badRequest('verify failed');
        return { status: 200, body: { chapter: outcome.value.chapter, passed: outcome.value.passed, results: outcome.value.results } };
      }
      case 'reopen': {
        if (chapterId === undefined || chapterId === '') return badRequest('chapter id is required');
        const outcome = progress.reopenChapter(projectId, mission, chapterId);
        const refusal = mapRefusal(outcome);
        if (refusal !== null) return refusal;
        if (outcome.status !== 'ok') return badRequest('reopen failed');
        return { status: 200, body: { chapter: outcome.value.chapter, needsRevision: outcome.value.needsRevision } };
      }
      case 'reset': {
        const outcome = progress.resetMission(projectId, missionId);
        const refusal = mapRefusal(outcome);
        if (refusal !== null) return refusal;
        if (outcome.status !== 'ok') return badRequest('reset failed');
        return { status: 200, body: { reset: outcome.value } };
      }
      case 'content':
      case 'chat': {
        const packDir = seam.packDir?.(missionId);
        if (packDir === undefined) return notFound(`no installed content for mission "${missionId}"`);
        const content = readMissionContent(packDir, mission);
        if (action === 'content') return { status: 200, body: content };
        const chat = seam.chat;
        if (chat === undefined) return { status: 501, body: envelope('not-implemented', 'chat is not available') };
        const seeded = missionChatSeed(content, String(body.kind ?? ''), String(body.id ?? ''));
        if (seeded === null) return badRequest('kind must be interview (with a brief id) or mentor (with a chapter id)');
        const route = chat.latestRoute() ?? (Object.keys(bodyRecord(body.route)).length > 0 ? bodyRecord(body.route) : null);
        if (route === null) return { status: 409, body: envelope('no-chat-route', 'no chat route yet: start one chat in Chat & spec, or connect a free provider, then try again') };
        return chat.createSession({ ...route, projectId, title: seeded.title }, seeded.seed);
      }
      case 'notes':
      case 'add-note': {
        if (seam.notesDir === undefined) return { status: 501, body: envelope('not-implemented', 'research notes are not available') };
        if (action === 'notes') return { status: 200, body: { notes: listMissionNotes(seam.notesDir, projectId, missionId) } };
        const notes = addMissionNote(seam.notesDir, projectId, missionId, typeof body.text === 'string' ? body.text : '');
        if (notes === null) return badRequest(`a note needs 1-${MAX_NOTE_CHARS} characters (100 notes at most)`);
        return { status: 200, body: { notes } };
      }
      default:
        return badRequest(`unknown mission-progress action "${String(action)}"`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'internal error';
    return { status: 500, body: envelope('internal', message) };
  }
}
