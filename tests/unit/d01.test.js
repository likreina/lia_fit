import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRemoteOps,workoutBase,WorkoutConflict} from '../../assets/js/core.js';
const base={id:'a',date:'2026-01-01',note:'prior',items:[{id:'i',w:40,sets:[{id:'s',extra:{v:1}}]}]};
const a={...base,note:'A'},b=structuredClone(base);
b.items[0].w=45;
const up=(old,w)=>JSON.parse(JSON.stringify({t:'up',before:workoutBase(old,w),w}));
const send=(w,ops)=>applyRemoteOps({workouts:[w,{id:'other'}]},ops).workouts;
test('D01 · two stale clients, either order and retry after lost acknowledgement',()=>{
  for(const [first,last] of [[a,b],[b,a]]){
    const op=up(base,last),merged={...b,note:'A'};
    for(const remote of [first,merged])assert.deepEqual(send(remote,[op]),[{id:'other'},merged]);
  }
});
test('D01 · same field, deleted workout and colliding ID fail closed',()=>{
  for(const old of [base,null])assert.throws(()=>send({...base,note:'B'},[up(old,a)]),WorkoutConflict);
  assert.throws(()=>send({id:'different'},[up(base,a)]),WorkoutConflict);
});

test('D01 · separate note and weight edits within a stable exercise, both directions',()=>{
  const note=structuredClone(base),expected=structuredClone(b);
  note.items[0].n=expected.items[0].n='A';
  for(const [first,last] of [[note,b],[b,note]]){
    const op=up(base,last);
    assert.deepEqual(send(first,[op])[1],expected);
    assert.deepEqual(send(expected,[op])[1],expected);
  }
  for(const field of ['id','ex','iid']){
    const other=structuredClone(note);
    other.items[0][field]='changed';
    assert.throws(()=>send(other,[up(base,b)]),WorkoutConflict);
  }
});

test('D01 · missing and duplicate IDs never imply identity by name or position',()=>{
  for(const identity of [{},{iid:'duplicate'}]){
    const row={...identity,ex:'QA',w:20,n:''};
    const original={...base,items:[{...row},{...row}]};
    const remote=structuredClone(original),local=structuredClone(original);
    remote.items[0].n='A';local.items[0].w=30;
    assert.throws(()=>send(remote,[up(original,local)]),WorkoutConflict);
    assert.deepEqual(original.items,[row,row]);
  }
});
