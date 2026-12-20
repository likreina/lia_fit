import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SPORTS_PICK,fromAct,sportStats} from '../../assets/js/session.js';
import {comparableSportRecords} from '../../assets/js/sport-records.js';

const act=(id,date,type,block,extra={})=>fromAct({id,date,type,blocks:[block],...extra});
const between=['2026-12-01','2026-12-31'];
const I=(...items)=>({kind:'intervals',items});
const H=(...items)=>({kind:'holds',items});
const R=(b)=>({kind:'rounds',...b});
test('SP-10: documented sport metrics match a fixed series and do not fill missing measurements',()=>{
  const expected={strength:'n time',run:'n time dist pace',walk:'n time dist pace',bike:'n time dist pace speed',
    swim:'n time dist pace',crossfit:'n time rounds',hiit:'n time rounds hold',yoga:'n time hold maxHold',
    pilates:'n time hold maxHold',combat:'n time rounds',racket:'n time',team:'n time',winter:'n time dist pace',
    multi:'n time dist rounds hold',other:'n time'};
  for(const s of SPORTS_PICK) assert.equal(s.metrics.join(' '),expected[s.id]);
  const data=[
    act('bike','2026-12-10','bike',I({m:1000,s:100},{m:100,s:0},{m:0,s:10})),
    act('yoga','2026-12-11','yoga',H({name:'Планка',s:30},{name:'Планка',s:45})),
    act('pilates','2026-12-11','pilates',H({name:'Движение',s:20})),
    act('comb','2026-12-12','box',R({n:5,work:30,rest:15})),
    act('out','2026-11-12','bike',I({m:1000,s:10})),
    fromAct({id:'summary',date:'2026-12-15',type:'bike',km:4,min:2}),
  ];
  assert.equal(sportStats(data,'bike',...between).bestSpeed,36);
  assert.equal(sportStats(data,'yoga',...between).maxHold,45);
  assert.equal(sportStats(data,'yoga',...between).hold,75);
  assert.equal(sportStats(data,'pilates',...between).maxHold,20);
  assert.equal(sportStats(data,'combat',...between).rounds,5);
  assert.equal(sportStats(data,'swim',...between).bestPace,null);
});
test('SP-11: swim distances, pool lengths and style stay separate; equal results retain the earliest date',()=>{
  const pool=(id,date,m,s,length,style='free')=>act(id,date,'swim',I({m,s,style}),{pool:length});
  const data=[
    pool('late','2026-12-20',100,75,25),
    pool('first','2026-12-10',100,75,25),
    pool('slower','2026-12-18',100,80,25),
    pool('otherlength','2026-12-19',100,65,50),
    pool('otherdist','2026-12-18',200,120,25),
    pool('otherstyle','2026-12-21',100,45,25,'breast'),
    pool('unknown','2026-12-22',100,30,undefined),
    act('open','2026-12-24','open',I({m:100,s:40,style:'free'})),
  ];
  assert.deepEqual(comparableSportRecords(data,'swim').map(x=>[x.id,x.m,x.pool,x.value]),[['first',100,25,75]]);
  assert.deepEqual(comparableSportRecords([...data].reverse(),'swim').map(x=>x.id),['first']);
});
test('SP-11: fixed tasks and modes have their own winner, named holds compare only the same movement',()=>{
  const r=(id,date,mode,work,n,reps,task='Burpees')=>act(id,date,'cross',R({mode,work,n,reps,task}));
  const h=(id,date,name,s)=>act(id,date,'yoga',H({name,s}));
  const data=[
    r('amrap1','2026-12-05','amrap',600,6,3),r('amrap2','2026-12-06','amrap',600,6,8,'burpees'),
    r('longer','2026-12-07','amrap',900,9,0),r('other','2026-12-08','amrap',600,12,0,'Squats'),
    r('slow','2026-12-07','fortime',520,5,0),r('fast','2026-12-08','fortime',480,5,0),
    r('fewerRounds','2026-12-09','fortime',400,3,0),
    h('hold1','2026-12-12','Планка',40),h('hold2','2026-12-15','планка',45),h('hold3','2026-12-16','Мост',60),
  ];
  assert.deepEqual(comparableSportRecords(data,'crossfit').map(x=>[x.id,x.value,x.extra]),[['fast',480,undefined],['amrap2',6,8]]);
  assert.deepEqual(comparableSportRecords(data,'yoga').map(x=>[x.id,x.value]),[['hold2',45]]);
});
test('SP-10: walking, winter, HIIT, CrossFit and mixed workouts give the documented values on a fixed series',()=>{
  const data=[
    act('walk','2026-12-03','walk',I({m:2000,s:1200},{m:500,s:0})),
    act('ski','2026-12-04','xcski',I({m:5000,s:1500})),
    fromAct({id:'hiit',date:'2026-12-05',type:'hiit',blocks:[R({n:8,work:20,rest:10}),H({name:'Планка',s:60})]}),
    act('cross','2026-12-06','cross',R({mode:'amrap',work:600,n:6})),
    fromAct({id:'mix',date:'2026-12-07',type:'mixed',blocks:[I({m:1000,s:300}),R({n:3,work:60,rest:30}),H({name:'Мост',s:45})]}),
  ];
  const walk=sportStats(data,'walk',...between);
  assert.deepEqual([walk.n,walk.m,walk.sec,walk.bestPace],[1,2500,1200,600]);
  const winter=sportStats(data,'winter',...between);
  assert.deepEqual([winter.n,winter.m,winter.sec,winter.bestPace],[1,5000,1500,300]);
  const hiit=sportStats(data,'hiit',...between);
  assert.deepEqual([hiit.n,hiit.rounds,hiit.hold,hiit.sec,hiit.m],[1,8,60,230,0]);
  const cross=sportStats(data,'crossfit',...between);
  assert.deepEqual([cross.n,cross.rounds,cross.sec,cross.hold],[1,6,600,0]);
  const mix=sportStats(data,'multi',...between);
  assert.deepEqual([mix.n,mix.m,mix.rounds,mix.hold,mix.sec,mix.bestPace],[1,1000,3,45,300,300]);
  // нет отрезков с дистанцией — нет темпа, а не ноль
  assert.equal(sportStats(data,'hiit',...between).bestPace,null);
  assert.equal(sportStats(data,'crossfit',...between).bestPace,null);
});
