import {test,expect} from '../fixtures.js';

const family='Ягодичный мост', smith='Ягодичный мост в Смите', machine='Ягодичный мост (тренажёр)';
const warmup='Разминка не считается рабочим подходом. Рабочего веса и рекорда пока нет.';
const archived='Здесь только архивные тренировки. Они остаются в истории, но не учитываются в текущем рабочем весе и рекордах.';
async function open(page,repo,{width,height,lang='ru',theme='light',arch=false,mixed=false}){
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
  await page.setViewportSize({width,height});
  const rec=(ex,w,r,vid,wu=false)=>({ex,s:1,r,w,fid:'hip_thrust',vid,wt:'total',wu});
  repo.data.workouts=[
    {id:'qa-ux19-partial',date:'2026-12-13',gym:'A',...(arch?{arch:true}:{}),items:[rec(family,42,arch?8:11,'bb',!arch)]},
    ...(mixed?[{id:'qa-ux19-older',date:'2026-10-10',gym:'A',arch:true,items:[rec(family,50,8,'bb')]}]:[]),
    {id:'qa-ux19-working',date:'2026-12-12',gym:'B',items:[rec(machine,80,11,'lever')]},
  ];
  await page.addInitScript(({lang,theme})=>{
    localStorage.setItem('lia_lang',lang);localStorage.setItem('lia_theme',theme);
    for(const p of ['', 't:']){
      localStorage.setItem(p+'lia_tok','qa-ux19-partial');
      localStorage.setItem(p+'lia_onb','later');localStorage.setItem(p+'lia_disc','1');
    }
  },{lang,theme});
  await page.goto('/app/#library');
  await expect(page.locator('#splash')).toBeHidden();await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await page.locator('#lq').fill('мост');
  await page.locator(`#llist [data-library-open="${family}"]`).click();
  const card=page.locator('#tqv');
  await card.getByRole('tab',{name:{ru:'В журнале',de:'Im Tagebuch',en:'In the diary'}[lang]}).click();
  return card;
}
test('warm-up-only is history, not missing or eligible; its workout link restores the tab and focus',async({page,repo,errors})=>{
  const card=await open(page,repo,{width:320,height:568});
  const diary=card.getByRole('tabpanel',{name:'В журнале'});
  const anchor=diary.locator('.ux19-diary-workout');
  await expect(diary.getByText(warmup,{exact:true})).toBeVisible();
  await expect(diary.getByText('Ещё нет в дневнике',{exact:true})).toHaveCount(0);
  await expect(diary.locator('[data-stat=weight]')).toHaveText('—');
  await expect(diary.locator('[data-stat=estimate]')).toHaveText('—');
  await expect(diary.locator('[data-stat=workouts]')).toHaveText('1');
  await expect(anchor).toContainText('разминка');
  await anchor.click();await expect(page).toHaveURL(/#journal\?workout=qa-ux19-partial$/);
  await expect(page.locator('#workoutCard')).toBeVisible();
  await page.goBack();
  await expect(anchor).toBeFocused();await expect(diary.getByText(warmup,{exact:true})).toBeVisible();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
test('archive-only is labelled, excluded from summaries, and still opens its real archived workout',async({page,repo,errors})=>{
  const card=await open(page,repo,{width:1280,height:800,arch:true});
  const diary=card.getByRole('tabpanel',{name:'В журнале'}), anchor=diary.locator('.ux19-diary-workout');
  await expect(diary.getByText(archived,{exact:true})).toBeVisible();
  await expect(diary.locator('[data-stat=weight]')).toHaveText('—');
  await expect(diary.locator('[data-stat=estimate]')).toHaveText('—');
  await expect(anchor).toContainText('Архив');
  await anchor.click();await expect(page).toHaveURL(/#journal\?workout=qa-ux19-partial$/);
  await expect(page.locator('#workoutCard')).toBeVisible();
  await page.goBack();await expect(anchor).toBeFocused();
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
for(const [lang,width,height,theme,empty,later] of [
  ['de',390,844,'dark','Noch nicht im Tagebuch','Nach dem ersten Training erscheinen hier das Arbeitsgewicht, die Rekorde und der Verlauf dieser Variante.'],
  ['en',768,1024,'light','Not in the diary yet','After the first workout, this variant’s working weight, records, and history will appear here.'],
]){
  test(`working-weight-only is not warm-up-only; a different empty variant has no fake links · ${lang}`,async({page,repo,errors})=>{
    const card=await open(page,repo,{width,height,lang,theme});
    await card.locator(`[data-library-variant="${machine}"]`).click();
    const diary=card.locator('#ux19-panel-diary');
    // A1-D11 (решение владелицы 17.12.2026): последняя тренировка — все рабочие подходы, «1×11 · 80 кг»
    await expect(diary.locator('[data-stat=weight]')).toHaveText('1×11 · 80 kg');
    await expect(diary.locator('[data-stat=estimate]')).toHaveText('—');
    await expect(diary.locator('.ux19-diary-status')).toHaveCount(0);
    await expect(diary.locator('a.ux19-diary-workout')).toHaveAttribute('href','#journal?workout=qa-ux19-working');
    await card.locator(`[data-library-variant="${smith}"]`).click();
    await expect(diary.getByText(empty,{exact:true})).toBeVisible();
    await expect(diary).toContainText(later);
    await expect(diary.locator('[data-stat],[data-ux19-out]')).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}

test('mixed archive and current warm-up rows retain both labels but no qualifying weight',async({page,repo,errors})=>{
  const card=await open(page,repo,{width:390,height:844,lang:'de',theme:'dark',mixed:true});
  const diary=card.locator('#ux19-panel-diary');
  await expect(diary.getByText('Aufwärmsätze zählen nicht als Arbeitssätze. Es gibt noch kein aktuelles Arbeitsgewicht und keinen Rekord.',{exact:true})).toBeVisible();
  await expect(diary.locator('[data-stat=weight]')).toHaveText('—');
  await expect(diary.locator('[data-stat=estimate]')).toHaveText('—');
  await expect(diary.locator('[data-stat=workouts]')).toHaveText('2');
  const rows=diary.locator('a.ux19-diary-workout');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('Aufwärmen');
  await expect(rows.last()).toContainText('Archiv');
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
