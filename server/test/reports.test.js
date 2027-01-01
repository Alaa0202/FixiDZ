// reports.test.js
// Tests of the Reports & Analytics helpers (no database needed).

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countDeliveredInMonth,
  getDaysInMonth,
  getMonthRange,
  sumPartsUsed,
  summarizePayments,
  validateReportPeriod,
} from '../src/lib/reportSummary.js';

// Valid month and year are returned as numbers (query strings arrive as text)
test('report period accepts a valid month and year', () => {
  assert.deepEqual(validateReportPeriod('3', '2026'), { month: 3, year: 2026 });
  assert.deepEqual(validateReportPeriod(12, 2000), { month: 12, year: 2000 });
  assert.deepEqual(validateReportPeriod(1, 2100), { month: 1, year: 2100 });
});

// Bad values give a clear message naming the field
test('report period rejects bad months and years', () => {
  for (const month of ['0', '13', 'abc', '2.5', '', undefined]) {
    const result = validateReportPeriod(month, '2026');
    assert.ok(result.error, `month ${month} should be rejected`);
    assert.match(result.fields.month, /Month/);
    assert.equal(result.fields.year, undefined);
  }

  for (const year of ['1999', '2101', 'abc', undefined]) {
    const result = validateReportPeriod('5', year);
    assert.ok(result.error, `year ${year} should be rejected`);
    assert.match(result.fields.year, /Year/);
  }

  // Both wrong → both fields are named
  const both = validateReportPeriod('13', '1999');
  assert.ok(both.fields.month && both.fields.year);
});

// The month range starts on the 1st and ends on the 1st of the next month
test('month range covers the whole month, December included', () => {
  const march = getMonthRange(2026, 3);
  assert.equal(march.start.getTime(), new Date(2026, 2, 1).getTime());
  assert.equal(march.end.getTime(), new Date(2026, 3, 1).getTime());

  const december = getMonthRange(2026, 12);
  assert.equal(december.end.getTime(), new Date(2027, 0, 1).getTime());
});

// Number of days, leap years included
test('days in month', () => {
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2026, 1), 31);
  assert.equal(getDaysInMonth(2026, 4), 30);
});

// One entry per day, 0 on days without payments, payments of the same day added together
test('payments are summed per day', () => {
  const payments = [
    { amount: 2000, paidAt: new Date(2024, 1, 3, 10) },
    { amount: 500, paidAt: new Date(2024, 1, 3, 17) },
    { amount: 7000, paidAt: new Date(2024, 1, 29, 9) },
  ];

  const summary = summarizePayments(payments, 2024, 2);
  assert.equal(summary.total, 9500);
  assert.equal(summary.count, 3);
  assert.equal(summary.perDay.length, 29);
  assert.deepEqual(summary.perDay[0], { day: 1, total: 0 });
  assert.deepEqual(summary.perDay[2], { day: 3, total: 2500 });
  assert.deepEqual(summary.perDay[28], { day: 29, total: 7000 });
});

// A month without payments still has every day, all at 0
test('a month without payments gives zeros', () => {
  const summary = summarizePayments([], 2026, 1);
  assert.equal(summary.total, 0);
  assert.equal(summary.count, 0);
  assert.equal(summary.perDay.length, 31);
  assert.ok(summary.perDay.every((entry) => entry.total === 0));
});

// Only the latest delivery of each repair counts, and only if it is in the month
test('delivered repairs are counted once, by their latest delivery', () => {
  const { start, end } = getMonthRange(2026, 3);
  const rows = [
    { repairId: 1, changedAt: new Date(2026, 2, 5) }, // delivered in March → counts
    { repairId: 2, changedAt: new Date(2026, 1, 20) }, // delivered in February...
    { repairId: 2, changedAt: new Date(2026, 2, 10) }, // ...and again in March → counts once
    { repairId: 3, changedAt: new Date(2026, 2, 2) }, // delivered in March...
    { repairId: 3, changedAt: new Date(2026, 3, 1) }, // ...but again in April → not March
    { repairId: 4, changedAt: new Date(2026, 1, 28) }, // February only → no
    { repairId: 5, changedAt: new Date(2026, 3, 1) }, // exactly 1 April → no (end is excluded)
  ];

  assert.equal(countDeliveredInMonth(rows, start, end), 2);
  assert.equal(countDeliveredInMonth([], start, end), 0);
});

// Same part on several repairs is merged; biggest first, ties by name, at most `limit`
test('most-used parts are merged, sorted and limited', () => {
  const rows = [
    { partId: 1, quantity: 2, part: { name: 'Screen A52' } },
    { partId: 2, quantity: 1, part: { name: 'Battery iPhone 11' } },
    { partId: 1, quantity: 3, part: { name: 'Screen A52' } },
    { partId: 3, quantity: 4, part: { name: 'Charging port' } },
    { partId: 4, quantity: 1, part: { name: 'Adhesive' } },
    { partId: 5, quantity: 1, part: { name: 'Camera glass' } },
    { partId: 6, quantity: 1, part: { name: 'Speaker' } },
  ];

  assert.deepEqual(sumPartsUsed(rows, 5), [
    { name: 'Screen A52', quantity: 5 },
    { name: 'Charging port', quantity: 4 },
    { name: 'Adhesive', quantity: 1 },
    { name: 'Battery iPhone 11', quantity: 1 },
    { name: 'Camera glass', quantity: 1 },
  ]);
  assert.deepEqual(sumPartsUsed([], 5), []);
});

// The period errors also have stable codes, translated by the client
test('report period errors come with stable codes', () => {
  const both = validateReportPeriod('13', '1999');
  assert.equal(both.code, 'invalidPeriod');
  assert.deepEqual(both.fieldCodes, { month: 'monthInvalid', year: 'yearInvalid' });
  assert.deepEqual(both.params, { min: 2000, max: 2100 });
});
