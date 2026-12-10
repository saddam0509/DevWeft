import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  collect,
  collectFromLockfile,
  renderNotices,
  renderSbom,
  parseNotices,
  parseSbom,
  compare,
  checksums,
  checkRelease,
  checkLicences,
  parseExceptions,
  loadExceptions,
  type Component,
  type LicenceException,
} from './release.ts';

// Fixture lockfile (lockfileVersion 3 shape): three bundled components, one
// dev-only component that must be excluded.
const LOCK = {
  name: 'fixture',
  version: '1.0.0',
  lockfileVersion: 3,
  packages: {
    '': { name: 'fixture', version: '1.0.0' },
    'node_modules/alpha': { version: '1.2.3', license: 'MIT', resolved: 'https://example.test/alpha-1.2.3.tgz' },
    'node_modules/beta': { version: '2.0.0', license: 'Apache-2.0', resolved: 'https://example.test/beta-2.0.0.tgz', dev: true },
    'node_modules/@scope/gamma': { version: '0.1.0', license: 'ISC', resolved: 'https://example.test/gamma-0.1.0.tgz' },
    'node_modules/delta': { version: '3.1.4', license: 'BSD-3-Clause', resolved: 'https://example.test/delta-3.1.4.tgz' },
  },
};

const BUNDLED: Component[] = [
  { name: '@scope/gamma', version: '0.1.0', license: 'ISC', source: 'https://example.test/gamma-0.1.0.tgz', bundled: true },
  { name: 'alpha', version: '1.2.3', license: 'MIT', source: 'https://example.test/alpha-1.2.3.tgz', bundled: true },
  { name: 'delta', version: '3.1.4', license: 'BSD-3-Clause', source: 'https://example.test/delta-3.1.4.tgz', bundled: true },
];

function tempRoot(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-release-'));
}

function writeManifests(root: string, rootPkg: unknown, pkgDeps?: Record<string, string>): void {
  writeFileSync(join(root, 'package.json'), JSON.stringify(rootPkg));
  const appDir = join(root, 'packages', 'app');
  mkdirSync(appDir, { recursive: true });
  const pkg: Record<string, unknown> = { name: 'app', version: '0.0.0' };
  if (pkgDeps) pkg.dependencies = pkgDeps;
  writeFileSync(join(appDir, 'package.json'), JSON.stringify(pkg));
}

const RELEASE_TS = join(dirname(fileURLToPath(import.meta.url)), 'release.ts');

function runRelease(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [RELEASE_TS, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (c: Buffer) => { stdout += c.toString('utf8'); });
    child.stderr?.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    child.on('close', (code) => resolvePromise({ code: code ?? -1, stdout, stderr }));
  });
}

test('collectFromLockfile lists each bundled component once, excluding dev-only entries', () => {
  assert.deepEqual(collectFromLockfile(LOCK), BUNDLED);
  // an npm workspace link (first-party package) is not a third-party component
  const withLink = { packages: { ...LOCK.packages, 'node_modules/devweft': { resolved: 'packages/devweft', link: true } } };
  assert.deepEqual(collectFromLockfile(withLink), BUNDLED);
});

test('renderNotices lists every bundled component once with name, version, licence, source and bundled flag', () => {
  const text = renderNotices(BUNDLED);
  for (const c of BUNDLED) {
    // Scoped names contain a slash; the row is the unit of listing.
    const rows = text.split('\n').filter((l) => l.startsWith('| ') && l.includes(c.name));
    assert.equal(rows.length, 1, `${c.name} should appear in exactly one row`);
    assert.ok(rows[0]!.includes(c.version), rows[0]!);
    assert.ok(rows[0]!.includes(c.license), rows[0]!);
    assert.ok(rows[0]!.includes(c.source), rows[0]!);
    assert.ok(rows[0]!.includes('true'), rows[0]!);
  }
  assert.deepEqual(parseNotices(text), BUNDLED);
});

test('renderSbom is CycloneDX 1.6 with metadata component, one entry per bundled component, no timestamp or serial', () => {
  const text = renderSbom(BUNDLED, { name: 'devweft', version: '0.0.0' });
  const sbom = JSON.parse(text) as Record<string, unknown>;
  assert.equal(sbom.bomFormat, 'CycloneDX');
  assert.equal(sbom.specVersion, '1.6');
  assert.equal(sbom.serialNumber, undefined);
  const metadata = sbom.metadata as { component: { name: string; version: string } };
  assert.equal(metadata.component.name, 'devweft');
  assert.equal(metadata.component.version, '0.0.0');
  const components = sbom.components as Array<{ name: string; version: string; licenses: Array<{ license: { id?: string } }>; purl: string }>;
  assert.deepEqual(components.map((c) => `${c.name}@${c.version}`), ['@scope/gamma@0.1.0', 'alpha@1.2.3', 'delta@3.1.4']);
  assert.equal(components[1]?.licenses[0]?.license.id, 'MIT');
  assert.equal(components[0]?.purl, 'pkg:npm/%40scope/gamma@0.1.0');
  assert.ok(!text.includes('timestamp'), text);
});

test('the same tree gives byte-identical notices and SBOM regardless of input order', () => {
  const reversed = [...BUNDLED].reverse();
  assert.equal(renderNotices(BUNDLED), renderNotices(reversed));
  assert.equal(
    renderSbom(BUNDLED, { name: 'devweft', version: '0.0.0' }),
    renderSbom(reversed, { name: 'devweft', version: '0.0.0' }),
  );
});

test('a complex licence expression is rendered as a CycloneDX expression, not a bare id', () => {
  const sbom = JSON.parse(renderSbom(
    [{ name: 'alpha', version: '1.0.0', license: 'MIT OR Apache-2.0', source: 'https://example.test/a.tgz', bundled: true }],
    { name: 'devweft', version: '0.0.0' },
  )) as { components: Array<{ licenses: Array<{ license: { id?: string; expression?: string } }> }> };
  assert.equal(sbom.components[0]?.licenses[0]?.license.expression, 'MIT OR Apache-2.0');
  assert.equal(sbom.components[0]?.licenses[0]?.license.id, undefined);
});

test('NOTICE text is carried verbatim where present', () => {
  const withNotice: Component[] = [
    { ...BUNDLED[1]!, license: 'Apache-2.0', notice: 'Alpha NOTICE text\nsecond line' },
  ];
  const text = renderNotices(withNotice);
  assert.ok(text.includes('Alpha NOTICE text\nsecond line'), text);
  assert.deepEqual(parseNotices(text).map((c) => c.name), ['alpha']);
});

test('compare passes when notices and SBOM list the same components', () => {
  const notices = parseNotices(renderNotices(BUNDLED));
  const sbom = parseSbom(renderSbom(BUNDLED, { name: 'devweft', version: '0.0.0' }));
  assert.deepEqual(compare(notices, sbom), []);
});

test('compare fails naming a component missing from the notices file', () => {
  const notices = parseNotices(renderNotices(BUNDLED)).filter((c) => c.name !== 'delta');
  const sbom = parseSbom(renderSbom(BUNDLED, { name: 'devweft', version: '0.0.0' }));
  const problems = compare(notices, sbom);
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /delta@3\.1\.4/);
});

test('compare fails naming an SBOM component absent from the notices file', () => {
  const notices = parseNotices(renderNotices(BUNDLED));
  const sbom = parseSbom(renderSbom(BUNDLED, { name: 'devweft', version: '0.0.0' }));
  sbom.push({ name: 'extra', version: '9.9.9', license: 'MIT' });
  const problems = compare(notices, sbom);
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /extra@9\.9\.9/);
});

test('checksums are sha256sum format, sorted by file name', () => {
  const text = checksums([
    { name: 'b.txt', content: 'BB' },
    { name: 'a.txt', content: 'AA' },
  ]);
  const lines = text.trim().split('\n');
  assert.equal(lines.length, 2);
  for (const line of lines) assert.match(line, /^[0-9a-f]{64}  \S+$/);
  const expectedA = createHash('sha256').update('AA').digest('hex');
  assert.equal(lines[0], `${expectedA}  a.txt`);
  assert.ok(text.endsWith('\n'));
});

test('no lockfile and no external dependencies gives an empty bundled list', () => {
  const root = tempRoot();
  try {
    writeManifests(root, { name: 'fixture', version: '1.0.0', workspaces: ['packages/*'] });
    assert.deepEqual(collect(root), []);
    assert.deepEqual(collectFromLockfile({ lockfileVersion: 3, packages: { '': {}, 'node_modules/x': { version: '1.0.0', dev: true } } }), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('external dependencies without a lockfile fail the gate, naming the dependency', () => {
  const root = tempRoot();
  try {
    writeManifests(root, { name: 'fixture', version: '1.0.0', workspaces: ['packages/*'] }, { 'left-pad': '^1.3.0' });
    assert.throws(() => collect(root), /left-pad/);
    assert.throws(() => collect(root), /lockfile/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('checkRelease passes with a fresh notices file and fails naming stale components', async () => {
  const root = tempRoot();
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }));
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify(LOCK));
    const noticesPath = join(root, 'THIRD-PARTY-NOTICES.md');
    const fresh = renderNotices(collect(root));
    writeFileSync(noticesPath, fresh);
    assert.deepEqual(checkRelease(root), []);

    // Drop delta's row: the gate must fail naming it.
    writeFileSync(noticesPath, fresh.replace(/^.*delta.*$/m, ''));
    const problems = checkRelease(root);
    assert.ok(problems.length >= 1, 'expected problems');
    assert.ok(problems.some((p) => p.includes('delta@3.1.4')), problems.join('\n'));

    // CLI wiring: exit 1 with the component named on stderr.
    const res = await runRelease(['check', '--root', root]);
    assert.equal(res.code, 1, res.stdout);
    assert.match(res.stderr, /delta@3\.1\.4/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('checkRelease reports a missing notices file', () => {
  const root = tempRoot();
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }));
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify(LOCK));
    assert.ok(!existsSync(join(root, 'THIRD-PARTY-NOTICES.md')));
    const problems = checkRelease(root);
    assert.ok(problems.some((p) => /THIRD-PARTY-NOTICES\.md is missing/.test(p)), problems.join('\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- M6-03: ADR-028 allowlist gate, owner exceptions, NOTICE carrying ---

function component(over: Partial<Component> & { name: string }): Component {
  return {
    version: '1.0.0',
    license: 'MIT',
    source: 'https://example.test/x.tgz',
    bundled: true,
    ...over,
  };
}

test('a disallowed licence fails the check naming the dependency and its licence (scenario: A disallowed licence fails the check)', () => {
  const problems = checkLicences([component({ name: 'pkg-x', version: '1.0.0', license: 'GPL-3.0-only' })]);
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /pkg-x@1\.0\.0/);
  assert.match(problems[0]!, /GPL-3\.0-only/);
});

test('an undetectable licence fails the check naming that dependency (scenario: An undetectable licence fails the check)', () => {
  for (const license of ['', 'NOASSERTION', 'UNLICENSED']) {
    const problems = checkLicences([component({ name: 'pkg-y', version: '2.0.0', license })]);
    assert.equal(problems.length, 1, `licence "${license}"`);
    assert.match(problems[0]!, /pkg-y@2\.0\.0/);
    assert.match(problems[0]!, /undetectable/);
  }
});

test('an unknown licence id fails the check as undetectable (scenario: An undetectable licence fails the check)', () => {
  const problems = checkLicences([
    component({ name: 'pkg-z', version: '0.1.0', license: 'LicenseRef-Proprietary' }),
  ]);
  // LicenseRef ids are well-formed SPDX-shaped but not on any allowlist and
  // not recognisable: they must refuse, naming the dependency.
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /pkg-z@0\.1\.0/);
});

test('allowed licences pass the check (scenario: An allowed licence passes the check)', () => {
  const allowed = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'BSD', 'ISC', 'MPL-2.0', 'MIT OR Apache-2.0'];
  for (const license of allowed) {
    assert.deepEqual(checkLicences([component({ name: 'ok', license })]), [], `licence ${license} should pass`);
  }
  // A complex expression containing a disallowed atom fails.
  const bad = checkLicences([component({ name: 'bad', license: 'MIT OR GPL-3.0-only' })]);
  assert.equal(bad.length, 1);
  assert.match(bad[0]!, /MIT OR GPL-3\.0-only/);
});

test('a recorded owner exception passes for exactly that package and version (scenario: A recorded owner exception passes for exactly that package and version)', () => {
  const good: LicenceException = {
    package: 'pkg-x',
    version: '1.0.0',
    licence: 'GPL-3.0-only',
    reason: 'Owner-reviewed fixture for the gate test',
    date: '2026-12-10',
  };
  const dep = component({ name: 'pkg-x', version: '1.0.0', license: 'GPL-3.0-only' });
  assert.deepEqual(checkLicences([dep], [good]), []);
  // A different licence than the recorded one does not pass on it.
  assert.equal(
    checkLicences([component({ name: 'pkg-x', version: '1.0.0', license: 'LGPL-3.0-only' })], [good]).length,
    1,
  );
});

test('the same package at a new version fails again until re-reviewed (scenario: The same package at a new version fails again until re-reviewed)', () => {
  const recorded: LicenceException = {
    package: 'pkg-x',
    version: '1.0.0',
    licence: 'GPL-3.0-only',
    reason: 'Owner-reviewed fixture for the gate test',
    date: '2026-12-10',
  };
  const problems = checkLicences(
    [component({ name: 'pkg-x', version: '2.0.0', license: 'GPL-3.0-only' })],
    [recorded],
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /pkg-x@2\.0\.0/);
});

test('parseExceptions validates the owner exception shape and fails closed on malformed entries', () => {
  assert.deepEqual(parseExceptions('{"exceptions":[]}'), []);
  const good = parseExceptions(
    JSON.stringify({
      exceptions: [
        { package: 'pkg-x', version: '1.0.0', licence: 'GPL-3.0-only', reason: 'fixture', date: '2026-12-10' },
      ],
    }),
  );
  assert.deepEqual(good, [
    { package: 'pkg-x', version: '1.0.0', licence: 'GPL-3.0-only', reason: 'fixture', date: '2026-12-10' },
  ]);
  assert.throws(() => parseExceptions('not json'), /not valid JSON/);
  assert.throws(() => parseExceptions('{}'), /"exceptions" array/);
  assert.throws(
    () => parseExceptions(JSON.stringify({ exceptions: [{ package: 'a' }] })),
    /"version" must be a non-empty string/,
  );
  assert.throws(
    () =>
      parseExceptions(
        JSON.stringify({
          exceptions: [{ package: 'a', version: '1', licence: 'MIT', reason: 'r', date: 'soon' }],
        }),
      ),
    /"date" must be an ISO date/,
  );
});

test('loadExceptions reads docs/licensing/EXCEPTIONS.json and treats a missing file as no exceptions', () => {
  const root = tempRoot();
  try {
    assert.deepEqual(loadExceptions(root), []);
    const dir = join(root, 'docs', 'licensing');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'EXCEPTIONS.json'),
      JSON.stringify({
        exceptions: [
          { package: 'pkg-x', version: '1.0.0', licence: 'GPL-3.0-only', reason: 'fixture', date: '2026-12-10' },
        ],
      }),
    );
    assert.equal(loadExceptions(root).length, 1);
    assert.equal(loadExceptions(root)[0]?.package, 'pkg-x');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('checkRelease refuses a disallowed bundled licence end to end', () => {
  const root = tempRoot();
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }));
    const lock = {
      ...LOCK,
      packages: {
        ...LOCK.packages,
        'node_modules/ordewell': { version: '1.0.0', license: 'GPL-3.0-only', resolved: 'https://example.test/o.tgz' },
      },
    };
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify(lock));
    writeFileSync(join(root, 'THIRD-PARTY-NOTICES.md'), renderNotices(collect(root)));
    const problems = checkRelease(root);
    assert.ok(problems.some((p) => p.includes('ordewell@1.0.0')), problems.join('\n'));
    assert.ok(problems.some((p) => p.includes('GPL-3.0-only')), problems.join('\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('collectFromLockfile reads NOTICE text from the component NOTICE file (scenario: NOTICE text present for an Apache-2.0 component that carries one)', () => {
  const notice = 'Ordewell\nCopyright the Ordewell authors\n\nLicensed under the Apache License, Version 2.0';
  const lock = {
    packages: {
      '': { name: 'fixture' },
      'node_modules/alpha': { version: '1.0.0', license: 'Apache-2.0', resolved: 'https://example.test/a.tgz', noticeFile: 'NOTICE' },
    },
  };
  const seen: string[] = [];
  const components = collectFromLockfile(lock, (componentPath, noticeFile) => {
    seen.push(`${componentPath}/${noticeFile}`);
    return notice;
  });
  assert.deepEqual(seen, ['node_modules/alpha/NOTICE']);
  assert.equal(components.length, 1);
  assert.equal(components[0]?.notice, notice);
  // And it renders verbatim into the notices entry.
  assert.ok(renderNotices(components).includes(notice));
});

test('a component without a NOTICE obligation carries no notice section (scenario: No NOTICE text where none is required)', () => {
  const lock = {
    packages: {
      'node_modules/alpha': { version: '1.0.0', license: 'MIT', resolved: 'https://example.test/a.tgz' },
    },
  };
  const components = collectFromLockfile(lock, () => 'should not be read');
  assert.equal(components[0]?.notice, undefined);
  const text = renderNotices(components);
  assert.ok(text.includes('| alpha | 1.0.0 | MIT |'));
  assert.ok(!text.includes('## alpha'), text);
});

test('parseNotices round-trips NOTICE sections verbatim', () => {
  const withNotice: Component[] = [
    { name: 'alpha', version: '1.0.0', license: 'Apache-2.0', source: 'https://example.test/a.tgz', bundled: true, notice: 'Alpha NOTICE\nline two' },
    { name: 'beta', version: '2.0.0', license: 'MIT', source: 'https://example.test/b.tgz', bundled: true },
  ];
  assert.deepEqual(parseNotices(renderNotices(withNotice)), withNotice);
});

test('a stale NOTICE text fails the gate naming its component', () => {
  const root = tempRoot();
  try {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', version: '1.0.0' }));
    const lock = {
      packages: {
        '': { name: 'fixture' },
        'node_modules/alpha': { version: '1.0.0', license: 'Apache-2.0', resolved: 'https://example.test/a.tgz', noticeFile: 'NOTICE' },
      },
    };
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify(lock));
    // The component's own NOTICE file inside the fixture tree.
    const pkgDir = join(root, 'node_modules', 'alpha');
    mkdirSync(pkgDir, { recursive: true });
    writeFileSync(join(pkgDir, 'NOTICE'), 'Alpha NOTICE v1');
    const fresh = renderNotices(collect(root));
    assert.ok(fresh.includes('Alpha NOTICE v1'), fresh);
    writeFileSync(join(root, 'THIRD-PARTY-NOTICES.md'), fresh);
    assert.deepEqual(checkRelease(root), []);

    // Upstream NOTICE changes; the committed file is now stale.
    writeFileSync(join(pkgDir, 'NOTICE'), 'Alpha NOTICE v2');
    const problems = checkRelease(root);
    assert.ok(problems.some((p) => p.includes('alpha@1.0.0')), problems.join('\n'));
    assert.ok(problems.some((p) => /NOTICE/.test(p)), problems.join('\n'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
