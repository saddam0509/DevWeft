// Apartment-maintenance learning demo data + pure state machine
// (M9, R-J07; openspec/changes/website-v2-story tasks.md 3.4, brief
// WEB-03 + §4 flagship mission, QA-20; DW-001/DW-003/DW-021/DW-026;
// ADR-035). Pure helpers live here (not in the .tsx) so the node test
// runner can import and exercise them without a DOM or JSX transform;
// ApartmentDemo.tsx renders from this module and re-exports it.
//
// Honesty rules (brief WEB-03): browser-only and deterministic — no
// network requests, no storage, no personal input, no live model
// calls, no fake data claims. The demo is labelled
// "Illustrative learning demo" until missions ship. Events, names
// and costs are fictional and seeded: 4B reports a water pump issue,
// the manager promises a technician, 7A reports a lift fault, the
// technician misses the appointment, a resident reports unfinished
// work, and the committee requests a monthly cost record. MVP
// exclusions are stated plainly (no automatic WhatsApp ingestion, no
// payment processing), and urgent hazards belong to the building's
// emergency procedure, not to this demo.

export const APARTMENT_DEMO_LABEL = 'Illustrative learning demo';

export type ApartmentStageId =
  | 'chat'
  | 'problems'
  | 'mvp'
  | 'spec'
  | 'architecture'
  | 'evidence';

export interface ApartmentStage {
  id: ApartmentStageId;
  title: string;
  body: string;
}

export const APARTMENT_STAGES: readonly ApartmentStage[] = [
  {
    id: 'chat',
    title: 'Step 1 — Read the building chat',
    body: 'A busy residents\u2019 group chat: 4B reports a water pump issue, the manager promises a technician, 7A reports a lift fault, the technician does not arrive, a resident reports unfinished work, and the committee asks for a monthly cost record. Read the seeded messages below and ask: where does accountability break down?',
  },
  {
    id: 'problems',
    title: 'Step 2 — Spot the problems',
    body: 'Tick the gaps you can see in the chat. Complaints are lost with no owner, follow-ups are forgotten, a missed visit is never noticed, and nobody can reconcile the monthly expense record. Pick the real problems — the demo scores what you tick, deterministically.',
  },
  {
    id: 'mvp',
    title: 'Step 3 — Choose your MVP scope',
    body: 'A first version for a small pilot: residents submit complaints with a reference, the manager triages and assigns, statuses track the lifecycle, and the committee sees the monthly record. Excluded on purpose: automatic WhatsApp ingestion and payment processing stay out of the MVP. Urgent hazards use the building\u2019s emergency procedure — never an experimental app.',
  },
  {
    id: 'spec',
    title: 'Step 4 — Inspect a sample OpenSpec',
    body: 'The complaint-submission feature written as an inspectable spec: a requirement, an acceptance scenario naming the missed-visit rule, and a validation command. Changing a criterion means updating the spec and its linked evidence — history is kept, not rewritten.',
  },
  {
    id: 'architecture',
    title: 'Step 5 — Compare architectures',
    body: 'Local-first or hosted? A small pilot can run a reviewed local service with synthetic data, or a hosted static page plus a database with server-side authorisation. Either way: roles are enforced on the server, amounts use exact minor units, and a copied file is never proof of a restorable backup.',
  },
  {
    id: 'evidence',
    title: 'Step 6 — Preview test and deployment evidence',
    body: 'Nothing here claims a pass it did not earn. The preview below sketches how acceptance checks (AM-01\u2026AM-10 in the brief) would report: a submitted complaint, a denied unauthorised view, an overdue follow-up, a monthly total that agrees. Real runs show real output; this demo invents none.',
  },
];

export interface ApartmentProblem {
  id: string;
  label: string;
  /** True when the problem is seeded in the simulated chat. */
  seeded: boolean;
  feedback: string;
}

export const APARTMENT_PROBLEMS: readonly ApartmentProblem[] = [
  {
    id: 'lost-complaint',
    label: 'Complaints get lost in the chat',
    seeded: true,
    feedback:
      'Seeded in the chat: 4B\u2019s water-pump report scrolls away before anyone owns it. A reference number and an owner fix the loss.',
  },
  {
    id: 'forgotten-followup',
    label: 'Follow-ups are forgotten',
    seeded: true,
    feedback:
      'Seeded in the chat: the manager promises 4B a technician and never follows up. Deadlines must stay separate from status so overdue work surfaces.',
  },
  {
    id: 'missed-visit',
    label: 'The missed visit goes unnoticed',
    seeded: true,
    feedback:
      'Seeded in the chat: the technician does not arrive for 7A\u2019s lift fault and nobody notices. A no-show state and a follow-up rule make it visible.',
  },
  {
    id: 'monthly-cost-record',
    label: 'The monthly cost record cannot be reconciled',
    seeded: true,
    feedback:
      'Seeded in the chat: the committee asks for a monthly expense record nobody can assemble. Exact integer minor units and an audit trail make totals agree.',
  },
  {
    id: 'unfinished-work',
    label: 'Unfinished work is reported after the fact',
    seeded: true,
    feedback:
      'Seeded in the chat: a resident has to report unfinished work because completion was never confirmed. Residents confirm or reopen — closure is not a guess.',
  },
  {
    id: 'chat-too-busy',
    label: 'The group chat is too busy to read',
    seeded: false,
    feedback:
      'A plausible guess, but not one of the seeded gaps: the chat being busy is the symptom, not the problem. The seeded problems are about ownership, follow-up and records.',
  },
  {
    id: 'no-chat-encryption',
    label: 'The chat lacks encryption',
    seeded: false,
    feedback:
      'Not seeded in this story: the brief\u2019s gaps are accountability and follow-through, not chat encryption. Software for the pilot must still keep resident data minimal.',
  },
];

export interface ApartmentMvpOption {
  id: string;
  label: string;
  detail: string;
}

export const APARTMENT_MVP_OPTIONS: readonly ApartmentMvpOption[] = [
  {
    id: 'pilot-workflow',
    label: 'Pilot workflow (recommended start)',
    detail:
      'Includes: complaint submission with a reference, manager triage and assignment, the submitted \u2192 acknowledged \u2192 assigned \u2192 in-progress \u2192 resolved \u2192 closed lifecycle, overdue/no-show follow-ups, and a monthly expense record for the committee. Excluded: automatic WhatsApp ingestion, payment processing, bank reconciliation and app-store publication. Urgent hazards use the building\u2019s emergency procedure.',
  },
  {
    id: 'spreadsheet-first',
    label: 'Spreadsheet first, software later',
    detail:
      'Includes: a shared spreadsheet the manager owns, with the same lifecycle columns and a monthly summary. Excluded: resident self-service, accounts and notifications. Useful to validate the process before writing code \u2014 and a reminder that software is not always the answer.',
  },
  {
    id: 'full-platform',
    label: 'Full platform from day one',
    detail:
      'Includes everything in the pilot plus technician accounts, attachments and multi-building support. Excluded: nothing \u2014 which is exactly the problem. The brief warns against building the whole platform before the workflow is proven; scope creep is how pilots fail.',
  },
];

export interface ApartmentCheck {
  id: string;
  label: string;
  detail: string;
}

export const APARTMENT_CHECKS: readonly ApartmentCheck[] = [
  {
    id: 'am-01-submit',
    label: 'AM-01 — complaint submitted with a reference',
    detail: 'A valid submission records a unique reference, submitted status, timestamp and manager visibility.',
  },
  {
    id: 'am-02-deny',
    label: 'AM-02 — unauthorised view denied',
    detail: 'Another resident\u2019s complaint is refused by the server policy, not merely hidden in the UI.',
  },
  {
    id: 'am-03-overdue',
    label: 'AM-03 — overdue follow-up surfaced',
    detail: 'The deadline passes with no attendance; an overdue/no-show state and a follow-up record appear.',
  },
  {
    id: 'am-05-monthly',
    label: 'AM-05 — monthly total agrees',
    detail: 'The manager records an expense; the committee\u2019s month summary matches the detail exactly.',
  },
  {
    id: 'am-07-restore',
    label: 'AM-07 — backup restored and verified',
    detail: 'A backup restored into a fresh environment passes integrity, record-count and workflow checks.',
  },
];

/** Seeded simulated chat messages (fictional residents, synthetic data). */
export const APARTMENT_CHAT: readonly { id: string; speaker: string; text: string }[] = [
  { id: 'msg-4b', speaker: 'Resident 4B', text: 'Water pump is making a grinding noise again. Can someone look at it?' },
  { id: 'msg-manager', speaker: 'Building manager', text: 'Noted, 4B \u2014 I\u2019ll send a technician this week.' },
  { id: 'msg-7a', speaker: 'Resident 7A', text: 'The lift stopped between floors yesterday. It is running again today but this is the third time this month.' },
  { id: 'msg-manager-2', speaker: 'Building manager', text: '7A, I\u2019ll book the lift inspection and confirm here.' },
  { id: 'msg-4b-2', speaker: 'Resident 4B', text: 'Following up on the pump \u2014 nobody has come yet. Who has this?' },
  { id: 'msg-5c', speaker: 'Resident 5C', text: 'The corridor light repair from last month still is not finished. It was marked done but it is not.' },
  { id: 'msg-committee', speaker: 'Committee member', text: 'Please share the monthly cost record for repairs. I cannot reconcile what was spent.' },
];

export interface ApartmentDemoState {
  stageIndex: number;
  selectedProblems: ReadonlySet<string>;
  mvpId: string | null;
}

export function initialApartmentState(): ApartmentDemoState {
  return { stageIndex: 0, selectedProblems: new Set<string>(), mvpId: null };
}

function clampStage(index: number): number {
  if (!Number.isFinite(index)) return 0;
  const floored = Math.floor(index);
  if (floored < 0) return 0;
  if (floored > APARTMENT_STAGES.length - 1) return APARTMENT_STAGES.length - 1;
  return floored;
}

/** Tick or untick a problem; unknown ids are refused unchanged. */
export function toggleApartmentProblem(
  state: ApartmentDemoState,
  problemId: string,
): ApartmentDemoState {
  if (!APARTMENT_PROBLEMS.some((p) => p.id === problemId)) return state;
  const next = new Set(state.selectedProblems);
  if (next.has(problemId)) next.delete(problemId);
  else next.add(problemId);
  return { ...state, selectedProblems: next };
}

/** Choose the MVP scope (single choice); unknown ids refused unchanged. */
export function selectApartmentMvp(
  state: ApartmentDemoState,
  mvpId: string,
): ApartmentDemoState {
  if (!APARTMENT_MVP_OPTIONS.some((o) => o.id === mvpId)) return state;
  return { ...state, mvpId };
}

/** Advance one stage, clamped at the final stage (never wraps). */
export function advanceApartmentStage(state: ApartmentDemoState): ApartmentDemoState {
  return { ...state, stageIndex: clampStage(state.stageIndex + 1) };
}

/** Reset to the initial state from any state. */
export function resetApartmentState(_state?: ApartmentDemoState): ApartmentDemoState {
  return initialApartmentState();
}

/** Replay runs the same deterministic demo from stage one. */
export function replayApartmentState(_state?: ApartmentDemoState): ApartmentDemoState {
  return initialApartmentState();
}

export interface ApartmentProgress {
  stageIndex: number;
  stageId: ApartmentStageId;
  problemsFound: number;
  problemsSeeded: number;
  mvpId: string | null;
}

export function apartmentProgress(state: ApartmentDemoState): ApartmentProgress {
  const seededIds = new Set(APARTMENT_PROBLEMS.filter((p) => p.seeded).map((p) => p.id));
  let found = 0;
  for (const id of state.selectedProblems) {
    if (seededIds.has(id)) found += 1;
  }
  const stageIndex = clampStage(state.stageIndex);
  return {
    stageIndex,
    stageId: APARTMENT_STAGES[stageIndex]!.id,
    problemsFound: found,
    problemsSeeded: seededIds.size,
    mvpId: state.mvpId,
  };
}
