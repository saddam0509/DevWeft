// Mission catalogue preview data (M9, R-J07; openspec/changes/
// website-v2-story tasks.md 3.4, brief WEB-06 + §5 mission library;
// DW-001/DW-003/DW-021/DW-026; ADR-028/035).
//
// Honesty rules (brief WEB-06 + spec scenario "Planned missions are
// labelled"): every mission carries an available/planned status.
// The flagship apartment-maintenance mission ships in the product
// (Learn area, `/v1/learning/projects/:id/missions/...`, TUI
// `--mission`); the remaining catalogue entries are planned and
// link to the roadmap — never to a command or a download. Effort
// ranges are illustrative planning hypotheses from the brief,
// marked as such, not promises. The browser-only apartment demo on
// the Learn page stays labelled "Illustrative learning demo": it is
// a simulation, distinct from the shipped mission.

export type MissionStatus = 'available' | 'planned';

export interface Mission {
  id: string;
  title: string;
  problem: string;
  outcome: string;
  level: string;
  status: MissionStatus;
  href: string;
}

const ROADMAP_HREF =
  'https://github.com/saddam0509/DevWeft/blob/docs/foundation/ROADMAP.md';

export const MISSION_CATALOGUE: readonly Mission[] = [
  {
    id: 'apartment-maintenance-001',
    title: 'A Better Place to Live — apartment maintenance',
    problem: 'Residents report problems in a busy chat; complaints are lost, follow-ups forgotten, costs unreconciled.',
    outcome: 'Discovery interviews, an MVP workflow with roles and statuses, a sample OpenSpec, and test evidence for the complaint lifecycle.',
    level: 'Beginner · illustrative effort 15–25 hours, to be calibrated by pilots',
    status: 'available',
    href: '#/learn',
  },
  {
    id: 'campus-companion',
    title: 'My Campus Companion — classes and deadlines',
    problem: 'Timetables, deadlines and announcements scatter across chats and noticeboards.',
    outcome: 'A small app for classes, deadlines and reminders, with local notifications and offline-friendly data.',
    level: 'Beginner · planned',
    status: 'planned',
    href: ROADMAP_HREF,
  },
  {
    id: 'local-shop',
    title: 'The Local Shop — inventory, sales, expenses',
    problem: 'A neighbourhood shop tracks stock and cash in notebooks and memory.',
    outcome: 'A desktop-friendly inventory and expense record with a monthly summary the owner can trust.',
    level: 'Beginner · planned',
    status: 'planned',
    href: ROADMAP_HREF,
  },
  {
    id: 'never-lose-files',
    title: 'Never Lose Your Files — backup and restore',
    problem: 'Photos and coursework live in one copy until the disk fails.',
    outcome: 'An encrypted, tested backup-and-restore routine with a restore drill you have actually run.',
    level: 'Intermediate · planned',
    status: 'planned',
    href: ROADMAP_HREF,
  },
  {
    id: 'build-your-own-mcp-server',
    title: 'Build Your Own MCP Server — a constrained tool',
    problem: 'Agents need one safe, bounded tool instead of open-ended shell access.',
    outcome: 'A small MCP server with explicit inputs, inspector checks, and a security review of its surface.',
    level: 'Advanced · planned',
    status: 'planned',
    href: ROADMAP_HREF,
  },
];
