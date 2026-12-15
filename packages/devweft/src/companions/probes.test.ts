import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCompanionProbePort,
  detectCompanion,
  expandHome,
} from './index.ts';
import type {
  CompanionDetection,
  CompanionProbeSeams,
  ProbeEntry,
} from './index.ts';

// R-P01c task 2.2 (DW-025; ADR-023, ADR-028): read-only probes per platform
// (loopback URL, install path, PATH) returning found / not found / unknown
// with evidence, tests with stubbed probes including timeout → unknown.
// Probes never download, install or launch anything.

const HOME = '/home/tester';
const OPEN_DESIGN: ProbeEntry = {
  id: 'opendesign',
  name: 'OpenDesign',
  licence: 'Apache-2.0',
  costClass: 'free-local',
  probe: {
    loopbackUrls: ['http://127.0.0.1:47457'],
    pathBinaries: ['od'],
    installPaths: { linux: ['~/.local/share/open-design'] },
  },
};

function seams(over: Partial<CompanionProbeSeams> = {}): CompanionProbeSeams {
  return {
    httpGet: async () => ({ status: 200 }),
    pathExists: () => false,
    resolveBinary: async () => null,
    installGuidance: (id) => ({
      companionId: id,
      title: 't',
      steps: [],
      licenceLine: 'l',
      sourceUrl: 's',
      warnings: [],
    }),
    homeDir: HOME,
    platform: 'linux',
    ...over,
  };
}

test('loopback URL answering proves the companion is running (found, with evidence)', async () => {
  const result: CompanionDetection = await detectCompanion(OPEN_DESIGN, seams());
  assert.equal(result.companionId, 'opendesign');
  assert.equal(result.verdict, 'found');
  assert.ok(result.evidence.some((e) => e.kind === 'loopback-url' && e.target === 'http://127.0.0.1:47457' && /found/.test(e.detail)));
});

test('probe timeout is unknown, never absent (scenario: Probe failure is unknown, not absent)', async () => {
  const result = await detectCompanion(OPEN_DESIGN, seams({ httpGet: async () => null }));
  assert.equal(result.verdict, 'unknown');
  assert.ok(result.evidence.some((e) => e.kind === 'loopback-url' && /unknown/.test(e.detail)));
});

test('a rejecting probe is unknown, never absent', async () => {
  const result = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => {
        throw new Error('socket hang up');
      },
    }),
  );
  assert.equal(result.verdict, 'unknown');
});

test('conclusive absences read not-found (refused loopback, no install path, no PATH binary)', async () => {
  const result = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => ({ status: 0 }),
      pathExists: () => false,
      resolveBinary: async () => null,
    }),
  );
  // A status-0 response is not a found companion; with every other probe
  // conclusive the verdict is not-found, not unknown.
  assert.equal(result.verdict, 'not-found');
  assert.equal(result.evidence.length, 3);
});

test('install path existing proves a local install (found, home expanded)', async () => {
  const result = await detectCompanion(OPEN_DESIGN, seams({ pathExists: (p) => p === '/home/tester/.local/share/open-design' }));
  assert.equal(result.verdict, 'found');
  assert.ok(result.evidence.some((e) => e.kind === 'install-path' && e.target === '/home/tester/.local/share/open-design' && /found/.test(e.detail)));
});

test('unreadable install path is unknown, never absent', async () => {
  const result = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => ({ status: 0 }),
      resolveBinary: async () => null,
      pathExists: () => {
        throw new Error('EACCES');
      },
    }),
  );
  assert.equal(result.verdict, 'unknown');
});

test('PATH binary found proves a local install', async () => {
  const result = await detectCompanion(OPEN_DESIGN, seams({ resolveBinary: async (n) => (n === 'od' ? '/usr/local/bin/od' : null) }));
  assert.equal(result.verdict, 'found');
  assert.ok(result.evidence.some((e) => e.kind === 'path-binary' && /found/.test(e.detail)));
});

test('PATH lookup failure is unknown, never absent', async () => {
  const result = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => ({ status: 0 }),
      pathExists: () => false,
      resolveBinary: async () => {
        throw new Error('resolver down');
      },
    }),
  );
  assert.equal(result.verdict, 'unknown');
});

test('any found wins over unknowns; unknown wins over not-found', async () => {
  const foundWins = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => null, // timeout → unknown
      resolveBinary: async () => '/usr/local/bin/od', // found
    }),
  );
  assert.equal(foundWins.verdict, 'found');
  const unknownWins = await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async () => null, // timeout → unknown
      pathExists: () => false,
      resolveBinary: async () => null,
    }),
  );
  assert.equal(unknownWins.verdict, 'unknown');
});

test('a companion with no probes configured is unknown, never absent', async () => {
  const bare: ProbeEntry = { ...OPEN_DESIGN, probe: { loopbackUrls: [], installPaths: {} } };
  const result = await detectCompanion(bare, seams());
  assert.equal(result.verdict, 'unknown');
  assert.deepEqual(result.evidence, []);
});

test('probes are read-only: only loopback URLs, existence and PATH lookups run', async () => {
  const httpCalls: string[] = [];
  const pathsChecked: string[] = [];
  const binariesResolved: string[] = [];
  await detectCompanion(
    OPEN_DESIGN,
    seams({
      httpGet: async (url) => {
        httpCalls.push(url);
        return { status: 200 };
      },
      pathExists: (p) => {
        pathsChecked.push(p);
        return true;
      },
      resolveBinary: async (n) => {
        binariesResolved.push(n);
        return '/usr/local/bin/od';
      },
    }),
  );
  assert.deepEqual(httpCalls, ['http://127.0.0.1:47457']);
  assert.deepEqual(pathsChecked, ['/home/tester/.local/share/open-design']);
  assert.deepEqual(binariesResolved, ['od']);
});

test('platform install paths are selected per platform (darwin /Applications, win32 LOCALAPPDATA)', async () => {
  const entry: ProbeEntry = {
    ...OPEN_DESIGN,
    probe: {
      loopbackUrls: [],
      installPaths: {
        linux: ['~/linux-only'],
        darwin: ['/Applications/OpenDesign.app'],
        win32: ['%LOCALAPPDATA%\\OpenDesign'],
      },
    },
  };
  const seenMac: string[] = [];
  await detectCompanion(entry, seams({ platform: 'darwin', pathExists: (p) => (seenMac.push(p), true) }));
  assert.deepEqual(seenMac, ['/Applications/OpenDesign.app']);
  const seenWin: string[] = [];
  await detectCompanion(entry, seams({ platform: 'win32', pathExists: (p) => (seenWin.push(p), true) }));
  assert.deepEqual(seenWin, ['C:\\Users\\tester\\AppData\\Local\\OpenDesign'].map((s) => s.replace('C:\\Users\\tester', HOME)));
});

test('expandHome expands ~ and %LOCALAPPDATA% against the injected home', () => {
  assert.equal(expandHome('~/.local/share/x', HOME), '/home/tester/.local/share/x');
  assert.equal(expandHome('/Applications/X.app', HOME), '/Applications/X.app');
  assert.equal(expandHome('%LOCALAPPDATA%\\X', HOME), '/home/tester\\AppData\\Local\\X');
});

test('the probe port detects a catalogue companion and refuses unknown ids', async () => {
  const port = createCompanionProbePort({ seams: seams() });
  const found = await port.detect('opendesign');
  assert.equal(found.verdict, 'found');
  await assert.rejects(() => port.detect('no-such-companion'), /unknown design companion/);
});
