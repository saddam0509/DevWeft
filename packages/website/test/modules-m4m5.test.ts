// M4 product tour + M5 TUI module contract (R-J09;
// openspec/changes/website-v2-story tasks.md 4.3 + design.md module
// table M4/M5 + "See it work" chapter; DW-001/DW-003/DW-021/DW-024;
// ADR-028/035). TDD: written before the components; expected red
// until components/modules/ProductTour.tsx + TuiRecording.tsx exist.
//
// Media reality (task 4.1 prep, R-J08): the recording plan exists
// (packages/website/media/record/plan.mjs — 5 chapters Overview,
// Tasks, Review, Agents, Providers, plus the deferred terminal and
// encode items), raw chapter recordings were verified scratch-side,
// but encoded WebM/MP4 + posters + WebVTT land in task 4.2 and no
// media bytes are committed yet. So every tour surface wired here is
// labelled "Planned" and the recorded branch (real <video> with
// muted/playsinline/preload/poster/captions) only renders once a
// chapter's data status flips to recorded in 4.2. Nothing is faked:
// no invented terminal output, no screenshot passed off as a video.
//
// House style (mirrors learn-m9.test.ts / modules-mount.test.ts):
// behavioural imports of the pure data modules + source-string
// contracts. Node built-in test runner, no new deps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TOUR_CHAPTERS,
  clampTourIndex,
  nextTourChapter,
  prevTourChapter,
} from '../src/components/modules/product-tour.ts';
import { TUI_RECORDING } from '../src/components/modules/tui-recording.ts';
import { PRODUCT_ASSETS } from '../src/assets.ts';

const pkgDir = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(rel: string): string {
  return readFileSync(join(pkgDir, rel), 'utf8');
}

const TOUR_COMP = 'src/components/modules/ProductTour.tsx';
const TUI_COMP = 'src/components/modules/TuiRecording.tsx';
const VIDEO_COMP = 'src/components/modules/TourVideo.tsx';
const TOUR_DATA = 'src/components/modules/product-tour.ts';
const TUI_DATA = 'src/components/modules/tui-recording.ts';
const MODULE_CSS = 'src/components/modules/modules.css';
const TOUR_PAGE = 'src/pages/ProductTour.tsx';
const SEE_IT = 'src/components/chapters/SeeItWork.tsx';
const PLAN = 'media/record/plan.mjs';

const NETWORK_SURFACE =
  /\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|new WebSocket|EventSource/;
const STORAGE_SURFACE = /localStorage|sessionStorage|document\.cookie|indexedDB/;
const FORBIDDEN_FREE_CLAIMS =
  /free forever|forever free|guaranteed free|always free|unlimited (?:AI|free)|100%\s*free/i;

// ---------------------------------------------------------------------------
// Data — wired to the R-J08 recording plan, honest planned statuses
// ---------------------------------------------------------------------------

test('M4 chapters mirror the R-J08 recording plan (same ids, titles, notes)', () => {
  assert.deepEqual(
    TOUR_CHAPTERS.map((c) => c.id),
    ['overview', 'tasks', 'review', 'agents', 'providers'],
  );
  const plan = read(PLAN);
  for (const chapter of TOUR_CHAPTERS) {
    assert.ok(plan.includes(`id: '${chapter.id}'`), `${chapter.id}: plan chapter id`);
    assert.ok(plan.includes(`title: '${chapter.title}'`), `${chapter.id}: plan title`);
    assert.ok(plan.includes(chapter.note), `${chapter.id}: plan note verbatim`);
    assert.ok(chapter.notice.length >= 20, `${chapter.id}: what-to-notice caption`);
    assert.ok(chapter.alt.length >= 20, `${chapter.id}: accessible alternative text`);
  }
});

test('M4/M5 media descriptors are planned slots with unique encoded-media paths', () => {
  const all = [
    ...TOUR_CHAPTERS.map((c) => ({ id: c.id, ...c.media })),
    { id: TUI_RECORDING.id, ...TUI_RECORDING.media },
  ];
  // No encoded media is committed yet (task 4.2): every slot is planned.
  for (const slot of all) {
    assert.equal(slot.status, 'planned', `${slot.id}: planned until encoded media lands`);
    assert.match(slot.webm, /^\/product\/tour\/[a-z-]+\.webm$/, `${slot.id}: webm slot`);
    assert.match(slot.mp4, /^\/product\/tour\/[a-z-]+\.(?:mp4)$/, `${slot.id}: mp4 slot`);
    assert.match(slot.poster, /^\/product\/tour\/[a-z-]+\.(?:jpg|png|webp)$/, `${slot.id}: poster slot`);
    assert.match(slot.captions, /^\/product\/tour\/[a-z-]+\.vtt$/, `${slot.id}: captions slot`);
  }
  const webms = new Set(all.map((s) => s.webm));
  assert.equal(webms.size, all.length, 'one media slot per chapter, no shared files');
  // The TUI slot is the plan's deferred terminal chapter, named as such.
  assert.equal(TUI_RECORDING.id, 'terminal');
  assert.match(TUI_RECORDING.title, /Terminal|TUI/);
  assert.match(read(PLAN), /Terminal \(TUI\)/, 'plan defers the terminal chapter');
});

test('M4 still-capture mapping only names assets that actually ship', () => {
  for (const chapter of TOUR_CHAPTERS) {
    if (chapter.screenshot === null) continue;
    assert.ok(
      chapter.screenshot in PRODUCT_ASSETS,
      `${chapter.id}: ${chapter.screenshot} exists in PRODUCT_ASSETS`,
    );
    assert.ok(
      existsSync(join(pkgDir, 'public', PRODUCT_ASSETS[chapter.screenshot])),
      `${chapter.id}: screenshot file present under public/`,
    );
  }
  // Overview / Tasks / Providers have verified captures today; the
  // others honestly have none yet (recording posters arrive in 4.2).
  const byId = Object.fromEntries(TOUR_CHAPTERS.map((c) => [c.id, c]));
  assert.equal(byId.overview!.screenshot, 'dashboardDark');
  assert.equal(byId.tasks!.screenshot, 'tasksDark');
  assert.equal(byId.providers!.screenshot, 'providersDark');
});

test('M4 tab navigation clamps at both ends', () => {
  assert.equal(clampTourIndex(-1, TOUR_CHAPTERS.length), 0);
  assert.equal(clampTourIndex(99, TOUR_CHAPTERS.length), TOUR_CHAPTERS.length - 1);
  assert.equal(nextTourChapter(1, TOUR_CHAPTERS.length), 2);
  assert.equal(nextTourChapter(TOUR_CHAPTERS.length - 1, TOUR_CHAPTERS.length), TOUR_CHAPTERS.length - 1);
  assert.equal(prevTourChapter(0, TOUR_CHAPTERS.length), 0);
  assert.equal(prevTourChapter(2, TOUR_CHAPTERS.length), 1);
});

// ---------------------------------------------------------------------------
// M4 component contract — tabs, planned slots, recorded branch wiring
// ---------------------------------------------------------------------------

test('M4 renders keyboard-operable chapter tabs with a text alternative', () => {
  const src = read(TOUR_COMP);
  assert.match(src, /data-product-tour/);
  assert.match(src, /role="tablist"/);
  assert.match(src, /role="tab"/);
  assert.match(src, /aria-selected/);
  assert.match(src, /role="tabpanel"/);
  assert.match(src, /data-tour-tab=\{chapter\.id\}/);
  assert.match(src, /data-tour-panel=\{active\.id\}/);
  // Real buttons (Tab + Enter/Space) with arrow-key traversal.
  assert.match(src, /<button\b[^>]*type="button"/);
  assert.doesNotMatch(src, /<div[^>]*onClick/);
  assert.match(src, /ArrowRight/);
  assert.match(src, /ArrowLeft/);
  // Status is a word, not colour alone.
  assert.match(src, /data-tour-status/);
  // List alternative: every chapter described in text.
  assert.match(src, /data-tour-alternative/);
  assert.match(src, /<ol\b/);
});

test('M4 planned slots are labelled honestly and never fake a recording', () => {
  const src = read(TOUR_COMP);
  assert.match(src, /data-tour-media-slot/);
  assert.match(src, /Planned/);
  assert.match(src, /not yet encoded|arrives with task 4\.2/i);
  // The recorded branch exists and is gated on the data status.
  assert.match(src, /mediaStatus === 'recorded'/);
  assert.match(src, /<TourVideo\b/);
  // A still capture is labelled as a still, never as the recording.
  assert.match(src, /data-tour-still/);
  assert.match(src, /still capture/i);
  const data = read(TOUR_DATA);
  assert.match(data, /status: 'planned'/);
  assert.match(data, /4\.2/);
});

test('recorded branch wires captioned, poster-first, lazy video with controls', () => {
  const src = read(VIDEO_COMP);
  assert.match(src, /<video\b/);
  assert.match(src, /\bmuted\b/);
  assert.match(src, /playsInline/);
  assert.match(src, /preload="none"/);
  assert.match(src, /poster=\{media\.poster\}/);
  assert.match(src, /<track kind="captions"/);
  assert.match(src, /srcLang="en"/);
  assert.match(src, /type="video\/webm"/);
  assert.match(src, /type="video\/mp4"/);
  // Play/pause and transcript text alternative, both operable.
  assert.match(src, /data-tour-play/);
  assert.match(src, /aria-pressed/);
  assert.match(src, /data-tour-transcript-toggle/);
  assert.match(src, /aria-expanded/);
  assert.match(src, /data-tour-transcript-property|data-tour-transcript/);
});

// ---------------------------------------------------------------------------
// M5 TUI module contract — real PTY only, planned until 4.2
// ---------------------------------------------------------------------------

test('M5 renders a planned real-PTY slot with operable text alternative', () => {
  const src = read(TUI_COMP);
  assert.match(src, /data-tui-recording-module/);
  assert.match(src, /data-module="m5"/);
  assert.match(src, /Planned/);
  assert.match(src, /real PTY/i);
  assert.match(src, /120/);
  assert.match(src, /not yet encoded|task 4\.2/i);
  // Transcript toggle is a real button with an announced state.
  assert.match(src, /<button\b[^>]*type="button"/);
  assert.match(src, /data-tui-transcript-toggle/);
  assert.match(src, /aria-expanded/);
  assert.match(src, /data-tui-transcript/);
  // The recorded branch is wired the same way as M4.
  assert.match(src, /mediaStatus === 'recorded'/);
  assert.match(src, /<TourVideo\b/);
  // Honesty: no invented terminal output is rendered as a capture.
  assert.doesNotMatch(src, /dw serve|task .* leased to a worker/);
  const data = read(TUI_DATA);
  assert.match(data, /status: 'planned'/);
  assert.match(data, /PTTY|PTY/);
});

// ---------------------------------------------------------------------------
// Mounts — product-tour page + home See-it chapter
// ---------------------------------------------------------------------------

test('M4/M5 mount on the product-tour page inside its section', () => {
  const page = read(TOUR_PAGE);
  assert.match(page, /data-page-id="product-tour"/);
  assert.match(
    page,
    /import \{ ProductTourTabs \} from '\.\.\/components\/modules\/ProductTour\.tsx';/,
  );
  assert.match(page, /<ProductTourTabs \/>/);
  assert.match(
    page,
    /import \{ TuiRecording \} from '\.\.\/components\/modules\/TuiRecording\.tsx';/,
  );
  assert.match(page, /<TuiRecording \/>/);
  // Both modules sit inside the page <section>.
  const open = page.indexOf('<section');
  const close = page.indexOf('</section>');
  assert.ok(page.indexOf('<ProductTourTabs />') > open && page.indexOf('<ProductTourTabs />') < close);
  assert.ok(page.indexOf('<TuiRecording />') > open && page.indexOf('<TuiRecording />') < close);
});

test('M4/M5 mount in the home See-it-work chapter', () => {
  const chapter = read(SEE_IT);
  assert.match(
    chapter,
    /import \{ ProductTourTabs \} from '\.\.\/modules\/ProductTour\.tsx';/,
  );
  assert.match(chapter, /<ProductTourTabs \/>/);
  assert.match(
    chapter,
    /import \{ TuiRecording \} from '\.\.\/modules\/TuiRecording\.tsx';/,
  );
  assert.match(chapter, /<TuiRecording \/>/);
  // Existing home evidence stays: the #see-it anchor and the verified
  // still capture remain part of the chapter.
  assert.match(chapter, /id="see-it"/);
  assert.match(chapter, /PRODUCT_ASSETS\.dashboardDark/);
});

// ---------------------------------------------------------------------------
// Offline, no-network, CSS/a11y surface
// ---------------------------------------------------------------------------

test('M4/M5 modules and mounts make no network requests and keep no input', () => {
  for (const file of [TOUR_COMP, TUI_COMP, VIDEO_COMP, TOUR_DATA, TUI_DATA, TOUR_PAGE, SEE_IT]) {
    const src = read(file);
    assert.doesNotMatch(src, NETWORK_SURFACE, file);
    assert.doesNotMatch(src, STORAGE_SURFACE, file);
    assert.doesNotMatch(src, FORBIDDEN_FREE_CLAIMS, file);
  }
  // No external media hosts; the only absolute URL allowed on the
  // tour page is the pre-existing GitHub README link.
  for (const file of [TOUR_COMP, TUI_COMP, VIDEO_COMP]) {
    const src = read(file);
    assert.doesNotMatch(src, /https?:\/\//, file);
    assert.doesNotMatch(src, /<img\b[^>]*src=\{?\s*['"`]https?:\/\//, file);
  }
});

test('M4/M5 styles live in modules.css with reserved ratio and reduced motion', () => {
  assert.ok(existsSync(join(pkgDir, MODULE_CSS)), 'modules.css exists');
  const css = read(MODULE_CSS);
  assert.match(css, /\.product-tour-tabs/);
  assert.match(css, /\.tui-recording/);
  assert.match(css, /aspect-ratio:\s*16\s*\/\s*9/);
  assert.match(css, /var\(--p-accent\)/);
  assert.match(css, /var\(--p-surface\)/);
  assert.match(css, /min-height:\s*2\.75rem/);
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)', css.indexOf('M4')));
  assert.ok(reduced.length > 0, 'M4/M5 reduced-motion block present');
  assert.match(reduced, /\.product-tour-tab|\.tour-play-btn|\.tui-recording-tab/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('M4/M5 components import their scoped stylesheet and are exported', () => {
  assert.match(read(TOUR_COMP), /import '\.\/modules\.css'/);
  assert.match(read(TUI_COMP), /import '\.\/modules\.css'/);
  assert.match(read(TOUR_COMP), /export function ProductTourTabs/);
  assert.match(read(TUI_COMP), /export function TuiRecording/);
  assert.match(read(VIDEO_COMP), /export function TourVideo/);
});
