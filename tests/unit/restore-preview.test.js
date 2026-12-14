import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBackup} from '../../assets/js/restore.js';
import {applyOps} from '../../assets/js/core.js';

const item={date:'2026-01-05',items:[{ex:'Жим',s:2,r:8,w:40}]};
const parse=x=>parseBackup(JSON.stringify(x));
test('UX-21 · старая копия сохраняет разделы вне файла и прежние правила для одинаковой даты',()=>{
  const {op,local}=parse([item,item]);
  assert.deepEqual(local,[]);
  const before={workouts:[{...item,id:'old'}],body:[{date:item.date,w:60}],profile:{wgoal:4},food:[]};
  const next=applyOps(before,[op]);
  assert.deepEqual(next,{...before,workouts:[0,1].map(()=>({...item,id:'w-'+item.date}))});
  assert.equal(before.workouts[0].id,'old');
});
test('UX-21 · пустые разделы v2 заменяют соответствующие записи, ключи профиля не импортируются',()=>{
  const {op,local}=parse({v:2,workouts:[],body:[],water:{},local:{cycle:{days:{}},lia_tok:'stub',lia_profile:'other'}});
  assert.deepEqual(local,[['lia_cycle',{days:{}}]]);
  assert.deepEqual(applyOps({workouts:[item],body:[{date:item.date}],water:{[item.date]:10}},[op]),{workouts:[],body:[],water:{}});
});
test('UX-21 · повреждённые и неподдерживаемые данные отклоняются целиком',()=>{
  for(const part of [{v:99},{workouts:[null]},{workouts:[{...item,date:'2026-02-30'}]},
    {workouts:[{...item,items:[{}]}]},{profile:[]},{food:[null]},{body:{}},{local:{well:'bad'}},
    {local:{health:{}}},{water:{bad:'abc'}},{machines:1},{profile:{programs:[{}]}}]){
    assert.throws(()=>parse({workouts:[item],...part}));
  }
  for(const bad of [null,{},'text',23])assert.throws(()=>parse(bad));
});
test('UX-21 · проверка done во всех программах, включая старые копии без done',()=>{
  const program={status:'active',days:[{items:[{ex:'Жим',plan:[{s:2,r:8}]}]}]};
  const backup=p=>({v:2,workouts:[item],profile:{programs:[program,p]}});
  for(const done of [{},null,42,'done',[null],[[]],['bad']]){
    assert.throws(()=>parse(backup({...program,done})),/Invalid backup/);
  }
  for(const done of [[],[{w:1,d:0,wid:'w1',date:item.date}],[{w:1,d:0,skip:true}]]){
    const data=backup({...program,done});
    assert.deepEqual(parse(data).op.profile,data.profile);
  }
});
test('UX-21 · несовместимые коллекции расчётов и отображения',()=>{
  for(const part of [
    {profile:{sports:[null]}},{profile:{favEx:{}}},{local:{supps:{list:[{times:'am'}]}}},
    {workouts:[{...item,items:[{ex:'Жим',sets:[null]}]}]},
    {profile:{programs:[{days:[{items:[{plan:[{sets:{}}]}]}]}]}}
  ])assert.throws(()=>parse({workouts:[item],...part}),/Invalid backup/);
});
test('UX-21 · даты всех программ проверяются до восстановления без преобразования чисел',()=>{
  const program={status:'active',days:[],done:[]};
  const backup=fields=>({v:2,workouts:[item],profile:{programs:[program,{...program,status:'paused',...fields}]}});
  for(const value of [20261201,0,1764547200000,false,{},['2026-12-01'],'2026-02-29','20261201']){
    assert.throws(()=>parse(backup({start:value})),/Invalid backup/);
    assert.throws(()=>parse(backup({done:[{w:1,d:0,date:value}]})),/Invalid backup/);
  }
  for(const start of [undefined,null,'','2024-02-29']){
    assert.equal(parse(backup({start})).op.profile.programs[1].start,start);
  }
});
