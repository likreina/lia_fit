import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSportImport} from '../../assets/js/sport-plan-import.js';

test('SP-09: table units convert deterministically to internal metres and seconds',()=>{
  const rows=[
    ['Interval session'],['Distance (km)','Work (min)','Rest (s)','Repeats'],
    ['1.001','1.5','45','3'],['0,2','0.5','10','1'],
  ];
  assert.deepEqual(parseSportImport('run',{rows}),[
    {id:'import-1',kind:'intervals',m:1001,s:90,rest:45,repeat:3},
    {id:'import-2',kind:'intervals',m:200,s:30,rest:10,repeat:1},
  ]);
});
test('SP-09: plain typed interval, round and hold rows require explicit units',()=>{
  assert.deepEqual(parseSportImport('swim',{text:'50 m 45 s REST 15 s 8x'}),[
    {id:'import-1',kind:'intervals',m:50,s:45,rest:15,repeat:8},
  ]);
  assert.deepEqual(parseSportImport('combat',{text:'Спарринг | 3 min | отдых 30 с | ×2'}),[
    {id:'import-1',kind:'rounds',label:'Спарринг',work:180,rest:30,repeat:2},
  ]);
  assert.deepEqual(parseSportImport('yoga',{text:'Планка | 45 с | отдых 15 с'}),[
    {id:'import-1',kind:'holds',label:'Планка',s:45,rest:15},
  ]);
});
test('SP-09: reject an incomplete/ambiguous document rather than guessing or dropping rows',()=>{
  for(const text of ['20 kg 3x','400 90 45 2x','400 m 90 s\nunknown','0.5 m 60 s','300 m 1.2 s','Rest 40 s']) assert.equal(parseSportImport('run',{text}),null);
  assert.equal(parseSportImport('swim',{rows:[['Дистанция','Нагрузка, с'],['10','25']]}),null);
  assert.equal(parseSportImport('strength',{text:'50 m 45 s'}),null);
});
