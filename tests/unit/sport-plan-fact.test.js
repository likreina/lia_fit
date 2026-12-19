import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareIntervalFacts} from '../../assets/js/sport-plan-fact.js';

for (const sport of ['run','walk','swim','bike']) test('SP-08: match each '+sport+' occurrence by ID and count it at most once',()=>{
  const p={id:'p',rev:'r',title:'A',plan:{v:1,sport,rows:[
    {id:'steady',kind:'intervals',m:200,s:60,repeat:3,rest:45},
    {id:'cooldown',kind:'intervals',s:120},
  ]}};
  const data={planId:'p',rev:'r',sport,intervals:[
    {id:'not-first',rowId:'steady',occurrence:2,m:220,s:61},
    {id:'short',rowId:'steady',occurrence:1,m:150,s:62},
    {id:'skip',rowId:'steady',occurrence:3,status:'skipped'},
    {id:'extra',m:50,s:10},
    {id:'extra',m:50,s:10},
    {id:'duplicate-slot',rowId:'steady',occurrence:2,m:230,s:61},
    {id:'wrong-row',rowId:'unrelated',occurrence:1,m:200,s:20},
  ]};
  const comparison=compareIntervalFacts(p,data);
  assert.deepEqual(comparison.counts,{planned:4,full:1,partial:1,skipped:1,unrecorded:1,extra:1,duplicate:2,invalid:1});
  assert.deepEqual(comparison.included.map(x=>x.fact.id),['not-first','short','skip','extra']);
  assert.equal(compareIntervalFacts({...p,rev:'new'},data),null);
  assert.equal(compareIntervalFacts(p,{...data,sport:'other'}),null);
});

test('SP-08: a metric not recorded is not silently substituted with the plan',()=>{
  const p={id:'p',rev:'r',title:'A',plan:{v:1,sport:'run',rows:[{id:'a',kind:'intervals',m:200,s:60,repeat:2}]}};
  const r=compareIntervalFacts(p,{planId:'p',rev:'r',sport:'run',intervals:[
    {id:'1',rowId:'a',occurrence:1,m:200},
    {id:'2',rowId:'a',occurrence:2,m:200,s:60,status:'partial'},
  ]});
  assert.equal(r.counts.partial,2);
  assert.equal(r.counts.full,0);
});

test('SP-08 never manufactures intervals from an activity summary',async()=>{
  const {recordedIntervals}=await import('../../assets/js/sport-plan-fact.js');
  assert.deepEqual(recordedIntervals({km:2,min:15}),[]);
  assert.deepEqual(recordedIntervals({blocks:[{kind:'rounds',items:[{m:12,s:60}]},{kind:'intervals',items:[
    {m:0,s:40},{m:100,s:0},{m:0,s:0},{m:500,s:40},
  ]}]}),[{id:'1:0',s:40},{id:'1:1',m:100},{id:'1:3',m:500,s:40}]);
});

test('SP-08 holds: only recorded named seconds count, duplicate/skip do not create facts',async()=>{
  const {recordedHolds,compareHoldFacts}=await import('../../assets/js/sport-plan-fact.js');
  const entry={id:'poses',rev:'r1',title:'Позы',plan:{v:1,sport:'yoga',rows:[
    {id:'a',kind:'holds',label:'Планка',s:45},{id:'b',kind:'holds',label:'Лодочка',s:20},
  ]}};
  const [fact]=recordedHolds({sec:80,blocks:[{kind:'holds',items:[{name:'Планка',s:35},{name:'Лодочка',s:0}]}]});
  assert.deepEqual(fact,{id:'0:0',label:'Планка',s:35});
  const partial={...fact,rowId:'a',occurrence:1};
  const review=compareHoldFacts(entry,{planId:'poses',rev:'r1',sport:'yoga',intervals:[
    partial,{...partial,id:'dup'},{id:'skip',rowId:'b',occurrence:1,status:'skipped'},
  ]});
  assert.equal(review.counts.partial,1);
  assert.equal(review.counts.skipped,1);
  assert.equal(review.counts.duplicate,1);
  assert.equal(review.included[1].fact.s,undefined);
});
