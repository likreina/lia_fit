import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyOps,applyRemoteOps} from '../../assets/js/core.js';
import {backupOk} from '../../assets/js/backup-validate.js';
import {trainingPreferenceOp,readTrainingPreference,validTrainingPreferences} from '../../assets/js/training-preferences.js';

const fixture={v:2,workouts:[{id:'keep',date:'2026-12-18',items:[{ex:'Смит',w:17.5,r:8,s:3}]}],body:[],profile:{wgoal:3}};
test('PS-03/04/05: per-key changes rebase without touching the diary or another preference',()=>{
  const rest=trainingPreferenceOp(fixture.profile,'restByVariant','variant-a',105);
  const step=trainingPreferenceOp(fixture.profile,'stepByMachine','Смит|A',1.25);
  const auto=trainingPreferenceOp(fixture.profile,'autoRest',null,false);
  const other=applyOps(fixture,[step,auto]);
  const merged=applyRemoteOps(other,[JSON.parse(JSON.stringify(rest))]);
  assert.equal(readTrainingPreference(merged.profile,'restByVariant','variant-a'),105);
  assert.equal(readTrainingPreference(merged.profile,'stepByMachine','Смит|A'),1.25);
  assert.equal(readTrainingPreference(merged.profile,'autoRest'),false);
  assert.equal(merged.workouts,fixture.workouts);
  assert.equal(backupOk(merged),true);
  assert.equal(applyRemoteOps(merged,[rest]),merged);
});
test('PS-03/06: a reset is explicit; stale same-key operations cannot revive it',()=>{
  const change=trainingPreferenceOp(fixture.profile,'restByVariant','variant-a',120);
  const first=applyOps(fixture,[change]);
  const reset=trainingPreferenceOp(first.profile,'restByVariant','variant-a',null);
  const competing=trainingPreferenceOp(first.profile,'restByVariant','variant-a',60);
  const hidden=applyOps(first,[reset,trainingPreferenceOp(first.profile,'todayFood',null,'hide')]);
  assert.equal(readTrainingPreference(hidden.profile,'restByVariant','variant-a'),null);
  assert.equal(readTrainingPreference(hidden.profile,'restByVariant','missing'),undefined);
  assert.equal(readTrainingPreference(hidden.profile,'todayFood'),'hide');
  assert.equal(applyRemoteOps(hidden,[competing]),hidden);
  assert.equal(validTrainingPreferences(JSON.parse('{"stepByMachine":{"__proto__":5}}')),false);
});
