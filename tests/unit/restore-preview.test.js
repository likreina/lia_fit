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
