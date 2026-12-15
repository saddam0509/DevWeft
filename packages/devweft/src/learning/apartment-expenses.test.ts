import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APARTMENT_MISSION_PACK, type FixtureExpense } from './apartment-fixtures.ts';
import { APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT } from './apartment-fixtures.ts';
import {
  addExpense,
  buildCommitteeMonthSummary,
  expenseMonth,
  exportExpenseCsv,
  validateExpense,
  type ExpensesOutcome,
} from './apartment-expenses.ts';

// Task 2.3 (apartment-maintenance-mission; DW-026, DW-023; design D4/D5):
// integer-minor-unit expenses and the committee month summary over the R-P05a
// fixtures — data-only, no server, no network. Scenarios: "Expense totals
// agree (AM-05)" (summary total === integer sum of authorised detail rows)
// and "Floating amount rejected" (fractional subunit input refused, nothing
// stored). The Sheets destination is demoted to a one-way CSV export shape
// (design D5); the live Sheets push is deferred in tasks.md.

function ok<T>(outcome: ExpensesOutcome<T>): Extract<ExpensesOutcome<T>, { ok: true }> {
  assert.equal(outcome.ok, true, outcome.ok === false ? outcome.detail : '');
  return outcome as Extract<ExpensesOutcome<T>, { ok: true }>;
}

function refused<T>(outcome: ExpensesOutcome<T>): Extract<ExpensesOutcome<T>, { ok: false }> {
  assert.equal(outcome.ok, false, 'expected a refusal');
  return outcome as Extract<ExpensesOutcome<T>, { ok: false }>;
}

function expense(overrides: Partial<FixtureExpense> = {}): FixtureExpense {
  return {
    id: 'EXP-900',
    description: 'Test expense',
    amountMinor: 1234,
    currency: 'EUR',
    apartment: '4B',
    ...overrides,
  };
}

test('fixture expenses constant carries the EXP-001.. rows verbatim, in integer minor units', () => {
  assert.equal(APARTMENT_FIXTURE_EXPENSES.length, APARTMENT_FIXTURE_COST_REPORT.expenses.length);
  assert.deepEqual(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.expenses);
  assert.deepEqual(
    APARTMENT_FIXTURE_EXPENSES.map((e) => e.id),
    ['EXP-001', 'EXP-002', 'EXP-003'],
  );
  for (const e of APARTMENT_FIXTURE_EXPENSES) {
    assert.ok(Number.isInteger(e.amountMinor), `${e.id}: integer minor units`);
    assert.ok(e.amountMinor > 0, `${e.id}: positive`);
  }
});

test('expenseMonth extracts a YYYY-MM month from a supported date shape', () => {
  assert.equal(expenseMonth('2026-12-15'), '2026-12');
  assert.equal(expenseMonth('2026-12'), '2026-12');
  assert.equal(expenseMonth('15/12/2026'), '2026-12');
  assert.equal(expenseMonth('December 2026'), '2026-12');
  assert.equal(expenseMonth('not a date'), null);
  assert.equal(expenseMonth('2026-13-40'), null);
});

test('(scenario: Floating amount rejected) fractional subunit amounts are refused and nothing is stored', () => {
  const fractional = expense({ amountMinor: 12.5 });
  const outcome = validateExpense(fractional);
  const r = refused(outcome);
  assert.equal(r.reason, 'amount-fractional');
  assert.match(r.detail, /12\.5/);
  // Nothing lands in the ledger when a fractional amount is refused.
  const ledger = addExpense([], fractional);
  assert.equal(ledger.ok, false);
  assert.deepEqual(APARTMENT_FIXTURE_EXPENSES.filter((e) => e.id === 'EXP-900').length, 0);
});

test('validateExpense refuses negative, zero, NaN, infinite and non-integer amounts', () => {
  assert.equal(refused(validateExpense(expense({ amountMinor: -100 }))).reason, 'amount-negative');
  assert.equal(refused(validateExpense(expense({ amountMinor: 0 }))).reason, 'amount-not-positive');
  assert.equal(refused(validateExpense(expense({ amountMinor: Number.NaN }))).reason, 'amount-not-integer');
  assert.equal(refused(validateExpense(expense({ amountMinor: Number.POSITIVE_INFINITY }))).reason, 'amount-not-integer');
  assert.equal(refused(validateExpense(expense({ amountMinor: 0.01 }))).reason, 'amount-fractional');
});

test('validateExpense refuses missing identity, blank description, bad currency and mixed-currency rows', () => {
  assert.equal(refused(validateExpense(expense({ id: '' }))).reason, 'id-missing');
  assert.equal(refused(validateExpense(expense({ description: '  ' }))).reason, 'description-missing');
  assert.equal(refused(validateExpense(expense({ currency: '' }))).reason, 'currency-missing');
  assert.equal(
    refused(validateExpense(expense({ currency: 'USD' }), APARTMENT_FIXTURE_EXPENSES)).reason,
    'currency-mismatch',
  );
});

test('validateExpense accepts a well-formed integer-minor-unit expense', () => {
  const outcome = ok(validateExpense(expense({ currency: 'EUR' }), APARTMENT_FIXTURE_EXPENSES));
  assert.equal(outcome.value.amountMinor, 1234);
  assert.equal(outcome.value.currency, 'EUR');
});

test('addExpense rejects a duplicate expense id and never stores two rows with one id', () => {
  const first = ok(addExpense([], expense({ id: 'EXP-900' })));
  const second = addExpense(first.value, expense({ id: 'EXP-900', amountMinor: 9999 }));
  const r = refused(second);
  assert.equal(r.reason, 'duplicate-id');
  assert.equal(first.value.length, 1);
  assert.equal(first.value[0]?.amountMinor, 1234, 'original row is unchanged');
});

test('addExpense appends an authorised expense and the month total grows by exactly its integer amount', () => {
  const before = buildCommitteeMonthSummary(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.month);
  const added = ok(addExpense(APARTMENT_FIXTURE_EXPENSES, expense({ id: 'EXP-901', amountMinor: 851 })));
  const after = buildCommitteeMonthSummary(added.value, APARTMENT_FIXTURE_COST_REPORT.month);
  assert.equal(after.totalMinor, before.totalMinor + 851);
  assert.equal(after.expenses.length, before.expenses.length + 1);
});

test('(scenario: Expense totals agree (AM-05)) committee month summary total equals the integer sum of authorised detail rows', () => {
  const summary = buildCommitteeMonthSummary(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.month);
  let sum = 0;
  for (const e of summary.expenses) sum += e.amountMinor;
  assert.equal(summary.totalMinor, sum);
  assert.equal(summary.totalMinor, APARTMENT_MISSION_PACK.costReport.totalMinor);
  assert.equal(summary.month, APARTMENT_MISSION_PACK.costReport.month);
  assert.equal(summary.currency, APARTMENT_MISSION_PACK.costReport.currency);
  assert.deepEqual(
    summary.expenses.map((e) => e.id),
    ['EXP-001', 'EXP-002', 'EXP-003'],
  );
  for (const e of summary.expenses) assert.ok(Number.isInteger(e.amountMinor));
});

test('committee month summary returns only authorised rows for the requested month and currency', () => {
  const otherMonth = { ...expense({ id: 'EXP-100', amountMinor: 100 }), date: '2026-11-20' };
  const summary = buildCommitteeMonthSummary(
    [
      ...APARTMENT_FIXTURE_EXPENSES,
      otherMonth,
      { ...expense({ id: 'EXP-101', currency: 'USD', amountMinor: 50 }) },
    ],
    APARTMENT_FIXTURE_COST_REPORT.month,
    'EUR',
  );
  assert.deepEqual(
    summary.expenses.map((e) => e.id),
    ['EXP-001', 'EXP-002', 'EXP-003'],
  );
  assert.equal(summary.totalMinor, 28149);
});

test('committee month summary for an empty month totals zero with no rows', () => {
  const summary = buildCommitteeMonthSummary([], '2027-01');
  assert.equal(summary.month, '2027-01');
  assert.equal(summary.currency, 'EUR');
  assert.equal(summary.totalMinor, 0);
  assert.deepEqual(summary.expenses, []);
});

test('exportExpenseCsv emits a one-way Sheets-shaped export: header, detail rows and a total line', () => {
  const summary = buildCommitteeMonthSummary(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.month);
  const csv = exportExpenseCsv(summary);
  const lines = csv.trimEnd().split('\n');
  assert.equal(lines[0], 'month,currency,id,description,amountMinor,apartment');
  assert.equal(lines.length, 5, 'header + 3 detail rows + total line');
  assert.match(lines[1]!, /EXP-001/);
  assert.match(lines[1]!, /14950/);
  assert.match(lines[2]!, /EXP-002/);
  assert.match(lines[3]!, /EXP-003/);
  assert.match(lines[4]!, /TOTAL/);
  assert.match(lines[4]!, /28149/);
  // The export is a pure function of the summary: re-exporting changes nothing.
  assert.equal(exportExpenseCsv(summary), csv);
});

test('expense CSV escapes commas and quotes in descriptions', () => {
  const summary = buildCommitteeMonthSummary(
    [expense({ id: 'EXP-777', description: 'Seal kit, "heavy" duty', amountMinor: 4200 })],
    APARTMENT_FIXTURE_COST_REPORT.month,
  );
  const csv = exportExpenseCsv(summary);
  assert.match(csv, /"Seal kit, ""heavy"" duty"/);
});

test('expense ledger is deterministic: same input rows always produce the same summary', () => {
  const a = buildCommitteeMonthSummary(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.month);
  const b = buildCommitteeMonthSummary(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.month);
  assert.deepEqual(a, b);
  // The ledger never mutates its input rows.
  assert.deepEqual(APARTMENT_FIXTURE_EXPENSES, APARTMENT_FIXTURE_COST_REPORT.expenses);
});
