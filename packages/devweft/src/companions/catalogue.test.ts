import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_MERMAID,
  DESIGN_COMPANION_CANDIDATES,
  DESIGN_COMPANIONS,
  listDesignCompanions,
} from './index.ts';
import type { DesignCompanion } from './index.ts';

// R-P01c task 2.1 (DW-025; ADR-021, ADR-028): the design companion catalogue
// lists free and open companions first with OpenDesign as default; a
// companion with proprietary terms or unknown price is labelled "may be
// paid" and never the default; register candidates stay unlisted until
// their register entry is approved.

test('OpenDesign is first and default; Pencil.dev is last, labelled proprietary · may be paid (scenario: Ordering and labels)', () => {
  const views = listDesignCompanions();
  assert.deepEqual(
    views.map((v) => v.id),
    ['opendesign', 'excalidraw', 'penpot', 'open-codesign', 'pencil'],
  );
  assert.equal(views[0]?.isDefault, true);
  assert.equal(views[0]?.name, 'OpenDesign');
  for (const view of views.slice(1)) assert.equal(view.isDefault, false);
  const last = views[views.length - 1];
  assert.equal(last?.id, 'pencil');
  assert.equal(last?.label, 'proprietary · may be paid');
  assert.equal(last?.mayBePaid, true);
});

test('every listed companion states licence, cost class and role', () => {
  const licenceById: Record<string, string> = {
    opendesign: 'Apache-2.0',
    excalidraw: 'MIT',
    penpot: 'MPL-2.0',
    'open-codesign': 'MIT',
    pencil: 'Proprietary',
  };
  for (const view of listDesignCompanions()) {
    assert.equal(view.licence, licenceById[view.id], `${view.id} licence`);
    assert.ok(view.role.length > 0, `${view.id} role`);
    assert.ok(view.costClass.length > 0, `${view.id} cost class`);
  }
  const byId = new Map(listDesignCompanions().map((v) => [v.id, v]));
  assert.equal(byId.get('opendesign')?.costClass, 'free-local');
  assert.equal(byId.get('excalidraw')?.costClass, 'free');
  assert.equal(byId.get('penpot')?.costClass, 'free');
  assert.equal(byId.get('open-codesign')?.costClass, 'free-byok');
  assert.equal(byId.get('pencil')?.costClass, 'unknown');
});

test('unknown terms count as paid: labelled may be paid and sorted after every free entry (scenario: Unknown terms count as paid)', () => {
  const unknownEntry: DesignCompanion = {
    id: 'mystery-canvas',
    name: 'Mystery Canvas',
    licence: 'Proprietary',
    costClass: 'unknown',
    role: 'Unverified canvas',
    order: 1,
    status: 'approved',
    sourceUrl: 'https://example.invalid/mystery',
    probe: { loopbackUrls: [], installPaths: {} },
  };
  const freeEntry: DesignCompanion = {
    ...unknownEntry,
    id: 'open-sketch',
    name: 'Open Sketch',
    licence: 'MIT',
    costClass: 'free',
    order: 9,
    probe: { loopbackUrls: [], installPaths: {} },
  };
  const views = listDesignCompanions([unknownEntry, freeEntry]);
  assert.deepEqual(views.map((v) => v.id), ['open-sketch', 'mystery-canvas']);
  assert.match(views[1]?.label ?? '', /may be paid/);
  assert.equal(views[1]?.mayBePaid, true);
  assert.equal(views[0]?.mayBePaid, false);
});

test('a may-be-paid entry is never the default even when it asks to be', () => {
  const paidEntry: DesignCompanion = {
    id: 'paid-canvas',
    name: 'Paid Canvas',
    licence: 'Proprietary',
    costClass: 'paid',
    role: 'Unverified canvas',
    order: 1,
    default: true,
    status: 'approved',
    sourceUrl: 'https://example.invalid/paid',
    probe: { loopbackUrls: [], installPaths: {} },
  };
  const views = listDesignCompanions([paidEntry]);
  assert.equal(views[0]?.isDefault, false);
  assert.equal(views[0]?.mayBePaid, true);
});

test('register candidates are not listed until approved', () => {
  assert.deepEqual(
    DESIGN_COMPANION_CANDIDATES.map((c) => c.id),
    ['openpencil', 'pencil-project', 'doop'],
  );
  for (const candidate of DESIGN_COMPANION_CANDIDATES) {
    assert.equal(candidate.status, 'candidate');
  }
  const views = listDesignCompanions([...DESIGN_COMPANIONS, ...DESIGN_COMPANION_CANDIDATES]);
  assert.deepEqual(
    views.map((v) => v.id),
    ['opendesign', 'excalidraw', 'penpot', 'open-codesign', 'pencil'],
  );
});

test('Mermaid is the built-in always-available companion (MIT, free)', () => {
  assert.equal(BUILT_IN_MERMAID.id, 'mermaid');
  assert.equal(BUILT_IN_MERMAID.builtIn, true);
  assert.equal(BUILT_IN_MERMAID.licence, 'MIT');
  assert.equal(BUILT_IN_MERMAID.costClass, 'free');
  // Built-ins are not part of the ordered companion list (Pencil.dev stays last there).
  assert.equal(listDesignCompanions().some((v) => v.id === 'mermaid'), false);
});

test('listing is deterministic: repeated calls and shuffled input agree', () => {
  const first = listDesignCompanions().map((v) => v.id);
  const shuffled = listDesignCompanions([...DESIGN_COMPANIONS].reverse()).map((v) => v.id);
  assert.deepEqual(shuffled, first);
  assert.deepEqual(listDesignCompanions().map((v) => v.id), first);
});
