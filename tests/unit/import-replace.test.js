// Импорт дневника с «Заменить записанные»: заменяется только та тренировка, которую видели при выборе.
// Если её изменили позже (другое устройство синхронизировалось раньше), она остаётся рядом с загруженной.
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOps, wFp} from '../../assets/js/core.js';

const old = {id: 'x', date: '2026-02-01', gym: 'BF', items: [{ex: 'Присед', s: 3, r: 5, w: 60}]};
const imp = {id: 'w-2026-02-01-a', date: '2026-02-01', gym: 'BF', items: [{ex: 'Присед', s: 3, r: 5, w: 62.5}]};

test('без поздних правок записанная тренировка заменяется загруженной', () => {
  const r = applyOps({workouts: [old], body: []}, [{t: 'ups', list: [imp], del: ['x'], dfp: {x: wFp(old)}}]).workouts;
  assert.deepEqual(r.map(w => w.id), ['w-2026-02-01-a']);
});

test('изменённая после выбора тренировка не удаляется', () => {
  const edited = {...old, items: [...old.items, {ex: 'Тяга', s: 3, r: 8, w: 40}]};
  const r = applyOps({workouts: [edited], body: []}, [{t: 'ups', list: [imp], del: ['x'], dfp: {x: wFp(old)}}]).workouts;
  assert.deepEqual(r.map(w => w.id).sort(), ['w-2026-02-01-a', 'x']);
  assert.equal(r.find(w => w.id === 'x').items.length, 2);
});

test('уточнение числа гантелей тоже считается правкой', () => {
  const a = {...old, items: [{ex: 'Жим гантелей', s: 3, r: 8, w: 12, wt: 'arm'}]}, b = {...a, items: [{...a.items[0], nd: 2}]};
  assert.notEqual(wFp(a), wFp(b));
});

test('старая операция без отпечатков работает как раньше', () => {
  const edited = {...old, gym: 'DDX'};
  const r = applyOps({workouts: [edited], body: []}, [{t: 'ups', list: [imp], del: ['x']}]).workouts;
  assert.deepEqual(r.map(w => w.id), ['w-2026-02-01-a']);
});

test('замена сохраняет поздние изменения пирамиды, заметки и неизвестных полей',()=>{
  for(const attr of [{sets:[{id:'s',w:70,r:6}]},{n:'новое'},{extension:{zero:0}}]){
    const later={...old,items:[{...old.items[0],...attr}]};
    const result=applyOps({workouts:[later],body:[]},[{t:'ups',list:[imp],del:['x'],dfp:{x:wFp(old)}}]);
    assert.deepEqual(result.workouts.find(w=>w.id==='x'),later);
    assert.equal(result.workouts.length,2);
  }
});
