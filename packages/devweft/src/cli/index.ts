// CLI port (ADR-020 as amended by ADR-038; PRD DW-003, DW-024): the
// `devweft` command surface. Hand-written argument parsing with
// `node:util` parseArgs; documented exit codes (0 ok, 1 failure, 2 usage,
// 3 not admitted, 4 controller unreachable); `--json` one-object-per-line
// output; untrusted output rendered as data. Other modules import only
// index.ts; `main.ts` is the executable entry.

import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { VERSION, COMMIT } from '../index.ts';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, EXIT_OK, EXIT_USAGE, EXPECTED_API_MAJOR, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine, humanTaskStatus } from './render.ts';
import { readCachedUpdate } from '../update/index.ts';
import { loadConfig } from '../config/index.ts';
import { runServe, parseServeRemoteHosts } from './serve.ts';
import { RUNNER_FIX, runDoctor } from './doctor.ts';
import { runLogs } from './logs.ts';
import { runConfigCommand } from './config.ts';
import { runAbout } from './about.ts';
import { runBackupCommand } from './backup.ts';
import { runStoreCommand } from './store.ts';
import { runArchitectCommand } from './architect.ts';
import { runEventsCommand } from './events.ts';
import { runPackCommand } from './pack.ts';
import { runProfileCommand } from './profile.ts';
import { runAccountCommand } from './accounts.ts';
import { runKeyCommand } from './keys.ts';
import { runLeaderCommand } from './leader.ts';
import { runRolesCommand } from './roles.ts';
import { runOverlayCommand } from './overlay.ts';
import { runRecipeCommand } from './recipe.ts';
import { runKnowledgeCommand } from './knowledge.ts';
import { runSuperviseCommand } from './supervise.ts';
import { runRemoteCommand } from './remote.ts';
import { runSkillCommand } from './skill.ts';
import { runProjectCommand } from './project.ts';
import { runPluginCommand } from './plugin.ts';
import { runOnboardCommand } from './onboard.ts';
import { runCatalogueCommand, runCatalogueRefresh } from './catalogue.ts';
import { runResourceList, runResourceRefresh } from './resources.ts';
import { runCompanionsCommand } from './companions.ts';
import { runDeviceCommand } from './device.ts';
import { runLearnCommand } from './learn.ts';
import { runLearningPathsCommand } from './learning-paths.ts';
import { runQuotaCommand } from './quota.ts';
import { runTuiCommand } from './tui.ts';
import { runStartCommand } from './start.ts';
import { DEFAULT_MISSION_PACKS_DIR, ensureBundledMissionPacks } from './missions-install.ts';
import { runRemoteAccessCommand } from './remote-access.ts';
import { runSetupCommand, SETUP_USAGE } from './setup.ts';
import { runProvidersCommand, PROVIDERS_USAGE } from './providers.ts';
import { runStopCommand } from './stop.ts';
import { runTemplatesCommand, TEMPLATES_USAGE } from './templates.ts';
import { runAgentsCommand, AGENTS_USAGE } from './agents.ts';
import { runRouterCommand, ROUTER_USAGE } from './router.ts';
import { runSessionCommand, SESSION_USAGE } from './session.ts';
import { runMcpStdio } from '../mcp/index.ts';

export const EXPECTED_API_VERSION_MAJOR = EXPECTED_API_MAJOR;

export interface CliIo {
  stdout(text: string): void;
  stderr(text: string): void;
  isTTY?: boolean;
  /** Read one line for a confirmation prompt; resolves '' on EOF. */
  prompt(question: string): Promise<string>;
  /**
   * Read one secret line without echoing it (M9-02 key vault): a TTY host
   * supplies a hidden prompt; when absent there, the caller falls back to
   * reading the secret from stdin (never argv). Resolves '' on EOF.
   */
  promptSecret?(question: string): Promise<string>;
  cwd: string;
  env: Readonly<Record<string, string | undefined>>;
  signal?: AbortSignal;
}

export interface CliResult {
  code: number;
}

const EXIT_TABLE = [
  '  0 ok',
  '  1 failure',
  '  2 usage error',
  '  3 not admitted',
  '  4 controller unreachable',
].join('\n');

/** Human-readable version line (A01): appends the stamped commit when present.
 * `json=true` emits a one-line JSON object with `commit` only when stamped. */
function versionLine(commit: string, json: boolean): string {
  if (json) {
    return `${jsonLine(versionPayload(commit))}\n`;
  }
  return commit === '' ? `devweft ${VERSION}\n` : `devweft ${VERSION} (${commit})\n`;
}

/** Return the version payload object, with `commit` only when stamped. */
function versionPayload(commit: string): { devweft: string; api: string; commit?: string } {
  const payload: { devweft: string; api: string; commit?: string } = { devweft: VERSION, api: `${EXPECTED_API_VERSION_MAJOR}.0.0` };
  if (commit !== '') payload.commit = commit;
  return payload;
}

const USAGE = `Usage: devweft [global options] <command> [options]

Commands:
  serve [--remote-host <host>]  start the controller and loopback API (remote mode off by default)
  provider list|show [p]     read-only catalogue providers
  model list [--provider p]  read-only catalogue models
  catalogue refresh          opt-in catalogue refresh (off by default)
  resource list|refresh     read-only free-resource catalogue; refresh is opt-in (off by default)
  companions list|status|show <id>|import <file>|manual|launch <id>  design companion catalogue, probe status, owner-run install guidance, manual import, the manual-route offer and explicit-action launch (R-P01d, R-P01f, R-P01h)
  status [--project <id>]    controller status (version + task counts)
  tasks --project <id>       list tasks (alias of task list)
  task plan|list|status|diff|review|integrate|undo-integration|resume|checkout|approve-merge|egm-review|cancel|hold|release-hold|hold-draft|mark-ready|pause|retry|request-changes|edit|delete <args>
  spec sync|link [--project <id>] [--change <name>]  OpenSpec checkbox sync + one-time legacy link (R-U03b)
  project add|list|remove|auto-integrate <args> register (--create starts a new repo, --auto-integrate), list and remove projects (M8-04)
  logs [-f] [--task <id>] [--events]
  backup create [<file>]|verify <file>|restore <file> [--force]|snapshots|prune --keep <n>|rehearse|recover [--yes]
                             back up, verify, restore; list/prune pre-migration snapshots; rehearse an upgrade; recover from a snapshot
  store check|compact|export <dir>|import <dir> [--force] [--replace-conflicts]
                             store health report, compaction, and portable export/import (open JSON Lines format)
  architect status [--weight <w>]
                             active architect, backup, workers and model step for a task weight
  events prune --older-than-days <n> --yes  delete events older than the cutoff (retention policy, F11)
  pack list|storage|install --from <dir>|remove <id>|clean [--apply]|enable <id>|disable <id>  local pack lifecycle (R-Q02)
  profile list|show <id>|apply <id>|edit custom ...  install profiles: plan, apply and custom preview (R-Q05)
  learn paths                  list the five built-in learning paths with honest availability (read-only)
  upgrade <new-binary>|--rollback [--prefix <dir>]
                             install a newer local build into releases/ and relink, with rollback
  start [--tui] [--no-open] [--project <id>] [--free-route]
                             one-command launch: reuse or start the controller, print a fresh Web UI URL
  tui [--project <id>]         bounded live view (non-TTY stdout: bounded plain-lines replay, exits 0)
  doctor [--bundle]
  config get|set|unset|explain <key> [value] [--project] [--all]
  account add|status|list|sign-in|sign-out|pause|clear-pause <args>
  key add|list|verify|rotate|remove|export|import <args>  OS-backed key vault (M9-02)
  quota [--json]               read-only provider quota view
  leader show|set|auto --project <id> [candidates…]
  roles show|set|enable|disable|preview [args]  roles designer (M9-04)
  overlay add <provider/model> --access <a> --cost-input <n> --cost-output <n> --context <n> [--tools] --evidence "<text>" [--yes]
  recipe list|show <id>|plan <id>|apply <id> [--confirm-overlay]|import <file>|export --out <file>
  knowledge search --project <id> [--kind <k>] [--limit <n>] <query…>
  supervise [--json]           read-only supervision view (running attempts, recent stalls/crashes/escalations)
  device                     device profile and worker recommendation (M6-01)
  learn status|explanation|explain|structure|aids [--project <id>] [--task <id>]
  remote connect|scopes|status|list|disconnect|push|open-pr|issues|comment|settings <args>
  remote-access pair|status|revoke <args>  remote mode pairing + sessions (M7-03)
  skill list|show|approve|override|reject <args>
  plugin add|list|show|approve|reject|revoke <args>
  onboard --project <id> analyse|import|manual|skip|defer
  approve <gate-id>
  ui
  about --licences           third-party notices (name, version, licence)
  setup detect [--refresh]    locally discovered agents, gateways, servers, key names, device (M9-03)
  setup plugins|plugins install <id> --agent <a>  agent plugin catalogue + consent-gated install (M10-01)
  providers list|add|remove|enable|disable|test <args> registered providers + one-call connection test (M9-03, R-U02b)
  agents list|add|remove|enable|disable <args>        registered agents (R-U02b)
  session list|new|attach|send|kill|revive <args>     live agent sessions on tmux (ADR-044)
  router status|sources|enable|disable|order|consent|connect|test|explain|token  the free-model router (ADR-045)
  templates list|show|add|update|remove <args>        task templates: bundled and your own
  version
  stop
  help

Global options:
  --home <dir>               data roots under <dir> for this invocation only
  --json                     emit one JSON object per line to stdout
  --host <host> --port <n>   controller endpoint (default: livedata.json)
  --help                     show this help

Exit codes:
${EXIT_TABLE}
`;

/**
 * Per-command usage lines (M9-03 bug fix): `devweft <command> --help`,
 * `-h`, and `devweft help <command>` print only that command's usage plus
 * the exit-code table — never the global listing. Mirrors the `USAGE`
 * command lines (and the modules' own usage strings where they exist).
 */
const COMMAND_USAGE: Record<string, string> = {
  serve: 'Usage: devweft serve [--remote-host <host>] [--port <n>]\n  Start the controller and loopback API (remote mode off by default).',
  status: 'Usage: devweft status [--project <id>]\n  Controller status (version + task counts).',
  tasks: 'Usage: devweft tasks --project <id>\n  List tasks (alias of `task list`).',
  task: 'Usage: devweft task plan|list|status|diff|review|integrate|undo-integration|resume|checkout|approve-merge|egm-review|cancel|hold|release-hold|hold-draft|mark-ready|pause|retry|request-changes|edit|delete <args>\n  Task lifecycle commands. `task plan` requires `--change <name>` (every new task names its OpenSpec change; created as a stub when absent) and accepts `--template <id>` (bugfix, feature, docs, investigate) to pre-fill scaffold fields; explicit flags win over the scaffold. `task cancel|hold|release-hold|hold-draft|mark-ready|pause|retry|request-changes|edit|delete <id>` post lifecycle commands to the controller; `review` requires `--verdict pass|fail` (add `--sha` from `task diff --pinned` for automatic integration), `undo-integration` requires `--reason`, `request-changes` requires `--note`, `edit` accepts `--title`, `--objective`, `--acceptance`, `--depends-on`, `--role`, and `cancel`/`hold` accept `--reason`.',
  spec: 'Usage: devweft spec sync|link [--project <id>] [--change <name>]\n  Reconcile OpenSpec checkboxes from the store (sync), or one-time migrate standalone tasks onto a change / the generated legacy-tasks change (link).',
  project: 'Usage: devweft project add|list|remove|auto-integrate <args>\n  Register (--auto-integrate), list and remove projects; `project auto-integrate <id> [on|off]` shows or changes automatic integration.',
  logs: 'Usage: devweft logs [-f] [--task <id>] [--events]\n  Stream controller events.',
  backup: 'Usage: devweft backup create [<file>] | verify <file> | restore <file> [--force] | snapshots | prune --keep <n> | rehearse | recover [--yes]\n  Back up the store with a consistency check and SHA-256 sidecar, verify or restore a backup, list or prune the automatic pre-migration snapshots, rehearse a migration on a copy, or recover from the newest verified snapshot.',
  store: 'Usage: devweft store check [--json] | compact | export <dir> | import <dir> [--force] [--replace-conflicts]\n  Read-only health report (integrity, foreign keys, sizes, evidence files, snapshots), compaction, and portable export/import as JSON Lines. An import refuses rows that would replace existing data unless --replace-conflicts is given.',
  architect: 'Usage: devweft architect status [--weight trivial|small|standard|heavy|critical] [--json]\n  Show the active architect, its backup, the free workers and the model step for a task weight. Read-only.',
  events: 'Usage: devweft events prune --older-than-days <days> --yes [--json]\n  Delete events older than the cutoff and record one events-pruned audit event.',
  pack: 'Usage: devweft pack list|storage|install --from <folder> [--yes]|remove <id> [--yes]|clean [--dry-run] [--apply] [--yes]|enable <id>|disable <id> [--json]\n  Local pack lifecycle: plan, install, remove, clean and enable/disable packs through the controller.',
  profile: 'Usage: devweft profile list|show <id>|apply <id> [--yes]|edit custom --add|--remove|--set <ids> [--yes] [--json]\n  Install profiles (Essential, Student, Professional, Educator, Custom): plan, apply and edit with explicit approval.',
  doctor: 'Usage: devweft doctor [--bundle]\n  Diagnose the installation.',
  config: 'Usage: devweft config get|set|unset|explain <key> [value] [--project] [--all]\n  Read and edit configuration.',
  account: 'Usage: devweft account add|status|list|sign-in|sign-out|pause|clear-pause <args>\n  Provider account commands.',
  quota: 'Usage: devweft quota [--json]\n  Read-only provider quota view.',
  leader: 'Usage: devweft leader show|set|auto --project <id> [candidates…]\n  Project leadership configuration.',
  key: 'Usage: devweft key add|list|verify|rotate|remove|export|import [options]\n  Save provider API keys in the OS keychain (secrets are read from a hidden prompt or stdin, never argv).',
  recipe: 'Usage: devweft recipe list | show <id> | plan <id> | apply <id> [--confirm-overlay] | import <file> | export --out <file>\n  Starter setups: plan shows every change first; apply writes config and roles, and overlay entries only with --confirm-overlay.',
  overlay: 'Usage: devweft overlay add <provider/model> --access <a> --cost-input <n> --cost-output <n> --context <n> [--tools] --evidence "<text>" [--yes]\n  Add a reviewed overlay entry after you confirm you reviewed its evidence.',
  roles: 'Usage: devweft roles show [--json] | set <role> <model…> [--free-only] [--budget <n>] [--tools] | enable|disable <role> | preview\n  Choose which model plays each role (architect, planner, coder, reviewer, tester, docs).',
  knowledge: 'Usage: devweft knowledge search --project <id> [--kind <k>] [--limit <n>] <query…>\n  Search project knowledge.',
  supervise: 'Usage: devweft supervise [--json]\n  Read-only supervision view (running attempts, recent stalls/crashes/escalations).',
  device: 'Usage: devweft device [--json]\n  Device profile and worker recommendation.',
  learn: 'Usage: devweft learn paths | status|explanation|explain|structure|aids [--project <id>] [--task <id>]\n  Learning paths (read-only, with honest availability) and learning aids/explanations.',
  remote: 'Usage: devweft remote connect|scopes|status|list|disconnect|push|open-pr|issues|comment|settings <args>\n  Remote (git/GitHub) commands.',
  'remote-access': 'Usage: devweft remote-access pair|status|revoke <args>\n  Remote mode pairing + sessions.',
  skill: 'Usage: devweft skill list|show|approve|override|reject <args>\n  Skill commands.',
  plugin: 'Usage: devweft plugin add|list|show|approve|reject|revoke <args>\n  Plugin commands.',
  onboard: 'Usage: devweft onboard --project <id> analyse|import|manual|skip|defer\n  Project onboarding.',
  provider: 'Usage: devweft provider list|show [provider]\n  Read-only catalogue providers.',
  model: 'Usage: devweft model list [--provider <p>]\n  Read-only catalogue models.',
  catalogue: 'Usage: devweft catalogue refresh\n  Opt-in catalogue refresh (off by default).',
  resource: 'Usage: devweft resource list|refresh\n  Read-only free-resource catalogue; refresh is opt-in (off by default).',
  companions: 'Usage: devweft companions list|status|show <companion-id>|import <file>|manual|launch <companion-id>\n  Design companion catalogue, read-only probe status, owner-run install guidance, manual import of exported files into the checkout design/ folder, the manual-route offer, and explicit-action launch gated before opening (never installs anything; detect/list/import never launch).',
  approve: 'Usage: devweft approve <gate-id>\n  Approve a gated action.',
  about: 'Usage: devweft about --licences\n  Third-party notices (name, version, licence).',
  ui: 'Usage: devweft ui\n  Print a fresh one-time web UI bootstrap URL.',
  version: 'Usage: devweft version\n  Print the DevWeft version (with build commit when stamped).',
  stop: 'Usage: devweft stop [--wait <seconds>]\n  Stop a running controller discovered via livedata.json/controller.lock (exit 4 if nothing is running).',
  tui: 'Usage: devweft tui [--project <id>]\n  Bounded live view (a non-TTY stdout prints the bounded stored-event replay as plain lines and exits 0).',
  setup: SETUP_USAGE.trimEnd(),
  providers: PROVIDERS_USAGE.trimEnd(),
  templates: TEMPLATES_USAGE.trimEnd(),
  agents: AGENTS_USAGE.trimEnd(),
  session: SESSION_USAGE.trimEnd(),
  router: ROUTER_USAGE.trimEnd(),
};

/** Print one command's usage plus the exit table; unknown ⇒ global help. */
function printCommandHelp(io: CliIo, command: string): void {
  const usage = COMMAND_USAGE[command];
  if (usage === undefined) {
    io.stdout(USAGE);
    return;
  }
  io.stdout(`${usage}\n\n${EXIT_TABLE}\n`);
}

function rootsFor(io: CliIo, home: string | undefined): DataRoots {
  return Platform.paths({ home, env: io.env, cwd: io.cwd });
}

interface Parsed {
  command: string;
  args: string[];
  values: Record<string, string | boolean | string[]>;
  json: boolean;
  home?: string | undefined;
  host?: string | undefined;
  port?: number | undefined;
  help: boolean;
  /**
   * Bare `--version` before any command word (ubuntu-packaged-install):
   * the documented packaged smoke form. Kept distinct from `help` so
   * `devweft --version` prints the version, while `--help`/`-h` print
   * the global listing.
   */
  versionFlag: boolean;
}

const GLOBAL_STRING_FLAGS = new Set(['--home', '--host', '--port']);
const GLOBAL_VALUE_FLAGS = new Set(['--home', '--host', '--port']);

/**
 * Split argv into the command and the tokens belonging to it, treating the
 * command as the first token that is not a known global flag. Everything
 * after the command — including subcommand flags like `--project` — is the
 * subcommand's own argv (parsed later with its own option set), so globals
 * may precede the command (`devweft --json status`) but must not follow it.
 * `--json` may also appear after the command: it is lifted out here.
 */
function parseGlobal(argv: string[]): Parsed | { error: string } {
  let i = 0;
  let json = false;
  let help = false;
  let versionFlag = false;
  let home: string | undefined;
  let host: string | undefined;
  let port: number | undefined;
  while (i < argv.length) {
    const tok = argv[i] as string;
    if (tok === '--json') { json = true; i += 1; continue; }
    if (tok === '--help' || tok === '-h') { help = true; i += 1; continue; }
    if (tok === '--version') { versionFlag = true; i += 1; continue; }
    if (GLOBAL_VALUE_FLAGS.has(tok)) {
      const value = argv[i + 1];
      if (value === undefined) return { error: `${tok} requires a value` };
      if (tok === '--home') home = value;
      else if (tok === '--host') host = value;
      else {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0 || n > 65535) return { error: `--port must be a port number, got "${value}"` };
        port = n;
      }
      i += 2;
      continue;
    }
    if (tok.startsWith('--') && tok.includes('=')) {
      const [name, value] = tok.split('=', 2) as [string, string];
      if (GLOBAL_STRING_FLAGS.has(name)) {
        if (name === '--home') home = value;
        else if (name === '--host') host = value;
        else {
          const n = Number(value);
          if (!Number.isInteger(n) || n < 0 || n > 65535) return { error: `--port must be a port number, got "${value}"` };
          port = n;
        }
        i += 1;
        continue;
      }
      if (name === '--json') { json = true; i += 1; continue; }
      return { error: `Unknown global option '${name}'` };
    }
    break;
  }
  const command = argv[i] ?? '';
  const rest: string[] = [];
  if (command !== '') {
    for (let j = i + 1; j < argv.length; j += 1) {
      const tok = argv[j] as string;
      if (tok === '--json') { json = true; continue; }
      if (tok === '--host' || tok === '--port' || tok.startsWith('--host=') || tok.startsWith('--port=')) {
        // --host/--port are global endpoint flags and may also follow the
        // subcommand (`devweft status --host 127.0.0.1 --port 1234`); they are
        // lifted into the parsed globals so the client's loopback boundary
        // (ADR-018) judges them instead of parseSub rejecting them as unknown.
        if (tok.startsWith('--host=') || tok.startsWith('--port=')) {
          const [name, value] = tok.split('=', 2) as [string, string];
          if (name === '--host') host = value;
          else {
            const n = Number(value);
            if (!Number.isInteger(n) || n < 0 || n > 65535) return { error: `--port must be a port number, got "${value}"` };
            port = n;
          }
          continue;
        }
        const value = argv[j + 1];
        if (value === undefined) return { error: `${tok} requires a value` };
        if (tok === '--host') host = value;
        else {
          const n = Number(value);
          if (!Number.isInteger(n) || n < 0 || n > 65535) return { error: `--port must be a port number, got "${value}"` };
          port = n;
        }
        j += 1;
        continue;
      }
      if (tok === '--home' || tok.startsWith('--home=')) {
        // --home is a global flag and may also follow the subcommand
        // (`devweft doctor --home <dir>`); it applies to this invocation only.
        if (tok === '--home') {
          const value = argv[j + 1];
          if (value === undefined) return { error: '--home requires a value' };
          home = value;
          j += 1;
        } else {
          home = tok.slice('--home='.length);
        }
        continue;
      }
      rest.push(tok);
    }
  }
  return { command, args: rest, values: {}, json, home, host, port, help, versionFlag };
}

function usageError(io: CliIo, message: string): number {
  io.stderr(`devweft: ${message}\n\n${USAGE}`);
  return EXIT_USAGE;
}

function subUsage(io: CliIo, command: string, extra: string): number {
  io.stderr(`Usage: devweft ${command} ${extra}\n\nExit codes:\n${EXIT_TABLE}\n`);
  return EXIT_USAGE;
}

interface TaskView {
  id: string;
  projectId: string;
  status: string;
  branch?: string | null;
  attempt?: number;
  title?: string | null;
  /** OpenSpec link (R-U03b): the change this task belongs to (nullable). */
  changeName?: string | null;
  specItemId?: string | null;
  dependencies?: string[];
}

/**
 * Latest finished EGM review for a task (M10-02, ADR-042), as carried
 * by `GET /v1/tasks/:id` and the dashboard. Counts are `null` when the
 * report did not yield them — rendered `unknown`, never invented.
 */
interface EgmReviewSummary {
  outcome: string;
  reviewerAgent?: string | null;
  blockers: number | null;
  majors: number | null;
  nits: number | null;
  reviewDir?: string | null;
  reports?: string[];
  reason?: string;
}

async function connect(io: CliIo, roots: DataRoots, host?: string, port?: number): Promise<LoopbackClient | number> {
  const connected = await LoopbackClient.connect({ roots, host, port });
  if (!connected.ok) {
    io.stderr(`devweft: ${connected.message}\n`);
    return connected.exitCode;
  }
  return connected.value;
}

function asClient(result: LoopbackClient | number): LoopbackClient | null {
  return typeof result === 'number' ? null : result;
}

export async function runCli(argv: string[], io: CliIo): Promise<CliResult> {
  const result = await runCommand(argv, io);
  const parsed = parseGlobal(argv);
  if (result.code === 0 && !('error' in parsed) && parsed.command !== '' && parsed.command !== 'serve' && parsed.command !== 'upgrade') printUpdateNotice(io, rootsFor(io, parsed.home), parsed.json);
  return result;
}

async function runCommand(argv: string[], io: CliIo): Promise<CliResult> {
  const parsed = parseGlobal(argv);
  if ('error' in parsed) {
    return { code: usageError(io, parsed.error) };
  }
  const { command, args, json, home, host, port } = parsed;
  const roots = rootsFor(io, home);

  // Bare `--version` (ubuntu-packaged-install): the documented packaged
  // smoke form (`./dist/devweft --version`). It is not help — print the
  // version (honouring `--json` in either position) and exit 0. A bare
  // `--version` together with a real command still answers the version,
  // matching every other CLI's "flag wins" convention; per-command
  // `--help`/`-h` after `version` keeps its M9-03 meaning below.
  if (parsed.versionFlag && command !== 'version') {
    io.stdout(versionLine(COMMIT, json));
    return { code: EXIT_OK };
  }

  if (parsed.help && command === '') {
    io.stdout(USAGE);
    return { code: EXIT_OK };
  }
  if (command === '' || command === 'help') {
    // Bare `devweft help` (no target) prints the global listing;
    // `devweft help <command>` prints only that command's usage
    // (M9-03 bug fix). Bare `devweft` with no arguments stays a usage
    // error (exit 2) — only the explicit `help` word asks for help.
    const target = (args[0] ?? '').trim();
    if (COMMAND_USAGE[target] !== undefined) {
      printCommandHelp(io, target);
      return { code: EXIT_OK };
    }
    if (command === 'help' || args.includes('--help') || parsed.help) {
      io.stdout(USAGE);
      return { code: EXIT_OK };
    }
    return { code: usageError(io, 'missing command') };
  }
  if (command === 'version' || command === '--version') {
    // `devweft version --help`/`-h` shows the version usage (M9-03), not the
    // version string itself.
    if (args.includes('--help') || args.includes('-h')) {
      printCommandHelp(io, 'version');
      return { code: EXIT_OK };
    }
    io.stdout(versionLine(COMMIT, json));
    return { code: EXIT_OK };
  }
  if (args.includes('--help') || args.includes('-h') || (parsed.help && command !== '' && command !== 'help')) {
    // Per-command help (M9-03 bug fix): only this command's usage.
    printCommandHelp(io, command);
    return { code: EXIT_OK };
  }

  switch (command) {
    case 'serve': {
      const servePort = port;
      // M7-03 (ADR-027): serve-time remote allowlist from --remote-host
      // (repeatable/comma-separated) and/or DEVWEFT_REMOTE_HOSTS — never a
      // config file (ADR-031). Absent ⇒ remote mode off.
      const remoteHosts = parseServeRemoteHosts(args, io.env);
      // R-P02ad (learning-paths 5.1 closure note): CLI-booted serve must
      // forward a mission packs dir — production serve previously never
      // set `missionPacksDir`, so every mission id answered 404. The
      // bundled flagship pack installs under `<data>/missions/` (first
      // boot only, never overwriting installed content); a refused or
      // missing packs root degrades to the seam's logged empty-map 404,
      // never a crashed serve (design D1). The relative path resolves
      // against the data root in the serve seam.
      const packsAbs = join(roots.data, DEFAULT_MISSION_PACKS_DIR);
      ensureBundledMissionPacks(packsAbs, (packDir, detail) => {
        io.stderr(`devweft serve: mission pack refused: ${packDir}: ${detail}\n`);
      });
      const code = await runServe({
        roots,
        missionPacksDir: DEFAULT_MISSION_PACKS_DIR,
        ...(servePort !== undefined ? { port: servePort } : {}),
        ...(io.signal !== undefined ? { signal: io.signal } : {}),
        ...(remoteHosts.length > 0 ? { remoteHosts } : {}),
      }, io);
      return { code };
    }
    case 'status': {
      const p = parseSub(args, ['project']);
      if ('error' in p) return { code: usageError(io, p.error) };
      const clientOrCode = await connect(io, roots, host, port);
      const client = asClient(clientOrCode);
      if (!client) return { code: clientOrCode as number };
      const project = p.values.project as string | undefined;
      let counts: Record<string, number> | undefined;
      let total = 0;
      const blockedAmbiguous: Array<{ taskId: string; token: number | null }> = [];
      if (project) {
        // Counts need the full filtered set: page through (bounded)
        // instead of counting a silent first page of 25 (opus fix 2).
        const listed = await requestAllPages<TaskView>(
          client,
          (offset, limit) => `/v1/tasks?project=${encodeURIComponent(project)}&limit=${limit}&offset=${offset}`,
        );
        if (!listed.ok) {
          io.stderr(`devweft status: ${listed.message}\n`);
          return { code: listed.exitCode };
        }
        counts = {};
        for (const task of listed.value.rows) {
          counts[task.status] = (counts[task.status] ?? 0) + 1;
          total += 1;
        }
        // M1-12: surface attempts blocked by ambiguous identity. Derived
        // from the durable event stream replay (display only): a task still
        // leased/running whose latest attempt event for its current token
        // is `attempt-ambiguous`.
        // cli-status-project-oneshot (DW-024; ADR-018/020): one-shot status
        // collects stored replay via readEventsOnce (ends at replay-complete,
        // #79) instead of following the live stream forever. A 10 s caller
        // bound covers a peer that never sends the marker; any non-completed
        // replay degrades to counts with NO annotations.
        const ambiguousByTask = new Map<string, { id: number; token: number | null }>();
        const resolvedByTask = new Map<string, number>();
        const annotationAbort = new AbortController();
        const onCallerAbort = (): void => annotationAbort.abort();
        if (io.signal) {
          if (io.signal.aborted) annotationAbort.abort();
          else io.signal.addEventListener('abort', onCallerAbort, { once: true });
        }
        const boundTimer = setTimeout(() => annotationAbort.abort(), 10_000);
        try {
          const replay = await client.readEventsOnce({
            afterId: 0,
            signal: annotationAbort.signal,
            onEvent: (event) => {
              const kind = typeof event.kind === 'string' ? event.kind : '';
              const taskId = typeof event.taskId === 'string' ? event.taskId : '';
              const id = typeof event.id === 'number' ? event.id : 0;
              if (!taskId) return;
              const payload = (event.payload ?? {}) as { token?: number };
              if (kind === 'attempt-ambiguous') {
                ambiguousByTask.set(taskId, { id, token: typeof payload.token === 'number' ? payload.token : null });
              } else if (kind === 'attempt-interrupted' || kind === 'attempt-exited') {
                resolvedByTask.set(taskId, Math.max(resolvedByTask.get(taskId) ?? 0, id));
              }
            },
          }).catch(() => null);
          if (replay === null || replay.interrupted || annotationAbort.signal.aborted) {
            ambiguousByTask.clear();
            resolvedByTask.clear();
          }
        } finally {
          clearTimeout(boundTimer);
          io.signal?.removeEventListener('abort', onCallerAbort);
        }
        for (const task of listed.value.rows ?? []) {
          if (task.status !== 'leased' && task.status !== 'running') continue;
          const amb = ambiguousByTask.get(task.id);
          if (amb && amb.id > (resolvedByTask.get(task.id) ?? -1)) {
            blockedAmbiguous.push({ taskId: task.id, token: amb.token });
          }
        }
      }
      // M10-01 (ADR-042): TokenEconomizer's own measurements (read from
      // the dashboard; never estimated). A failed dashboard read simply
      // omits the lines — status stays exit 0 as before.
      let teRows: Array<{
        projectId: string;
        host: string;
        sessions: number;
        effectiveTokens: number;
        overheadTokens: number;
        factsInjected: number;
        nudges: number;
        toolpruneProposal: string[];
      }> = [];
      // M10-02 (ADR-042): latest finished EGM reviews (dashboard slice;
      // counts unknown ⇒ `unknown`, never invented). A failed read
      // omits the lines — status stays exit 0 as before.
      let egmRows: Array<EgmReviewSummary & { taskId: string }> = [];
      try {
        const dash = await client.request<{ tokenEconomizer?: typeof teRows; egmReview?: typeof egmRows }>('GET', '/v1/dashboard');
        if (dash.ok && Array.isArray(dash.value.tokenEconomizer)) teRows = dash.value.tokenEconomizer;
        if (dash.ok && Array.isArray(dash.value.egmReview)) egmRows = dash.value.egmReview;
      } catch {
        teRows = [];
        egmRows = [];
      }
      // ORC-11: say why nothing runs. No eligible runner ⇒ name the one fix.
      let runnerBlocker: string | null = null;
      try {
        const verdicts = await client.request<{ rows?: unknown[] }>('GET', '/v1/model-verdicts?limit=100');
        if (verdicts.ok) {
          const rows = verdicts.value.rows ?? [];
          if (rows.length === 0) runnerBlocker = `no runner configured — nothing will run. Fix: ${RUNNER_FIX}`;
        }
      } catch { /* status stays exit 0 without the line */ }
      if (json) {
        io.stdout(`${jsonLine({ api: client.apiVersion, devweft: client.devweftVersion, ...(runnerBlocker !== null ? { runnerBlocker } : {}), ...(project ? { project, tasks: { total, byStatus: counts ?? {} }, blockedAmbiguous } : {}), ...(teRows.length > 0 ? { tokenEconomizer: teRows } : {}), ...(egmRows.length > 0 ? { egmReview: egmRows } : {}) })}\n`);
      } else {
        io.stdout(`controller: devweft ${client.devweftVersion} (api ${client.apiVersion})\n`);
        if (runnerBlocker !== null) io.stdout(`blocker: ${runnerBlocker}\n`);
        if (project) {
          io.stdout(`project ${project}: ${total} task(s)\n`);
          for (const [status, n] of Object.entries(counts ?? {}).sort()) {
            io.stdout(`  ${status}: ${n}\n`);
          }
          for (const b of blockedAmbiguous) {
            io.stdout(`  blocked (ambiguous attempt identity): ${b.taskId}${b.token !== null ? ` token ${b.token}` : ''}\n`);
          }
        } else {
          io.stdout('capabilities: tasks, events (SSE), config via devweft config\n');
        }
        for (const row of teRows) {
          io.stdout(`tokeneconomizer ${sanitize(row.projectId)} ${sanitize(row.host)}: ${row.sessions} sessions · ${Math.round(row.effectiveTokens).toLocaleString("en-US")} effective tokens · ${Math.round(row.overheadTokens).toLocaleString("en-US")} overhead tokens · ${row.factsInjected} facts injected · ${row.nudges} nudges · toolprune proposals: ${row.toolpruneProposal.length}\n`);
        }
        for (const row of egmRows) {
          io.stdout(`egm-review ${sanitize(row.taskId)}: ${sanitize(row.outcome)} — blockers ${row.blockers ?? 'unknown'}, majors ${row.majors ?? 'unknown'}, nits ${row.nits ?? 'unknown'}${row.reviewDir ? ` — ${sanitize(row.reviewDir)}` : ''}${row.reason ? ` — ${sanitize(row.reason)}` : ''}\n`);
        }
      }
      return { code: EXIT_OK };
    }
    case 'tasks': {
      const p = parseSub(args, ['project', 'limit', 'offset']);
      if ('error' in p) return { code: usageError(io, p.error) };
      const project = p.values.project as string | undefined;
      if (!project) return { code: subUsage(io, 'tasks', '--project <id> [--limit <1-100>] [--offset <n>] [--json]') };
      return { code: await listTasks(io, roots, host, port, project, json, p.values) };
    }
    case 'task': {
      return { code: await runTaskCommand({ roots, args, json, host, port }, io) };
    }
    case 'spec': {
      // Loopback client only (ADR-017 single writer; R-U03b): the running
      // controller owns the store; spec commands go through its API
      // (the shared specsync module, UF-14).
      const code = await runSpecCommand(io, roots, args, { json, host, port });
      return { code };
    }
    case 'project': {
      // Loopback client only (ADR-017 single writer; M8-04): the running
      // controller owns the store and the project registry; registration
      // goes through its API and is gated server-side by the human check.
      const code = await runProjectCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'logs': {
      const p = parseSub(args, ['task'], ['f', 'follow', 'events']);
      if ('error' in p) return { code: usageError(io, p.error) };
      const code = await runLogs({
        roots,
        task: p.values.task as string | undefined,
        follow: p.values.f === true || p.values.follow === true,
        events: p.values.events === true,
        json,
        host,
        port,
        signal: io.signal,
      }, io);
      return { code };
    }
    case 'doctor': {
      const p = parseSub(args, ['remote-host'], ['bundle']);
      if ('error' in p) return { code: usageError(io, p.error) };
      // M7-03 (ADR-027): doctor reports the serve-time allowlist from its
      // own --remote-host flag / DEVWEFT_REMOTE_HOSTS env; authoritative
      // state (incl. sessions) comes from the controller API when reachable.
      const remoteHosts = parseServeRemoteHosts(args, io.env);
      const code = await runDoctor({
        roots,
        ...(home !== undefined ? { home } : {}),
        bundle: p.values.bundle === true,
        json,
        cwd: io.cwd,
        ...(remoteHosts.length > 0 ? { remoteHosts } : {}),
      }, io);
      return { code };
    }
    case 'config': {
      return { code: await runConfigDispatch(io, roots, args, json) };
    }
    case 'account': {
      // Loopback client only (ADR-017 single writer): the running
      // controller owns the store; account commands go through its API.
      const code = await runAccountCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'key': {
      // Loopback client only (ADR-017 single writer; M9-02): the running
      // controller owns the store and the OS keychain backend; the CLI
      // sends the secret in the POST body only, read from a hidden prompt
      // or stdin — never argv.
      const code = await runKeyCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'skill': {
      // Loopback client only (ADR-017 single writer): the running
      // controller owns the store; skill decisions go through its API.
      const code = await runSkillCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'plugin': {
      // Loopback client only (ADR-017 single writer; M7-02b, ADR-034): the
      // running controller owns the store; plugin intake decisions go
      // through its API and are gated server-side by the human-principal
      // check (ADR-018).
      const code = await runPluginCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'leader': {
      // Loopback client only (ADR-017 single writer): the running
      // controller owns the store; leader commands go through its API.
      const code = await runLeaderCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'roles': {
      // Loopback client only (ADR-017 single writer; M9-04): the running
      // controller owns the store and config; roles commands go through
      // its API and are gated server-side by the human-principal check.
      const code = await runRolesCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'overlay': {
      // Loopback client only (ADR-017 single writer; M9-05): the running
      // controller owns the reviewed-overlay file; the confirmed write
      // goes through its API and is gated server-side by the
      // human-principal check plus the user's prompt confirmation.
      const code = await runOverlayCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'recipe': {
      // Loopback client only (ADR-017 single writer; M9-05): the running
      // controller owns recipes, plans, config and the overlay file;
      // apply carries the plan id and writes overlay entries only under
      // --confirm-overlay, gated server-side by the human check.
      const code = await runRecipeCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'knowledge': {
      // Loopback client only (ADR-017 single writer): the running
      // controller owns the knowledge index; knowledge commands go
      // through its API (read scope, ADR-018/025).
      const code = await runKnowledgeCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'supervise': {
      // Loopback client only (ADR-017/018; M3-09): the running controller
      // owns the store and the dispatcher's activity map; the supervision
      // view is a read-scope API read that changes nothing.
      const code = await runSuperviseCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'device': {
      // Loopback client only (ADR-017 single writer): the running
      // controller owns the live device probe; device commands go
      // through its API (read scope, ADR-018/023).
      const code = await runDeviceCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'quota': {
      // Loopback client only (ADR-017 single writer; M2-09): the running
      // controller owns the store and the quota readers; the view is
      // read-only and goes through its API (read scope, ADR-018/021).
      const code = await runQuotaCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'setup': {
      // Loopback client only (ADR-017 single writer; M9-03): the running
      // controller owns discovery; the report is read through its API.
      const code = await runSetupCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'providers': {
      // Loopback client only (ADR-017 single writer; M9-03): the running
      // controller makes the one explicit connection-test call; list and
      // enable/disable read/post the shared registry routes (R-U02b).
      const code = await runProvidersCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'templates': {
      // Loopback client only (custom-task-templates): the controller owns
      // the user-template file and every rule about it.
      const code = await runTemplatesCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'agents': {
      // Loopback client only (ADR-017/018; R-U02b): the same registry
      // routes the hub/TUI consume; never a direct store read.
      const code = await runAgentsCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'router': {
      // Loopback client of /v1/router/* (ADR-045); the controller owns every rule.
      const code = await runRouterCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'session': {
      // Loopback client of /v1/sessions; attach execs tmux on the private server (ADR-044).
      const code = await runSessionCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'upgrade': {
      // ORC-21: install a newer local build side by side and relink, with rollback.
      const { runUpgradeCommand } = await import('./upgrade.ts');
      return { code: await runUpgradeCommand(args, io) };
    }
    case 'start': {
      // guided-onboarding-and-plain-ux: one-command launch.
      const code = await runStartCommand({ roots, args, json, host, port, signal: io.signal }, io);
      return { code };
    }
    case 'tui': {
      // Loopback client only (ADR-017 single writer; M5-03/ADR-020): the
      // running controller owns the store; the TUI is an Ink client of the
      // loopback API and degrades to plain lines when not a TTY.
      const code = await runTuiCommand({ roots, args, json, host, port, signal: io.signal }, io);
      return { code };
    }
    case 'learn': {
      // Loopback client only (ADR-017 single writer; M6-04): the running
      // controller owns the config, index, store and explanation model;
      // aids are read-scope API reads, generation is a handler-gated write.
      const sub = args[0] ?? '';
      if (sub === 'paths') {
        return {
          code: await runLearningPathsCommand(
            { roots, json, ...(host !== undefined ? { host } : {}), ...(port !== undefined ? { port } : {}) },
            io,
          ),
        };
      }
      if (!['status', 'explanation', 'explain', 'structure', 'aids'].includes(sub)) {
        return { code: subUsage(io, 'learn', 'status|explanation|explain|structure|aids|paths [--project <id>] [--task <id>]') };
      }
      const code = await runLearnCommand({ roots, action: sub as 'status' | 'explanation' | 'explain' | 'structure' | 'aids', args: args.slice(1), json }, io);
      return { code };
    }
    case 'remote': {
      // Loopback client only (ADR-017 single writer, ADR-028): the running
      // controller owns the store and runs git; remote commands go through
      // its API and are gated server-side by the local scope (ADR-018).
      const code = await runRemoteCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'remote-access': {
      // Loopback client only (ADR-017 single writer; M7-03, ADR-027): the
      // running controller owns the store, pairing codes and remote
      // sessions; issuance/revocation/status go through its API and are
      // gated server-side by the local scope (ADR-018).
      const code = await runRemoteAccessCommand({
        roots, args, json,
        ...(host !== undefined ? { host } : {}),
        ...(port !== undefined ? { port } : {}),
      }, io);
      return { code };
    }
    case 'onboard': {
      // Loopback client only (ADR-017 single writer, DW-015): the running
      // controller owns the store; onboarding goes through its API and is
      // gated server-side by the human-principal check (ADR-018).
      const code = await runOnboardCommand({ roots, args, json, host, port }, io);
      return { code };
    }
    case 'provider': {
      const sub = args[0] ?? '';
      if (sub !== 'list' && sub !== 'show') return { code: subUsage(io, 'provider', 'list|show [provider]') };
      const provider = sub === 'show' ? args.slice(1).find((a) => !a.startsWith('--')) : undefined;
      const code = await runCatalogueCommand({ roots, json, host, port, subject: 'provider', action: sub, provider }, io);
      return { code };
    }
    case 'model': {
      const sub = args[0] ?? '';
      if (sub !== 'list') return { code: subUsage(io, 'model', 'list [--provider <p>]') };
      const providerIdx = args.indexOf('--provider');
      const provider = providerIdx >= 0 ? args[providerIdx + 1] : undefined;
      const code = await runCatalogueCommand({ roots, json, host, port, subject: 'model', action: 'list', provider }, io);
      return { code };
    }
    case 'catalogue': {
      const sub = args[0] ?? '';
      if (sub !== 'refresh') return { code: subUsage(io, 'catalogue', 'refresh') };
      const code = await runCatalogueRefresh({ roots, json, host, port }, io);
      return { code };
    }
    case 'resource': {
      const sub = args[0] ?? '';
      if (sub === 'list') {
        const code = await runResourceList({ roots, json, host, port }, io);
        return { code };
      }
      if (sub !== 'refresh') return { code: subUsage(io, 'resource', 'list|refresh') };
      const code = await runResourceRefresh({ roots, json, host, port }, io);
      return { code };
    }
    case 'companions': {
      const sub = args[0] ?? '';
      if (sub === 'import') {
        // Manual route (3.5, QA-06): file-in / evidence-out — copy a
        // user-exported design file into the checkout's design/ folder.
        // No controller write; refusals store nothing.
        const file = args.slice(1).find((a) => !a.startsWith('--'));
        const projectIdx = args.indexOf('--project');
        if (projectIdx >= 0 && (args[projectIdx + 1] === undefined || args[projectIdx + 1]!.startsWith('--'))) {
          return { code: subUsage(io, 'companions', 'import <file> [--project <id>] [--task <id>]') };
        }
        const code = await runCompanionsCommand(
          { roots, json, host, port, action: 'import', importFrom: file, checkout: io.cwd },
          io,
        );
        return { code };
      }
      if (sub === 'manual') {
        const code = await runCompanionsCommand({ roots, json, host, port, action: 'manual' }, io);
        return { code };
      }
      if (sub === 'launch') {
        // Explicit action (R-P01h, DW-025; design D3): running this command
        // is the explicit user action. The controller runs the R-P01e gate
        // before any opener; detect/list/import never launch.
        const companion = args.slice(1).find((a) => !a.startsWith('--'));
        const code = await runCompanionsCommand(
          { roots, json, host, port, action: 'launch', companion },
          io,
        );
        return { code };
      }
      if (sub !== 'list' && sub !== 'status' && sub !== 'show') return { code: subUsage(io, 'companions', 'list|status|show <companion-id>|import <file>|manual|launch <companion-id>') };
      const companion = sub === 'show' ? args.slice(1).find((a) => !a.startsWith('--')) : undefined;
      const code = await runCompanionsCommand({ roots, json, host, port, action: sub, companion }, io);
      return { code };
    }
    case 'approve': {
      return { code: await runApprove(io, roots, args, { json, host, port }) };
    }
    case 'pack': {
      return { code: await runPackCommand({ roots, args, json, host, port }, io) };
    }
    case 'profile': {
      return { code: await runProfileCommand({ roots, args, json, host, port }, io) };
    }
    case 'backup': {
      return { code: await runBackupCommand({ roots, args, json }, io) };
    }
    case 'store': {
      return { code: await runStoreCommand({ roots, args, json }, io) };
    }
    case 'architect': {
      // Read-only: no controller connection, no store write.
      return { code: runArchitectCommand({ roots, args, json }, io) };
    }
    case 'events': {
      return { code: await runEventsCommand({ roots, args, json }, io) };
    }
    case 'about': {
      // No controller connection, no admission: `about` reads only the
      // notices file shipped with the package (DW-001). Unknown flags are
      // usage errors; bare `about` without --licences is a usage error.
      const unknown = args.filter((a) => a !== '--licences' && a !== '--json');
      if (unknown.length > 0) {
        return { code: usageError(io, `unknown option "${unknown[0]}" for about`) };
      }
      const code = await runAbout({ licences: args.includes('--licences'), json }, io);
      return { code };
    }
    case 'ui': {
      // M8-04 (DW-003): mint a FRESH one-time token through the
      // authenticated local-only bootstrap route on every call — never
      // reprint the single startup link from ui-url.txt (kept written at
      // startup for scripts, but stale after first use). The version
      // check still runs on connect (living cli spec).
      const clientOrCode = await connect(io, roots, host, port);
      if (typeof clientOrCode === 'number') return { code: clientOrCode };
      const client = clientOrCode as LoopbackClient;
      const res = await client.request<{ url: string }>('POST', '/v1/ui/bootstrap', {});
      if (!res.ok) {
        io.stderr(`devweft ui: ${res.message}\n`);
        return { code: res.exitCode };
      }
      const url = res.value.url;
      io.stdout(json ? `${jsonLine({ url })}\n` : `${url}\n`);
      return { code: EXIT_OK };
    }
    case 'mcp-stdio': {
      // Hidden (M8-04 correction): serves the MCP stdio frontend under a
      // SEA build, where no on-disk mcp/main.ts exists — spawned by agent
      // CLIs as `[execPath, 'mcp-stdio']` from opencode.json. Absent from
      // USAGE/help; takes no arguments besides the stdio env identity.
      // runMcpStdio blocks on stdin and exits the process at EOF.
      runMcpStdio(args);
      return { code: EXIT_OK };
    }
    case 'stop': {
      // A11: stop a running controller from live data only — never opens
      // the store, never dials the controller. Reads livedata.json +
      // controller.lock for the pid, sends SIGTERM, waits up to N seconds.
      const p = parseSub(args, [], ['wait']);
      if ('error' in p) return { code: usageError(io, p.error) };
      const waitSec = p.values.wait === undefined ? 5 : Number(p.values.wait);
      if (!Number.isFinite(waitSec) || waitSec < 0) return { code: usageError(io, '--wait needs a number of seconds') };
      const code = await runStopCommand(io, roots, waitSec);
      return { code };
    }
    default:
      return { code: usageError(io, `unknown command "${command}"`) };
  }
}

/** One stderr line when the cached release check (refreshed by `serve`) shows a newer version. Cache only: never waits on the network. */
function printUpdateNotice(io: CliIo, roots: DataRoots, json: boolean): void {
  if (!io.isTTY || json || process.env['CI']) return;
  try {
    if (loadConfig({ userFile: join(roots.config, 'config.json') }).get('updates.check') === false) return;
    const cached = readCachedUpdate(roots.data, VERSION, process.env as Record<string, string>);
    if (cached?.updateAvailable) io.stderr(`DevWeft ${cached.latest} is available (you have ${cached.current}). Run: devweft upgrade\n`);
  } catch {
    // A notice must never break a command.
  }
}

function parseSub(argv: string[], stringFlags: string[], boolFlags: string[] = []): { values: Record<string, string | boolean>; positionals: string[] } | { error: string } {
  const options: Record<string, { type: 'string' | 'boolean'; short?: string }> = {};
  for (const name of stringFlags) {
    options[name] = { type: 'string' };
  }
  for (const name of boolFlags) {
    options[name] = { type: 'boolean' };
  }
  options.json = { type: 'boolean' };
  options.help = { type: 'boolean' };
  options.h = { type: 'boolean', short: 'h' };
  try {
    const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options });
    return { values: values as Record<string, string | boolean>, positionals };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

async function listTasks(
  io: CliIo,
  roots: DataRoots,
  host: string | undefined,
  port: number | undefined,
  project: string,
  json: boolean,
  pageValues: Record<string, string | boolean> = {},
): Promise<number> {
  const pageArgs = parsePageArgs(pageValues);
  if ('error' in pageArgs) return usageError(io, pageArgs.error);
  const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
  const clientOrCode = await connect(io, roots, host, port);
  const client = asClient(clientOrCode);
  if (!client) return clientOrCode as number;
  const listed = explicit
    ? await client.request<{ rows: TaskView[]; total: number }>(
        'GET',
        `/v1/tasks?project=${encodeURIComponent(project)}${pageQuery(pageArgs)}`,
      )
    // Full list: page through until `total` (bounded) — never a silent
    // first page of 25 (opus review fix 2).
    : await requestAllPages<TaskView>(
        client,
        (offset, limit) => `/v1/tasks?project=${encodeURIComponent(project)}&limit=${limit}&offset=${offset}`,
      );
  if (!listed.ok) {
    io.stderr(`devweft tasks: ${listed.message}\n`);
    return listed.exitCode;
  }
  const tasks = listed.value.rows ?? [];
  if (json) {
    for (const task of tasks) io.stdout(`${jsonLine(task)}\n`);
  } else {
    for (const task of tasks) {
      io.stdout(`${task.id}  ${humanTaskStatus(task.status, task.dependencies ?? [])}  ${task.branch ?? '-'}  attempt ${task.attempt ?? 0}\n`);
    }
    if (tasks.length === 0) io.stdout(explicit ? `(no tasks on this page in project ${project})\n` : `(no tasks in project ${project})\n`);
    io.stdout(`${showingLine(tasks.length, listed.value.total)}\n`);
  }
  return EXIT_OK;
}

export async function runTaskCommand(opts: { roots: DataRoots; args: string[]; json: boolean; host?: string | undefined; port?: number | undefined; client?: { request: LoopbackClient['request'] } | undefined }, io: CliIo): Promise<number> {
  const { roots, args, json, host, port, client } = opts;
  const sub = args[0] ?? '';
  const rest = args.slice(1);
  if (sub === '' || sub === '--help') {
    io.stdout(`Usage: devweft task plan|list|status|diff|review|integrate|undo-integration|resume|checkout|approve-merge|egm-review|cancel|hold|release-hold|hold-draft|mark-ready|pause|retry|request-changes|edit|delete <args>\n  \`task plan\` accepts \`--template <id>\` (bugfix, feature, docs, investigate) to pre-fill scaffold fields; explicit flags win over the scaffold. ` +
      `\`task diff <id> [--pinned]\` prints the task branch diff; \`task review <id> --verdict pass --sha <sha>\` pins the review; \`task undo-integration <id> --reason <text>\` reverts an integration. Lifecycle commands post { command } to POST /v1/tasks/:id/commands: \`integrate\` (merge into ai/integration), \`cancel\`|\`hold\` (--reason), \`release-hold\`, \`hold-draft\`, \`mark-ready\`, \`pause\`, \`retry\`, \`request-changes\` (--note required), \`edit\` (--title/--objective/--acceptance/--depends-on/--role), \`delete\`.\n\nExit codes:\n${EXIT_TABLE}\n`);
    return sub === '' ? EXIT_USAGE : EXIT_OK;
  }

  // ORC-16: the review loop from the terminal — `task diff <id>` prints the
  // task branch diff (the same API the Web UI reads).
  if (sub === 'undo-integration') {
    const p = parseSub(rest, ['reason']);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    const reason = typeof p.values.reason === 'string' ? p.values.reason.trim() : '';
    if (!id || reason === '') return subUsage(io, 'task undo-integration', '<id> --reason <text>');
    const c = client ?? await connect(io, roots, host, port);
    if (typeof c === 'number') return c;
    const res = await c.request<{ task: TaskView; revertSha: string }>('POST', `/v1/tasks/${encodeURIComponent(id)}/undo-integration`, { reason });
    if (!res.ok) { io.stderr(`devweft task undo-integration: ${res.message}\n`); return res.exitCode; }
    io.stdout(json ? `${jsonLine({ ...res.value.task, revertSha: res.value.revertSha })}\n` : `${res.value.task.id}  ${res.value.task.status}  reverted in ${res.value.revertSha}\n`);
    return EXIT_OK;
  }

  if (sub === 'diff') {
    const p = parseSub(rest, [], ['pinned']);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    if (!id) return subUsage(io, 'task diff', '<id> [--pinned] [--json]');
    let resolvedClient: { request: LoopbackClient['request'] };
    if (client !== undefined) {
      resolvedClient = client;
    } else {
      const connected = await connect(io, roots, host, port);
      const realClient = asClient(connected);
      if (!realClient) return connected as number;
      resolvedClient = realClient;
    }
    const res = await resolvedClient.request<{ taskId?: string; diff?: string; source?: string; headSha?: string }>('GET', `/v1/tasks/${encodeURIComponent(id)}/diff${p.values.pinned === true ? '?pinned=1' : ''}`);
    if (!res.ok) {
      io.stderr(`devweft task diff: ${res.message}\n`);
      return res.exitCode;
    }
    if (!json && p.values.pinned === true) io.stdout(res.value.headSha ? `sha ${res.value.headSha}\n` : 'no pinned diff available\n');
    if (json) io.stdout(`${jsonLine(res.value)}\n`);
    else if ((res.value.diff ?? '') === '') io.stdout(`(no diff recorded for ${id})\n`);
    else io.stdout(res.value.diff!.endsWith('\n') ? res.value.diff! : `${res.value.diff!}\n`);
    return EXIT_OK;
  }

  const LIFECYCLE_SUBCOMMANDS = new Set(['cancel', 'hold', 'release-hold', 'hold-draft', 'mark-ready', 'pause', 'retry', 'request-changes', 'edit', 'delete', 'integrate']);
  if (LIFECYCLE_SUBCOMMANDS.has(sub)) {
    const stringFlags: string[] = [];
    if (sub === 'cancel' || sub === 'hold') stringFlags.push('reason');
    if (sub === 'request-changes') stringFlags.push('note');
    if (sub === 'edit') stringFlags.push('title', 'objective', 'acceptance', 'depends-on', 'role');
    const p = parseSub(rest, stringFlags);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    if (!id) return subUsage(io, `task ${sub}`, '<id> [--json]');
    if (sub === 'request-changes') {
      const note = p.values.note;
      if (note === undefined || typeof note !== 'string' || note.trim() === '') {
        return subUsage(io, 'task request-changes', '<id> --note <text>');
      }
    }
    let resolvedClient: { request: LoopbackClient['request'] };
    if (client !== undefined) {
      resolvedClient = client;
    } else {
      const connected = await connect(io, roots, host, port);
      const realClient = asClient(connected);
      if (!realClient) return connected as number;
      resolvedClient = realClient;
    }
    const body: Record<string, unknown> = { command: sub };
    if ((sub === 'cancel' || sub === 'hold') && p.values.reason) body.reason = p.values.reason;
    if (sub === 'request-changes') body.note = p.values.note;
    if (sub === 'edit') {
      if (p.values.title) body.title = p.values.title;
      if (p.values.objective) body.objective = p.values.objective;
      if (p.values.acceptance) body.acceptance = p.values.acceptance;
      if (p.values['depends-on'] !== undefined) body.dependsOn = (p.values['depends-on'] as string).split(',').map((s) => s.trim()).filter(Boolean);
      if (p.values.role) body.role = p.values.role;
    }
    const cmd = await resolvedClient!.request<{ task?: TaskView; taskId?: string; deleted?: boolean; followUp?: TaskView; retryOf?: string; mergeSha?: string }>(
      'POST',
      `/v1/tasks/${encodeURIComponent(id)}/commands`,
      body,
    );
    if (!cmd.ok) {
      io.stderr(`devweft task ${sub}: ${cmd.message}\n`);
      return cmd.exitCode;
    }
    const value = cmd.value;
    if (json) {
      io.stdout(`${jsonLine(value)}\n`);
    } else {
      const task = value.task;
      if (task) {
        io.stdout(`${task.id}  ${task.status}  ${task.branch ?? '-'}  attempt ${task.attempt ?? 0}\n`);
        if (sub === 'retry' && value.retryOf) io.stdout(`  retry of ${value.retryOf}\n`);
        if (sub === 'request-changes' && value.followUp?.id) io.stdout(`  follow-up ${value.followUp.id}\n`);
        if (sub === 'integrate' && value.mergeSha) io.stdout(`  merged into ai/integration at ${value.mergeSha}\n`);
      } else if (value.deleted) {
        io.stdout(`task ${value.taskId ?? id} deleted: true\n`);
      } else {
        io.stdout(`${id}  ok\n`);
      }
    }
    return EXIT_OK;
  }

  if (sub === 'plan') {
    const p = parseSub(rest, ['project', 'id', 'title', 'objective', 'acceptance', 'scope-in', 'scope-out', 'depends-on', 'branch', 'base-ref', 'source-requirement', 'template', 'change', 'spec-item']);
    if ('error' in p) return usageError(io, p.error);
    const project = p.values.project as string | undefined;
    const id = (p.values.id as string | undefined) ?? p.positionals[0];
    if (!project || !id) return subUsage(io, 'task plan', '--project <id> --id <id> [--template <id>] [--objective …] [--acceptance …]');
    const clientOrCode = await connect(io, roots, opts.host, opts.port);
    const client = asClient(clientOrCode);
    if (!client) return clientOrCode as number;
    // M11-04: `--template <id>` pre-fills scaffold fields from the
    // catalogue, bundled or the owner's (GET /v1/task-templates/:id); explicit flags
    // win over the scaffold. An unknown id is refused here, before
    // any create is sent. `--id` stays required (no silent ids).
    let scaffold: { title?: string; objective?: string; acceptanceCriteria?: string; scopeIn?: string; scopeOut?: string } | undefined;
    const templateId = p.values.template as string | undefined;
    if (templateId) {
      const fetched = await client.request<{ template: { title: string; objective: string; acceptanceCriteria: string; scopeIn?: string; scopeOut?: string } }>('GET', `/v1/task-templates/${encodeURIComponent(templateId)}`);
      if (!fetched.ok) {
        // A not-found envelope for this id is a usage error (scenario:
        // Unknown template id is refused); other failures keep their
        // mapped exit code (3 not-admitted, 4 unreachable, 1 failure).
        io.stderr(`devweft task plan: ${fetched.message}\n`);
        return /unknown task template/.test(fetched.message) ? EXIT_USAGE : fetched.exitCode;
      }
      scaffold = fetched.value.template;
    }
    const body: Record<string, unknown> = { projectId: project, id };
    if (p.values.title) body.title = p.values.title;
    else if (scaffold?.title) body.title = scaffold.title;
    if (p.values.objective) body.objective = p.values.objective;
    else if (scaffold?.objective) body.objective = scaffold.objective;
    if (p.values.acceptance) body.acceptanceCriteria = p.values.acceptance;
    else if (scaffold?.acceptanceCriteria) body.acceptanceCriteria = scaffold.acceptanceCriteria;
    if (p.values['scope-in']) body.scopeIn = p.values['scope-in'];
    else if (scaffold?.scopeIn) body.scopeIn = scaffold.scopeIn;
    if (p.values['scope-out']) body.scopeOut = p.values['scope-out'];
    else if (scaffold?.scopeOut) body.scopeOut = scaffold.scopeOut;
    if (p.values.branch) body.branch = p.values.branch;
    if (p.values['base-ref']) body.baseRef = p.values['base-ref'];
    if (p.values['source-requirement']) body.sourceRequirement = p.values['source-requirement'];
    if (p.values['depends-on']) body.dependencies = (p.values['depends-on'] as string).split(',').map((s) => s.trim()).filter(Boolean);
    // OpenSpec link (R-U03b; UF-14): `--change` names the change the
    // task belongs to (created as a stub when absent); `--spec-item`
    // optionally names the tasks.md line id. The API boundary refuses a
    // manual create without a changeName — standalone rows come only
    // from the legacy migration — so the CLI requires `--change` here
    // too, surfacing a usage error rather than a server 400.
    const changeName = p.values.change as string | undefined;
    if (!changeName || changeName.trim() === '') {
      return subUsage(io, 'task plan', '--project <id> --id <id> --change <name> [--spec-item <id>] (a change name is required: every new task names its OpenSpec change)');
    }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(changeName.trim())) {
      return subUsage(io, 'task plan', '--change <name> must match ^[a-z0-9][a-z0-9-]*$ (no separators, no "..")');
    }
    body.changeName = changeName.trim();
    if (p.values['spec-item']) body.specItemId = p.values['spec-item'];
    // Planning-start hint (R-U03b; DW-015): more than the configured
    // untracked-files threshold in git ⇒ show the informational
    // explanation. Informational only — planning proceeds either way.
    await warnUntrackedIfOverThreshold(io, roots);
    const created = await client.request<{ task: TaskView }>('POST', '/v1/tasks', body);
    if (!created.ok) {
      io.stderr(`devweft task plan: ${created.message}\n`);
      return created.exitCode;
    }
    const task = created.value.task;
    if (opts.json) io.stdout(`${jsonLine(task)}\n`);
    else io.stdout(`${task.id}  ${humanTaskStatus(task.status, task.dependencies ?? [])}  ${task.branch ?? '-'}  attempt ${task.attempt ?? 0}\n`);
    return EXIT_OK;
  }

  if (sub === 'list') {
    const p = parseSub(rest, ['project', 'limit', 'offset']);
    if ('error' in p) return usageError(io, p.error);
    const project = (p.values.project as string | undefined) ?? p.positionals[0];
    if (!project) return subUsage(io, 'task list', '--project <id> [--limit <1-100>] [--offset <n>] [--json]');
    return listTasks(io, roots, opts.host, opts.port, project, opts.json, p.values);
  }

  if (sub === 'status') {
    const p = parseSub(rest, []);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    if (!id) return subUsage(io, 'task status', '<id> [--json]');
    const clientOrCode = await connect(io, roots, opts.host, opts.port);
    const client = asClient(clientOrCode);
    if (!client) return clientOrCode as number;
    const got = await client.request<TaskView & { leaseToken?: number | null; expiry?: number | null }>('GET', `/v1/tasks/${encodeURIComponent(id)}`);
    if (!got.ok) {
      io.stderr(`devweft task status: ${got.message}\n`);
      return got.exitCode;
    }
    const task = got.value;
    if (opts.json) {
      io.stdout(`${jsonLine(task)}\n`);
    } else {
      io.stdout(`${task.id}  ${task.status}  attempt ${task.attempt ?? 0}\n`);
      if (task.leaseToken !== undefined && task.leaseToken !== null) {
        io.stdout(`  lease token: ${task.leaseToken} (expiry ${task.expiry ?? '?'})\n`);
      }
      const egm = (task as TaskView & { egmReview?: EgmReviewSummary }).egmReview;
      if (egm) {
        io.stdout(`  egm-review: ${egm.outcome} — blockers ${egm.blockers ?? 'unknown'}, majors ${egm.majors ?? 'unknown'}, nits ${egm.nits ?? 'unknown'}${egm.reviewDir ? ` — ${egm.reviewDir}` : ''}${egm.reason ? ` — ${egm.reason}` : ''}\n`);
      }
    }
    return EXIT_OK;
  }

  if (sub === 'review' || sub === 'resume' || sub === 'checkout') {
    const p = parseSub(rest, ['verdict', 'reviewer', 'notes', 'sha']);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    if (!id) return subUsage(io, `task ${sub}`, '<id>');
    const clientOrCode = opts.client ?? await connect(io, roots, opts.host, opts.port);
    const client = opts.client ?? asClient(clientOrCode as never);
    if (!client) return clientOrCode as number;
    const existing = await client.request<TaskView>('GET', `/v1/tasks/${encodeURIComponent(id)}`);
    if (!existing.ok) {
      io.stderr(`devweft task ${sub}: ${existing.message}\n`);
      return existing.exitCode;
    }
    if (sub === 'checkout') {
      // The task-get route does not carry the branch, so ask the server's
      // checkout command for the full record (branch + deterministic path).
      const info = await client.request<{ taskId: string; projectId: string; branch: string | null; checkoutPath: string }>(
        'POST',
        `/v1/tasks/${encodeURIComponent(id)}/commands`,
        { command: 'checkout' },
      );
      if (!info.ok) {
        io.stderr(`devweft task checkout: ${info.message}\n`);
        return info.exitCode;
      }
      const data = info.value;
      const out = { taskId: data.taskId, projectId: data.projectId, branch: data.branch ?? null, checkoutPath: data.checkoutPath, status: existing.value.status };
      if (opts.json) io.stdout(`${jsonLine(out)}\n`);
      else io.stdout(`${id}  ${out.branch ?? '-'}  ${out.checkoutPath}\n`);
      return EXIT_OK;
    }
    const body: Record<string, unknown> = { command: sub };
    if (sub === 'review') {
      // An approval is an explicit decision, never a default (live M01).
      const verdict = p.values.verdict;
      if (verdict !== 'pass' && verdict !== 'fail') return usageError(io, 'task review needs --verdict pass|fail');
      body.verdict = verdict;
      if (p.values.reviewer) body.reviewer = p.values.reviewer;
      if (p.values.notes) body.notes = p.values.notes;
      if (p.values.sha) body.headSha = p.values.sha;
    }
    const cmd = await client.request<{ task: TaskView; autoIntegration?: { status: string; mergeSha?: string; message?: string } }>('POST', `/v1/tasks/${encodeURIComponent(id)}/commands`, body);
    if (!cmd.ok) {
      io.stderr(`devweft task ${sub}: ${cmd.message}\n`);
      return cmd.exitCode;
    }
    const { task, autoIntegration } = cmd.value;
    if (opts.json) io.stdout(`${jsonLine(autoIntegration ? { ...task, autoIntegration } : task)}\n`);
    else {
      io.stdout(`${task.id}  ${task.status}  ${task.branch ?? '-'}  attempt ${task.attempt ?? 0}\n`);
      if (autoIntegration?.status === 'integrated') io.stdout(`Integrated automatically into ai/integration (${sanitize((autoIntegration.mergeSha ?? '').slice(0, 8))})\n`);
      else if (autoIntegration) io.stdout(`Review passed, but integration did not happen: ${sanitize(autoIntegration.message ?? 'unknown reason')}\nRetry with: devweft task integrate ${task.id}\n`);
    }
    return EXIT_OK;
  }

  if (sub === 'approve-merge') {
    const p = parseSub(rest, [], ['yes']);
    if ('error' in p) return usageError(io, p.error);
    // `--yes` is accepted for shell compatibility but implies nothing: it is
    // not human proof (no trustworthy human authentication exists in M1).
    const id = p.positionals[0];
    if (!id) return subUsage(io, 'task approve-merge', '<id>');
    const clientOrCode = await connect(io, roots, opts.host, opts.port);
    const client = asClient(clientOrCode);
    if (!client) return clientOrCode as number;
    const existing = await client.request<TaskView>('GET', `/v1/tasks/${encodeURIComponent(id)}`);
    if (!existing.ok) {
      io.stderr(`devweft task approve-merge: ${existing.message}\n`);
      return existing.exitCode;
    }
    io.stdout(`Approve merge of ${existing.value.branch ?? id} (${id}, status ${existing.value.status}) into a protected branch?\n`);
    // The server records approval only after the owner merged with git
    // (ADR-028, ORC-16); a refusal maps to exit 3 with no state change.
    const res = await client.request<{ task: TaskView }>('POST', `/v1/tasks/${encodeURIComponent(id)}/approve-merge`, {});
    if (!res.ok) {
      io.stderr(`devweft task approve-merge: ${res.message}\n`);
      return res.exitCode;
    }
    if (opts.json) io.stdout(`${jsonLine(res.value.task)}\n`);
    else io.stdout(`${res.value.task.id}  ${res.value.task.status}\n`);
    return EXIT_OK;
  }

  if (sub === 'egm-review') {
    // M10-02 (ADR-042): post the human-gated `egm-review` command
    // through the loopback client only (never the store), then poll
    // the task detail for the finished summary — reviews take minutes
    // and the loopback request ceiling is 10 s, so the command answers
    // `started` and the outcome lands in the events the poll reads.
    const p = parseSub(rest, ['project']);
    if ('error' in p) return usageError(io, p.error);
    const id = p.positionals[0];
    if (!id) return subUsage(io, 'task egm-review', '<id> [--project <id>]');
    void p.values.project;
    const clientOrCode = await connect(io, roots, opts.host, opts.port);
    const client = asClient(clientOrCode);
    if (!client) return clientOrCode as number;
    const res = await client.request<{ task: TaskView; egmReview?: EgmReviewSummary }>(
      'POST',
      `/v1/tasks/${encodeURIComponent(id)}/commands`,
      { command: 'egm-review' },
    );
    if (!res.ok) {
      io.stderr(`devweft task egm-review: ${res.message}\n`);
      return res.exitCode;
    }
    const ack = res.value.egmReview;
    if (ack?.outcome === 'unavailable') {
      if (opts.json) io.stdout(`${jsonLine(ack)}\n`);
      else io.stdout(`egm-review ${id}: unavailable — ${ack.reason ?? 'reviewer is not Claude Code'}\n`);
      return EXIT_OK;
    }
    // Poll task detail for the finished summary (bounded; a review
    // that outlives the poll is reported as still running with its
    // started state — the finished event remains the record).
    const deadline = Date.now() + 30 * 60 * 1000;
    let summary: EgmReviewSummary | undefined;
    while (Date.now() < deadline) {
      const got = await client.request<TaskView & { egmReview?: EgmReviewSummary }>('GET', `/v1/tasks/${encodeURIComponent(id)}`);
      if (!got.ok) {
        io.stderr(`devweft task egm-review: ${got.message}\n`);
        return got.exitCode;
      }
      if (got.value.egmReview) { summary = got.value.egmReview; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (opts.json) {
      io.stdout(`${jsonLine(summary ?? ack ?? { outcome: 'started' })}\n`);
    } else if (summary) {
      io.stdout(`egm-review ${id}: ${summary.outcome} — blockers ${summary.blockers ?? 'unknown'}, majors ${summary.majors ?? 'unknown'}, nits ${summary.nits ?? 'unknown'}${summary.reviewDir ? ` — ${summary.reviewDir}` : ''}${summary.reason ? ` — ${summary.reason}` : ''}\n`);
    } else {
      io.stdout(`egm-review ${id}: started — review running; check devweft task status ${id} for the outcome\n`);
    }
    return EXIT_OK;
  }

  return usageError(io, `unknown task subcommand "${sub}"`);
}

/**
 * Planning-start untracked-files hint (R-U03b; DW-015; ADR-036): count
 * untracked files in the current working-directory project tree via the
 * shared specsync counter (git argv only, capped at threshold + 1) and,
 * when over the configured threshold (default 20), print the settled
 * informational explanation. Informational only — planning proceeds
 * regardless; a non-git cwd or a failed count stays silent (the hint
 * must never block a create).
 */
async function warnUntrackedIfOverThreshold(io: CliIo, roots: DataRoots): Promise<void> {
  try {
    const { countUntrackedFiles, UNTRACKED_PROMPT } = await import('../specsync/index.ts');
    const threshold = await resolveUntrackedThreshold(io, roots);
    const count = countUntrackedFiles(io.cwd, threshold);
    if (count !== null && count > threshold) {
      io.stderr(`note: ${count} untracked files in ${io.cwd} (threshold ${threshold}) — ${UNTRACKED_PROMPT}\n`);
    }
  } catch {
    // The hint is best-effort: never let it fail the planning start.
  }
}

/**
 * Resolve the untracked-files threshold (project config value, default
 * 20) from the cwd project file. Falls back to 20 on any read failure —
 * the controller resolves authoritatively; this is only the hint.
 * Mirrors `cli/config.ts` file discovery (nearest `.devweft/config.json`
 * ancestor, else cwd) so `--project` and this hint read the same file.
 */
async function resolveUntrackedThreshold(io: CliIo, roots: DataRoots): Promise<number> {
  try {
    const { loadConfig } = await import('../config/index.ts');
    const { existsSync } = await import('node:fs');
    const { dirname, join, resolve } = await import('node:path');
    const projectFileOf = (cwd: string): string => {
      let dir = resolve(cwd);
      for (;;) {
        const candidate = join(dir, '.devweft', 'config.json');
        if (existsSync(candidate)) return candidate;
        const parent = dirname(dir);
        if (parent === dir) return join(resolve(cwd), '.devweft', 'config.json');
        dir = parent;
      }
    };
    const cfg = loadConfig({ userFile: join(roots.config, 'config.json'), projectFile: projectFileOf(io.cwd) });
    const v = cfg.get('untrackedFilesThreshold');
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0) return v;
  } catch {
    // fall through to the default
  }
  return 20;
}

/**
 * `devweft spec sync|link` (R-U03b; DW-003/DW-004; ADR-036): explicit
 * OpenSpec checkbox sync and the one-time legacy link migration.
 * Loopback client only (ADR-017): the running controller owns the
 * store and the shared specsync module (UF-14); the CLI prints the
 * per-change counts (and any conflicts/refusals) verbatim — it never
 * recomputes a checkbox locally.
 */
async function runSpecCommand(io: CliIo, roots: DataRoots, args: string[], opts: { json: boolean; host?: string | undefined; port?: number | undefined }): Promise<number> {
  const sub = args[0] ?? '';
  const rest = args.slice(1);
  if (sub === '' || sub === '--help' || sub === '-h') {
    io.stdout(`Usage: devweft spec sync|link [--project <id>] [--change <name>]\n  Reconcile OpenSpec checkboxes from the store (sync), or one-time migrate standalone tasks onto a change / the generated legacy-tasks change (link).\n\nExit codes:\n${EXIT_TABLE}\n`);
    return sub === '' ? EXIT_USAGE : EXIT_OK;
  }
  if (sub !== 'sync' && sub !== 'link') {
    return usageError(io, `unknown spec subcommand "${sub}"`);
  }

  const p = parseSub(rest, ['project', 'change']);
  if ('error' in p) return usageError(io, p.error);
  const project = (p.values.project as string | undefined) ?? p.positionals[0];
  const changeName = p.values.change as string | undefined;
  if (!project) return subUsage(io, `spec ${sub}`, '--project <id> [--change <name>] [--json]');
  if (sub === 'sync' && changeName !== undefined && changeName.trim() !== '' && !/^[a-z0-9][a-z0-9-]*$/.test(changeName.trim())) {
    return subUsage(io, 'spec sync', '--change <name> must match ^[a-z0-9][a-z0-9-]*$');
  }
  if (sub === 'link' && changeName !== undefined && changeName.trim() !== '' && !/^[a-z0-9][a-z0-9-]*$/.test(changeName.trim())) {
    return subUsage(io, 'spec link', '--change <name> must match ^[a-z0-9][a-z0-9-]*$');
  }

  const clientOrCode = await connect(io, roots, opts.host, opts.port);
  const client = asClient(clientOrCode);
  if (!client) return clientOrCode as number;

  if (sub === 'sync') {
    const body: Record<string, unknown> = { projectId: project };
    if (changeName !== undefined && changeName.trim() !== '') body.changeName = changeName.trim();
    const res = await client.request<{ sync: { status: string; message?: string; changes: Array<{ name: string; archived: boolean; ticked: number; total: number }>; conflicts: Array<{ taskId: string; changeName: string; specItemId: string; reason: string }>; orphaned: string[] } }>('POST', '/v1/spec/sync', body);
    if (!res.ok) {
      io.stderr(`devweft spec sync: ${res.message}\n`);
      return res.exitCode;
    }
    const out = res.value.sync;
    if (opts.json) io.stdout(`${jsonLine(out)}\n`);
    else {
      io.stdout(`spec sync ${project}: ${out.status}${out.message ? ` — ${out.message}` : ''}\n`);
      for (const c of out.changes) {
        io.stdout(`  ${c.name}${c.archived ? ' (archived)' : ''}: ${c.ticked}/${c.total} ticked\n`);
      }
      for (const conflict of out.conflicts) {
        io.stderr(`  conflict: task ${conflict.taskId} (${conflict.changeName}#${conflict.specItemId}) — ${conflict.reason}\n`);
      }
      if (out.orphaned.length > 0) io.stderr(`  orphaned lines (left in place): ${out.orphaned.join(', ')}\n`);
    }
    return out.status === 'refused' ? 1 : EXIT_OK;
  }

  // link: one-time migration. No `--change` ⇒ the generated
  // `legacy-tasks` change (server resolves; empty string routes there).
  const linkBody: Record<string, unknown> = { projectId: project };
  if (changeName !== undefined && changeName.trim() !== '') linkBody.changeName = changeName.trim();
  const res = await client.request<{ linked: string[]; legacy: string[] }>('POST', '/v1/spec/link', linkBody);
  if (!res.ok) {
    io.stderr(`devweft spec link: ${res.message}\n`);
    return res.exitCode;
  }
  const { linked, legacy } = res.value;
  if (opts.json) io.stdout(`${jsonLine({ linked, legacy })}\n`);
  else {
    io.stdout(`spec link ${project}: ${linked.length} linked${legacy.length > 0 ? `, ${legacy.length} still standalone (${legacy.join(', ')})` : ''}\n`);
    if (legacy.length === 0 && linked.length === 0) io.stdout(`  (no standalone tasks in ${project})\n`);
  }
  return EXIT_OK;
}

async function runApprove(io: CliIo, roots: DataRoots, args: string[], opts: { json: boolean; host?: string | undefined; port?: number | undefined }): Promise<number> {
  const p = parseSub(args, [], ['yes']);
  if ('error' in p) return usageError(io, p.error);
  // `--yes` is accepted for shell compatibility but implies nothing: it is
  // not human proof (no trustworthy human authentication exists in M1).
  const gateId = p.positionals[0];
  if (!gateId) return subUsage(io, 'approve', '<gate-id>');
  const clientOrCode = await connect(io, roots, opts.host, opts.port);
  const client = asClient(clientOrCode);
  if (!client) return clientOrCode as number;
  const existing = await client.request<TaskView>('GET', `/v1/tasks/${encodeURIComponent(gateId)}`);
  if (!existing.ok) {
    io.stderr(`devweft approve: ${existing.message}\n`);
    return existing.exitCode;
  }
  const item = existing.value;
  io.stdout(`Approve ${gateId}: branch ${item.branch ?? '(none)'}, status ${item.status}, actor cli\n`);
  io.stdout(`Diff summary: ${item.branch ?? gateId} @ ${item.status} (attempt ${item.attempt ?? 0})\n`);
  // The server refuses every protected-merge approval in M1 (501) and the
  // client maps it to exit 3 with no state change (ADR-028). No confirmation
  // prompt or `--yes` path implies human proof anymore.
  const res = await client.request<{ task: TaskView }>('POST', `/v1/tasks/${encodeURIComponent(gateId)}/approve-merge`, {});
  if (!res.ok) {
    io.stderr(`devweft approve: ${res.message}\n`);
    return res.exitCode;
  }
  if (opts.json) io.stdout(`${jsonLine(res.value.task)}\n`);
  else io.stdout(`approved: ${res.value.task.id} -> ${res.value.task.status}\n`);
  return EXIT_OK;
}

async function runConfigDispatch(io: CliIo, roots: DataRoots, args: string[], json: boolean): Promise<number> {
  const action = args[0] ?? '';
  const rest = args.slice(1);
  if (!['get', 'set', 'unset', 'explain', 'preset'].includes(action)) {
    return subUsage(io, 'config', 'get|set|unset|explain <key> [value] [--project] | preset <student|standard> [--project]');
  }
  const project = rest.includes('--project');
  const all = rest.includes('--all');
  const filtered = rest.filter((a) => a !== '--project' && a !== '--all');
  const positionals = filtered.filter((a) => !a.startsWith('--'));
  const key = positionals[0];
  const value = action === 'set' ? positionals[1] : undefined;
  const presetName = action === 'preset' ? positionals[0] : undefined;
  if (action === 'preset' && presetName !== 'student' && presetName !== 'standard') {
    return subUsage(io, 'config preset', '<student|standard> [--project]');
  }
  if ((action === 'get' || action === 'set' || action === 'unset') && !all && !key) {
    return subUsage(io, `config ${action}`, '<key>' + (action === 'set' ? ' <value>' : ''));
  }
  const code = await runConfigCommand({
    roots,
    action: action as 'get' | 'set' | 'unset' | 'explain' | 'preset',
    key,
    value,
    preset: presetName as 'student' | 'standard' | undefined,
    project,
    all,
    json,
    cwd: io.cwd,
  }, io);
  return code;
}

export { sanitize };

// Fn-key filter and chat streaming for the workspace TUI (tests import them here).
export { installFnKeyFilter, streamChatFor } from './tui-workspace.ts';
