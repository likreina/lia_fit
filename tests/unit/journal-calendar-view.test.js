import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectJournalMonth} from '../../assets/js/v2/journal-calendar-model.js';
import {renderJournalCalendarGrid} from '../../assets/js/v2/journal-calendar-view.js';

const days = html => [...html.matchAll(/<button [^>]*>.*?<\/button>/g)].map(match => match[0]);
const cells = html => [...html.matchAll(/<td(?: [^>]*)?>.*?<\/td>/g)].map(match => match[0]);
const dayButton = (html, date) => days(html).find(button => button.includes(`data-date="${date}"`));
const english = {
  weekdayLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  formatMonth: iso => ({'2028-02': 'February 2028', '2026-12': 'December 2026'})[iso],
  formatDayNumber: iso => String(Number(iso.slice(8))),
  formatDayLabel: (iso, count) => `${Number(iso.slice(8))} February; ${count} recorded sessions`,
  formatRecordTitle: record => record.title,
};
const workouts = Object.freeze([
  Object.freeze({date: '2028-01-31', sport: 'run', title: 'Excluded January run'}),
  Object.freeze({date: '2028-02-01', sport: 'strength', title: 'Squat'}),
  Object.freeze({date: '2028-02-01', sport: 'run', title: 'Track run'}),
]);

test('native table and date buttons are in Monday-first chronological order; padding is not tabbable', () => {
  const html = renderJournalCalendarGrid(projectJournalMonth('2028-02', workouts), english);
  assert.match(html, /^<table class="journal-calendar" data-qa="journal-calendar"><caption data-qa="calendar-month">February 2028<\/caption>/);
  assert.match(html, /<thead><tr><th scope="col">Mon<\/th><th scope="col">Tue<\/th><th scope="col">Wed<\/th><th scope="col">Thu<\/th><th scope="col">Fri<\/th><th scope="col">Sat<\/th><th scope="col">Sun<\/th><\/tr><\/thead>/);
  const dayDates = days(html).map(b => /data-date="([^"]+)"/.exec(b)[1]);
  assert.deepEqual(dayDates, Array.from({length: 29}, (_, index) => '2028-02-' + String(index + 1).padStart(2, '0')));
  assert.ok(days(html).every(b => b.includes('type="button"') && b.includes('aria-label=')));
  assert.equal((html.match(/<tbody><tr>|<\/tr><tr>/g) || []).length, 5);
  assert.equal(cells(html).length, 35);
  assert.equal(cells(html)[0], '<td class="journal-calendar-padding"><time datetime="2028-01-31">31</time></td>');
  assert.equal(cells(html).at(-1), '<td class="journal-calendar-padding"><time datetime="2028-03-05">5</time></td>');
  assert.doesNotMatch(html, /Excluded January run|role="grid"|tabindex=| data-date="2028-01-31"/);
});

test('separate selected/today semantics, one marker per fact, and an actionable empty date', () => {
  const projection = projectJournalMonth('2028-02', workouts);
  for (const week of projection.weeks) {
    for (const day of week) { Object.freeze(day.records); Object.freeze(day); }
    Object.freeze(week);
  }
  Object.freeze(projection.weeks);
  Object.freeze(projection);
  const html = renderJournalCalendarGrid(projection, {...english, selectedDate: '2028-02-01', todayDate: '2028-02-29'});
  const selected = dayButton(html, '2028-02-01');
  const today = dayButton(html, '2028-02-29');
  const empty = dayButton(html, '2028-02-02');
  assert.match(selected, /aria-label="1 February; 2 recorded sessions" aria-pressed="true"/);
  assert.match(selected, /<span class="journal-calendar-records" aria-hidden="true"><span class="journal-calendar-record" data-sport="strength">Squat<\/span><span class="journal-calendar-record" data-sport="run">Track run<\/span><\/span>/);
  assert.doesNotMatch(selected, /aria-current/);
  assert.match(today, /aria-pressed="false" aria-current="date"/);
  assert.match(empty, /aria-label="2 February; 0 recorded sessions" aria-pressed="false"><time datetime="2028-02-02">2<\/time><\/button>/);
  assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
  assert.equal((html.match(/aria-current="date"/g) || []).length, 1);

  const same = renderJournalCalendarGrid(projection, {...english, selectedDate: '2028-02-29', todayDate: '2028-02-29'});
  assert.match(dayButton(same, '2028-02-29'), /aria-pressed="true" aria-current="date"/);
  const outside = renderJournalCalendarGrid(projection, {...english, selectedDate: '2028-01-31', todayDate: '2028-03-05'});
  assert.doesNotMatch(outside, /aria-pressed="true"|aria-current/);
});

test('all localized labels receive exact civil dates and boundaries', () => {
  const seen = [];
  const html = renderJournalCalendarGrid(projectJournalMonth('2026-12', []), {
    ...english,
    weekdayLabels: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
    formatMonth: month => { seen.push(month); return 'Dezember 2026'; },
    formatDayNumber: date => { seen.push(date); return english.formatDayNumber(date); },
    formatDayLabel: (date, count) => {
      assert.equal(count, 0);
      assert.ok(date.startsWith('2026-12-'));
      return `${Number(date.slice(8))}. Dezember; keine Einträge`;
    },
  });
  assert.deepEqual(seen.slice(0, 3), ['2026-12', '2026-11-30', '2026-12-01']);
  assert.deepEqual(seen.slice(-3), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.match(html, /Dezember 2026<\/caption>/);
  assert.match(dayButton(html, '2026-12-31'), /aria-label="31. Dezember; keine Einträge"/);
  assert.throws(() => renderJournalCalendarGrid(projectJournalMonth('2026-12', []), {...english, weekdayLabels: ['Mon']}), RangeError);
});

test('localized text, record titles, and attribute values are escaped as plain text', () => {
  const projection = projectJournalMonth('2028-02', [{date: '2028-02-01', sport: `зал "'<&>`, title: `Тяга "A&B" <вечером>'`}]);
  const html = renderJournalCalendarGrid(projection, {
    weekdayLabels: ['<Пн>', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    formatMonth: () => 'Февраль <2028>',
    formatDayNumber: () => '<1>',
    formatDayLabel: () => `День "'<&>`,
    formatRecordTitle: english.formatRecordTitle,
  });
  assert.match(html, />Февраль &lt;2028&gt;<\/caption>/);
  assert.match(html, /<th scope="col">&lt;Пн&gt;<\/th>/);
  assert.match(dayButton(html, '2028-02-01'), /aria-label="День &quot;&#39;&lt;&amp;&gt;"/);
  assert.match(dayButton(html, '2028-02-01'), />&lt;1&gt;<\/time>/);
  assert.match(dayButton(html, '2028-02-01'), /data-sport="зал &quot;&#39;&lt;&amp;&gt;">Тяга &quot;A&amp;B&quot; &lt;вечером&gt;&#39;<\/span>/);
  assert.doesNotMatch(html, /<вечером>|<Пн>|<2028>/);
});
