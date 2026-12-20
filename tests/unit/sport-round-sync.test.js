import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyOps} from '../../assets/js/core.js';
import {backupOk} from '../../assets/js/backup-validate.js';
import {initialRoundRun,readRoundRun,roundRunOp,stepRoundRun} from '../../assets/js/sport-round-run.js';

// SP-08: отметки раундов синхронизируются через дневник. Дальнейшее состояние побеждает,
// повтор операции и старое устройство не откатывают и не удваивают отметки.
const rows=[{id:'a',kind:'rounds',label:'Работа А',work:5,rest:7,repeat:2},{id:'b',kind:'rounds',label:'Работа Б',work:20,rest:0,repeat:1}];
const entry={id:'plan1',rev:'r1',title:'Раунды',plan:{v:1,sport:'hiit',rows}};
const base=()=>({workouts:[],body:[],profile:{sportPlans:[entry]}});
const run=(...actions)=>actions.reduce((s,[a,t])=>stepRoundRun(rows,s,a,t),initialRoundRun());
const r1=run(['start',0],['full',6000]);                       // раунд 1 выполнен, отдых
const r2=run(['start',0],['full',6000],['advance',14000],['partial',15000]); // раунд 2 частично

test('состояние раундов сохраняется в анкете и читается для того же плана', () => {
  const s=applyOps(base(),[roundRunOp(entry,r1)]);
  assert.deepEqual(readRoundRun(s.profile,entry),r1);
  assert.equal(readRoundRun(s.profile,{...entry,rev:'r2'}),null);
});

test('повтор и устаревшее состояние не откатывают и не удваивают отметки', () => {
  const s=applyOps(base(),[roundRunOp(entry,r2),roundRunOp(entry,r2),roundRunOp(entry,r1)]);
  const got=readRoundRun(s.profile,entry);
  assert.deepEqual([got.full,got.partial,got.skipped],[1,1,0]);
  assert.deepEqual(got,r2);
});

test('начать заново можно только от того состояния, которое видело устройство', () => {
  const s=applyOps(base(),[roundRunOp(entry,r2)]);
  const stale=applyOps(s,[roundRunOp(entry,initialRoundRun(),r1,true)]);
  assert.deepEqual(readRoundRun(stale.profile,entry),r2);
  const fresh=applyOps(s,[roundRunOp(entry,initialRoundRun(),r2,true)]);
  assert.deepEqual(readRoundRun(fresh.profile,entry),initialRoundRun());
});

test('чужой план, другая версия плана и неверное состояние не записываются', () => {
  const s0=base();
  assert.equal(applyOps(s0,[roundRunOp({...entry,id:'nope'},r1)]),s0);
  assert.equal(applyOps(s0,[roundRunOp({...entry,rev:'r0'},r1)]),s0);
  assert.equal(applyOps(s0,[roundRunOp(entry,{...r1,full:3})]),s0);
});

test('резервная копия с отметками раундов проходит проверку, с испорченными — нет', () => {
  const s=applyOps(base(),[roundRunOp(entry,r1)]);
  assert.equal(backupOk({v:2,workouts:[],profile:s.profile}),true);
  assert.equal(backupOk({v:2,workouts:[],profile:{...s.profile,roundRuns:{plan1:{rev:'r1',run:{phase:'x'}}}}}),false);
  assert.equal(backupOk({v:2,workouts:[],profile:{...s.profile,roundRuns:[]}}),false);
});
