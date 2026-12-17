import test from 'node:test';
import assert from 'node:assert/strict';
import {ndAmb, tonOf, workoutTonUnsure, e1Rec} from '../../assets/js/core.js';
import {ndTargets} from '../../assets/js/nd-clarify.js';

for (const item of [
  {ex:'Болгарские выпады',s:2,w:10,r:8},
  {ex:'Жим гантелей лёжа',wt:'arm',sets:[{sid:'s',w:14,r:10}]},
]) test('A1 × Dot · неизвестное число гантелей · '+item.ex,()=>{
  const w={id:'w',items:[{iid:'i',extra:{version:1},...item}]};
  const before=structuredClone(w);
  const row=w.items[0];
  assert.equal(ndAmb(row),true);
  assert.equal(tonOf(row),null);
  assert.equal(e1Rec(row),null);
  assert.equal(workoutTonUnsure(w),1);
  assert.equal(ndTargets([w],[{wid:w.id,ii:0}]).length,1);
  for(const nd of [1,2]){
    const chosen={...row,nd};
    assert.equal(ndAmb(chosen),false);
    assert.ok(tonOf(chosen)>0);
  }
  assert.deepEqual(w,before);
});
