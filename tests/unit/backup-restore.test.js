import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readBackup,restoreQuestion,undoOp} from '../../assets/js/backup-restore.js';
import {applyOps} from '../../assets/js/core.js';

const w=(id,date)=>({id,date,items:[{ex:'Жим',sets:[{w:20,r:10}]}]});
const fill=(s,...a)=>s.replace(/\{(\d)\}/g,(_,i)=>a[+i]);
const state=()=>({workouts:[w('a','2026-01-01'),w('b','2026-01-02')],body:[{id:'m1',date:'2026-01-01',kg:60}],
  muscles:{Жим:{chest:1}},machines:[{id:'k',name:'Т'}],profile:{name:'Тест'},food:[{id:'f'}],water:{'2026-01-01':1000}});

test('F2 · файл копии: старый массив и полный формат, локальные разделы отдельно',()=>{
  const a=readBackup([w('x','2026-02-01')]);
  assert.equal(a.op.t,'all');assert.equal(a.op.list.length,1);assert.equal(a.op.body,null);assert.deepEqual(a.local,{});
  const b=readBackup({v:2,workouts:[{date:'2026-02-01',items:[]},{date:'2026-02-01',items:[]}],body:[],local:{cycle:{x:1},well:null}});
  assert.equal(new Set(b.op.list.map(x=>x.id)).size,2,'две записи одной даты получают разные id');
  assert.deepEqual(b.op.body,[]);assert.deepEqual(b.local,{cycle:{x:1}});
  for(const bad of [null,{},{workouts:[{items:[]}]},{workouts:[{date:'2026-01-01'}]},'x'])assert.throws(()=>readBackup(bad));
});

test('F2 · вопрос перед заменой называет несохранённые правки и облако',()=>{
  const q=restoreQuestion({current:120,next:80,unsynced:3,connected:true},fill);
  assert.match(q,/Сейчас тренировок: 120, в копии: 80/);
  assert.match(q,/ещё не отправленных в облако: 3/);
  assert.match(q,/в облаке заменится/);
  assert.match(q,/можно отменить/);
  const quiet=restoreQuestion({current:1,next:2,unsynced:0,connected:false},fill);
  assert.doesNotMatch(quiet,/облак/);
});

test('F2 · отмена возвращает дневник целиком, включая разделы, которых не было в копии',()=>{
  const before=state();
  const {op}=readBackup({workouts:[w('z','2026-03-01')],body:[],food:[]});
  const after=applyOps(before,[op]);
  assert.deepEqual(after.workouts.map(x=>x.id),['z']);
  const back=applyOps(after,[undoOp(before)]);
  assert.deepEqual(back,before);
});

test('F2 · приложение спрашивает до замены и не трогает локальные разделы при неудаче',()=>{
  const src=readFileSync(new URL('../../assets/js/app.js',import.meta.url),'utf8');
  const h=src.slice(src.indexOf("$('#imp').onchange"),src.indexOf("Дневник возвращён к состоянию"));
  const ask=h.indexOf('confirm(restoreQuestion('),save=h.indexOf('change(parsed.op,true)'),local=h.indexOf("ls.set(key,JSON.stringify(lc[k]))");
  assert.ok(ask>0&&save>ask&&local>save,'порядок: вопрос → запись с проверкой → локальные разделы');
  assert.match(h,/if\(!change\(parsed\.op,true\)\)\{flash\(tr\('Не удалось сохранить на устройстве'\)\);return\}/);
  assert.match(h,/unsynced:pend\.length/);
});
