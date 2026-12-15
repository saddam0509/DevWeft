// Flagship expenses (apartment-maintenance-mission task 2.3; DW-026, DW-023;
// design D4/D5): integer-minor-unit expense validation, ledger append and the
// committee month summary over the R-P05a fixture records. Data only — pure
// functions, no I/O, no network, no floats anywhere near money (D4). The
// Sheets destination stays a one-way export (D5): `exportExpenseCsv` renders
// the month summary as the CSV a Sheets import would consume; no live Sheets
// push is built here (deferred in tasks.md). Role enforcement (AM-02) belongs
// to the 2.2 reference server; this module validates and sums only.
import type { FixtureExpense } from './apartment-fixtures.ts';

/** Closed refusal reasons for an expense that cannot be recorded. */
export type ExpenseRefusalReason =
  | 'amount-not-integer'
  | 'amount-fractional'
  | 'amount-negative'
  | 'amount-not-positive'
  | 'id-missing'
  | 'description-missing'
  | 'currency-missing'
  | 'currency-mismatch'
  | 'duplicate-id';

/** Outcome of a ledger operation: the value, or a refusal with a reason. */
export type ExpensesOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; reason: ExpenseRefusalReason; detail: string };

/**
 * A ledger expense: a fixture row plus an optional ISO date. Dated rows are
 * attributed to the month their date falls in; undated fixture rows belong
 * to the month they are reported in.
 */
export interface ExpenseRecord extends FixtureExpense {
  /** Optional `YYYY-MM-DD` date; when present it decides the month. */
  date?: string;
}

/** The committee's one-month view: authorised detail rows and their total. */
export interface CommitteeMonthSummary {
  month: string;
  currency: string;
  expenses: FixtureExpense[];
  /** Integer sum of `expenses[].amountMinor` — never a float (D4). */
  totalMinor: number;
}

const MONTH_NAMES: Record<string, string> = {
  january: '01',
  february: '02',
  march: '03',
  april: '04',
  may: '05',
  june: '06',
  july: '07',
  august: '08',
  september: '09',
  october: '10',
  november: '11',
  december: '12',
};

/**
 * Extract a `YYYY-MM` month from a supported date shape (`YYYY-MM-DD`,
 * `YYYY-MM`, `DD/MM/YYYY` or `Month YYYY`). Returns `null` for anything else
 * so an undatable expense is never silently attributed to a month.
 */
export function expenseMonth(date: string): string | null {
  const iso = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(date.trim());
  if (iso) {
    const month = Number(iso[2]);
    if (month < 1 || month > 12) return null;
    if (iso[3] !== undefined) {
      const day = Number(iso[3]);
      if (day < 1 || day > 31) return null;
    }
    return `${iso[1]}-${iso[2]}`;
  }
  const slash = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date.trim());
  if (slash) {
    const month = Number(slash[2]);
    const day = Number(slash[1]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${slash[3]}-${slash[2]}`;
  }
  const named = /^([A-Za-z]+)\s+(\d{4})$/.exec(date.trim());
  if (named) {
    const month = MONTH_NAMES[named[1]!.toLowerCase()];
    return month ? `${named[2]}-${month}` : null;
  }
  return null;
}

function refusal(reason: ExpenseRefusalReason, detail: string): { ok: false; reason: ExpenseRefusalReason; detail: string } {
  return { ok: false, reason, detail };
}

/**
 * Validate one expense against the integer-minor-unit rule (D4): the amount
 * must be a positive integer number of minor units with an explicit currency.
 * A fractional subunit value, a non-finite number and a mixed-currency row
 * are all refused before anything is stored (AM-05 fixture basis; scenario
 * "Floating amount rejected"). When `existing` is given, the row's currency
 * must match the ledger's single currency.
 */
export function validateExpense(
  expense: ExpenseRecord,
  existing: readonly FixtureExpense[] = [],
): ExpensesOutcome<ExpenseRecord> {
  if (expense.id.trim().length === 0) {
    return refusal('id-missing', 'expense id is required');
  }
  if (expense.description.trim().length === 0) {
    return refusal('description-missing', `expense ${expense.id}: description is required`);
  }
  if (expense.currency.trim().length === 0) {
    return refusal('currency-missing', `expense ${expense.id}: currency is required`);
  }
  const amount = expense.amountMinor;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || !Number.isInteger(amount)) {
    if (typeof amount === 'number' && Number.isFinite(amount)) {
      return refusal(
        'amount-fractional',
        `expense ${expense.id}: amountMinor ${amount} is not integer minor units; fractional subunit values are rejected`,
      );
    }
    return refusal('amount-not-integer', `expense ${expense.id}: amountMinor must be a finite integer`);
  }
  if (amount < 0) {
    return refusal('amount-negative', `expense ${expense.id}: amountMinor ${amount} is negative`);
  }
  if (amount === 0) {
    return refusal('amount-not-positive', `expense ${expense.id}: amountMinor must be positive`);
  }
  if (existing.length > 0) {
    const ledgerCurrency = existing[0]!.currency;
    if (expense.currency !== ledgerCurrency) {
      return refusal(
        'currency-mismatch',
        `expense ${expense.id}: currency ${expense.currency} does not match ledger currency ${ledgerCurrency}`,
      );
    }
  }
  return { ok: true, value: { ...expense } };
}

/**
 * Append an authorised expense to a ledger, validating first (D4). A refused
 * expense leaves the ledger unchanged — no partial expense is ever stored —
 * and a duplicate id is refused so the AM-06 duplicate-submission simulation
 * can never create a second row for one expense.
 */
export function addExpense(
  ledger: readonly FixtureExpense[],
  expense: ExpenseRecord,
): ExpensesOutcome<ExpenseRecord[]> {
  const validated = validateExpense(expense, ledger);
  if (!validated.ok) return validated;
  if (ledger.some((e) => e.id === validated.value.id)) {
    return refusal('duplicate-id', `expense ${validated.value.id} is already recorded`);
  }
  return { ok: true, value: [...ledger, validated.value] };
}

/**
 * Build the committee's month summary: the authorised detail rows for one
 * `YYYY-MM` month in one currency, plus their integer total. When the ledger
 * carries no currency yet the summary defaults to EUR (the fixture pack's
 * currency); a mixed-currency ledger contributes only rows in the requested
 * currency. The total is an exact integer sum (AM-05), never a float.
 */
export function buildCommitteeMonthSummary(
  expenses: readonly ExpenseRecord[],
  month: string,
  currency?: string,
): CommitteeMonthSummary {
  const summaryCurrency = currency ?? expenses[0]?.currency ?? 'EUR';
  const rows = expenses.filter(
    (e) => e.currency === summaryCurrency && rowInMonth(e, month),
  );
  let totalMinor = 0;
  for (const e of rows) totalMinor += e.amountMinor;
  return { month, currency: summaryCurrency, expenses: rows, totalMinor };
}

/**
 * Whether a row belongs to `month`: a row with an explicit `date` belongs
 * when its date's month matches; a fixture ledger row without a date
 * belongs to the month it is reported in (the pack's cost report month, by
 * construction).
 */
function rowInMonth(expense: ExpenseRecord, month: string): boolean {
  if (typeof expense.date !== 'string' || expense.date.trim().length === 0) return true;
  return expenseMonth(expense.date) === month;
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Render a month summary as the one-way Sheets export shape (D5): a header
 * row, one detail row per expense and a TOTAL line, so the committee can
 * import the report copy into a spreadsheet. Pure — re-exporting the same
 * summary always yields the same bytes, and app data never depends on it.
 */
export function exportExpenseCsv(summary: CommitteeMonthSummary): string {
  const lines: string[] = ['month,currency,id,description,amountMinor,apartment'];
  for (const e of summary.expenses) {
    lines.push(
      [
        csvField(summary.month),
        csvField(summary.currency),
        csvField(e.id),
        csvField(e.description),
        csvField(e.amountMinor),
        csvField(e.apartment),
      ].join(','),
    );
  }
  lines.push(
    [
      csvField(summary.month),
      csvField(summary.currency),
      csvField('TOTAL'),
      csvField(''),
      csvField(summary.totalMinor),
      csvField(''),
    ].join(','),
  );
  return `${lines.join('\n')}\n`;
}
