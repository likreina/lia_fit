import {test,expect,withToken} from '../fixtures.js';

for (const defer of [false,true]) test('Journal restores the visible edit opener after resizing an open workout editor'+(defer?' before breakpoint listeners run':''),async({page,repo,errors})=>{
  if(defer)await page.addInitScript(()=>{
    const real=window.matchMedia.bind(window);
    window.qaResizeEvents=[];
    window.matchMedia=query=>{
      const result=real(query);
      if(!['(max-width:599px)','(min-width:1024px)'].includes(query))return result;
      const add=result.addEventListener.bind(result);
      result.addEventListener=(type,listener,options)=>add(type,type==='change'&&typeof listener==='function'?function(e){
        if(window.qaDeferResize)window.qaResizeEvents.push(()=>listener.call(this,e));
        else listener.call(this,e);
      }:listener,options);
      return result;
    };
  });
  const id='qa-edit-resize';
  repo.data.workouts=[{id,date:'2026-12-03',gym:'BF',items:[{ex:'Присед в Смите',s:3,r:8,w:15}]}];
  await withToken(page);
  await page.addInitScript(()=>localStorage.setItem('lia_disc','1'));
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await page.locator('#wk [data-card="'+id+'"]').press('Enter');
  await page.locator('#workoutDetailBody [data-ed="'+id+'"]').press('Enter');
  await expect(page.locator('#ov.on')).toHaveAttribute('data-mode','edit');

  if(defer)await page.evaluate(()=>{window.qaDeferResize=true;});
  await page.setViewportSize({width:390,height:844});
  if(defer)await expect.poll(()=>page.evaluate(()=>window.qaResizeEvents.length)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#ov.on')).toHaveCount(0);
  if(defer)await page.evaluate(()=>{
    window.qaDeferResize=false;
    for(const run of window.qaResizeEvents.splice(0))run();
  });
  const visibleEdit=page.locator('#workoutCard [data-ed="'+id+'"]:visible');
  await expect(visibleEdit).toBeFocused();
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout',id);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
