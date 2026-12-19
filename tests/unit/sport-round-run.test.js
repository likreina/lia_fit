import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialRoundRun,observedRoundReview,roundAt,stepRoundRun,totalRounds,validRoundRun} from '../../assets/js/sport-round-run.js';

test('timed rounds keep repetition order; partial or skipped rounds never add to the full count',()=>{
  const rows=[
    {id:'g1',work:10,rest:5,repeat:2,label:'Drill'},
    {id:'g2',work:20,rest:0,label:'Spar'},
  ];
  let state=initialRoundRun();
  assert.equal(totalRounds(rows),3);
  assert.equal(roundAt(rows,1).repeat,2);
  assert.equal(roundAt(rows,2).row.id,'g2');
  assert.equal(stepRoundRun(rows,state,'full',0),state);
  state=stepRoundRun(rows,state,'start',1000);
  assert.equal(stepRoundRun(rows,state,'full',10999),state);
  state=stepRoundRun(rows,state,'full',11000);
  assert.deepEqual(state,{index:0,phase:'rest',started:11000,full:1,partial:0,skipped:0,observed:[{rowId:'g1',occurrence:1,status:'full',work:10}]});
  assert.equal(validRoundRun(rows,JSON.parse(JSON.stringify(state))),true);
  assert.equal(stepRoundRun(rows,state,'full',20000),state);
  state=stepRoundRun(rows,state,'advance',16000);
  state=stepRoundRun(rows,state,'partial',18000);
  assert.deepEqual(state,{index:1,phase:'rest',started:18000,full:1,partial:1,skipped:0,observed:[{rowId:'g1',occurrence:1,status:'full',work:10,rest:5},{rowId:'g1',occurrence:2,status:'partial'}]});
  state=stepRoundRun(rows,state,'advance',23000);
  state=stepRoundRun(rows,state,'skipped',24000);
  assert.deepEqual(state,{index:3,phase:'done',started:null,full:1,partial:1,skipped:1,observed:[{rowId:'g1',occurrence:1,status:'full',work:10,rest:5},{rowId:'g1',occurrence:2,status:'partial',rest:5},{rowId:'g2',occurrence:1,status:'skipped'}]});
  assert.equal(stepRoundRun(rows,state,'full',30000),state);
  assert.equal(validRoundRun(rows,{...state,full:3}),false);
  assert.deepEqual(observedRoundReview(rows,JSON.parse(JSON.stringify(state))).map(x=>x.fact),state.observed);
  const {observed,...legacy}=state;
  assert.equal(validRoundRun(rows,legacy),true);
  assert.deepEqual(observedRoundReview(rows,legacy),[]);
  assert.equal(validRoundRun(rows,{...state,observed:[observed[0],observed[0]]}),false);
});
