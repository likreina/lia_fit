import {test,expect,withToken} from '../fixtures.js';

for (const [label,defer,pointer,focusDelay] of [
  ['',false,false],
  [' before breakpoint listeners run',true,false],
  [' opened by an unfocused pointer',false,true],
  [' when WebKit defers focus after clearing inert',false,false,true],
]) test('Journal restores the visible edit opener after resizing an open workout editor'+label,async({page,repo,errors})=>{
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
  const opener=page.locator('#workoutDetailBody [data-ed="'+id+'"]');
  if(pointer){
    // Safari can dispatch a pointer click without moving focus to its button.
    // Prevent the down event's native focus on engines that normally do so.
    await opener.evaluate(button=>button.addEventListener('mousedown',event=>event.preventDefault(),{once:true}));
    await opener.click();
  }else await opener.press('Enter');
  await expect(page.locator('#ov.on')).toHaveAttribute('data-mode','edit');

  if(defer)await page.evaluate(()=>{window.qaDeferResize=true;});
  await page.setViewportSize({width:390,height:844});
  if(defer)await expect.poll(()=>page.evaluate(()=>window.qaResizeEvents.length)).toBeGreaterThan(0);
  if(focusDelay)await page.evaluate(()=>{
    // Model a browser that ignores the first focus attempt as inert is removed.
    const real=HTMLElement.prototype.focus;
    HTMLElement.prototype.focus=function(...args){
      if(this.matches('#workoutCard [data-ed]')){
        HTMLElement.prototype.focus=real;
        return;
      }
      return real.apply(this,args);
    };
  });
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
