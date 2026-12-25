import {test,expect} from '../fixtures.js';

const today='2026-12-10',prior='2026-12-09';
const profile={sex:'f',by:1990,h:165,w:60,act:1.375,goal:'keep',rate:.5,f:'mifflin'};
// Блоки по макету: дата, дневная цель, приёмы пищи, вода.
const ids=['.fdcard','.fcard','.ux-food-log','#fwater'];
for(const [width,height,theme,lang] of [[390,844,'dark','ru'],[1280,800,'light','en'],[1920,1080,'dark','de']]){
  test(`UX20 diary retains one aligned reading lane on empty and recorded days · ${width}px ${lang}`,async({page,repo,errors},info)=>{
    repo.data={workouts:[],food:[{id:'food-1',date:prior,meal:'breakfast',g:80,k100:125,name:'QA food'}],water:{[prior]:500},body:[],muscles:{},machines:[],profile};
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date(today+'T12:00:00Z'));
    await page.addInitScript(([l,t])=>{
      for(const [k,v] of Object.entries({lia_lang:l,lia_theme:t,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
    },[lang,theme]);
    await page.goto('/test/app/#food');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const summary=page.locator('#fsum'), week=page.locator('#uxFoodWeek');
    const geometry=async state=>{
      await expect(summary).toHaveAttribute('data-state',state);
      const boxes=await page.evaluate(ids=>ids.map(id=>{
        const {left,right,top,bottom}=document.querySelector('#tab-food '+id).getBoundingClientRect();
        return {left,right,top,bottom};
      }),width>=1024?['.fcard','#fwater','.ux-food-log']:ids);
      if(width>=1024){
        // По макету «Питание · Desktop»: слева норма и под ней приёмы пищи, справа вода и итоги, верх колонок общий.
        const [goal,water,log]=boxes;
        expect(Math.abs(goal.top-water.top)).toBeLessThan(1);
        expect(Math.abs(goal.left-log.left)).toBeLessThan(1);
        expect(Math.abs(goal.right-log.right)).toBeLessThan(1);
        expect(water.left-goal.right).toBeGreaterThanOrEqual(16);
        expect(water.left-goal.right).toBeLessThanOrEqual(24);
        const gap=log.top-goal.bottom;
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(24);
      }
      else for(let i=1;i<boxes.length;i++){
        expect(Math.abs(boxes[0].left-boxes[i].left)).toBeLessThan(1);
        expect(Math.abs(boxes[0].right-boxes[i].right)).toBeLessThan(1);
        const gap=boxes[i].top-boxes[i-1].bottom;
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(24);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      return boxes[0].left;
    };
    const start=await geometry('empty');
    if(process.env.DOT_ARCHIVE_VISUAL_EVIDENCE) await page.screenshot({path:info.outputPath(`food-empty-${width}.png`),scale:'css'});
    await week.locator('[data-food-date="'+prior+'"]').press('Enter');
    expect(await geometry('logged')).toBeCloseTo(start,0);
    const entry=page.locator('#fmeals button.ux-food-entry');
    await expect(entry).toContainText('QA food');
    await entry.press('Enter');
    await expect(page.locator('#fdv')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(entry).toBeFocused();
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
