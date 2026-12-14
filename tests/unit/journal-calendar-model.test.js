import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectJournalMonth} from '../../assets/js/v2/journal-calendar-model.js';

const days = result => result.weeks.flat();
const calendarDay = (result, date) => days(result).find(cell => cell.date === date);
const entry = (date, id, sport = 'strength') => Object.freeze({id, date, sport});

test('archive 04 starts Monday, ends Sunday and includes only the weeks intersecting the month', () => {
  const dec = projectJournalMonth('2026-12', []);
  assert.equal(dec.month, '2026-12');
  assert.deepEqual(dec.weeks.map(week => week.length), [7, 7, 7, 7, 7]);
  assert.deepEqual(dec.weeks[0].map(d => d.date), [
    '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
  ]);
  assert.deepEqual(dec.weeks.at(-1).slice(-3).map(d => d.date), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(days(dec).filter(d => d.inMonth).length, 31);

  const sixWeeks = projectJournalMonth('2028-01', []);
  assert.equal(sixWeeks.weeks.length, 6);
  assert.equal(sixWeeks.weeks[0][0].date, '2027-12-27');
  assert.equal(sixWeeks.weeks.at(-1).at(-1).date, '2028-02-06');

  const fourWeeks = projectJournalMonth('2021-02', []);
  assert.equal(fourWeeks.weeks.length, 4);
  assert.equal(fourWeeks.weeks[0][0].inMonth, true);
  assert.equal(fourWeeks.weeks.at(-1).at(-1).inMonth, true);
});

test('day buckets preserve separate records and source order; empty padding shows no neighboring facts', () => {
  const jan31 = entry('2028-01-31', 'outside');
  const run = entry('2028-02-01', 'r1', 'run');
  const strength = entry('2028-02-01', 's1');
  const secondRun = entry('2028-02-01', 'r2', 'run');
  const records = Object.freeze([run, jan31, strength, secondRun]);
  const feb = projectJournalMonth('2028-02', records);
  assert.deepEqual(calendarDay(feb, jan31.date), {date: jan31.date, inMonth: false, records: []});
  assert.deepEqual(calendarDay(feb, run.date).records, [run, strength, secondRun]);
  assert.strictEqual(calendarDay(feb, run.date).records[1], strength);
  assert.deepEqual(calendarDay(feb, '2028-02-02').records, []);

  const jan = projectJournalMonth('2028-01', records);
  assert.deepEqual(calendarDay(jan, jan31.date).records, [jan31]);
  assert.deepEqual(calendarDay(jan, run.date).records, []);
});

test('date bounds are inclusive across months and are combined with the exact sport', () => {
  const entries = [
    entry('2028-01-30', 'early', 'run'), entry('2028-01-31', 'lower', 'run'),
    entry('2028-02-01', 'upper', 'run'), entry('2028-02-01', 'sport-mismatch'),
    entry('2028-02-02', 'late', 'run'),
  ];
  const filter = {from: '2028-01-31', to: '2028-02-01', sport: 'run'};
  assert.deepEqual(days(projectJournalMonth('2028-01', entries, filter)).flatMap(d => d.records), [entries[1]]);
  assert.deepEqual(days(projectJournalMonth('2028-02', entries, filter)).flatMap(d => d.records), [entries[2]]);
  assert.deepEqual(days(projectJournalMonth('2028-02', entries, {from: '2028-02-02'})).flatMap(d => d.records), [entries[4]]);
  assert.deepEqual(days(projectJournalMonth('2028-02', entries, {to: '2028-02-01'})).flatMap(d => d.records), entries.slice(2, 4));
  assert.equal(days(projectJournalMonth('2028-02', entries, {sport: 'swim'})).flatMap(d => d.records).length, 0);
});

test('leap dates are projected without timezone conversion and Gregorian centuries are distinguished', () => {
  const leap = entry('2028-02-29', 'leap', 'run');
  const feb = projectJournalMonth('2028-02', [leap]);
  assert.deepEqual(calendarDay(feb, leap.date).records, [leap]);
  assert.deepEqual(days(feb).slice(-6).map(d => [d.date, d.inMonth]), [
    ['2028-02-29', true], ['2028-03-01', false], ['2028-03-02', false],
    ['2028-03-03', false], ['2028-03-04', false], ['2028-03-05', false],
  ]);
  assert.equal(days(projectJournalMonth('2000-02', [])).filter(d => d.inMonth).length, 29);
  assert.equal(days(projectJournalMonth('2100-02', [])).filter(d => d.inMonth).length, 28);
});

test('invalid civil dates, timestamps and reversed ranges are never normalized silently', () => {
  for (const bad of ['2027-02-29', '2028-02-30', '2028-04-31', '2028-2-01', '2028-02-01\n', '2028-02-01T00:30:00+03:00']) {
    assert.throws(() => projectJournalMonth('2028-02', [entry(bad, 'bad')]), RangeError);
  }
  for (const bad of ['2028-00', '2028-13', '2028-2', '2028-02\n', '2028-02-01']) {
    assert.throws(() => projectJournalMonth(bad, []), RangeError);
  }
  assert.throws(() => projectJournalMonth('2028-02', [], {to: '2028-04-31'}), RangeError);
  assert.throws(() => projectJournalMonth('2028-02', [], {from: '2028-02-02', to: '2028-02-01'}), RangeError);
});
