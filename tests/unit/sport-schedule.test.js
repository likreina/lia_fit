import {test} from 'node:test';
import assert from 'node:assert/strict';
import {completeSportOccurrence,sportScheduleEntries,updateSportSchedule,validSportSchedule} from '../../assets/js/sport-schedule.js';

test('PS-08 cross-sport storage: stable same-day IDs, no stale move, no duplicate facts',()=>{
  const start={acts:[]}, date='2026-12-18';
  const a={id:'sp-slot-a',sport:'run',date,time:'08:00',fromDate:null,fromTime:null};
  const b={...a,id:'sp-slot-b',sport:'walk',time:'18:00'};
  const rows=updateSportSchedule(updateSportSchedule(start,a),b);
  assert.equal(sportScheduleEntries(rows).length,2);
  const moved=updateSportSchedule(rows,{...a,date:'2026-12-20',fromDate:date,fromTime:'08:00'});
  assert.deepEqual(sportScheduleEntries(moved).map(x=>x.date),['2026-12-20',date]);
  assert.equal(updateSportSchedule(moved,a),moved);
  const wrong={id:b.id,a:{id:'fact-b',date,sport:'run'}};
  assert.equal(completeSportOccurrence(moved,wrong),moved);
  const op={id:b.id,a:{...wrong.a,sport:'walk'}};
  const done=completeSportOccurrence(moved,op);
  assert.deepEqual(done.acts,[op.a]);
  assert.deepEqual(sportScheduleEntries(done).map(x=>x.id),[a.id]);
  assert.equal(completeSportOccurrence(done,op),done);
  assert.equal(validSportSchedule(done.sportSchedule),true);
});

test('sport schedule is supported by queued replay and backed up without mutating unrelated facts',async()=>{
  const {applyOps}=await import('../../assets/js/core.js');
  const {readBackup}=await import('../../assets/js/backup-restore.js');
  const state={workouts:[],body:[],profile:{acts:[],waterTarget:3}};
  const op={t:'sport-schedule',id:'sp-slot-1',sport:'run',date:'2026-12-18',time:'08:00',fromDate:null,fromTime:null};
  const updated=applyOps(state,[op]);
  assert.equal(applyOps(updated,[op]),updated);
  assert.equal(updated.profile.waterTarget,3);
  assert.deepEqual(readBackup({v:2,workouts:[],profile:updated.profile}).op.profile.sportSchedule,updated.profile.sportSchedule);
  assert.throws(()=>readBackup({v:2,workouts:[],profile:{sportSchedule:[{...updated.profile.sportSchedule[0],time:'25:00'}]}}));
  const complete={t:'sport-complete',id:op.id,a:{id:'fact',date:op.date,sport:'run'}};
  const stored=applyOps(updated,[complete]);
  assert.equal(stored.profile.sportSchedule[0].fact,'fact');
  assert.equal(applyOps(stored,[complete]),stored);
});

test('PS-08: remote move preserves a previously saved fact but does not complete the other date',()=>{
  const slot={id:'sp-slot-a',sport:'run',date:'2026-12-18',time:'18:00',fromDate:null,fromTime:null};
  const rows=updateSportSchedule({},slot);
  const moved=updateSportSchedule(rows,{...slot,date:'2026-12-19',fromDate:slot.date,fromTime:slot.time});
  const op={id:slot.id,a:{id:'fact',sport:slot.sport,date:slot.date}};
  const recovered=completeSportOccurrence(moved,op);
  assert.deepEqual(recovered.acts,[op.a]);
  assert.equal(sportScheduleEntries(recovered)[0].date,'2026-12-19');
  assert.equal(completeSportOccurrence(recovered,op),recovered);
});

test('PS-08: concurrent distinct activities survive while one scheduled occurrence has just one link',()=>{
  const slot={id:'sp-slot-a',sport:'run',date:'2026-12-18',time:'18:00',fromDate:null,fromTime:null};
  const initial=updateSportSchedule({},slot);
  const one={id:slot.id,a:{id:'manual-1',sport:slot.sport,date:slot.date}};
  const two={...one,a:{...one.a,id:'manual-2'}};
  const first=completeSportOccurrence(initial,one);
  const both=completeSportOccurrence(first,two);
  assert.deepEqual(both.acts,[one.a,two.a]);
  assert.equal(both.sportSchedule[0].fact,one.a.id);
  assert.equal(sportScheduleEntries(both).length,0);
  assert.equal(completeSportOccurrence(both,two),both);
});
