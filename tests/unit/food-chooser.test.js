import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooserRows,chooserRowHTML} from '../../assets/js/v2/food-chooser.js';

const records=[
  {name:'Example',date:'2026-12-08',g:85,k100:125,p100:1},
  {name:'Manual',date:'2026-12-09',kcal:210},
  {name:'Example',date:'2026-12-10',g:92,k100:120,p100:1},
];
const data={entries:records,own:[['Example',120,1,null,null]],recipes:[['Example dish',95,1,2,3]],catalogue:[['Example product',11,1,0,0]]};

test('real recent entries retain portions and calorie-only shape without mutating the diary',()=>{
  const prior=structuredClone(records);
  const rows=chooserRows({...data,source:'recent',query:''});
  assert.deepEqual(rows.map(({name,g,only})=>({name,g,only})),[{name:'Example',g:92,only:undefined},{name:'Manual',g:undefined,only:210}]);
  assert.deepEqual(records,prior);
});
test('tabs and typed catalog search reuse stored sources without inventing servings',()=>{
  assert.deepEqual(chooserRows({...data,source:'own',query:''}).map(x=>x.src),['own']);
  assert.deepEqual(chooserRows({...data,source:'recipes',query:''}).map(x=>x.src),['recipes']);
  assert.deepEqual(chooserRows({...data,source:'recent',query:'example'}).map(x=>x.src),['own','recipes','catalogue']);
  assert.deepEqual(chooserRows({...data,source:'recent',query:'1234567890',isBarcode:true}),[]);
  const html=chooserRowHTML({name:'<test "name">',k:120,src:'own'});
  assert.match(html,/&lt;test &quot;name&quot;&gt;/);
  assert.ok(!html.includes('<test'));
});
