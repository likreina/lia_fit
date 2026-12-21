import {test,expect} from '../fixtures.js';

const today='2026-12-10',prior='2026-12-09';
const profile={sex:'f',by:1990,h:165,w:60,act:1.375,goal:'keep',rate:.5,f:'mifflin'};
const labels={
  ru:['Дневная цель · Поддержание веса','из 1 774 ккал','Поддержание веса · 1 774 ккал','1 774 ккал','Формулы дают оценку'],
  en:['Daily goal · Weight maintenance','of 1,774 kcal','Weight maintenance · 1,774 kcal','1,774 kcal','Formulas give an estimate'],
  de:['Tagesziel · Gewicht halten','von 1.774 kcal','Gewicht halten · 1.774 kcal','1.774 kcal','Formeln liefern eine Schätzung'],
};
for(const [lang,theme,width,height] of [['ru','dark',320,568],['en','light',390,844],['de','dark',390,844]]){
  test('UX20 localized daily target, real zero and formula footer '+lang,async({page,repo,errors},info)=>{
    const [title,part,stored,norm,hint]=labels[lang];
    repo.data={workouts:[],food:[{id:'zero',date:prior,meal:'lunch',g:100,k100:0,p100:0,f100:0,c100:0,name:'QA zero'}],water:{},body:[],muscles:{},machines:[],profile};
    await page.setViewportSize({width,height});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
    });
    await page.addInitScript(({lang,theme})=>{
      for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
    },{lang,theme});
    await page.clock.setFixedTime(new Date(today+'T12:00:00Z'));
    await page.goto('/test/app/#food');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const summary=page.locator('#fsum'),read=summary.locator('.fkc b');
    const target=summary.locator('.fkc .note').last();
    await expect(summary).toHaveAttribute('data-state','empty');
    await expect(read).toHaveText(norm);
    await expect(summary.locator('.fleft')).toHaveCount(1);
    await expect(summary.locator('.fleft')).toHaveText({ru:'За этот день нет записей о еде',en:'Nothing logged for this day',de:'Für diesen Tag gibt es keine Einträge'}[lang]);
    await expect(summary.locator('.fkc .note')).toHaveCount(0);
    await expect(summary.locator('.fcalc')).toContainText({ru:'Миффлин — Сан Жеор',en:'Mifflin',de:'Mifflin'}[lang]);
    await expect(summary.locator('.fcalc p').last()).toHaveText({ru:'Основной обмен · 1 290,25 × 1,375',en:'Basal metabolism 1,290.25 × 1.375',de:'Grundumsatz 1.290,25 × 1,375'}[lang]);
    await summary.screenshot({path:info.outputPath('target-summary.png')});
    await expect(summary.locator('.fsh .note')).toHaveText(title);
    await page.locator('[data-food-date="'+prior+'"]').click();
    await expect(summary).toHaveAttribute('data-state','logged');
    await expect(read).toHaveText('0');
    await expect(summary.locator('.fcalc')).toBeVisible();
    await expect(target).toHaveText(part);
    await page.locator('#fgoal summary').click();
    await expect(page.locator('#fgsum')).toHaveText(stored);
    const results=page.locator('#presult'),footer=results.locator(':scope > p').last();
    await expect(results.locator('.ptarget > div:first-child b')).toHaveText(norm);
    await expect(footer).toContainText(hint);
    await footer.scrollIntoViewIfNeeded();
    await footer.screenshot({path:info.outputPath('target-footer.png')});
    await expect(page.locator('#pform [type=submit]')).toHaveText({ru:'Сохранить',en:'Save',de:'Speichern'}[lang]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(await page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'))).toEqual([]);
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
