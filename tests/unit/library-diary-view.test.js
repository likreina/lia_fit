import test from 'node:test';
import assert from 'node:assert/strict';
import {libraryDiaryModel} from '../../assets/js/v2/library-diary-view.js';

const ex='Ягодичный мост',m='Ягодичный мост (тренажёр)';
const row=(ex,w,r,vid='bb',more={})=>({ex,w,r,s:1,vid,fid:'hip_thrust',wt:'total',...more});
const w=(id,date,gym,...items)=>({id,date,gym,items});

test('library diary retains distinct actual sessions and same-setup estimate',()=>{
  const input=[
    w('bar11','2026-12-13','A',row(ex,55,11),row(ex,50,10),row(ex,270,1,'bb',{wu:true})),
    w('bar2','2026-12-13','A',row(ex,45,11)),
    w('machine-old','2026-12-11','C',row(m,100,8,'lever')),
    w('machine-new','2026-12-14','B',row(m,80,11,'lever')),
  ];
  const before=structuredClone(input);
  const a=libraryDiaryModel(input,ex), b=libraryDiaryModel(input,m);
  assert.deepEqual(a.sessions.map(x=>x.id),['bar11','bar2']);
  assert.equal(a.estimate.toFixed(1),'66.7');
  assert.equal(a.latest.row.w,55);
  assert.deepEqual(b.sessions.map(x=>x.id),['machine-new','machine-old']);
  assert.equal(b.estimate,null);
  assert.equal(b.latest.row.w,80);
  assert.deepEqual(input,before);
});

test('no estimate from assisted, empty or archived-only rows',()=>{
  const aided='Подтягивания в гравитроне';
  const d=libraryDiaryModel([w('assisted','2026-12-14','A',{ex:aided,w:25,r:8,s:1,fid:'pullup',vid:'gravitron'})],aided);
  assert.equal(d.sessions.length,1);assert.equal(d.estimate,null);
  const old={...w('old','2025-12-14','A',row(ex,60,9)),arch:true};
  const archived=libraryDiaryModel([old],ex);
  assert.equal(archived.sessions.length,1);assert.equal(archived.latest,null);assert.equal(archived.estimate,null);
  assert.deepEqual(libraryDiaryModel([],'Разгибание ног').sessions,[]);
});

test('uses actual per-set weights and skips invalid or duplicate workout keys',()=>{
  const a=w('pyramid','2026-12-14','A',row(ex,500,1,'bb',{sets:[{w:55,r:11},{w:50,r:10},{w:300,r:0}]}));
  const input=[a,a,w('wrong-date','no','A',row(ex,200,1))];
  const out=libraryDiaryModel(input,ex);
  assert.deepEqual(out.sessions.map(x=>x.id),['pyramid']);
  assert.deepEqual(out.sessions[0].facts.map(x=>[x.w,x.r]),[[55,11],[50,10]]);
  assert.equal(out.estimate.toFixed(1),'66.7');
});

test('A1-D11: последний результат — все рабочие подходы последней тренировки; k:w в sets[] — разминка',()=>{
  const sq='Присед со штангой',r=(w,r,more={})=>({ex:sq,w,r,s:1,wt:'total',...more});
  const pyr=w('pyr','2026-10-12','A',{ex:sq,wt:'total',w:60,r:8,sets:[{k:'w',w:40,r:10},{w:60,r:8},{w:70,r:6},{w:80,r:4}]});
  const rows=w('rows','2026-10-19','A',r(40,10,{wu:true}),r(65,8),r(75,6),r(85,4));
  const a=libraryDiaryModel([pyr],sq);
  assert.deepEqual(a.lastSets.map(x=>[x.w,x.r]),[[60,8],[70,6],[80,4]],'разминка 40×10 не входит');
  assert.equal(a.sessions[0].facts[0].wu,true,'в истории подход подписан разминкой');
  const b=libraryDiaryModel([pyr,rows],sq);
  assert.deepEqual(b.lastSets.map(x=>[x.w,x.r]),[[65,8],[75,6],[85,4]]);
  const same=libraryDiaryModel([w('s','2026-10-20','A',{ex:sq,wt:'total',s:3,r:10,w:50})],sq);
  assert.equal(same.lastSets.length,1);assert.equal(same.lastSets[0].s,3);
});
