import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOps,applyRemoteOps,tonOf} from '../../assets/js/core.js';
import {ndApplicable,ndBulkChanges,ndChanges,ndGroups,ndRowKey,ndSelection,ndTargets} from '../../assets/js/nd-clarify.js';
import {uncertainDumbbellRows} from '../../assets/js/summary.js';

const ex='Болгарские выпады';
const W = Array.from({length:354},(_,i)=>({id:'w'+i,date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),gym:'QA',
  items:[{iid:'q'+i,ex,wt:'arm',v:'Способ '+(i%5+1),w:7.5,s:3,r:8,unknown:{keep:i}}]}));
const state = () => ({workouts:structuredClone(W)});

test('354 синтетические записи — пять решений; ровно пять операций, без изменений исходного веса',()=>{
  const groups=ndGroups(uncertainDumbbellRows(W,'2024-01-01','2024-12-31'));
  assert.deepEqual(groups.map(g=>g.rows.length),[71,71,71,71,70]);
  const ops=groups.map((g,i)=>ndBulkChanges(ndTargets(W,g.rows),i%2?1:2).op);
  assert.equal(ops.length,5);
  const {workouts}=applyOps(state(),ops);
  assert.equal(uncertainDumbbellRows(workouts,'2024-01-01','2024-12-31').length,0);
  for(const w of workouts){
    const old = W.find(x=>x.id===w.id);
    const {nd,...row}=w.items[0];
    assert.ok(nd===1||nd===2);assert.deepEqual(row,old.items[0]);
  }
});
test('диапазон дат, исключения и суммарный формат меняют только выбранную интерпретацию; отмена точно восстанавливает',()=>{
  const G=ndGroups(uncertainDumbbellRows(W,'2024-01-01','2024-12-31')).find(g=>g.rows[0].wid==='w0');
  const R=ndSelection(G.rows,'2024-01-01','2024-01-11',new Set([ndRowKey(G.rows[1])]));
  assert.deepEqual(R.map(r=>r.wid),['w0','w10']);
  const {op,undo,n}=ndBulkChanges(ndTargets(W,R),'total');
  assert.equal(n,2);assert.equal(ndApplicable(W,op),2);
  const S=applyOps(state(),[op]);assert.equal(S.workouts[0].items[0].wt,'total');
  assert.equal(S.workouts[0].items[0].w,7.5);
  assert.equal(tonOf(S.workouts[0].items[0]),360);
  assert.deepEqual(S.workouts[5],W[5]);
  assert.deepEqual(applyOps(S,[op]),S,'идемпотентность повторного применения');
  assert.deepEqual(applyOps(S,[undo]),state());
});

test('перенос строки допустим, но изменившиеся подходы и подтверждённый формат защищены при повторе после 409',()=>{
  const rows=W.slice(0,3).map(w=>({...w,items:[{...w.items[0],sets:[{w:7.5,r:8,privateField:true}]}]}));
  const T=ndTargets(rows,rows.map(w=>({wid:w.id,ii:0})));
  const {op,undo}=ndBulkChanges(T,2);
  const remote=structuredClone(rows);
  remote[0].items.unshift({ex:'Записано на другом устройстве',w:10});
  remote[1].items[0].sets[0].w=9;
  remote[2].items[0].wt='total';
  const next=applyRemoteOps({workouts:remote},[op]);
  assert.equal(next.workouts[0].items[1].nd,2);
  assert.deepEqual(next.workouts[0].items[0],remote[0].items[0]);
  assert.deepEqual(next.workouts[1],remote[1]);assert.deepEqual(next.workouts[2],remote[2]);
  assert.deepEqual(applyOps(next,[undo]),{workouts:remote});
  assert.equal(next.workouts[0].items[1].sets[0].privateField,true);
});
test('без iid одинаковые строки не меняются наугад, число подтверждённых записей остаётся прежним',()=>{
  const {iid: _,...old}=W[0].items[0];
  const W0=[{...W[0],items:[old,{...old}]}];
  const {op}=ndBulkChanges(ndTargets(W0,[{wid:W0[0].id,ii:0}]),1);
  assert.equal(ndApplicable(W0,op),0);
  assert.deepEqual(applyOps({workouts:W0},[op]),{workouts:W0});
});

test('отдельный формат подхода выделяется в отдельный вопрос и защищён от изменения строки',()=>{
  const row=W[0].items[0], seen={...row,iid:'known-per-set',sets:[{w:7.5,r:8,nd:2},{w:7.5,r:8}]};
  const workouts=[{...W[0],items:[row,seen]}];
  const G=ndGroups(uncertainDumbbellRows(workouts,'2024-01-01','2024-12-31'));
  assert.deepEqual(G.map(g=>g.individual),[false,true]);
  assert.deepEqual(ndTargets(workouts,G[1].rows),[]);
  const protectedTargets=[{w:workouts[0],idx:[1]}];
  assert.equal(ndChanges(protectedTargets,2).n,0);
  const {op,n}=ndBulkChanges(protectedTargets,'total');
  assert.equal(n,0);assert.deepEqual(applyOps({workouts},[op]),{workouts});
});

test('повтор старой очереди после 409 не изменяет строку с новым форматом подхода',()=>{
  const initial=W.slice(0,1);
  const {op}=ndChanges(ndTargets(initial,[{wid:'w0',ii:0}]),2);
  assert.equal(op.ch.length,1);
  assert.equal(op.ch[0].snap,undefined,'старый формат очереди без полного снимка');
  const remote={workouts:structuredClone(initial)};
  remote.workouts[0].items[0].sets=[{w:7.5,r:8,wt:'total'}, {w:7.5,r:8}];
  assert.deepEqual(applyRemoteOps(remote,[op]),remote);
});
