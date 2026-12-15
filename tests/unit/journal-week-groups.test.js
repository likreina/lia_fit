import test from 'node:test';
import assert from 'node:assert/strict';
import {journalCivilWeek,projectJournalWeeks,renderJournalWeekGroups} from '../../assets/js/v2/journal-week-groups.js';

const row = (date,id,durationSeconds)=>Object.freeze({date,id,durationSeconds});

test('uses Monday–Sunday civil weeks, including year boundary, leap day, and invalid dates',()=>{
  assert.deepEqual(journalCivilWeek('2027-01-03'),{start:'2026-12-28',end:'2027-01-03'});
  assert.deepEqual(journalCivilWeek('2027-01-04'),{start:'2027-01-04',end:'2027-01-10'});
  assert.deepEqual(journalCivilWeek('2028-02-29'),{start:'2028-02-28',end:'2028-03-05'});
  assert.equal(journalCivilWeek('2027-02-29'),null);
  assert.equal(journalCivilWeek('2028-02-29T00:00:00Z'),null);
});

test('same-day distinct rows, descending display order, filtered pre-pagination rollup',()=>{
  const january = row('2027-01-04','strength:1',2300);
  const run = row('2027-01-03','run:1',1200), lift = row('2027-01-03','strength:1',1850);
  const cut = row('2026-12-28','cycle:2',650);
  const notShown = row('2026-12-20','run:2',120);
  const visible = Object.freeze([january,run,lift]), all = Object.freeze([january,run,lift,cut,notShown]);
  assert.deepEqual(projectJournalWeeks(visible,all),[
    {week:{start:'2027-01-04',end:'2027-01-10'},records:[january],count:1,durationSeconds:2300},
    {week:{start:'2026-12-28',end:'2027-01-03'},records:[run,lift],count:3,durationSeconds:3700},
  ]);
  assert.deepEqual(projectJournalWeeks([],all),[]);
});

test('missing or non-positive durations are not displayed as full-week totals',()=>{
  for (const malformed of [undefined,null,0,-1,NaN,Infinity]){
    const known=row('2026-12-12','q1',42), unknown=row('2026-12-12','q2',malformed);
    const [group]=projectJournalWeeks([known,unknown]);
    assert.equal(group.count,2);
    assert.equal(group.durationSeconds,null);
  }
});

test('preserves exact row markup, keeps legacy invalid dates reachable and escapes headings',()=>{
  const valid = row('2026-11-30','one',120), legacy = row('?', 'legacy',null);
  const html = renderJournalWeekGroups(projectJournalWeeks([valid,legacy]),{
    renderRow:x=>`<li data-card="${x.id}"></li>`, formatRange:(a,b)=>`${a} < ${b}`,
    formatSummary:(n,s)=>`"${n}" & "${s ?? '-'}"`, undatedLabel:'<Undated>',
  });
  assert.match(html,/data-week-start="2026-11-30" data-week-end="2026-12-06"/);
  assert.match(html,/2026-11-30 &lt; 2026-12-06/);
  assert.match(html,/&quot;1&quot; &amp; &quot;120&quot;/);
  assert.match(html,/&lt;Undated&gt;/);
  assert.match(html,/role="list"><li data-card="legacy"><\/li><\/ul>/);
  assert.equal((html.match(/data-week-start/g)||[]).length,1);
});
