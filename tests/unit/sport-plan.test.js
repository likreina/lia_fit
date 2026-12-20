import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PLAN_ROW_TYPES,readCoachPlan,sportPlanContract,validateSportPlan} from '../../assets/js/sport-plan.js';
import {SPORTS} from '../../assets/js/session.js';

const interval = {id:'warmup',kind:'intervals',m:600,s:150,rest:45};
test('SP-01: versioned running rows retain SI units and stable IDs through JSON',()=>{
  const before={v:1,sport:'run',rows:[interval,{id:'work',kind:'intervals',m:400,s:92,rest:75,repeat:4}]};
  const after=JSON.parse(JSON.stringify(before));
  assert.deepEqual(validateSportPlan(after),[]);
  assert.deepEqual(readCoachPlan(after),{format:'session-v1',value:before});
  assert.deepEqual(PLAN_ROW_TYPES.intervals.units,{m:'m',s:'s',rest:'s'});
  assert.equal(sportPlanContract('run').distanceUnit,'km');
  assert.deepEqual(validateSportPlan({...after,poolM:25}),['poolM']);
  assert.equal(readCoachPlan({...after,v:2}),null);
  assert.deepEqual(validateSportPlan({...after,rows:[interval,interval]}),['rows.1']);
});

test('SP-01: plan row support derives from the registry; swimming preserves pool metres',()=>{
  const swimming = {v:1,sport:'swim',poolM:25,rows:[{...interval,id:'freestyle',m:50,repeat:8}]};
  assert.equal(sportPlanContract('swim').distanceUnit,'m');
  assert.deepEqual(validateSportPlan(swimming),[]);
  assert.deepEqual(validateSportPlan({...swimming,rows:[{...interval,kind:'rounds'}]}),['rows.0']);
  assert.deepEqual(validateSportPlan({...swimming,rows:[{...interval,m:'4 km'}]}),['rows.0']);
  assert.equal(sportPlanContract('racket'),null);
  assert.equal(sportPlanContract('mind'),null);
  const trial={id:'trial',blocks:['intervals'],du:'km',plan:null};
  SPORTS.push(trial);
  try { assert.deepEqual(validateSportPlan({v:1,sport:'trial',rows:[interval]}),[]); }
  finally { SPORTS.pop(); }
});

test('SP-01: old sets and arbitrary extension fields stay unchanged',()=>{
  const row={ex:'Жим',id:'legacy',plan:[{s:2,r:8,raw:'2×8'}],coachExtension:'оставить'};
  const p={id:'classic',days:[{items:[row]}],weeks:1};
  Object.freeze(row);Object.freeze(p);
  assert.equal(readCoachPlan(p).value,p);
  assert.deepEqual(readCoachPlan(p).value.days[0].items[0],row);
  assert.equal(sportPlanContract('strength').version,0);
  assert.equal(readCoachPlan({...p,v:2}),null);
});

test('SP-02/03: draft plans are separate from facts and strength, safe on replay and restore',async ()=>{
  const {applyOps,applyRemoteOps}=await import('../../assets/js/core.js');
  const {backupOk}=await import('../../assets/js/backup-validate.js');
  const data={v:2,workouts:[],body:[],profile:{acts:[],programs:[]}};
  const walk={id:'walk',rev:'r1',title:'Walk',plan:{v:1,sport:'walk',rows:[interval]}};
  const swim={id:'swim',rev:'r2',title:'Swim',plan:{v:1,sport:'swim',poolM:25,rows:[interval]}};
  const op=(entry,from=null)=>({t:'sport-plan',entry,from});
  const local=applyOps(data,[op(walk)]);
  const updated={...walk,rev:'r3',title:'Long walk'};
  const other=applyOps(local,[op(swim)]);
  const rebased=applyRemoteOps(other,[op(updated,'r1')]);
  assert.deepEqual(rebased.profile.sportPlans,[updated,swim]);
  assert.equal(applyOps(rebased,[op(updated,'r1')]),rebased);
  assert.deepEqual(rebased.profile.acts,[]);
  assert.deepEqual(rebased.profile.programs,[]);
  assert.equal(backupOk(JSON.parse(JSON.stringify(rebased))),true);
  assert.equal(backupOk({...rebased,profile:{sportPlans:[swim,swim]}}),false);
  const invalid={...swim,plan:{...swim.plan,poolM:-1}};
  assert.equal(backupOk({...rebased,profile:{sportPlans:[invalid]}}),false);
});
