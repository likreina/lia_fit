import {test,expect,withToken} from '../fixtures.js';
import {showWorkoutTable} from './ux04-test-tools.js';

for(const nested of [false,true])test(`Live previous result shows only working sets · ${nested?'nested':'plain'}`,async({page,repo,errors})=>{
  const ex='Присед со штангой', gym='A';
  const sets=[{w:40,r:10,k:'w'},{w:45,r:8,wu:true},{w:65,r:8},{w:75,r:6},{w:85,r:4}];
  repo.data.workouts=[
    {id:'qa-last-work',date:'2026-12-10',gym,items:nested?[{ex,s:5,r:8,w:65,sets}]:sets.map(s=>({ex,s:1,...s,wu:!!s.wu||s.k==='w'}))},
    {id:'qa-only-warmup',date:'2026-12-11',gym,items:[{ex,s:1,r:10,w:55,sets:[{w:55,r:10,k:'w'}]}]},
  ];
  await withToken(page);
  await page.addInitScript(({ex,gym})=>{
    const ts=Date.now();
    localStorage.setItem('lia_live',JSON.stringify({ts,cur:{v:2,t0:ts-60_000,gym,list:[
      {ex,sets:['w','n','n','n'].map(k=>({w:'',r:'',k,done:false}))},
    ]},drafts:[]}));
  },{ex,gym});
  await page.goto('/app/#progress');
  await page.locator('#ovtoday[data-today-state=live] [data-qa=live]').click();
  const visible=await showWorkoutTable(page);
  await expect(visible.locator('.lv-ref-past [data-live-reference-value]')).toHaveText(['65 кг × 8 повторов','75 кг × 6 повторов','85 кг × 4 повтора']);
  for(const field of await visible.locator('[data-live-row] [data-f=w]').all())await expect(field).toHaveValue('');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
