import {env} from 'node:process';
import {test,expect,withToken} from '../fixtures.js';

const fixed=new Date('2026-12-14T12:00:00Z');
const cases=[[320,568,'ru','light'],[320,568,'de','dark'],[768,1024,'en','light'],[768,1024,'ru','dark'],[1280,800,'de','light'],[1280,800,'en','dark']];
const labels={
  ru:{weight:'Рабочий вес',missing:'Нет сопоставимых результатов',how:'Как это считается',empty:'Силовых тренировок пока нет'},
  en:{weight:'Working weight',missing:'No comparable results',how:'How it’s calculated',empty:'No strength workouts yet'},
  de:{weight:'Arbeitsgewicht',missing:'Keine vergleichbaren Ergebnisse',how:'So wird gerechnet',empty:'Noch kein Krafttraining'},
};
const press=(w,r)=>({ex:'Жим ногами 45°',w,r,s:3,mc:'qa-leg-press'});
const bulgarian=(w,nd,sp)=>({ex:'Болгарские выпады',w,r:8,s:2,nd,sp,wt:'arm'});
const workouts=[
  {id:'qa-before',date:'2026-12-09',gym:'Север',items:[press(60,10),bulgarian(8,2,0)]},
  {id:'qa-after',date:'2026-12-13',gym:'Север',items:[press(80,11),bulgarian(20,1,1)]},
];
async function open(page,repo,lang,theme,data=workouts) {
  await page.clock.setFixedTime(fixed);
  repo.data.workouts=structuredClone(data);
  repo.data.profile.acts=[];
  await withToken(page);
  await page.addInitScript(([l,t])=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');},[lang,theme]);
  await page.goto('/app/#growth');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
}
for(const [width,height,lang,theme] of cases){
  test(`UX‑12 Strength working facts · ${width} ${lang} ${theme}`,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await open(page,repo,lang,theme);
    const words=labels[lang], root=page.locator('#tab-growth'), list=root.locator('#list');
    const leg=list.locator('[data-k=leg_press]'), split=list.locator('[data-k=bulgarian]');
    await expect(list.locator('button.ex')).toHaveCount(2);
    if(env.DOT_QA_CAPTURE) await page.screenshot({path:info.outputPath('strength-root.png'),scale:'css'});

    await expect(leg.locator('.ux-strength-fact')).toContainText(words.weight);
    await expect(leg.locator('.ux-strength-fact')).toContainText(/3\s*×\s*11.*80/);
    await expect(leg.locator('.ux-strength-status')).toContainText(words.missing);
    await expect(leg.locator('.ux-strength-delta')).not.toContainText(/%|≈/);
    await expect(split.locator('.ux-strength-fact')).toContainText(/20/);
    await expect(split.locator('.ux-strength-fact')).not.toContainText(/×\s*2\s*.*=\s*40/);
    await expect(split.locator('.ux-strength-status')).toContainText(words.missing);
    await expect(split.locator('.ux-strength-conditions')).not.toBeEmpty();
    expect(await list.locator('.ex').evaluateAll(rows=>rows.every(row=>{
      const bounds=row.getBoundingClientRect(),meta=row.querySelector('.ux-strength-meta'),change=row.querySelector('.ux-strength-delta');
      return bounds.height>=64&&row.scrollWidth<=row.clientWidth+1
        &&meta.getBoundingClientRect().right<change.getBoundingClientRect().left
        &&meta.scrollWidth<=meta.clientWidth+1&&change.scrollWidth<=change.clientWidth+1;
    }))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const method=root.locator('.ux-strength-method');
    const summary=method.locator('summary');
    await expect(summary).toHaveText(words.how);
    await expect(method.locator('p')).toBeHidden();
    expect((await summary.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await summary.press('Enter');
    await expect(method.locator('p')).toBeVisible();
    await expect(method.locator('p')).toContainText('10');
    await expect(summary).toBeFocused();
    await summary.press('Enter');
    await expect(method.locator('p')).toBeHidden();

    const query=root.locator('#q');
    await query.fill('qa-nonexistent');
    await expect(list.locator('.ux-strength-empty')).not.toContainText(words.empty);
    await expect(list.locator('.ex')).toHaveCount(0);
    await query.fill('Жим');
    await expect(list.locator('button.ex')).toHaveCount(1);
    await leg.click();
    await expect(leg).toHaveAttribute('aria-current','true');
    const detail=root.locator('#detail'),facts=detail.locator('tbody tr').filter({hasNot:page.locator('th')});
    await expect(detail.locator('.recs > div')).toHaveCount(2);
    await expect(detail.locator('.recs > div').nth(0)).toContainText(/10.*60/);
    await expect(detail.locator('.recs > div').nth(1)).toContainText(/11.*80/);
    const bySet=r=>facts.filter({hasText:new RegExp('3\\s*×\\s*'+r)});
    await expect(bySet(10).locator('td').nth(4)).toHaveText('80');
    await expect(bySet(11).locator('td').nth(4)).toHaveText('—');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
test('UX‑12 Strength differentiates a new diary from an empty search',async({page,repo,errors})=>{
  await page.setViewportSize({width:320,height:568});
  await open(page,repo,'ru','dark',[]);
  const list=page.locator('#list'),method=page.locator('.ux-strength-method');
  await expect(list.locator('.ux-strength-empty')).toContainText(labels.ru.empty);
  await expect(list.locator('.ex,.ux-strength-delta')).toHaveCount(0);
  await expect(method).toBeVisible();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
