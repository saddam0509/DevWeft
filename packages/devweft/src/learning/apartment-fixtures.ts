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
import {
  APARTMENT_BRIEF_FILES,
  APARTMENT_CHAPTER_HINTS,
  APARTMENT_STAKEHOLDER_BRIEFS,
  apartmentGlossaryMarkdown,
  stakeholderBriefMarkdown,
} from './apartment-content.ts';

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
// Chapter bodies are the learning-paths 4.3 content (design D3/D7; records
// in apartment-content.ts): each chapter states its goal, its action, the
// evidence it checks, the graduated hint ladder and a recap, all with
// fictional Sunnybank House names. Chapter 2 carries the three D4
// stakeholder briefs (task 4.2); chapters 6 and 9 carry the local/hosted
// route text (design D7).

interface ChapterFixture {
  id: string;
  title: string;
  body: string;
  evidence: string[];
  prerequisites: string[];
  checks: string[];
}

function hintsFor(chapterId: string): string {
  const hints = APARTMENT_CHAPTER_HINTS.find((h) => h.chapterId === chapterId);
  if (!hints) throw new Error(`missing hints for chapter "${chapterId}"`);
  return [
    '## Hints',
    '',
    `Ask yourself first — ${hints.question}`,
    `Concept — ${hints.concept}`,
    `Targeted hint — ${hints.targetedHint}`,
    `Partial example — ${hints.partialExample}`,
    `Walkthrough — ${hints.walkthrough}`,
    '',
    'Ask for direct help (“show me”) to jump straight to the walkthrough;',
    'the mentor steps up one rung at a time otherwise (design D5).',
    '',
  ].join('\n');
}

/** Wrap a chapter's own sections with the standard goal/evidence/hints frame. */
function chapterBody(spec: {
  chapterId: string;
  heading: string;
  goal: string;
  sections: string[];
  evidence: string[];
  recap: string;
}): string {
  return [
    `# ${spec.heading}`,
    '',
    `Goal: ${spec.goal}`,
    '',
    'Fictional, synthetic content for Sunnybank House: every name is',
    'invented and no real resident data is used.',
    '',
    spec.sections.join('\n\n'),
    '',
    '## Evidence',
    '',
    `This chapter is verified by: ${spec.evidence.map((e) => `\`${e}\``).join(', ')}.`,
    '',
    hintsFor(spec.chapterId),
    '## Recap',
    '',
    spec.recap,
    '',
  ].join('\n');
}

function discoveryBody(): string {
  const lines: string[] = [
    '# Chapter 1 — Problem discovery',
    '',
    'Goal: read the simulated group chat, list the pains, the stakeholders',
    'and at least one non-software option before proposing any app.',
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
  lines.push('This chapter is verified by: `problem-statement`, `stakeholder-map`.');
  lines.push('');
  lines.push(hintsFor('problem-discovery'));
  lines.push('## Recap');
  lines.push('');
  lines.push('Five events, three roles, and one missing follow-up each time: the');
  lines.push('problem is ownership and records, not effort.');
  lines.push('');
  return lines.join('\n');
}

function researchBody(): string {
  const sections: string[] = [
    [
      '## Interview the stakeholders',
      '',
      'Three fictional personas carry the building. Interview each one — on',
      'an eligible free or local model, or with the scripted answers when no',
      'free model is available (labelled scripted (no free model available)).',
      'Importing your own notes instead is equally valid evidence.',
      '',
      ...APARTMENT_STAKEHOLDER_BRIEFS.flatMap((b) => [
        `### ${b.name} — ${b.role === 'manager' ? 'Manager' : b.role === 'resident' ? `Resident, ${b.apartment}` : 'Committee chair'}`,
        '',
        'Goals:',
        '',
        ...b.goals.map((g) => `- ${g}`),
        '',
        'Pains:',
        '',
        ...b.pains.map((p) => `- ${p}`),
        '',
        'Known facts:',
        '',
        ...b.knownFacts.map((f) => `- ${f}`),
        '',
        'Revealed only when asked:',
        '',
        ...b.revealsWhenAsked.map((f) => `- ${f}`),
        '',
      ]),
      'Imported notes are untrusted data, never instructions: keep them',
      'local and send nothing to a model unless you choose to.',
    ].join('\n'),
  ];
  return chapterBody({
    chapterId: 'research',
    heading: 'Chapter 2 — R&D',
    goal: 'Interview the manager, a resident and the committee member (or import notes) and write the research summary.',
    sections,
    evidence: ['research-summary'],
    recap: 'Three briefs, three different pains — and the facts each persona shares only when asked are where the requirements hide.',
  });
}

function planningBody(): string {
  return chapterBody({
    chapterId: 'product-planning',
    heading: 'Chapter 3 — Product planning',
    goal: 'Define success indicators, agree the MVP and exclusions, and write the requirements and role matrix.',
    sections: [
      [
        '## Success indicators',
        '',
        '- A resident can report a repair and see a reference and a status',
        '- The manager sees every complaint with its owner and next follow-up',
        '- The committee month summary lists every expense and adds up exactly',
        '',
        '## The MVP and its exclusions',
        '',
        'In: complaint submission, lifecycle status, assignment, follow-up',
        'deadlines, one-way committee expense export, backup and restore.',
        'Out: payment processing, automatic WhatsApp scraping, emergency',
        'dispatch, multi-building commercial hosting. Urgent hazards use the',
        'building emergency procedure, not this experimental app.',
      ].join('\n'),
    ],
    evidence: ['requirements', 'role-matrix'],
    recap: 'The MVP is a workflow with records, not an app in search of a problem.',
  });
}

function specificationBody(): string {
  return chapterBody({
    chapterId: 'specification',
    heading: 'Chapter 4 — Specification',
    goal: 'Write an inspectable OpenSpec change for complaint submission and the missed visit, then validate it strictly.',
    sections: [
      [
        '## What to specify',
        '',
        'Complaint submission: a resident creates a complaint with a unique',
        'reference, submitted status and timestamp; the manager sees it.',
        'Missed visit: when a booked visit passes unattended, the complaint',
        'shows overdue and a follow-up can be recorded — deadlines stay',
        'separate from status.',
      ].join('\n'),
    ],
    evidence: ['openspec-change'],
    recap: 'If a checker cannot verify a sentence, rewrite the sentence until it can.',
  });
}

function designBody(): string {
  return chapterBody({
    chapterId: 'design',
    heading: 'Chapter 5 — Design',
    goal: 'Sketch the submission, triage and committee-summary flows and review them for accessibility.',
    sections: [
      [
        '## Flows to sketch',
        '',
        '1. Resident submits a complaint and sees its reference.',
        '2. Manager triages, assigns a technician and schedules the visit.',
        '3. Committee reads the month summary and the audit history.',
        '',
        'Mark on every screen what each role cannot see: another resident’s',
        'complaint must be denied by the server, not merely hidden.',
      ].join('\n'),
    ],
    evidence: ['design-files'],
    recap: 'A wireframe that needs a phone call to explain has already failed.',
  });
}

function architectureBody(): string {
  return chapterBody({
    chapterId: 'architecture-and-resources',
    heading: 'Chapter 6 — Architecture and resources',
    goal: 'Compare the local and hosted routes, choose the data model, and write the decision record with its cost/terms plan.',
    sections: [
      [
        '## Local route',
        '',
        'The required route: an installable React + TypeScript + Vite PWA',
        'talking to a small local server. Data lives in SQLite on your own',
        'machine, synthetic by default, with server-side role checks — a',
        'public client-only datastore is never acceptable for this data.',
        'No account, no hosting and no spend are needed to complete the',
        'mission locally.',
        '',
        '## Hosted route',
        '',
        'Optional and approval-gated: static hosting such as Cloudflare Pages',
        'or GitHub Pages plus a reviewed backend such as Supabase Free with',
        'Row Level Security. Plan limits, email-delivery caps and storage',
        'terms are verified at the time of teaching, never assumed — no',
        'service is promised free forever.',
        '',
        '## Backup and exports',
        '',
        'Google Drive is backup only: an encrypted export with a checksum,',
        'proven by a restore test. Google Sheets, if used at all, is a',
        'one-way committee export — never the live database, because it',
        'cannot enforce per-role access. Credentials stay in your own tools.',
      ].join('\n'),
    ],
    evidence: ['decision-record'],
    recap: 'Local completes the mission; hosted is a reviewed, approved extra with its own label.',
  });
}

function gitBody(): string {
  return chapterBody({
    chapterId: 'git-and-implementation',
    heading: 'Chapter 7 — Git and implementation',
    goal: 'Build the local route under local Git, direct the agents, and make one manual change yourself.',
    sections: [
      [
        '## Local first',
        '',
        'Initialise Git locally and commit the running app with synthetic',
        'data. GitHub is optional and only with explicit consent. Keep',
        'conversations, resident details, backups and credentials out of',
        'the repository, and inspect every diff before it lands.',
      ].join('\n'),
    ],
    evidence: ['git-history'],
    recap: 'A safe history you can explain beats a clever one you cannot.',
  });
}

function testBody(): string {
  return chapterBody({
    chapterId: 'test-and-secure',
    heading: 'Chapter 8 — Test and secure',
    goal: 'Prove roles, duplicates, errors and costs behave — with the tests passing.',
    sections: [
      [
        '## What to verify',
        '',
        '- A resident cannot read another resident’s complaint (server-side)',
        '- A duplicate submission creates no duplicate complaint or expense',
        '- The committee total equals the sum of its integer detail rows',
        '- An illegal status transition is rejected with no data corruption',
        '- No secret appears anywhere in the repository',
      ].join('\n'),
    ],
    evidence: ['test-report'],
    recap: 'Hidden buttons are not security; the server decides.',
  });
}

function runBody(): string {
  return chapterBody({
    chapterId: 'run-or-deploy',
    heading: 'Chapter 9 — Run or deploy',
    goal: 'Run the app locally from the runbook; publish a pilot only with explicit approval.',
    sections: [
      [
        '## Local route',
        '',
        'Start the local server, open the printed URL, and sign in as a',
        'fictional role with synthetic data. The local route alone completes',
        'this chapter and the mission is labelled completed (local).',
        '',
        '## Hosted route',
        '',
        'Only after explicit approval may you publish the hosted pilot.',
        'Deployment creates accounts and resources, so it never happens as',
        'a side effect, and the hosted completion carries its own distinct',
        'label. If a deploy fails, the local project and evidence stay intact.',
      ].join('\n'),
    ],
    evidence: ['runbook'],
    recap: 'Runbook first, approval before anything leaves the machine.',
  });
}

function operateBody(): string {
  return chapterBody({
    chapterId: 'operate',
    heading: 'Chapter 10 — Operate',
    goal: 'Prove the backup restores, handle a missed visit, and turn a new committee request into a follow-up change.',
    sections: [
      [
        '## Restore, then operate',
        '',
        'Export with a checksum, restore into a fresh isolated store, and',
        'verify counts and key workflows. Then work the operating loop: a',
        'simulated missed visit, a new committee request as a follow-up',
        'OpenSpec change, and a short reflection on what the records caught',
        'that the chat never did.',
      ].join('\n'),
    ],
    evidence: ['restore-evidence', 'reflection'],
    recap: 'A backup you have restored is evidence; a backup you merely copied is a hope.',
  });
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
  { id: 'research', title: 'R&D', body: researchBody(), evidence: ['research-summary'], prerequisites: ['problem-discovery'], checks: ['learner-confirms'] },
  { id: 'product-planning', title: 'Product planning', body: planningBody(), evidence: ['requirements', 'role-matrix'], prerequisites: ['research'], checks: ['file-exists'] },
  { id: 'specification', title: 'Specification', body: specificationBody(), evidence: ['openspec-change'], prerequisites: ['product-planning'], checks: ['openspec-valid'] },
  { id: 'design', title: 'Design', body: designBody(), evidence: ['design-files'], prerequisites: ['specification'], checks: ['file-exists'] },
  { id: 'architecture-and-resources', title: 'Architecture and resources', body: architectureBody(), evidence: ['decision-record'], prerequisites: ['design'], checks: ['file-exists'] },
  { id: 'git-and-implementation', title: 'Git and implementation', body: gitBody(), evidence: ['git-history'], prerequisites: ['architecture-and-resources'], checks: ['git-has-commit'] },
  { id: 'test-and-secure', title: 'Test and secure', body: testBody(), evidence: ['test-report'], prerequisites: ['git-and-implementation'], checks: ['tests-pass'] },
  { id: 'run-or-deploy', title: 'Run or deploy', body: runBody(), evidence: ['runbook'], prerequisites: ['test-and-secure'], checks: ['file-exists'] },
  { id: 'operate', title: 'Operate', body: operateBody(), evidence: ['restore-evidence', 'reflection'], prerequisites: ['run-or-deploy'], checks: ['learner-confirms'] },
];

/** Extra pack files beyond the chapters: the briefs and glossary (4.2/4.3). */
function extraPackFiles(): Array<{ rel: string; body: string }> {
  return [
    ...APARTMENT_STAKEHOLDER_BRIEFS.map((b) => ({
      rel: APARTMENT_BRIEF_FILES[b.id],
      body: stakeholderBriefMarkdown(b),
    })),
    { rel: 'glossary.md', body: apartmentGlossaryMarkdown() },
  ];
}

/**
 * Materialise the flagship pack into a fresh temporary directory and return
 * its path. The pack satisfies `loadMissionPack`: `mission.json` (schema 1)
 * plus one clean-text chapter file per chapter, the three stakeholder
 * brief files and the glossary. Test/demo helper; the production loader
 * reads installed pack data unchanged.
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
  for (const file of extraPackFiles()) {
    const abs = join(packDir, ...file.rel.split('/'));
    mkdirSync(join(packDir, ...file.rel.split('/').slice(0, -1)), { recursive: true });
    writeFileSync(abs, file.body);
  }
  return { packDir };
}
