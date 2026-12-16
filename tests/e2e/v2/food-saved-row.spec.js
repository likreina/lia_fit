import {test,expect} from '../fixtures.js';

const day='2026-12-14',longName='QA Домашняя гранола с орехами и сухофруктами без добавленного сахара';
const entries=[
  {id:'qa-manual',date:day,meal:'lunch',name:longName,g:160,k100:125,p100:null,f100:null,c100:null},
  {id:'qa-zero',date:day,meal:'lunch',name:'QA Zero',kcal:0},
];
const cases=[
  [320,568,'ru','light','160 г','200 ккал','0 ккал'],
  [768,920,'de','dark','160 g','200 kcal','0 kcal'],
];

for(const [width,height,lang,theme,portion,energy,zero] of cases){
  test(`UX20 saved food row · full target, measured facts and editor · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    repo.data={workouts:[],body:[],muscles:{},machines:[],profile:{wgoal:3},food:entries,water:{}};
    await page.setViewportSize({width,height});
    await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
    await page.route('**/*',r=>['localhost','127.0.0.1','api.github.com'].includes(new URL(r.request().url()).hostname)?r.fallback():r.abort());
    await page.addInitScript(({lang,theme})=>Object.assign(localStorage,{lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}),{lang,theme});
    await page.goto('/test/app/#food');
    await expect(page.locator('html')).toHaveAttribute('data-channel','test');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);

    const meals=page.locator('#fmeals');
    const row=meals.getByRole('button',{name:longName,exact:true}),zeroRow=meals.getByRole('button',{name:'QA Zero',exact:true});
    const portionFacts=row.locator('.ux-food-entry-facts');
    await expect(row).toBeVisible();
    await expect(portionFacts).toContainText(portion);
    await expect(portionFacts).toContainText(energy);
    await expect(row).toHaveAccessibleDescription(new RegExp(energy));
    await expect(portionFacts.locator('.fnod')).toBeVisible();
    await expect(zeroRow.locator('.ux-food-entry-facts')).toContainText(zero);
    expect(await row.evaluate(el=>{
      const r=el.getBoundingClientRect(),li=el.closest('li').getBoundingClientRect();
      return r.height>=44&&r.width>=li.width-1&&r.left>=0&&r.right<=innerWidth+1&&
        document.documentElement.scrollWidth<=innerWidth+1&&[...el.children].every(x=>x.scrollWidth<=x.clientWidth+1);
    })).toBe(true);
    await row.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('saved-food-entry.png'),scale:'css'});

    const editor=page.locator('#fdv');
    await portionFacts.click();
    await expect(editor).toBeVisible();
    await expect(editor.locator('#fd_g')).toHaveValue('160');
    await editor.locator('#fd_cancel').click();
    await expect(editor).toBeHidden();
    await expect(row).toBeFocused();
    await row.press('Enter');
    await expect(editor).toBeVisible();
    await expect(editor.locator('#fd_del')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editor).toBeHidden();
    await expect(row).toBeFocused();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('t:lia_pend')||'[]'))).toEqual([]);
    if(lang==='ru'){
      await row.press('Enter');
      await editor.locator('#fd_del').click();
      await expect(row).toHaveCount(0);
      await page.locator('.msg').getByRole('button',{name:'Вернуть'}).click();
      await expect(row).toBeVisible();
      await expect(row.locator('.ux-food-entry-facts')).toContainText(energy);
      expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('t:lia_pend')||'[]').map(op=>op.t))).toEqual(['fdel','fup']);
    }
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}
