const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  toDateStr,
  parseDateStr,
  formatDisplayDate,
  nightsBetween,
  buildMonthGrid,
  pickRange,
} = require('../public/js/date-utils.js');

test('toDateStr pads month and day to two digits', () => {
  assert.equal(toDateStr(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(toDateStr(new Date(2026, 11, 31)), '2026-12-31');
});

test('parseDateStr returns null for empty or invalid input', () => {
  assert.equal(parseDateStr(''), null);
  assert.equal(parseDateStr(null), null);
  assert.equal(parseDateStr('2026-12'), null);
});

test('parseDateStr builds a local date', () => {
  const date = parseDateStr('2026-12-10');
  assert.equal(date.getFullYear(), 2026);
  assert.equal(date.getMonth(), 11);
  assert.equal(date.getDate(), 10);
});

test('toDateStr and parseDateStr round-trip', () => {
  assert.equal(toDateStr(parseDateStr('2026-12-10')), '2026-12-10');
});

test('formatDisplayDate formats English dates and defaults to a dash', () => {
  assert.equal(formatDisplayDate('2026-12-06'), 'Dec 06, 2026');
  assert.equal(formatDisplayDate(''), '—');
});

test('nightsBetween counts whole nights and handles missing values', () => {
  assert.equal(nightsBetween('2026-12-10', '2026-12-10'), 0);
  assert.equal(nightsBetween('2026-12-10', '2026-12-11'), 1);
  assert.equal(nightsBetween('2026-12-10', '2026-12-15'), 5);
  assert.equal(nightsBetween('', '2026-12-15'), 0);
  assert.equal(nightsBetween('2026-12-15', ''), 0);
});

test('buildMonthGrid always returns 42 Monday-first cells', () => {
  const days = buildMonthGrid(new Date(2026, 11, 1));
  assert.equal(days.length, 42);
  assert.equal(days[0].getDay(), 1);
  assert.equal(toDateStr(days[0]), '2026-11-30');
  assert.equal(toDateStr(days[1]), '2026-12-01');
  assert.equal(toDateStr(days[41]), '2027-01-10');
});

test('buildMonthGrid keeps 42 cells for February', () => {
  const days = buildMonthGrid(new Date(2028, 1, 1));
  assert.equal(days.length, 42);
  assert.equal(days[0].getDay(), 1);
  assert.ok(days.some((date) => toDateStr(date) === '2028-02-29'));
});

test('pickRange starts a new range when there is no selection', () => {
  assert.deepEqual(pickRange('', '', '2026-12-10'), { start: '2026-12-10', end: '' });
});

test('pickRange completes a range when the second date is later', () => {
  assert.deepEqual(pickRange('2026-12-10', '', '2026-12-12'), {
    start: '2026-12-10',
    end: '2026-12-12',
  });
});

test('pickRange restarts when the second click is not after the start', () => {
  assert.deepEqual(pickRange('2026-12-10', '', '2026-12-09'), {
    start: '2026-12-09',
    end: '',
  });
  assert.deepEqual(pickRange('2026-12-10', '', '2026-12-10'), {
    start: '2026-12-10',
    end: '',
  });
});

test('pickRange starts over when a complete range already exists', () => {
  assert.deepEqual(pickRange('2026-12-10', '2026-12-12', '2026-12-20'), {
    start: '2026-12-20',
    end: '',
  });
});
