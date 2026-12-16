import {test} from 'node:test';
import assert from 'node:assert/strict';
import {foodWaterHTML,waterGlassSlots} from '../../assets/js/v2/food-water.js';

test('water view distinguishes missing, actual zero, and a partial imported glass',()=>{
  assert.match(foodWaterHTML(null,2000),/data-water-state="missing"[^]*Вода не записана/);
  assert.match(foodWaterHTML(0,2000),/data-water-state="zero"[^]*0 из 2.?000 мл/);
  const slots=waterGlassSlots(625,2000);
  assert.deepEqual(slots.slice(0,4).map(x=>[x.state,x.delta]),[['true',-250],['true',-250],['mixed',250],['false',250]]);
  assert.equal(slots.length,8);
});
test('glass buttons render a bounded trailing window and allow water beyond a target',()=>{
  assert.deepEqual(waterGlassSlots(0,null),[{index:1,state:'false',delta:250}]);
  const above=waterGlassSlots(2500,2000);
  assert.equal(above.length,8);
  assert.deepEqual(above.at(-1),{index:11,state:'false',delta:250});
  assert.equal(waterGlassSlots(250000,2500000).length,8);
});
