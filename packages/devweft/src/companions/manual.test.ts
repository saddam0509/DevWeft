import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MAX_DESIGN_EXPORT_BYTES,
  importExportedDesignFile,
  manualRouteOffer,
} from './index.ts';
import type { CompanionDetection } from './index.ts';

// R-P01f task 3.5 (DW-025; ADR-017, ADR-021, ADR-028; brief QA-06 — the
// manual route always works): import exported design files as task
// evidence, file-in / evidence-out. No execution, no network, no installer.
// Refusals reuse the research-import precedents (knowledge/research.ts):
// oversized, executable/script and secret-shaped inputs are refused
// BEFORE anything is stored, so no partial evidence remains.

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const NOW = '2026-12-15T00:00:00.000Z';

function checkout(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-companions-manual-'));
}

function detectionFor(id: string, verdict: CompanionDetection['verdict']): CompanionDetection {
  return { companionId: id, verdict, evidence: [] };
}

test('imports an exported PNG into design/ as evidence with identical bytes (scenario: No companion installed; QA-06)', () => {
  const root = checkout();
  try {
    const out = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(out.ok, true);
    if (!out.ok) return;
    assert.equal(out.evidence.path, 'design/screen.png');
    assert.equal(out.evidence.format, 'png');
    assert.equal(out.evidence.bytes, PNG_BYTES.length);
    assert.equal(out.evidence.sha256, createHash('sha256').update(PNG_BYTES).digest('hex'));
    assert.equal(out.evidence.sourceName, 'screen.png');
    assert.equal(out.evidence.importedAt, NOW);
    assert.equal(out.evidence.mermaid.available, true);
    assert.deepEqual(readFileSync(join(root, 'design', 'screen.png')), PNG_BYTES);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('imports each offered exported format (.excalidraw, .penpot zip, .svg, .pen, .mmd)', () => {
  const root = checkout();
  try {
    const cases: Array<[string, Buffer]> = [
      ['sketch.excalidraw', Buffer.from('{"type":"excalidraw"}', 'utf8')],
      ['board.penpot', Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x01, 0x02])],
      ['icon.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>', 'utf8')],
      ['screen.pen', Buffer.from('{"version":"1.0"}', 'utf8')],
      ['flow.mmd', Buffer.from('graph TD; A-->B', 'utf8')],
      ['photo.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])],
      ['anim.gif', Buffer.from('GIF89a', 'ascii')],
      ['pic.webp', Buffer.concat([Buffer.from('RIFF', 'ascii'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP', 'ascii')])],
      ['old.bmp', Buffer.from('BM....', 'ascii')],
    ];
    for (const [name, bytes] of cases) {
      const out = importExportedDesignFile({
        sourcePath: `/exports/${name}`,
        sourceBytes: bytes,
        checkoutRoot: root,
        now: () => NOW,
      });
      assert.equal(out.ok, true, `${name}: ${out.ok ? '' : out.reason}`);
      assert.equal(existsSync(join(root, 'design', name)), true, `${name} stored`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('oversized exports are refused before anything is stored (research refusal precedent)', () => {
  const root = checkout();
  try {
    const big = Buffer.alloc(MAX_DESIGN_EXPORT_BYTES + 1);
    PNG_BYTES.copy(big);
    const out = importExportedDesignFile({
      sourcePath: '/exports/huge.png',
      sourceBytes: big,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(out.ok, false);
    if (out.ok) return;
    assert.equal(out.code, 'oversized');
    assert.match(out.reason, /oversized/i);
    assert.equal(existsSync(join(root, 'design', 'huge.png')), false, 'nothing stored');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('executable and script exports are refused and never stored', () => {
  const root = checkout();
  try {
    for (const name of ['tool.exe', 'run.sh', 'setup.dmg', 'app.jar', 'x.ps1', 'y.bat']) {
      const out = importExportedDesignFile({
        sourcePath: `/exports/${name}`,
        sourceBytes: Buffer.from('MZ', 'ascii'),
        checkoutRoot: root,
        now: () => NOW,
      });
      assert.equal(out.ok, false, name);
      if (!out.ok) assert.equal(out.code, 'executable', name);
      assert.equal(existsSync(join(root, 'design', name)), false, `${name} not stored`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('unsupported formats and extensionless names are refused', () => {
  const root = checkout();
  try {
    for (const name of ['notes.xyz', 'README', 'archive.zip']) {
      const out = importExportedDesignFile({
        sourcePath: `/exports/${name}`,
        sourceBytes: Buffer.from('hello', 'utf8'),
        checkoutRoot: root,
        now: () => NOW,
      });
      assert.equal(out.ok, false, name);
      if (!out.ok) assert.equal(out.code, 'unsupported-format', name);
    }
    // URL inputs are never fetched (no network on the manual route).
    const urlOut = importExportedDesignFile({
      sourcePath: 'https://example.invalid/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(urlOut.ok, false);
    if (!urlOut.ok) assert.equal(urlOut.code, 'unsupported-format');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('secret-named files and secret-shaped text content are refused before storage', () => {
  const root = checkout();
  try {
    const secretName = importExportedDesignFile({
      sourcePath: '/exports/.env',
      sourceBytes: Buffer.from('TOKEN=x') ,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(secretName.ok, false);
    if (!secretName.ok) assert.equal(secretName.code, 'secret-path');

    const keyName = importExportedDesignFile({
      sourcePath: '/exports/id_rsa.pem',
      sourceBytes: Buffer.from('-----BEGIN PRIVATE KEY-----'),
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(keyName.ok, false);
    if (!keyName.ok) assert.equal(keyName.code, 'secret-path');

    const secretContent = importExportedDesignFile({
      sourcePath: '/exports/sketch.excalidraw',
      sourceBytes: Buffer.from('{"note":"ghp_12345678901234567890abcd"}', 'utf8'),
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(secretContent.ok, false);
    if (!secretContent.ok) assert.equal(secretContent.code, 'secret-content');
    assert.equal(existsSync(join(root, 'design', 'sketch.excalidraw')), false, 'secret content not stored');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a binary payload wearing an image extension is refused (magic mismatch)', () => {
  const root = checkout();
  try {
    const out = importExportedDesignFile({
      sourcePath: '/exports/fake.png',
      sourceBytes: Buffer.from('not a png at all', 'utf8'),
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(out.ok, false);
    if (!out.ok) assert.equal(out.code, 'format-mismatch');
    assert.equal(existsSync(join(root, 'design', 'fake.png')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a missing source file is refused as not-found; nothing is stored', () => {
  const root = checkout();
  try {
    const out = importExportedDesignFile({
      sourcePath: join(root, 'does-not-exist.png'),
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(out.ok, false);
    if (!out.ok) assert.equal(out.code, 'not-found');
    assert.equal(existsSync(join(root, 'design')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('evidence destinations escaping the checkout are refused (into traversal and symlink)', () => {
  const root = checkout();
  const outside = checkout();
  try {
    const traversal = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      into: '../outside',
      now: () => NOW,
    });
    assert.equal(traversal.ok, false);
    if (!traversal.ok) assert.equal(traversal.code, 'escapes-checkout');

    const absolute = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      into: outside,
      now: () => NOW,
    });
    assert.equal(absolute.ok, false);
    if (!absolute.ok) assert.equal(absolute.code, 'escapes-checkout');

    // A symlinked evidence folder pointing outside the checkout is refused:
    // the real destination must stay inside the real checkout root.
    symlinkSync(outside, join(root, 'design'), 'dir');
    const linked = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(linked.ok, false);
    if (!linked.ok) assert.equal(linked.code, 'escapes-checkout');
    assert.equal(existsSync(join(outside, 'screen.png')), false, 'nothing written outside');
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('manual route offer: mermaid always offered, status honest when nothing is found (QA-06)', () => {
  const none = manualRouteOffer([]);
  assert.equal(none.status, 'no companion found');
  assert.equal(none.mermaid.id, 'mermaid');
  assert.equal(none.mermaid.available, true);
  assert.equal(none.mermaid.alwaysOffered, true);
  for (const fmt of ['.png', '.svg', '.excalidraw', '.penpot']) {
    assert.ok(none.importFormats.includes(fmt), fmt);
  }
  assert.match(none.message, /import/i);
  assert.match(none.message, /Mermaid/);

  const someFound = manualRouteOffer([detectionFor('opendesign', 'found'), detectionFor('penpot', 'not-found')]);
  assert.equal(someFound.status, 'manual route available');
  assert.equal(someFound.mermaid.available, true);
  assert.equal(someFound.mermaid.alwaysOffered, true, 'mermaid stays offered even with a companion');

  const unknownOnly = manualRouteOffer([detectionFor('opendesign', 'unknown')]);
  assert.equal(unknownOnly.status, 'no companion found');
  assert.equal(unknownOnly.mermaid.alwaysOffered, true);
});

test('importing the same bytes twice is idempotent: one evidence file, same hash', () => {
  const root = checkout();
  try {
    const first = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      now: () => NOW,
    });
    const second = importExportedDesignFile({
      sourcePath: '/exports/screen.png',
      sourceBytes: PNG_BYTES,
      checkoutRoot: root,
      now: () => NOW,
    });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (first.ok && second.ok) {
      assert.equal(second.evidence.sha256, first.evidence.sha256);
      assert.equal(second.evidence.path, first.evidence.path);
    }
    assert.deepEqual(readFileSync(join(root, 'design', 'screen.png')), PNG_BYTES);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reads the source from disk when bytes are not supplied', () => {
  const root = checkout();
  try {
    const srcDir = join(root, 'incoming');
    mkdirSync(srcDir, { recursive: true });
    const src = join(srcDir, 'screen.png');
    writeFileSync(src, PNG_BYTES);
    const out = importExportedDesignFile({ sourcePath: src, checkoutRoot: root, now: () => NOW });
    assert.equal(out.ok, true);
    if (out.ok) assert.equal(out.evidence.path, 'design/screen.png');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
