import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyOps} from '../../assets/js/core.js';
import {planDateChanges, scheduledProgramEntries, validScheduleEntries, scheduleKey} from '../../assets/js/program-schedule.js';

const program = {id:'p',status:'active',name:'План',weeks:5,days:[{name:'A'},{name:'B'}],done:[]};
const base = {workouts:[],body:[],profile:{programs:[program],waterTarget:2}};
const at = (s,w,d,date,weekly) => planDateChanges(s.profile,s.profile.programs[0],{w,d},date,weekly);

test('weekly schedule uses civil dates; preserves the moved occurrence and completed slot',()=>{
  const current = {...base,profile:{...base.profile,programs:[{...program,done:[{w:3,d:0,wid:'w0',date:'2026-12-31'}]}],
    programDates:[{id:'p',w:4,d:0,date:'2027-01-15'}]}};
  const next = applyOps(current,at(current,1,0,'2026-12-18',true));
  assert.deepEqual(scheduledProgramEntries(next.profile).map(x=>[x.w,x.date]),
    [[1,'2026-12-18'],[2,'2026-12-25'],[4,'2027-01-15'],[5,'2027-01-15']]);
  assert.equal(next.profile.programs,current.profile.programs);
  assert.equal(next.workouts,current.workouts);
});

test('moving and canceling one slot preserve the second plan and never create a workout',()=>{
  const a = applyOps(base,[...at(base,1,0,'2026-12-18'),...at(base,1,1,'2026-12-18')]);
  const initial = scheduledProgramEntries(a.profile);
  const b = applyOps(a,at(a,1,0,'2026-12-19'));
  assert.equal(scheduledProgramEntries(b.profile).at(-1).key,initial[0].key);
  const c = applyOps(b,at(b,1,0,null));
  assert.deepEqual(scheduledProgramEntries(c.profile),[initial[1]]);
  assert.deepEqual(c.workouts,[]);
});

test('rebase preserves independent remote changes, newer moves and completed links',()=>{
  const local = at(base,1,0,'2026-12-18');
  const remote = applyOps(base,at(base,1,1,'2026-12-19'));
  const b = applyOps({...remote,profile:{...remote.profile,waterTarget:3}},local);
  assert.equal(b.profile.waterTarget,3);
  assert.equal(b.profile.programDates.length,2);
  const moved = applyOps(b,at(b,1,0,'2026-12-20'));
  assert.equal(applyOps(moved,local),moved);
  const completed = {...remote,profile:{...remote.profile,
    programs:[{...program,done:[{w:1,d:0,wid:'actual',date:'2026-12-18'}]}]}};
  assert.equal(applyOps(completed,local),completed);
  assert.equal(scheduledProgramEntries(completed.profile).length,1);
});

test('backup accepts old programs; added schedules reject duplicates and non-calendar dates',()=>{
  const entry = {id:'p',w:1,d:0,date:'2026-12-18'};
  assert.ok(validScheduleEntries([entry]));
  assert.ok(!validScheduleEntries([entry,entry]));
  assert.ok(!validScheduleEntries([{...entry,date:'2026-02-29'}]));
  assert.notEqual(scheduleKey(entry),scheduleKey({...entry,id:'p:1'}));
});

test('completion replaces the planned marker atomically without replay duplicates',()=>{
  const staged = applyOps(base,[...at(base,1,0,'2026-12-18'),...at(base,1,1,'2026-12-18')]);
  const workout = {id:'actual',date:'2026-12-18',items:[]};
  const complete = {t:'program-complete',id:'p',w:1,d:0,wid:workout.id,date:workout.date};
  assert.equal(applyOps(staged,[complete]),staged);
  const saved = applyOps(staged,[{t:'up',w:workout},complete]);
  const twice = applyOps(saved,[{t:'up',w:workout},complete]);
  assert.deepEqual(twice,saved);
  assert.deepEqual(saved.profile.programs[0].done,[{w:1,d:0,wid:'actual',date:'2026-12-18'}]);
  assert.deepEqual(scheduledProgramEntries(saved.profile).map(e=>e.d),[1]);
  assert.equal(saved.workouts.length,1);
});

test('TR-11: a journal workout linked on another client cannot fill a second program slot',()=>{
  const workout={id:'old-workout',date:'2026-12-18',items:[]};
  const op={t:'program-complete',id:'p',w:1,d:0,wid:workout.id,date:workout.date};
  const first=applyOps(base,[{t:'up',w:workout},op]);
  const replay=applyOps(first,[{...op,d:1}]);
  assert.equal(replay,first);
  assert.equal(replay.profile.programs[0].done.length,1);
  assert.equal(replay.workouts.length,1);
});

test('PS-08 base: two dated plan slots order by time and reschedule independently',()=>{
  const date='2026-12-18';
  const first=planDateChanges(base.profile,program,{w:1,d:0},date,false,'18:00');
  const a=applyOps(base,first);
  const second=planDateChanges(a.profile,program,{w:1,d:1},date,false,'08:00');
  const b=applyOps(a,second);
  assert.deepEqual(scheduledProgramEntries(b.profile).map(e=>[e.d,e.time]),[[1,'08:00'],[0,'18:00']]);
  const moved=applyOps(b,planDateChanges(b.profile,program,{w:1,d:0},'2026-12-19',false,'19:00'));
  assert.deepEqual(scheduledProgramEntries(moved.profile).map(e=>[e.d,e.date,e.time]),[[1,date,'08:00'],[0,'2026-12-19','19:00']]);
  assert.equal(applyOps(moved,first),moved);
});
