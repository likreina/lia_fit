import {test,expect} from '../fixtures.js';

for(const [width,lang,theme,rows] of [[320,'ru','dark',2],[320,'de','light',2],[390,'en','dark',1]]){
  test(`UX-20 all seven diary dates are visible and tappable · ${width}px ${lang}`,async({page,repo,errors})=>{
    const sunday='2026-12-20';
    repo.data={workouts:[],food:[{id:'food-sunday',date:sunday,meal:'breakfast',g:80,k100:125,name:'QA Sunday'}],water:{},body:[],muscles:{},machines:{},profile:{}};
    await page.setViewportSize({width,height:568});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    await page.addInitScript(([l,t])=>{
      for(const [k,v] of Object.entries({lia_lang:l,lia_theme:t,'t:lia_disc':'1','t:lia_onb':'later','t:lia_tok':'test-token'}))localStorage.setItem(k,v);
    },[lang,theme]);
    await page.goto('/test/app/#food');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const week=page.locator('#uxFoodWeek'), dates=week.locator('button[data-food-date]');
    await expect(dates).toHaveCount(7);
    const geometry=await week.evaluate(node=>{
      const parent=node.getBoundingClientRect();
      const boxes=[...node.children].map(e=>e.getBoundingClientRect());
      return {rows:new Set(boxes.map(r=>r.top)).size,
        clipped:boxes.filter(r=>r.left<parent.left-1||r.right>parent.right+1).length,
        touch:boxes.every(r=>r.width>=44&&r.height>=44),
        scroll:node.scrollWidth-node.clientWidth};
    });
    expect(geometry).toEqual({rows,clipped:0,touch:true,scroll:0});
    const last=week.locator(`[data-food-date="${sunday}"]`);
    await last.press('Enter');
    await expect(week.locator('[aria-pressed=true]')).toHaveAttribute('data-food-date',sunday);
    await expect(page.locator('#fmeals')).toContainText('QA Sunday');
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
