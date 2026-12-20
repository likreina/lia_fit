import {test, expect, withToken} from '../fixtures.js';

const labels = {
  ru: ['Сверх плана: удержание дольше', 'Сверх плана: больше повторов'],
  en: ['Beyond plan: longer hold', 'Beyond plan: more reps'],
  de: ['Über Plan hinaus: länger gehalten', 'Über Plan hinaus: mehr Wiederholungen'],
};

for (const [lang, copy] of Object.entries(labels)) {
  test(`Plan and fact: duration and reps use different units · ${lang}`, async ({page, repo, errors}) => {
    const date = '2026-12-01', ex = ['Планка', 'Отжимания от пола'];
    repo.data.profile.programs = [{id:'over',name:'QA plan',status:'active',weeks:1,start:date,
      days:[{name:'QA day',items:ex.map((name,i)=>({id:`row-${i}`,ex:name,src:name,plan:[{s:1,r:i?8:45,raw:i?'1×8':'1×45 с'}]}))}],
      done:[{w:1,d:0,date,wid:'qa-over'}]}];
    repo.data.workouts = [{id:'qa-over',date,items:ex.map((name,i)=>({ex:name,pi:`row-${i}`,s:1,r:i?12:75,w:0}))}];
    await withToken(page);
    await page.addInitScript(l=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_disc','1');},lang);
    await page.goto('/app/#program');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await page.locator('[data-pgtab=res]').click();
    const rows = page.locator('.pgfact .pfl > li');
    await expect(rows).toHaveCount(2);
    await expect(rows.locator('.pgover')).toHaveText(copy);
    await expect(rows.nth(0).locator('.pfpf dd').last()).toHaveText('1 / 1');
    await expect(rows.nth(1).locator('.pfpf dd').last()).toHaveText('1 / 1');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
