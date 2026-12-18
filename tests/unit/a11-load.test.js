import {test} from 'node:test';
import assert from 'node:assert/strict';
import {e1Rec, enteredWeightLabel, exactExtW, externalWeight, ndAmb, tonOf, tonnageDetail, weightPolicy, wTxt} from '../../assets/js/core.js';
import {compKey} from '../../assets/js/exercises.js';
import {itemRecs} from '../../assets/js/engine/adapter.js';
import {tonnage} from '../../assets/js/engine/load.js';
import {muscleTonnage} from '../../assets/js/muscles.js';
import {fromWorkout, totals} from '../../assets/js/session.js';

const w = (it) => ({id:'a11', date:'2026-12-10', gym:'QA', items:[it]});
const engineTon=(it)=>itemRecs(it,w(it),0).reduce((n,r)=>n+(tonnage(r).kg??tonnage(r).rec??0),0);
const check = (it, t) => {
  const snapshot = structuredClone(it);
  assert.equal(tonOf(it),t); assert.equal(engineTon(it),t);
  assert.equal(totals(fromWorkout(w(it))).ton,t); assert.deepEqual(it,snapshot);
};

test('A1.1 Bulgarian: equipment and working leg are independent',()=>{
  const base={ex:'Болгарские выпады',s:3,r:8,w:7.5};
  assert.equal(ndAmb(base),true); assert.equal(tonOf(base),null); assert.equal(e1Rec(base),null);
  const one={...base,nd:1}, pair={...base,nd:2}, sum={...base,w:15,wt:'total',nd:2};
  check(one,360); check(pair,720); check(sum,720);
  assert.equal(tonnageDetail(one).left,180); assert.equal(tonnageDetail(pair).right,360);
  assert.equal(enteredWeightLabel(pair),'за гантель'); assert.equal(wTxt(pair),'15 кг на ногу');
  assert.notEqual(compKey(one),compKey(pair)); assert.equal(compKey(pair),compKey(sum));
  check({...base,ex:'Болгарские в Смите',w:15},720);
});

test('A1.1 raises: equal load on each arm, same with one dumbbell in sequence',()=>{
  const a={ex:'Боковые отведения',s:3,r:15,w:6};
  for(const it of [a,{...a,wt:'arm',nd:1},{...a,wt:'total',w:12}]){
    assert.equal(ndAmb(it),false); check(it,540);
    assert.equal(tonnageDetail(it).left,270); assert.equal(exactExtW(it),6);
    assert.equal(compKey(it),compKey(a));
  }
  assert.equal(externalWeight(a),12); assert.equal(externalWeight({...a,nd:1}),6);
  assert.notEqual(compKey(a),compKey({...a,ex:'Отведения вбок'}));
  check({...a,ex:'Подъёмы гантелей перед собой'},540);
  const shared={...a,ex:'Подъём одной гантели перед собой двумя руками'};
  check(shared,270); assert.equal(weightPolicy(shared).shared,true);
  assert.notEqual(compKey(shared),compKey({...a,ex:'Подъёмы гантелей перед собой'}));
});

test('A1.1 incline: journal 450, each delt based on 225, no double count',()=>{
  const press={ex:'Жим гантелей 45°',s:3,r:10,w:7.5};
  check(press,450); assert.equal(ndAmb(press),false); assert.equal(exactExtW(press),15);
  const detail=tonnageDetail(press); assert.equal(detail.inclineLeft,225); assert.equal(detail.inclineRight,225);
  const m=muscleTonnage([w(press)],[]);
  assert.equal(m.journal,450); assert.equal(m.bySide.frontdelt.left,56.25); assert.equal(m.bySide.frontdelt.right,56.25);
  assert.equal(m.per.chest,247.5); assert.equal(m.per.triceps,90);
});

test('A1.1 work sets: independently typed weights and repetitions, no warmup or invented side',()=>{
  const b={ex:'Болгарские выпады',wt:'arm',nd:2,r:8,sets:[
    {w:30,k:'w'},{w:5,nd:1,side:'L'},{w:7.5,rL:8,rR:6},{w:20,wt:'total',r:4,side:'R'}]};
  check(b,330);
  assert.equal(tonnageDetail(b).left,160); assert.equal(tonnageDetail(b).right,170);
  const unknown={...b,nd:undefined,sets:[...b.sets,{w:10,r:5}]};
  assert.equal(tonOf(unknown),null); assert.equal(e1Rec(unknown),null);
});

test('A1.1 diary volume: empty through 1,024 entries with no record multiplication',()=>{
  for (const n of [0,10,100,500,1024]) {
    const all=Array.from({length:n},(_,i)=>({
      id:'volume-'+i,date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),gym:'QA',
      items:[{iid:'i-'+i,ex:'Жим гантелей 45°',w:7.5,r:10,s:3},{ex:'Боковые отведения',w:6,r:15,s:3}],
    }));
    assert.equal(all.reduce((a,s)=>a+totals(fromWorkout(s)).ton,0),n*990);
    const m=muscleTonnage(all,[]);
    assert.ok(Math.abs(m.journal-n*990)<1e-6);
    assert.equal(new Set(all.map(x=>x.id)).size,n);
  }
});

test('A1.1 Excel journal format can import 1,024 sessions without losing known counts or raw weights',async()=>{
  const {parseDiary}=await import('../../assets/js/diary.js');
  const {buildWorkbook}=await import('../../assets/js/export.js');
  const ExcelJS=(await import('exceljs')).default;
  const source=[
    {ex:'Болгарские выпады',w:7.5,wt:'arm',nd:2,s:3,r:8},
    {ex:'Болгарские выпады',w:15,wt:'total',nd:2,s:3,r:8},
    {ex:'Болгарские выпады',w:7.5,wt:'arm',nd:1,s:3,r:8},
    {ex:'Болгарские выпады',w:7.5,wt:'arm',s:3,r:8},
  ];
  const first={id:'spreadsheet',date:'2026-12-10',gym:'QA',items:source};
  const sheet=buildWorkbook(ExcelJS,{W:[first],today:first.date}).getWorksheet('Журнал');
  const samples=[2,3,4,5].map(i=>sheet.getRow(i).values.slice(1));
  assert.deepEqual(samples.map(r=>r[7]),['за гантель · 2 гантели','общий · 2 гантели','за гантель · 1 гантель','за гантель']);
  const rows=[sheet.getRow(1).values.slice(1),...Array.from({length:1024},(_,i)=>{
    const row=samples[i%4].slice();
    row[0]=new Date(Date.UTC(2023,0,i+1)).toISOString().slice(0,10);
    return row;
  })];
  const imported=parseDiary(rows);
  assert.equal(imported.workouts.length,1024); assert.equal(imported.bad.length,0);
  const modes=imported.workouts.slice(0,4).map(w=>w.items[0]);
  assert.deepEqual(modes.map(r=>[r.w,r.wt,r.nd]),source.map(r=>[r.w,r.wt,r.nd]));
  assert.deepEqual(modes.map(({name,...r})=>tonOf({...r,ex:name})),[720,720,360,null]);
});
