import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inspectJournalDraft} from '../../assets/js/v2/journal-calendar-draft.js';

test('absent, unreadable, and empty-row drafts are different from a resumable draft',()=>{
  assert.deepEqual(inspectJournalDraft(null),{kind:'none'});
  for(const raw of ['','{','null','{}','{"date":"2026-12-04","rows":[]}','{"date":"2026-12-04","rows":[null]}',
    '{"date":"2026-02-30","rows":[{"w":"37"}]}','{"date":46001,"rows":[{"w":"37"}]}']){
    assert.deepEqual(inspectJournalDraft(raw),{kind:'unreadable'});
  }
});

test('a saved draft date and rows are returned untouched, including an explicitly blank date',()=>{
  for(const date of ['2026-12-04','']){
    const draft={date,gym:'A',rows:[{sel:'__new',exn:'QA Lift',w:'37',s:'3',r:'9',n:'Синтетическая заметка'}],t:1};
    assert.deepEqual(inspectJournalDraft(JSON.stringify(draft)),{kind:'draft',draft});
  }
});
