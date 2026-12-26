import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manualHistory,manualHistoryHint,manualAutofill} from '../../assets/js/sections/workout/manual-workout-history.js';

const ex='Присед в Смите',e={ex,wt:'total',mc:'smith-a'};
const row=(fields={})=>({...e,s:1,r:8,w:15,...fields});
const w=(id,date,gym,...items)=>({id,date,gym,items});
const scope={gym:'BF',date:'2026-12-17',editId:'edit'};
const diary=[
  w('previous','2026-12-14','BF',row({sets:[{k:'w',w:10,r:12},{w:15,r:8},{w:17.5,r:6},{w:17.5,r:6},{w:90,r:6,mc:'smith-b'}]})),
  w('other-machine','2026-12-15','BF',row({mc:'smith-b',w:99})),
  w('other-gym','2026-12-16','OTHER',row({w:88})),
  w('edit','2026-12-16','BF',row({w:115})),
  w('same-date','2026-12-17','BF',row({w:120})),
];
test('manual workout history selects comparable facts individually and does not use a mixed row as advice',()=>{
  const h=manualHistory(diary,e,scope);
  assert.equal(h.last.w.id,'previous');
  assert.deepEqual(h.last.facts.map(f=>[f.w,f.r]),[[15,8],[17.5,6],[17.5,6]]);
  assert.deepEqual(h.adviceRows,[]);
  const hint=manualHistoryHint(diary,e,scope,()=>2.5);
  assert.match(hint,/15 кг × 8/);
  assert.match(hint,/2× \(17,5 кг × 6/);
  assert.doesNotMatch(hint,/90|99|88|115|120|Совет/);
});
test('manual workout history never borrows records from another machine or gym',()=>{
  assert.equal(manualHistory(diary,{...e,mc:'smith-c'},scope),null);
  assert.equal(manualHistory(diary,e,{...scope,gym:'NEW'}),null);
  assert.deepEqual(manualHistory(diary,{...e,mc:'smith-b'},scope).last.facts.map(f=>f.w),[99]);
});


test('manual autofill copies only one uniform prescription with the same entered weight',()=>{
  const h=manualHistory([w('simple','2026-12-12','BF',row({s:2,r:8,w:15}),row({s:1,r:8,w:15}))],e,scope);
  assert.deepEqual(manualAutofill(h,e),{w:15,s:3,r:8});
  assert.equal(manualAutofill(manualHistory(diary,e,scope),e),null);
  assert.equal(manualAutofill(manualHistory([w('mixed','2026-12-12','BF',row(),row({mc:'smith-b'}))],e,scope),e),null);
  assert.equal(manualAutofill(h,{...e,wt:'arm'}),null);
});
