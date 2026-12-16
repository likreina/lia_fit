import {test} from 'node:test';
import assert from 'node:assert/strict';
import {foodWeek} from '../../assets/js/v2/food-week.js';
import {recoveryFacts} from '../../assets/js/v2/recovery-facts.js';
import {cycleLoad} from '../../assets/js/cycle.js';

test('Nutrition week is Monday through Sunday, including year crossing',()=>{
  assert.deepEqual(foodWeek('2026-01-01'),['2025-12-29','2025-12-30','2025-12-31','2026-01-01','2026-01-02','2026-01-03','2026-01-04']);
});

test('Recovery counts existing levels, keeps absent marks null and preserves cycleLoad values',()=>{
  const days=Object.fromEntries(Array.from({length:7},(_,i)=>['2026-12-0'+(i+1),{mood:i<3?'4':'1',sleep:'3'}]));
  const well={v:1,days},cycle={on:false};
  const workouts=Object.keys(days).slice(0,3).map(date=>({date,items:[{ex:'Жим штанги',s:2,r:8,w:40}]}));
  const before=JSON.stringify([well,cycle,workouts]);
  const got=recoveryFacts(well,cycle,workouts,'2026-12-10');
  assert.equal(got.days.length,28);assert.equal(got.marked,7);assert.equal(got.scaled,7);
  assert.equal(got.days.at(-1).mood,null);assert.equal(got.days.at(-1).scales.sleep,null);
  assert.equal(got.days.filter(row=>row.trained).length,3);
  assert.deepEqual(got.strength,cycleLoad(cycle,workouts,well));
  assert.equal(JSON.stringify([well,cycle,workouts]),before);
});

test('Recovery counts subscale-only facts but does not fabricate mood or strength for sparse rows',()=>{
  const got=recoveryFacts({days:{'2026-12-10':{stress:'1'},'2026-12-09':{note:'QA'}}},
    {on:true},[],'2026-12-10');
  assert.equal(got.marked,0);assert.equal(got.scaled,1);assert.equal(got.observations,1);assert.equal(got.strength,null);
  assert.equal(got.scaleCounts.stress,1);assert.equal(got.oldest,'2026-12-10');
});
