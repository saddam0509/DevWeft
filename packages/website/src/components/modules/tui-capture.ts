// Real terminal capture (M5 follow-on, 2026-12-16): verbatim
// one-shot output of `devweft tui --project demo-apartment --mission`
// against the disposable demo serve used for the 2026-12-16 web UI
// screenshots. This is genuine captured terminal output, not a mock
// and not a PTY recording; the slot stays labelled accordingly.
export const TUI_CAPTURE_INTRO =
  'Real terminal output captured 2026-12-16 from `devweft tui --project demo-apartment --mission` against a disposable loopback serve (same demo data as the web screenshots).';

export const TUI_CAPTURE_LINES: readonly string[] = [
  'learn missions:',
  '▸ A Better Place to Live (apartment-maintenance-001) — Synthetic data · Zero incremental cost · Local route, no account needed',
  '  · Discover the maintenance problems in a simulated group chat',
  '  · Plan a role-based maintenance workflow with explicit exclusions',
  '  · Specify, design and build a local-first maintenance app',
  '  · Test roles, costs and failures, then prove a backup restore',
  '  Problem discovery — checks: learner-confirms',
  '  R&D — checks: learner-confirms',
  '  Product planning — checks: file-exists',
  '  Specification — checks: openspec-valid',
  '  Design — checks: file-exists',
  '  Architecture and resources — checks: file-exists',
  '  Git and implementation — checks: git-has-commit',
  '  Test and secure — checks: tests-pass',
  '  Run or deploy — checks: file-exists',
  '  Operate — checks: learner-confirms',
  'mission apartment-maintenance-001 v1.0.0 · 1/10 verified/completed · path local',
  'Problem discovery — Completed · checks: learner-confirms',
  '  evidence: problem-statement, stakeholder-map',
  '  actions: reopen',
  'R&D — Not started · checks: learner-confirms',
  '  actions: start',
  'Product planning — Not started · checks: file-exists',
  '  actions: start',
  'Specification — Not started · checks: openspec-valid',
  '  actions: start',
  'Design — Not started · checks: file-exists',
  '  actions: start',
  'Architecture and resources — Not started · checks: file-exists',
  '  actions: start',
  'Git and implementation — Not started · checks: git-has-commit',
  '  actions: start',
  'Test and secure — Not started · checks: tests-pass',
  '  actions: start',
  'Run or deploy — Not started · checks: file-exists',
  '  actions: start',
  'Operate — Not started · checks: learner-confirms',
  '  actions: start',
  'next: R&D',
  'Stakeholder interviews: not connected yet — Interviews are not connected to the TUI yet — no interview route is wired, so nothing is sent to a model from here.',
  'Mentor hints: not connected yet — Mentor hints are not connected to the TUI yet — hints stay in the terminal surface for now.',
  'Research imports: not connected yet — Research imports are not connected to the TUI yet — imported notes stay local and untrusted, and are never sent to a model from here.',
];
