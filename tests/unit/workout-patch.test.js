import test from 'node:test';
import assert from 'node:assert/strict';
import {patchItem,patchSets,replaceExercise} from '../../assets/js/workout-patch.js';
import {tonOf,prsOf,groups,recsOf} from '../../assets/js/core.js';
import {goalProgress} from '../../assets/js/summary.js';
import {planFact} from '../../assets/js/program.js';

const item={ex:'Ягодичный мост',w:40,s:2,r:8,wt:'total',iid:'row',pi:'line',src:'Мост',
  sets:[{id:'a',w:40,r:8},{id:'b',w:45,r:8,future:[null,0]}]};
test('F4 · сохранённые факты определяют тоннаж, рекорд и результат программы',()=>{
  const edited=patchSets(item,[item.sets[0],{...item.sets[1],w:55}]);
  assert.deepEqual(edited,{...item,sets:[item.sets[0],{id:'b',w:55,r:8,future:[null,0]}]});
  const before={id:'old',date:'2026-01-01',items:[item]},now={id:'new',date:'2026-01-02',items:[edited]};
  const history=[before,now];
  assert.equal(tonOf(edited)-tonOf(item),80);
  assert.equal(groups(history)[0].rows.length,2);
  assert.equal(recsOf(groups(history)[0].rows)[0].w,55);
  assert.deepEqual(prsOf(history,now).map(x=>x.w),[55]);
  assert.equal(goalProgress(history,{ex:item.ex,r:8,w:55}).done,true);
  const plan={days:[{items:[{ex:item.ex,id:'line',plan:[{s:2,r:8}]}]}],done:[{wid:'new',d:0,w:1}]};
  const row=planFact(plan,history).sessions[0].rows[0];
  assert.deepEqual(row.parts[0].sets,edited.sets);
  assert.equal(row.fact.w,55);
  assert.equal(item.sets[1].w,45);
});
test('F4 · неизвестные поля, явная очистка и замена упражнения',()=>{
  const original={...item,mc:'custom',nd:1,wt:'arm',v:'вариант',n:'запись',unknown:{flag:false}};
  assert.deepEqual(patchItem(original,{n:''}),{...original,n:''});
  const expected={...original,wt:'total'};
  delete expected.nd;delete expected.mc;
  assert.deepEqual(patchItem(original,{wt:'total',mc:''}),expected);
  assert.deepEqual(replaceExercise(original,{ex:'Присед'}),{ex:'Присед',iid:'row',pi:'line',src:'Мост',was:item.ex});
});
