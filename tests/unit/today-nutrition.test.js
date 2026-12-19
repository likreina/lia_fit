import assert from 'node:assert/strict';
import test from 'node:test';
import {todayNutritionFacts} from '../../assets/js/today-nutrition.js';

const input={food:[],water:{},body:[],from:'2026-12-14',to:'2026-12-16',proteinTarget:100,waterWeight:60,trainedOn:d=>d==='2026-12-15'};
test('food-only Today counts recorded kcal days, known protein and actual water with existing norms',()=>{
  const facts=todayNutritionFacts({...input,food:[
    {date:'2026-12-14',kcal:0,p:90},{date:'2026-12-15',kcal:1000},
    {date:'2026-12-16',kcal:500,p:89},{date:'2026-12-17',kcal:10000,p:1000},
  ],water:{'2026-12-14':0,'2026-12-15':2299,'2026-12-16':1800},
  body:[{date:'2026-12-14',w:60},{date:'2026-12-16',w:60.5},{date:'2026-12-17',w:61}]});
  assert.deepEqual(facts.kcal,{value:500,logged:3});
  assert.equal(facts.protein,1);
  assert.equal(facts.water,1);
  assert.equal(facts.days,3);
  assert.equal(facts.weight.kg,.5);
});
test('missing observations are null and an explicit zero remains a result',()=>{
  const empty=todayNutritionFacts({...input,food:[{date:input.from,kcal:0}],body:[{date:input.to,w:60}]});
  assert.deepEqual(empty.kcal,{value:0,logged:1});
  assert.equal(empty.protein,null);
  assert.equal(empty.water,null);
  assert.equal(empty.weight,null);
  const zero=todayNutritionFacts({...input,food:[{date:input.from,kcal:0,p:0}],water:{[input.from]:0}});
  assert.equal(zero.protein,0);
  assert.equal(zero.water,0);
});
