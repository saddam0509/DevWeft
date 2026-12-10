import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSbom, renderSbom, writeSbomFile, type SbomComponentInput } from './sbom.ts';

// Fixture tree (M6-03): three bundled components, sorted by name@version.
// Mirrors release.test.ts BUNDLED so notices and SBOM describe one tree.
const COMPONENTS: SbomComponentInput[] = [
  { name: '@scope/gamma', version: '0.1.0', license: 'ISC' },
  { name: 'alpha', version: '1.2.3', license: 'MIT' },
  { name: 'delta', version: '3.1.4', license: 'BSD-3-Clause' },
];

const ROOT = { name: 'devweft', version: '0.0.0' };

test('renderSbom is CycloneDX 1.6 with metadata component, one entry per bundled component, no timestamp or serial', () => {
  const text = renderSbom(COMPONENTS, ROOT);
  const sbom = JSON.parse(text) as Record<string, unknown>;
  assert.equal(sbom.bomFormat, 'CycloneDX');
  assert.equal(sbom.specVersion, '1.6');
  assert.equal(sbom.serialNumber, undefined);
  const metadata = sbom.metadata as { component: { type: string; name: string; version: string } };
  assert.equal(metadata.component.type, 'application');
  assert.equal(metadata.component.name, 'devweft');
  assert.equal(metadata.component.version, '0.0.0');
  const components = sbom.components as Array<{
    type: string;
    name: string;
    version: string;
    licenses: Array<{ license: { id?: string; expression?: string } }>;
    purl: string;
  }>;
  assert.deepEqual(
    components.map((c) => `${c.name}@${c.version}`),
    ['@scope/gamma@0.1.0', 'alpha@1.2.3', 'delta@3.1.4'],
  );
  assert.equal(components[0]?.type, 'library');
  assert.equal(components[1]?.licenses[0]?.license.id, 'MIT');
  assert.equal(components[0]?.purl, 'pkg:npm/%40scope/gamma@0.1.0');
  assert.ok(!text.includes('timestamp'), text);
});

test('the same tree gives a byte-identical SBOM regardless of input order (scenario: Same tree gives identical artefacts)', () => {
  const reversed = [...COMPONENTS].reverse();
  assert.equal(renderSbom(COMPONENTS, ROOT), renderSbom(reversed, ROOT));
  assert.equal(renderSbom(COMPONENTS, ROOT), renderSbom(COMPONENTS, ROOT));
});

test('a complex licence expression is rendered as a CycloneDX expression, not a bare id', () => {
  const sbom = JSON.parse(
    renderSbom([{ name: 'alpha', version: '1.0.0', license: 'MIT OR Apache-2.0' }], ROOT),
  ) as { components: Array<{ licenses: Array<{ license: { id?: string; expression?: string } }> }> };
  assert.equal(sbom.components[0]?.licenses[0]?.license.expression, 'MIT OR Apache-2.0');
  assert.equal(sbom.components[0]?.licenses[0]?.license.id, undefined);
});

test('parseSbom round-trips renderSbom output', () => {
  const parsed = parseSbom(renderSbom(COMPONENTS, ROOT));
  assert.deepEqual(parsed, COMPONENTS);
});

test('parseSbom tolerates a missing components list', () => {
  assert.deepEqual(parseSbom('{"bomFormat":"CycloneDX"}'), []);
});

test('writeSbomFile writes the deterministic CycloneDX SBOM (scenario: Matching SBOM passes and is published)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-sbom-'));
  try {
    const path = join(dir, 'sbom.cdx.json');
    writeSbomFile(path, COMPONENTS, ROOT);
    const text = renderSbom(COMPONENTS, ROOT);
    // The file on disk must be the deterministic rendering, byte for byte.
    const onDisk = readFileSync(path, 'utf8');
    assert.equal(onDisk, text);
    const expectedHash = createHash('sha256').update(text).digest('hex');
    assert.equal(createHash('sha256').update(onDisk).digest('hex'), expectedHash);
    assert.match(expectedHash, /^[0-9a-f]{64}$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
