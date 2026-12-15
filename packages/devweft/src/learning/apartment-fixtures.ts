// Flagship synthetic fixtures (apartment-maintenance-mission task 2.1;
// DW-026; learning-paths design D3; brief §4.1): the five story events for
// `apartment-maintenance-001` "A Better Place to Live" as fictional,
// deterministic records. Data only — no I/O, no network, no execution. The
// pack builder materialises these records into a `learning-paths` pack
// (`mission.json` + chapter files) that `loadMissionPack` reads unchanged;
// `buildApartmentFixturePack` is a test/demo helper over `node:fs` and is
// the only I/O here. No real resident data, no contact details, no URLs.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The five brief §4.1 fixture events, in story order. */
export const APARTMENT_FIXTURE_IDS = [
  'water-pump-4b',
  'lift-fault-7a',
  'technician-no-show',
  'unfinished-work',
  'committee-cost-report',
] as const;

export type FixtureEventId = (typeof APARTMENT_FIXTURE_IDS)[number];

/** One simulated group-chat message. `minute` is an offset from story start. */
export interface FixtureMessage {
  speaker: string;
  text: string;
  minute: number;
}

/** One synthetic story event: a title, a one-line summary and its messages. */
export interface FixtureEvent {
  /** Stable fixture id (kebab-case slug). */
  id: FixtureEventId;
  title: string;
  summary: string;
  /** Always `true` — fixtures are synthetic by construction (offline rule). */
  synthetic: true;
  /** Simulated messages in within-event order. */
  messages: FixtureMessage[];
}

/** A fictional building-directory person. Names only — no contact data. */
export interface FixturePerson {
  name: string;
  apartment: string;
  role: 'resident' | 'manager' | 'committee';
}

/** A manager-recorded technician (no technician account in the MVP, D2). */
export interface FixtureTechnician {
  name: string;
  trade: string;
}

/** One fictional expense row in integer minor units (D4). */
export interface FixtureExpense {
  id: string;
  description: string;
  /** Integer minor units (e.g. cents) — never floating point. */
  amountMinor: number;
  currency: string;
  apartment: string;
}

/** The committee month cost report: detail rows plus the published total. */
export interface FixtureCostReport {
  month: string;
  currency: string;
  expenses: FixtureExpense[];
  /** Integer sum of `expenses[].amountMinor`, published to the committee. */
  totalMinor: number;
}

/** The whole flagship fixture set: directory, story events and cost report. */
export interface ApartmentFixturePack {
  building: {
    name: string;
    residents: FixturePerson[];
    manager: FixturePerson;
    committee: { chair: string; role: 'committee' };
    technicians: FixtureTechnician[];
  };
  events: FixtureEvent[];
  costReport: FixtureCostReport;
}

/** A fictional authenticated actor in the fixture building directory (task 2.2 server directory). */
export interface FixtureActor {
  id: string;
  name: string;
  role: 'resident' | 'manager' | 'committee';
  apartment?: string;
}

/**
 * The reference server's actor directory for the fixtures: the two residents
 * (scoped to their flats), the manager and the committee chair. Ids are
 * fictional directory keys — the reference solution resolves every caller's
 * role from this directory server-side, never from client-supplied claims.
 */
export function apartmentFixtureActors(): FixtureActor[] {
  return [
    { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident', apartment: '4B' },
    { id: 'resident-7a', name: 'Leila Haddad', role: 'resident', apartment: '7A' },
    { id: 'manager', name: 'Tomasz Nowak', role: 'manager' },
    { id: 'committee-chair', name: 'Priya Nair', role: 'committee' },
  ];
}

/** Issue a fixture event; `synthetic` is always `true` by construction. */
function event(
  id: FixtureEventId,
  title: string,
  summary: string,
  messages: FixtureMessage[],
): FixtureEvent {
  return { id, title, summary, synthetic: true, messages };
}

/** The five brief §4.1 events in story order (fictional names only). */
export const APARTMENT_FIXTURE_EVENTS: FixtureEvent[] = [
  event('water-pump-4b', '4B water pump', 'Flat 4B reports a failing water pump.', [
    { speaker: 'Nadia Rahman (4B)', text: 'Morning all — the water pump under our floor has stopped. No cold water on the fourth floor since 7am.', minute: 0 },
    { speaker: 'Tomasz Nowak (Manager)', text: 'Thanks Nadia. I will get the pump engineer booked for today and confirm a time here.', minute: 4 },
    { speaker: 'Nadia Rahman (4B)', text: 'Thank you. We have filled buckets in case it runs dry.', minute: 9 },
  ]),
  event('lift-fault-7a', '7A lift fault', 'Flat 7A reports the lift is stuck between floors.', [
    { speaker: 'Leila Haddad (7A)', text: 'The lift has stopped between floors 6 and 7. It has been stuck for about ten minutes.', minute: 62 },
    { speaker: 'Tomasz Nowak (Manager)', text: 'Please stay clear of the doors, Leila. I am calling the lift company now and will update here.', minute: 66 },
    { speaker: 'Omar Haddad (7A)', text: 'We are fine. The car light is on and the alarm button works.', minute: 71 },
    { speaker: 'Tomasz Nowak (Manager)', text: 'Lift engineer dispatched. I will keep this thread posted until the car is moving again.', minute: 78 },
  ]),
  event('technician-no-show', 'Technician no-show', 'The booked pump visit never happens.', [
    { speaker: 'Tomasz Nowak (Manager)', text: 'Pump engineer was due at 10:00 today. It is now 11:30 and nobody has arrived.', minute: 150 },
    { speaker: 'Nadia Rahman (4B)', text: 'We waited by the pump room all morning. No one came and no message either.', minute: 153 },
    { speaker: 'Priya Nair (Committee Chair)', text: 'Please log this properly, Tomasz. We need a record of the missed visit and the follow-up.', minute: 160 },
  ]),
  event('unfinished-work', 'Unfinished work', 'A resident reports the pump repair was left half done.', [
    { speaker: 'Nadia Rahman (4B)', text: 'The engineer did come yesterday afternoon, but the work looks unfinished. The pressure drops again after an hour.', minute: 1_510 },
    { speaker: 'Nadia Rahman (4B)', text: 'There is still a slow drip at the valve and the skirting is wet. It is not fixed yet.', minute: 1_514 },
    { speaker: 'Tomasz Nowak (Manager)', text: 'Sorry about that, Nadia. I will reopen this and book a return visit to finish the job.', minute: 1_522 },
  ]),
  event('committee-cost-report', 'Committee cost report', 'The committee asks for this month’s cost report.', [
    { speaker: 'Priya Nair (Committee Chair)', text: 'Tomasz, please send the full cost report for this month. We need every expense listed.', minute: 2_880 },
    { speaker: 'Tomasz Nowak (Manager)', text: 'Here is the month summary: pump call-out 14950, lift inspection 8999, seal kit 4200. Total 28149 minor units (EUR).', minute: 2_905 },
    { speaker: 'Priya Nair (Committee Chair)', text: 'Thank you. The total matches the detail rows. Please keep the receipts filed.', minute: 2_910 },
  ]),
];

/**
 * The flagship fixture set. The cost report's published total is the integer
 * sum of its detail rows (D4); the committee event above states that exact
 * total, so the story and the records agree (AM-05 fixture basis).
 */
export const APARTMENT_MISSION_PACK: ApartmentFixturePack = {
  building: {
    name: 'Sunnybank House',
    residents: [
      { name: 'Nadia Rahman', apartment: '4B', role: 'resident' },
      { name: 'Leila Haddad', apartment: '7A', role: 'resident' },
    ],
    manager: { name: 'Tomasz Nowak', apartment: 'Manager office', role: 'manager' },
    committee: { chair: 'Priya Nair', role: 'committee' },
    technicians: [
      { name: 'Fictional Fred', trade: 'Pump engineer' },
      { name: 'Fictional Fiona', trade: 'Lift engineer' },
    ],
  },
  events: APARTMENT_FIXTURE_EVENTS,
  costReport: {
    month: '2026-12',
    currency: 'EUR',
    expenses: [
      { id: 'EXP-001', description: 'Water pump call-out fee', amountMinor: 14950, currency: 'EUR', apartment: '4B' },
      { id: 'EXP-002', description: 'Lift safety inspection', amountMinor: 8999, currency: 'EUR', apartment: '7A' },
      { id: 'EXP-003', description: 'Replacement seal kit', amountMinor: 4200, currency: 'EUR', apartment: '4B' },
    ],
    totalMinor: 28149,
  },
};

/**
 * The fixture expense ledger rows (EXP-001..), in integer minor units (D4).
 * Task 2.3 builds the committee month summary over these rows; the report's
 * published total is their exact integer sum (AM-05).
 */
export const APARTMENT_FIXTURE_EXPENSES: FixtureExpense[] = APARTMENT_MISSION_PACK.costReport.expenses;

/** The committee month cost report fixture (detail rows plus published total). */
export const APARTMENT_FIXTURE_COST_REPORT: FixtureCostReport = APARTMENT_MISSION_PACK.costReport;

/** Event ids in the order the messages appear in the simulated group chat. */
export function flatEventIds(events: readonly FixtureEvent[]): FixtureEventId[] {
  const out: FixtureEventId[] = [];
  let last: FixtureEventId | null = null;
  for (const e of events) {
    if (e.messages.length === 0) continue;
    if (e.id !== last) {
      out.push(e.id);
      last = e.id;
    }
  }
  return out;
}

// --- pack materialisation (learning-paths loader contract) -------------------

interface ChapterFixture {
  id: string;
  title: string;
  body: string;
  evidence: string[];
  prerequisites: string[];
  checks: string[];
}

function discoveryBody(): string {
  const lines: string[] = [
    '# Chapter 1 — Problem discovery',
    '',
    'Welcome to Sunnybank House. This simulated group chat is entirely',
    'synthetic: every name is fictional and no real resident messages are',
    'read. Read the five events below in order and note where the manual',
    'process loses track of problems, people and money.',
    '',
    '## The simulated group chat (synthetic, offline)',
    '',
  ];
  for (const e of APARTMENT_FIXTURE_EVENTS) {
    lines.push(`### ${e.title} — \`${e.id}\` (synthetic)`);
    lines.push(`_${e.summary}_`);
    lines.push('');
    for (const m of e.messages) {
      lines.push(`- **${m.speaker}**: ${m.text}`);
    }
    lines.push('');
  }
  lines.push('## Your discovery task');
  lines.push('');
  lines.push('List the pains you spotted, the stakeholders involved, and at least');
  lines.push('one non-software option before proposing any app. Confirm when your');
  lines.push('problem statement and stakeholder map are ready.');
  lines.push('');
  return lines.join('\n');
}

function placeholderBody(title: string): string {
  return `# ${title}\n\nSynthetic fixture content for Sunnybank House (fictional names only).\nWork through this chapter during the mission; the discovery chapter above carries the full five-event story.\n`;
}

const CHAPTER_FIXTURES: ChapterFixture[] = [
  {
    id: 'problem-discovery',
    title: 'Problem discovery',
    body: discoveryBody(),
    evidence: ['problem-statement', 'stakeholder-map'],
    prerequisites: [],
    checks: ['learner-confirms'],
  },
  { id: 'research', title: 'R&D', body: placeholderBody('Chapter 2 — R&D'), evidence: ['research-summary'], prerequisites: ['problem-discovery'], checks: ['learner-confirms'] },
  { id: 'product-planning', title: 'Product planning', body: placeholderBody('Chapter 3 — Product planning'), evidence: ['requirements', 'role-matrix'], prerequisites: ['research'], checks: ['file-exists'] },
  { id: 'specification', title: 'Specification', body: placeholderBody('Chapter 4 — Specification'), evidence: ['openspec-change'], prerequisites: ['product-planning'], checks: ['openspec-valid'] },
  { id: 'design', title: 'Design', body: placeholderBody('Chapter 5 — Design'), evidence: ['design-files'], prerequisites: ['specification'], checks: ['file-exists'] },
  { id: 'architecture-and-resources', title: 'Architecture and resources', body: placeholderBody('Chapter 6 — Architecture and resources'), evidence: ['decision-record'], prerequisites: ['design'], checks: ['file-exists'] },
  { id: 'git-and-implementation', title: 'Git and implementation', body: placeholderBody('Chapter 7 — Git and implementation'), evidence: ['git-history'], prerequisites: ['architecture-and-resources'], checks: ['git-has-commit'] },
  { id: 'test-and-secure', title: 'Test and secure', body: placeholderBody('Chapter 8 — Test and secure'), evidence: ['test-report'], prerequisites: ['git-and-implementation'], checks: ['tests-pass'] },
  { id: 'run-or-deploy', title: 'Run or deploy', body: placeholderBody('Chapter 9 — Run or deploy'), evidence: ['runbook'], prerequisites: ['test-and-secure'], checks: ['file-exists'] },
  { id: 'operate', title: 'Operate', body: placeholderBody('Chapter 10 — Operate'), evidence: ['restore-evidence', 'reflection'], prerequisites: ['run-or-deploy'], checks: ['learner-confirms'] },
];

/**
 * Materialise the flagship pack into a fresh temporary directory and return
 * its path. The pack satisfies `loadMissionPack`: `mission.json` (schema 1)
 * plus one clean-text chapter file per chapter. Test/demo helper; the
 * production loader reads installed pack data unchanged.
 */
export function buildApartmentFixturePack(): { packDir: string } {
  const packDir = join(mkdtempSync(join(tmpdir(), 'devweft-apartment-pack-')), 'apartment-maintenance-001');
  mkdirSync(join(packDir, 'chapters'), { recursive: true });
  const manifest = {
    schemaVersion: 1,
    id: 'apartment-maintenance-001',
    version: '1.0.0',
    title: 'A Better Place to Live',
    level: 'beginner',
    objectives: [
      'Discover the maintenance problems in a simulated group chat',
      'Plan a role-based maintenance workflow with explicit exclusions',
      'Specify, design and build a local-first maintenance app',
      'Test roles, costs and failures, then prove a backup restore',
    ],
    completionPaths: ['local', 'hosted-optional'],
    constraints: {
      synthetic_data_default: true,
      incremental_budget: 0,
      external_actions_require_approval: true,
    },
    chapters: CHAPTER_FIXTURES.map((c) => ({
      id: c.id,
      title: c.title,
      content: `chapters/${c.id}.md`,
      evidence: c.evidence,
      prerequisites: c.prerequisites,
      checks: c.checks,
    })),
  };
  writeFileSync(join(packDir, 'mission.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const chapter of CHAPTER_FIXTURES) {
    writeFileSync(join(packDir, 'chapters', `${chapter.id}.md`), chapter.body);
  }
  return { packDir };
}
