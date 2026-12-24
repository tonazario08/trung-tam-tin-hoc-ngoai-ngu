const assert = require('node:assert/strict');
const { test } = require('node:test');
const { toAttendanceIsoDate } = require('../src/lib/attendance-date.ts');

test('converts Vietnamese attendance dates to the API format without changing the calendar day', () => {
  assert.equal(toAttendanceIsoDate('03/12/2026'), '2026-12-03');
  assert.equal(toAttendanceIsoDate('29/02/2024'), '2024-02-29');
});

test('rejects impossible, malformed and empty attendance dates', () => {
  assert.equal(toAttendanceIsoDate('31/02/2026'), null);
  assert.equal(toAttendanceIsoDate('29/02/2026'), null);
  assert.equal(toAttendanceIsoDate('2026-12-03'), null);
  assert.equal(toAttendanceIsoDate(''), null);
});
