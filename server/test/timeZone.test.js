// timeZone.test.js
// Checks that the days and months of the server follow the Algerian time (UTC+1),
// even when the computer uses another time zone, like Vercel (UTC).

import test from 'node:test';
import assert from 'node:assert/strict';

// Start in UTC like Vercel, then load the Algerian time zone
process.env.TZ = 'UTC';
await import('../src/lib/timeZone.js');
const { getMonthRange, summarizePayments } = await import('../src/lib/reportSummary.js');

// Midnight in Algeria is 23:00 UTC the day before
test('a month starts at midnight in Algeria', () => {
  const { start, end } = getMonthRange(2026, 12);
  assert.equal(start.toISOString(), '2026-11-30T23:00:00.000Z');
  assert.equal(end.toISOString(), '2026-12-31T23:00:00.000Z');
});

// 1 December at 00:30 in Algeria = 30 November at 23:30 UTC
test('a payment made just after midnight is counted on its own day', () => {
  const payments = [{ amount: 1000, paidAt: '2026-11-30T23:30:00.000Z' }];
  const { perDay } = summarizePayments(payments, 2026, 12);
  assert.deepEqual(perDay[0], { day: 1, total: 1000 });
});
