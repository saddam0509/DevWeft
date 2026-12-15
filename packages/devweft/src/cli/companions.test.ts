import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { listDesignCompanions, companionInstallGuidance } from '../companions/index.ts';
import type { CompanionDetection, CompanionLaunchResult, CompanionView, InstallGuidance } from '../companions/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { runCompanionsCommand } from './companions.ts';
import type { CliIo } from './index.ts';

// R-P01d (DW-025; ADR-017, ADR-028): the `devweft companions` CLI surface.
// The CLI never opens the store and never probes: reads go through the
// loopback routes on the running controller (`devweft serve`), and the
// probe verdicts/guidance are rendered as data — never executed.

function ioFor(home: string): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  const io: CliIo = {
    stdout: (t) => { out.push(t); },
    stderr: (t) => { err.push(t); },
    prompt: async () => '',
    cwd: home,
    env: { DEVWEFT_HOME: home },
  };
  return { io, out, err };
}

interface StubReply {
  rows?: CompanionView[];
  detections?: Record<string, CompanionDetection>;
  guidances?: Record<string, InstallGuidance>;
  launches?: Record<string, CompanionLaunchResult>;
  notFound?: string[];
}

function stubClient(reply: StubReply): LoopbackClient {
  const client = Object.create(LoopbackClient.prototype) as LoopbackClient;
  const request = async <T>(method: string, path: string, _body?: unknown): Promise<ClientOutcome<T>> => {
    const url = new URL(path, 'http://loopback.invalid');
    if (method === 'POST') {
      const launch = url.pathname.match(/^\/v1\/design-companions\/([^/]+)\/launch$/);
      if (launch) {
        const id = decodeURIComponent(launch[1] as string);
        const found = reply.launches?.[id];
        if (found === undefined || (reply.notFound ?? []).includes(id)) {
          return { ok: false, exitCode: 1, message: `unknown design companion: ${id}` };
        }
        return { ok: true, value: found as unknown as T };
      }
      return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
    }
    if (method !== 'GET') return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
    if (url.pathname === '/v1/design-companions') {
      const all = reply.rows ?? [];
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      return { ok: true, value: { rows: all.slice(offset, offset + limit), total: all.length } as unknown as T };
    }
    const detect = url.pathname.match(/^\/v1\/design-companions\/([^/]+)\/detect$/);
    if (detect) {
      const id = decodeURIComponent(detect[1] as string);
      const found = reply.detections?.[id];
      if (found === undefined || (reply.notFound ?? []).includes(id)) {
        return { ok: false, exitCode: 1, message: `unknown design companion: ${id}` };
      }
      return { ok: true, value: found as unknown as T };
    }
    const guidance = url.pathname.match(/^\/v1\/design-companions\/([^/]+)\/guidance$/);
    if (guidance) {
      const id = decodeURIComponent(guidance[1] as string);
      const found = reply.guidances?.[id];
      if (found === undefined || (reply.notFound ?? []).includes(id)) {
        return { ok: false, exitCode: 1, message: `unknown design companion: ${id}` };
      }
      return { ok: true, value: found as unknown as T };
    }
    return { ok: false, exitCode: 1, message: `unexpected ${method} ${path}` };
  };
  (client as unknown as { request: typeof request }).request = request;
  return client;
}

function detectionFor(id: string, verdict: CompanionDetection['verdict']): CompanionDetection {
  return {
    companionId: id,
    verdict,
    evidence: [{ kind: 'loopback-url', target: 'http://127.0.0.1:47457', detail: verdict === 'found' ? 'found: HTTP 200 answered on loopback' : 'not-found: connection refused on loopback' }],
  };
}

function okReply(): StubReply {
  const rows = listDesignCompanions();
  const detections: Record<string, CompanionDetection> = {};
  const guidances: Record<string, InstallGuidance> = {};
  for (const row of rows) {
    detections[row.id] = detectionFor(row.id, row.id === 'opendesign' ? 'unknown' : 'not-found');
    guidances[row.id] = companionInstallGuidance(row.id);
  }
  return { rows, detections, guidances };
}

function rootsFor(home: string): DataRoots {
  return Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
}

test('companions list renders catalogue order, default and labels through the controller (scenario: Ordering and labels)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'list', connect: async () => ({ ok: true as const, value: stubClient(okReply()) }) },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /OpenDesign/);
    assert.match(text, /default/);
    assert.match(text, /proprietary · may be paid/);
    // Catalogue order is served order: OpenDesign before Pencil.dev.
    assert.ok(text.indexOf('OpenDesign') < text.indexOf('Pencil.dev'));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions status probes every companion and renders verdicts verbatim (scenario: Missing companion; probe failure is unknown)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'status', connect: async () => ({ ok: true as const, value: stubClient(okReply()) }) },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /OpenDesign/);
    assert.match(text, /unknown/, 'a timed-out probe renders unknown, never not-found');
    assert.match(text, /not-found/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions show <id> prints the owner-run guidance unchanged with its licence', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'show', companion: 'opendesign', connect: async () => ({ ok: true as const, value: stubClient(okReply()) }) },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    const guidance = companionInstallGuidance('opendesign');
    assert.match(text, /Apache-2\.0/);
    for (const step of guidance.steps) assert.ok(text.includes(step), `step verbatim: ${step.slice(0, 40)}`);
    for (const warning of guidance.warnings) assert.ok(text.includes(warning), `warning verbatim: ${warning.slice(0, 40)}`);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions show for an unknown id fails closed (no invented guidance)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'show', companion: 'no-such-companion', connect: async () => ({ ok: true as const, value: stubClient({ ...okReply(), notFound: ['no-such-companion'] }) }) },
      io,
    );
    assert.equal(code, 1);
    assert.match(err.join(''), /unknown design companion/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions with no controller reports controller unreachable (ADR-017 single writer)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const code = await runCompanionsCommand(
      {
        roots, json: false, action: 'list',
        connect: async () => ({ ok: false as const, exitCode: 4, message: 'controller unreachable: no live controller (start one with: devweft serve)' }),
      },
      io,
    );
    assert.equal(code, 4);
    assert.match(err.join(''), /controller unreachable/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

test('companions import <file> copies the export into the checkout design/ as evidence (QA-06)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const src = join(home, 'screen.png');
    writeFileSync(src, PNG_BYTES);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'import', importFrom: src, checkout: home },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /design\/screen\.png/);
    assert.match(text, /Mermaid/);
    assert.deepEqual(readFileSync(join(home, 'design', 'screen.png')), PNG_BYTES);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions import of an executable is refused before anything is stored (QA-06)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const src = join(home, 'tool.exe');
    writeFileSync(src, Buffer.from('MZ'));
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'import', importFrom: src, checkout: home },
      io,
    );
    assert.equal(code, 1);
    assert.match(err.join(''), /executable imports are refused/);
    assert.equal(existsSync(join(home, 'design', 'tool.exe')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions import of a missing file is refused as not-found', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'import', importFrom: join(home, 'missing.png'), checkout: home },
      io,
    );
    assert.equal(code, 1);
    assert.match(err.join(''), /not found/i);
    assert.equal(existsSync(join(home, 'design')), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions manual offers import formats and Mermaid with no companion installed (QA-06)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'manual', connect: async () => ({ ok: true as const, value: stubClient(okReply()) }) },
      io,
    );
    // okReply detects OpenDesign as unknown and the rest not-found: the
    // manual route offer must read "no companion found" and still offer
    // import + Mermaid, with no installer started.
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /no companion found/);
    assert.match(text, /\.excalidraw/);
    assert.match(text, /Mermaid/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions --json emits one JSON object per row through the controller', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const code = await runCompanionsCommand(
      { roots, json: true, action: 'list', connect: async () => ({ ok: true as const, value: stubClient(okReply()) }) },
      io,
    );
    assert.equal(code, 0);
    const lines = out.join('').split('\n').filter((l) => l.trim() !== '');
    assert.equal(lines.length, 5);
    const first = JSON.parse(lines[0] as string) as { id: string; isDefault: boolean };
    assert.equal(first.id, 'opendesign');
    assert.equal(first.isDefault, true);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// R-P01h (DW-025; design D3): explicit-action launch. Running `launch` is
// the action; the controller runs the R-P01e gate before any opener.

test('companions launch <id> reports the opened catalogue target on explicit action', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out } = ioFor(home);
    const reply: StubReply = {
      ...okReply(),
      launches: {
        opendesign: {
          launched: true,
          companionId: 'opendesign',
          target: { kind: 'loopback-url', target: 'http://127.0.0.1:47457' },
        },
      },
    };
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'launch', companion: 'opendesign', connect: async () => ({ ok: true as const, value: stubClient(reply) }) },
      io,
    );
    assert.equal(code, 0);
    const text = out.join('');
    assert.match(text, /launched opendesign/);
    assert.match(text, /loopback-url/);
    assert.match(text, /127\.0\.0\.1:47457/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions launch of a gate-refused companion renders the refusal and alternatives, exit 1', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, out, err } = ioFor(home);
    const reply: StubReply = {
      ...okReply(),
      launches: {
        opendesign: {
          launched: false,
          companionId: 'opendesign',
          reason: 'route-unknown',
          detail: 'the model route is unknown or unverifiable, so dispatch is refused before any request is sent',
          alternatives: ['Use Mermaid, the built-in free diagram route'],
        },
      },
    };
    const code = await runCompanionsCommand(
      { roots, json: false, action: 'launch', companion: 'opendesign', connect: async () => ({ ok: true as const, value: stubClient(reply) }) },
      io,
    );
    assert.equal(code, 1);
    const text = `${out.join('')}\n${err.join('')}`;
    assert.match(text, /unknown or unverifiable/);
    assert.match(text, /Mermaid/);
    assert.doesNotMatch(out.join(''), /^launched/m);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('companions launch without an id is a usage error and never connects', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-cli-companions-'));
  try {
    const roots = rootsFor(home);
    const { io, err } = ioFor(home);
    let connected = false;
    const code = await runCompanionsCommand(
      {
        roots, json: false, action: 'launch',
        connect: async () => { connected = true; return { ok: true as const, value: stubClient(okReply()) }; },
      },
      io,
    );
    assert.equal(code, 2);
    assert.match(err.join(''), /Usage: devweft companions launch/);
    assert.equal(connected, false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
