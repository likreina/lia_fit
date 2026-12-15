import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adjacentJournalMonth,journalCalendarAddress} from '../../assets/js/v2/journal-calendar-ui.js';

const today='2026-12-14', withParams=s=>journalCalendarAddress(new URLSearchParams(s),today);

test('Calendar address defaults only on Calendar; an ordinary Journal address is unchanged',()=>{
  assert.deepEqual(withParams('sport=run&startDate=2026-12-01'),{view:'list',month:'',day:''});
  assert.deepEqual(withParams('view=calendar'),{view:'calendar',month:'2026-12',day:today});
  assert.deepEqual(withParams('view=calendar&month=2026-11'),{view:'calendar',month:'2026-11',day:''});
});

test('direct date, month and invalid parameters are resolved without timezone relabeling',()=>{
  assert.deepEqual(withParams('view=calendar&day=2028-02-29'),{view:'calendar',month:'2028-02',day:'2028-02-29'});
  assert.deepEqual(withParams('view=calendar&month=2028-02&day=2028-03-01'),{view:'calendar',month:'2028-02',day:''});
  assert.deepEqual(withParams('view=calendar&month=2026-99&day=2026-02-30'),{view:'calendar',month:'2026-12',day:today});
  assert.deepEqual(withParams('view=calendar&month=9999-12'),{view:'calendar',month:'2026-12',day:today});
});

test('adjacent month navigation crosses year, not timestamp, boundaries',()=>{
  assert.equal(adjacentJournalMonth('2026-12',1),'2027-01');
  assert.equal(adjacentJournalMonth('2027-01',-1),'2026-12');
  assert.equal(adjacentJournalMonth('2026-13',1),'');
  assert.equal(adjacentJournalMonth('9999-11',1),'');
});
