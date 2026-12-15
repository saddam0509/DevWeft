// Flagship pack content (learning-paths tasks 4.2 + 4.3; DW-026; design
// D3/D4/D7): the stakeholder briefs for manager, resident and committee
// member, the ten chapter bodies with graduated hints, the glossary and the
// local/hosted route text. Data only — no I/O, no network, no execution:
// `apartment-fixtures.ts` materialises these records into a pack that
// `loadMissionPack` reads unchanged. Every name is fictional (Sunnybank
// House, task 4.1 fixtures shipped via apartment-maintenance-mission 2.1);
// nothing here traces a real person. OA-27 gates shipping the story text,
// not building it to this brief/design.
import type { FixturePerson } from './apartment-fixtures.ts';
import type { ScriptedAnswer } from './learning.ts';

/** Brief roles in pack order, matching the fixture building directory. */
export const APARTMENT_STAKEHOLDER_BRIEF_IDS = ['building-manager', 'resident', 'committee-member'] as const;

export type ApartmentStakeholderBriefId = (typeof APARTMENT_STAKEHOLDER_BRIEF_IDS)[number];

export type ApartmentStakeholderRole = FixturePerson['role'];

/** One fictional stakeholder brief (design D4): goals, pains, known facts
 *  and the facts revealed only when asked, plus the bundled scripted
 *  interview answers the fallback path serves (task 2.1). */
export interface ApartmentStakeholderBrief {
  id: ApartmentStakeholderBriefId;
  role: ApartmentStakeholderRole;
  /** Fictional persona name, matching the fixture building directory. */
  name: string;
  apartment: string;
  goals: string[];
  pains: string[];
  knownFacts: string[];
  /** Facts this persona shares only when the learner actually asks (D4). */
  revealsWhenAsked: string[];
  scriptedAnswers: ScriptedAnswer[];
}

/** The three D4 stakeholder briefs (fictional names only). */
export const APARTMENT_STAKEHOLDER_BRIEFS: ApartmentStakeholderBrief[] = [
  {
    id: 'building-manager',
    role: 'manager',
    name: 'Tomasz Nowak',
    apartment: 'Manager office',
    goals: [
      'Every repair report gets an owner, a status and a follow-up date',
      'No technician visit is missed without a record of why',
      'Residents can see what is happening without chasing him in the chat',
    ],
    pains: [
      'Repair requests scroll away in the group chat and get lost',
      'A booked technician once never showed up and nobody noticed until a resident complained again',
      'He keeps the expense list in his head, so the monthly total is a reconstruction',
    ],
    knownFacts: [
      'Residents report problems in the building group chat today',
      'He books technicians by phone and records nothing formally',
      'The pump, the lift and a slow hallway leak are recurring problems',
    ],
    revealsWhenAsked: [
      'The committee needs every expense listed before it approves payment',
      'A repair left unfinished before was only caught because the resident reported it again',
      'He would accept a simple shared list if residents actually use it',
    ],
    scriptedAnswers: [
      {
        question: 'How are repairs logged today?',
        answer: 'Residents message the group chat; I keep a mental list and book technicians by phone.',
      },
      {
        question: 'What happens when a repair visit is missed?',
        answer: 'We find out only when the resident complains again. There is no record of the missed visit.',
      },
      {
        question: 'How do you know a repair is finished?',
        answer: 'The resident usually tells me in the chat. Sometimes the work is left half done and we only learn by accident.',
      },
      {
        question: 'How are repair costs reported?',
        answer: 'I add them up at month end for the committee from memory and receipts in a drawer.',
      },
    ],
  },
  {
    id: 'resident',
    role: 'resident',
    name: 'Nadia Rahman',
    apartment: '4B',
    goals: [
      'Report a repair once and see a reference and a status',
      'Know when someone is coming and what happened at the visit',
      'Check her own complaints without reading the whole group chat',
    ],
    pains: [
      'Her water pump report was buried under unrelated chat messages',
      'A technician never arrived and nobody messaged her about it',
      'Completed work sometimes still drips, with no way to reopen it formally',
    ],
    knownFacts: [
      'She reports problems by messaging the group chat',
      'She waits at home for booked visits even when nobody confirms',
      'She cannot tell which of her reports were acted on',
    ],
    revealsWhenAsked: [
      'She would attach a photo of the fault if the form made it easy',
      'She wants a short note after each visit saying what was done',
      'She does not want her phone number shared with every resident',
    ],
    scriptedAnswers: [
      {
        question: 'How do you report a repair today?',
        answer: 'I write in the group chat and hope the manager sees it between the other messages.',
      },
      {
        question: 'What happens when a technician does not show up?',
        answer: 'We waited by the pump room all morning. No one came and no message either.',
      },
      {
        question: 'How do you know the work is finished?',
        answer: 'Mostly I do not. Once the work was left unfinished and the pressure dropped again after an hour.',
      },
      {
        question: 'What would make reporting easier?',
        answer: 'One short form, a reference number, and a status I can check myself.',
      },
    ],
  },
  {
    id: 'committee-member',
    role: 'committee',
    name: 'Priya Nair',
    apartment: 'Committee chair',
    goals: [
      'A clear monthly expense record with every cost listed',
      'An audit history of who changed what and when',
      'Overdue and missed work visible before residents escalate',
    ],
    pains: [
      'The monthly total arrives without detail rows she can check',
      'Missed visits and reopened repairs leave no written record',
      'She cannot tell whether a closed complaint was actually finished',
    ],
    knownFacts: [
      'The committee approves building expenses monthly',
      'The manager reports totals verbally at the meeting',
      'Receipts exist but are filed outside any shared record',
    ],
    revealsWhenAsked: [
      'The committee will only approve expenses recorded with a reason and a receipt reference',
      'A spreadsheet export for the committee report is enough; it does not need to be the live database',
      'Closure exceptions should be reviewable by the committee',
    ],
    scriptedAnswers: [
      {
        question: 'What do you need from the repair process?',
        answer: 'Accountability: who asked for what, who came, what it cost, and a record we can check.',
      },
      {
        question: 'How are expenses reported today?',
        answer: 'The manager gives a month summary. We need every expense listed, not just a total.',
      },
      {
        question: 'What happens with a missed visit today?',
        answer: 'Nothing is logged. Please log it properly so we have a record of the missed visit and the follow-up.',
      },
      {
        question: 'What would convince the committee?',
        answer: 'Detail rows that add up to the total, an audit trail, and overdue work shown before it escalates.',
      },
    ],
  },
];

/** The five hint-ladder rungs (mentor contract, design D5) as content keys. */
export const APARTMENT_HINT_RUNGS = ['question', 'concept', 'targetedHint', 'partialExample', 'walkthrough'] as const;

export type ApartmentHintRung = (typeof APARTMENT_HINT_RUNGS)[number];

/** Graduated hints for one chapter: one rung per line of the D5 ladder. */
export interface ApartmentChapterHints {
  chapterId: string;
  question: string;
  concept: string;
  targetedHint: string;
  partialExample: string;
  walkthrough: string;
}

/** Hints for the ten flagship chapters, in pack order (tasks.md 4.3). */
export const APARTMENT_CHAPTER_HINTS: ApartmentChapterHints[] = [
  {
    chapterId: 'problem-discovery',
    question: 'Which messages in the chat are a problem, a promise, a missed visit and a cost question?',
    concept: 'A stakeholder map separates who feels the pain from who can act on it.',
    targetedHint: 'List one pain per event first; name the stakeholder who owns the follow-up for each.',
    partialExample: 'Example shape: "4B water pump — pain: no cold water; owner: nobody follows up."',
    walkthrough: 'Read all five events in order. For each, write the pain, the stakeholder affected and who should own the next step, then add one non-software option (a shared rota or a paper log) before considering an app.',
  },
  {
    chapterId: 'research',
    question: 'What do the manager, a resident and the committee member each say happens today?',
    concept: 'Interview personas reveal facts a chat log hides: goals, pains and facts shared only when asked.',
    targetedHint: 'Ask each persona how a repair is logged, what happens on a missed visit, and how costs are reported.',
    partialExample: 'Example question: "How do you know a repair is finished?" — the unfinished-work event is the clue.',
    walkthrough: 'Interview all three briefs (or import notes instead). Record goals, pains and known facts separately from the facts each persona reveals only when asked, then write the research summary.',
  },
  {
    chapterId: 'product-planning',
    question: 'Which of the pains would a first version have to fix to be worth using?',
    concept: 'An MVP is the smallest scope that proves the workflow; exclusions are part of the plan, not an afterthought.',
    targetedHint: 'Write success indicators first, then the role matrix, then exclusions such as payments and emergency dispatch.',
    partialExample: 'Example row: "Resident | submit complaint | see own status" in the role matrix.',
    walkthrough: 'List success indicators, prioritise features into the MVP, write the role matrix for resident, manager and committee, and name what is explicitly out (payments, WhatsApp scraping, emergency dispatch).',
  },
  {
    chapterId: 'specification',
    question: 'What must be true after a resident submits a complaint, and after a visit is missed?',
    concept: 'A specification turns the plan into requirements a checker can verify, with scenarios.',
    targetedHint: 'Specify complaint submission and the missed-visit follow-up first; keep each requirement checkable.',
    partialExample: 'Example: "WHEN a booked visit passes unattended THEN the complaint shows overdue."',
    walkthrough: 'Write an OpenSpec change for complaint submission and missed visit, link each requirement to the evidence that will prove it, and run strict validation until it passes.',
  },
  {
    chapterId: 'design',
    question: 'Where does a resident go to report, and where does the manager see what needs action?',
    concept: 'Wireframes test the flow before code exists; roles decide what each screen may show.',
    targetedHint: 'Sketch three flows: submit, manager triage, committee month summary. Mark what each role cannot see.',
    partialExample: 'Example layout: complaint list filtered by status, with overdue items first for the manager.',
    walkthrough: 'Draw the screens by hand or in a design companion, walk a resident and a manager through them, and fix anything that needs a phone call to understand. Save the files in design/.',
  },
  {
    chapterId: 'architecture-and-resources',
    question: 'Where does the data live, and what does each route cost to run?',
    concept: 'Local and hosted routes differ in accounts, cost and who can reach the data; the choice is a decision record.',
    targetedHint: 'Compare the local route (small server, SQLite, server-side role checks) with the hosted route (static hosting plus a reviewed backend with row-level security).',
    partialExample: 'Example decision line: "Local route chosen: no account needed; hosted pilot only after approval."',
    walkthrough: 'Write the decision record: reference path (React + TypeScript + Vite PWA), local route with SQLite, optional hosted route, Google Drive as backup only, spreadsheet as a one-way committee export, and the cost/terms plan verified at teaching time.',
  },
  {
    chapterId: 'git-and-implementation',
    question: 'What is the smallest commit that proves the workflow runs locally?',
    concept: 'Local Git comes first; GitHub is optional and only with explicit consent. No secret is ever committed.',
    targetedHint: 'Commit the running local app with synthetic data; make one manual change yourself and inspect the diff.',
    partialExample: 'Example first commit: "Local maintenance app runs with synthetic fixtures".',
    walkthrough: 'Initialise local Git, add a .gitignore for private data and credentials, build the local route, commit safely, and make one manual edit. Connect GitHub only if you choose to.',
  },
  {
    chapterId: 'test-and-secure',
    question: 'How would you prove a resident cannot see another resident’s complaint?',
    concept: 'Server-side role checks, not hidden buttons, enforce access; costs are exact integer minor units.',
    targetedHint: 'Test roles, duplicates, the missed-visit flow and the committee total (detail rows must sum to the published total).',
    partialExample: 'Example case: "Resident B requests resident A’s complaint — denied by the server."',
    walkthrough: 'Run the test suite: role denial, duplicate submission, error handling, money totals and status transitions. Confirm no secret appears in the repository and the tests pass.',
  },
  {
    chapterId: 'run-or-deploy',
    question: 'Can someone else run this on their own machine from your runbook alone?',
    concept: 'The local route must complete the mission alone; hosting is an optional, approval-gated extra with its own label.',
    targetedHint: 'Write the runbook for the local server, start it, and check the local URL responds with synthetic data.',
    partialExample: 'Example runbook step: "Start the local server, open the printed URL, sign in as the fictional manager."',
    walkthrough: 'Run locally and verify the URL responds. Only with explicit approval may you publish the hosted pilot; either way record which route completed — local completions are labelled completed (local).',
  },
  {
    chapterId: 'operate',
    question: 'If the data file were lost today, how would you prove the backup restores?',
    concept: 'A backup is proven by restoring it into a fresh isolated store and checking counts and workflows, not by copying a file.',
    targetedHint: 'Export with a checksum, restore into a fresh store, then handle a simulated missed visit and a new committee request as a follow-up change.',
    partialExample: 'Example reflection line: "Restore passed: 3 complaints, committee total unchanged."',
    walkthrough: 'Create the checksummed backup, restore it into a fresh isolated store and verify, record the missed-visit handling, add a follow-up OpenSpec change for the new committee request, and write the reflection.',
  },
];

/** One glossary entry shipped in the pack (tasks.md 4.3). */
export interface ApartmentGlossaryEntry {
  term: string;
  definition: string;
}

/** The flagship glossary: the vocabulary the chapters use. */
export const APARTMENT_GLOSSARY: ApartmentGlossaryEntry[] = [
  { term: 'stakeholder', definition: 'A person or group affected by the problem or able to act on it — here the resident, the building manager and the committee member.' },
  { term: 'MVP', definition: 'Minimum viable product: the smallest scope worth building first, with explicit exclusions for everything deferred.' },
  { term: 'lifecycle', definition: 'The ordered states a complaint moves through: submitted, acknowledged, assigned, in-progress, resolved, closed — plus reopened and cancelled.' },
  { term: 'deadline', definition: 'The follow-up date kept separately from status, so overdue and no-show work is visible without overloading a state.' },
  { term: 'audit trail', definition: 'An append-only record of who changed what and when, kept so any decision can be checked later.' },
  { term: 'evidence', definition: 'The learner’s own artefact that proves a chapter: a file, a passing check, a commit or a confirmed statement.' },
  { term: 'local route', definition: 'Completing the mission on your own machine with a small local server and synthetic data — no cloud, GitHub or hosting account.' },
  { term: 'hosted route', definition: 'The optional, approval-gated route that publishes a pilot on static hosting plus a reviewed backend; verified at teaching time.' },
  { term: 'integer minor units', definition: 'Money stored as whole minor units (for example cents) so totals are exact sums, never floating-point approximations.' },
  { term: 'backup and restore', definition: 'An encrypted, checksummed export proven by restoring it into a fresh isolated store; a copied file alone proves nothing.' },
  { term: 'PWA', definition: 'Progressive web app: an installable web app built with React, TypeScript and Vite that runs in a browser on phone or desktop.' },
  { term: 'role matrix', definition: 'A table of what each role — resident, manager, committee — may see and do, enforced on the server.' },
];

/** Pack-relative brief file per brief id (the builder materialises these). */
export const APARTMENT_BRIEF_FILES: Record<ApartmentStakeholderBriefId, string> = {
  'building-manager': 'briefs/manager.md',
  resident: 'briefs/resident.md',
  'committee-member': 'briefs/committee.md',
};

/** Render one brief in the D4 shape (goals, pains, known facts, asked-only). */
export function stakeholderBriefMarkdown(brief: ApartmentStakeholderBrief): string {
  const title = brief.role === 'manager' ? 'Building manager' : brief.role === 'resident' ? 'Resident' : 'Committee member';
  const lines: string[] = [
    `# Stakeholder brief — ${title}: ${brief.name} (${brief.apartment})`,
    '',
    'Fictional persona for Sunnybank House. Every name and fact is synthetic;',
    'no real resident is described. Interview this persona in chapter 2, or',
    'use the scripted answers below when no free model is available.',
    '',
    '## Goals',
    '',
    ...brief.goals.map((g) => `- ${g}`),
    '',
    '## Pains',
    '',
    ...brief.pains.map((p) => `- ${p}`),
    '',
    '## Known facts',
    '',
    ...brief.knownFacts.map((f) => `- ${f}`),
    '',
    '## Revealed only when asked',
    '',
    'This persona shares the following only when the learner actually asks:',
    '',
    ...brief.revealsWhenAsked.map((f) => `- ${f}`),
    '',
    '## Scripted interview answers',
    '',
    ...brief.scriptedAnswers.flatMap((a) => [`- **${a.question}** ${a.answer}`]),
    '',
  ];
  return lines.join('\n');
}

/** Render the pack glossary file from the glossary records. */
export function apartmentGlossaryMarkdown(): string {
  const lines: string[] = [
    '# Glossary — A Better Place to Live',
    '',
    'Fictional training vocabulary for Sunnybank House. Terms below are the',
    'words the ten chapters use; each definition is the meaning the mission',
    'checks against.',
    '',
  ];
  for (const entry of APARTMENT_GLOSSARY) {
    lines.push(`- **${entry.term}** — ${entry.definition}`);
  }
  lines.push('');
  return lines.join('\n');
}
