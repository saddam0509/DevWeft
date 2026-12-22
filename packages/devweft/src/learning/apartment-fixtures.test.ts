// Flagship synthetic fixtures (apartment-maintenance-mission task 2.1;
// DW-026; learning-paths design D3; brief §4.1): the five story events for
// `apartment-maintenance-001` "A Better Place to Live" as fictional,
// deterministic records. Data only — no I/O, no network, no execution. The
// pack builder materialises these records into a `learning-paths` pack
// (`mission.json` + chapter files) that `loadMissionPack` reads unchanged;
// `buildApartmentFixturePack` is a test/demo helper over `node:fs` and is
// the only I/O here. No real resident data, no contact details, no URLs.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { loadMissionPack, type LoadMissionOutcome } from './index.ts';
import {
  APARTMENT_FIXTURE_EVENTS,
  APARTMENT_MISSION_PACK,
  APARTMENT_FIXTURE_IDS,
  buildApartmentFixturePack,
  flatEventIds,
  type FixtureEventId,
} from './apartment-fixtures.ts';
// Task 2.1 (apartment-maintenance-mission; DW-026; learning-paths D3): the
// flagship pack ships the five brief §4.1 synthetic fixtures (4B water pump,
// 7A lift, technician no-show, unfinished work, committee cost report) with
// fictional names only. The discovery chapter shows all five events offline
// in order, labelled synthetic, and no external message is read (Scenarios:
// "Discovery shows the fixture story", "Fixtures load offline").

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function loaded(outcome: LoadMissionOutcome): Extract<LoadMissionOutcome, { status: 'loaded' }> {
  assert.equal(outcome.status, 'loaded', outcome.status === 'refused' ? outcome.detail : '');
  return outcome as Extract<LoadMissionOutcome, { status: 'loaded' }>;
}

test('fixture catalogue names exactly the five brief events in story order', () => {
  assert.deepEqual([...APARTMENT_FIXTURE_IDS], [
    'water-pump-4b',
    'lift-fault-7a',
    'technician-no-show',
    'unfinished-work',
    'committee-cost-report',
  ]);
  assert.equal(APARTMENT_FIXTURE_EVENTS.length, 5);
  assert.deepEqual(
    APARTMENT_FIXTURE_EVENTS.map((e) => e.id),
    [...APARTMENT_FIXTURE_IDS],
  );
  for (const event of APARTMENT_FIXTURE_EVENTS) {
    assert.equal(event.synthetic, true, `${event.id} is labelled synthetic`);
    assert.ok(event.title.length > 0, `${event.id} has a title`);
    assert.ok(event.summary.length > 0, `${event.id} has a summary`);
    assert.ok(event.messages.length > 0, `${event.id} carries simulated messages`);
    for (const message of event.messages) {
      assert.ok(message.speaker.length > 0, `${event.id}: speaker name present`);
      assert.ok(message.text.length > 0, `${event.id}: message text present`);
      assert.ok(
        typeof message.minute === 'number' && Number.isFinite(message.minute) && message.minute >= 0,
        `${event.id}: minute is a non-negative offset`,
      );
    }
  }
});

test('the five events appear in order in the simulated group chat', () => {
  const flat = flatEventIds(APARTMENT_FIXTURE_EVENTS);
  assert.deepEqual(flat, [
    'water-pump-4b',
    'lift-fault-7a',
    'technician-no-show',
    'unfinished-work',
    'committee-cost-report',
  ]);
  // Every event contributes at least one message to the chat stream, and the
  // stream preserves within-event message order (minutes never run backwards).
  const all = APARTMENT_FIXTURE_EVENTS.flatMap((e) => e.messages.map((m) => ({ id: e.id, minute: m.minute })));
  let lastIdIndex = -1;
  for (const m of all) {
    const idx = APARTMENT_FIXTURE_IDS.indexOf(m.id as FixtureEventId);
    assert.ok(idx >= lastIdIndex, 'chat events stay in story order');
    lastIdIndex = idx;
  }
  for (const event of APARTMENT_FIXTURE_EVENTS) {
    for (let i = 1; i < event.messages.length; i++) {
      assert.ok(
        (event.messages[i]?.minute ?? 0) >= (event.messages[i - 1]?.minute ?? 0),
        `${event.id}: minutes are non-decreasing`,
      );
    }
  }
});

test('fixtures use fictional names only and carry the brief story beats', () => {
  const text = JSON.stringify(APARTMENT_FIXTURE_EVENTS);
  // Story beats from brief §4.1.
  assert.match(text, /4B/);
  assert.match(text, /water pump/i);
  assert.match(text, /7A/);
  assert.match(text, /lift/i);
  assert.match(text, /technician/i);
  assert.match(text, /did not arrive|no-show|missed/i);
  assert.match(text, /unfinished|incomplete/i);
  assert.match(text, /committee/i);
  assert.match(text, /cost report|monthly.*cost|expense/i);
  // Fictional-only guard: no e-mail addresses, phone numbers or URLs anywhere.
  assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, 'no email addresses');
  assert.doesNotMatch(text, /\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/, 'no phone numbers');
  assert.doesNotMatch(text, /https?:\/\//i, 'no URLs');
  assert.doesNotMatch(text, /\b(postcode|passport|bank account|card number)\b/i, 'no sensitive identifiers');
});

test('building directory uses fictional role labels only', () => {
  assert.equal(APARTMENT_MISSION_PACK.building.residents.length, 2);
  for (const person of APARTMENT_MISSION_PACK.building.residents) {
    assert.match(person.apartment, /^(4B|7A)$/);
    assert.ok(person.name.length > 0);
    assert.ok(!person.name.includes('@'), 'resident names carry no contact data');
    assert.ok(!/\d{3}/.test(person.name), 'resident names are names, not numbers');
  }
  assert.ok(APARTMENT_MISSION_PACK.building.manager.name.length > 0);
  assert.ok(APARTMENT_MISSION_PACK.building.committee.chair.length > 0);
  assert.ok(APARTMENT_MISSION_PACK.building.technicians.length >= 1);
  for (const tech of APARTMENT_MISSION_PACK.building.technicians) {
    assert.ok(tech.name.length > 0);
    assert.ok(tech.trade.length > 0);
  }
});

test('committee cost report fixture carries exact integer minor-unit totals', () => {
  const report = APARTMENT_MISSION_PACK.costReport;
  assert.equal(report.currency, 'EUR');
  assert.ok(report.expenses.length >= 3, 'report lists several expenses');
  let sum = 0;
  for (const expense of report.expenses) {
    assert.ok(Number.isInteger(expense.amountMinor), `${expense.id}: amount is integer minor units`);
    assert.ok(expense.amountMinor > 0, `${expense.id}: amount is positive`);
    assert.ok(expense.currency === report.currency, `${expense.id}: currency matches report`);
    sum += expense.amountMinor;
  }
  assert.equal(report.totalMinor, sum, 'published total equals the integer sum of detail rows');
  assert.ok(Number.isInteger(report.totalMinor) && report.totalMinor === sum);
  // The month summary event must surface the same published total.
  const event = APARTMENT_FIXTURE_EVENTS.find((e) => e.id === 'committee-cost-report');
  assert.ok(event, 'committee-cost-report event exists');
  assert.ok(
    event.messages.some((m) => m.text.includes(String(report.totalMinor))),
    'committee message states the exact total',
  );
});

test('synthetic metadata is consistent and erasable data (JSON round-trip)', () => {
  const roundTripped = JSON.parse(JSON.stringify(APARTMENT_FIXTURE_EVENTS)) as typeof APARTMENT_FIXTURE_EVENTS;
  assert.deepEqual(roundTripped, APARTMENT_FIXTURE_EVENTS);
  const packRoundTrip = JSON.parse(JSON.stringify(APARTMENT_MISSION_PACK)) as typeof APARTMENT_MISSION_PACK;
  assert.deepEqual(packRoundTrip, APARTMENT_MISSION_PACK);
});

test('(scenario: Discovery shows the fixture story) discovery chapter loads offline and shows all five events in order', () => {
  const result = buildApartmentFixturePack();
  dirs.push(dirname(result.packDir));
  const mission = loaded(loadMissionPack(result.packDir)).mission;
  assert.equal(mission.id, 'apartment-maintenance-001');
  assert.equal(mission.title, 'A Better Place to Live');
  const discovery = mission.chapters.find((c) => c.id === 'problem-discovery');
  assert.ok(discovery, 'discovery chapter exists');
  assert.deepEqual(discovery.checks, ['learner-confirms']);
  const content = readFileSync(join(result.packDir, ...discovery.content.split('/')), 'utf8');
  // All five events appear in order in the discovery chapter content.
  let cursor = -1;
  for (const event of APARTMENT_FIXTURE_EVENTS) {
    const at = content.indexOf(event.title);
    assert.ok(at > cursor, `${event.id} (${event.title}) appears after the previous event`);
    cursor = at;
    assert.ok(content.includes(event.id), `${event.id} is named in the chapter`);
    for (const message of event.messages) {
      assert.ok(content.includes(message.text), `${event.id}: message "${message.text.slice(0, 24)}…" shown`);
      assert.ok(content.includes(message.speaker), `${event.id}: speaker ${message.speaker} shown`);
    }
  }
  assert.match(content, /synthetic/i, 'chapter labels the fixtures synthetic');
  assert.match(content, /fictional/i, 'chapter states names are fictional');
  assert.doesNotMatch(content, /https?:\/\//i, 'discovery chapter reads no external message');
});

test('(scenario: Fixtures load offline) the whole pack loads with no network and every fixture is labelled synthetic', () => {
  const result = buildApartmentFixturePack();
  dirs.push(dirname(result.packDir));
  const mission = loaded(loadMissionPack(result.packDir)).mission;
  assert.ok(mission.constraints.synthetic_data_default, 'pack opts into synthetic data by default');
  assert.equal(mission.constraints.incremental_budget, 0, 'pack needs no spend');
  assert.ok(mission.chapters.length >= 1);
  for (const chapter of mission.chapters) {
    const content = readFileSync(join(result.packDir, ...chapter.content.split('/')), 'utf8');
    assert.ok(content.length > 0, `${chapter.id}: content present`);
    assert.doesNotMatch(content, /https?:\/\//i, `${chapter.id}: no external references`);
  }
  for (const event of APARTMENT_FIXTURE_EVENTS) {
    assert.equal(event.synthetic, true, `${event.id} is labelled synthetic`);
  }
  const discovery = mission.chapters.find((c) => c.id === 'problem-discovery');
  assert.ok(discovery);
  const discoveryContent = readFileSync(join(result.packDir, ...discovery.content.split('/')), 'utf8');
  assert.match(discoveryContent, /synthetic/i);
});

test('mission manifest matches the learning-paths D3 flagship outline (ten chapters, local route)', () => {
  const result = buildApartmentFixturePack();
  dirs.push(dirname(result.packDir));
  const mission = loaded(loadMissionPack(result.packDir)).mission;
  assert.equal(mission.schemaVersion, 1);
  assert.equal(mission.version, '1.0.0');
  assert.equal(mission.level, 'beginner');
  assert.deepEqual(mission.completionPaths, ['local', 'hosted-optional']);
  assert.deepEqual(
    mission.chapters.map((c) => c.id),
    [
      'problem-discovery',
      'research',
      'product-planning',
      'specification',
      'design',
      'architecture-and-resources',
      'git-and-implementation',
      'test-and-secure',
      'run-or-deploy',
      'operate',
    ],
  );
  const byId = new Map(mission.chapters.map((c) => [c.id, c]));
  assert.deepEqual(byId.get('problem-discovery')?.prerequisites, []);
  assert.deepEqual(byId.get('research')?.prerequisites, ['problem-discovery']);
  assert.deepEqual(byId.get('test-and-secure')?.checks, ['tests-pass']);
  assert.deepEqual(byId.get('operate')?.prerequisites, ['run-or-deploy']);
});
