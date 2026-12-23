import {test,expect} from '../fixtures.js';

const profile={sex:'f',by:1990,h:165,w:60,act:1.375,goal:'keep',rate:.5,f:'mifflin'};
const pending=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));
for(const [lang,theme,w,h] of [['ru','dark',320,568],['de','light',390,844]]){
  test('UX20 mobile goal opens at the real goal controls '+lang,async({page,repo,errors},info)=>{
    await page.setViewportSize({width:w,height:h});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
    });
    repo.data={workouts:[],body:[],water:{},muscles:{},machines:[],food:[],profile};
    await page.addInitScript(({lang,theme})=>{
      for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
    },{lang,theme});
    await page.clock.setFixedTime(new Date('2026-12-10T12:00:00Z'));
    await page.goto('/test/app/#food');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const gear=page.locator('#fgoal > summary'),details=page.locator('#fgoal'),form=page.locator('#pform');
    await gear.press('Enter');
    await expect(details).toHaveAttribute('open','');
    const goal=form.locator('[data-goal=keep]'),year=form.locator('#p_by'),rate=form.locator('#p_rate');
    const measured=await page.evaluate(()=>{
      const measure=s=>document.querySelector(s).getBoundingClientRect();
      const gear=measure('#fgoal > summary'),goal=measure('#p_goal'),year=measure('#p_by');
      return {trigger:[gear.width,gear.height],focused:document.activeElement?.outerHTML.slice(0,140),sequence:[goal.top,year.top]};
    });
    expect(measured.trigger[0],JSON.stringify(measured)).toBeGreaterThanOrEqual(44);
    expect(measured.trigger[1],JSON.stringify(measured)).toBeGreaterThanOrEqual(44);
    await expect(goal).toBeFocused();
    expect(measured.sequence[0]).toBeLessThan(measured.sequence[1]);
    expect(await goal.evaluate(el=>{
      const r=el.getBoundingClientRect();return r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);
    await expect(rate).toBeDisabled();
    await form.locator('[data-goal=lose]').press('Space');
    await expect(rate).toBeEnabled();
    await rate.selectOption('0.25');
    await year.fill('1600');
    const save=form.locator('button[type=submit]');
    await save.click();
    await expect(year).toBeFocused();expect(await pending(page)).toEqual([]);
    await year.fill('1990');
    await year.press('Enter');
    expect(await pending(page)).toEqual([]);
    await save.click();
    const ops=await pending(page);
    expect(ops).toEqual([{t:'prof',p:{...profile,goal:'lose',rate:.25,bf:null}}]);
    await page.reload();await expect(page.locator('#splash')).toHaveCount(0);
    await gear.press('Enter');
    await expect(form.locator('[data-goal=lose]')).toBeFocused();
    await expect(rate).toHaveValue('0.25');
    await expect(form.locator('#p_w')).toHaveValue('60');
    expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('food-goal.png')});
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}
