import {test,expect} from '../fixtures.js';

for(const [lang,today,workouts,journal] of [
  ['ru','Сегодня','Тренировки','Журнал'],
  ['en','Today','Workouts','Log'],
  ['de','Heute','Trainings','Journal'],
]) {
  test('UX-02 A · одна шапка, переходы между корневыми разделами · '+lang,async({page,repo,errors})=>{
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#progress');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('.demobar')).toBeVisible();
    const root=page.locator('#sectionHead');
    await expect(page.locator('#appView header')).toHaveCount(1);
    await expect(root.locator('h1')).toHaveCount(1);
    await expect(root.locator('#today-date')).toBeVisible();
    await expect(root.locator('#todayMore')).toBeVisible();
    await expect(page.locator('#pfbtn,#mnb,#thm,#st,#add').filter({visible:true})).toHaveCount(0);
    await expect(page.locator('[data-grp=today]')).toHaveAccessibleName(today);
    await expect(root.locator('#sectionTitle')).toHaveText(today);
    await page.locator('[data-grp=train]').click();
    await expect(page).toHaveURL(/#journal$/);
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,800],[1920,1080]]){
      await page.setViewportSize({width,height});
      const group=page.locator('[data-grp=train]');
      const sub=page.locator('#subw [aria-current=page]');
      await expect(group).toHaveAccessibleName(workouts);
      await expect(sub).toHaveText(journal);
      await expect(root.locator('#sectionTitle')).toHaveText(width>=1024?journal:workouts);
      await expect(root.locator('#sectionTitle')).toHaveCSS('font-size',width>=1024?'32px':'28px');
      await expect(root.locator('#sectionGroup')).toBeVisible({visible:width>=1024});
      await expect(root.locator('#profileShortcut')).toBeVisible({visible:width<600});
      await expect(page.locator('.tabs [data-grp]')).toHaveCount(width<600?4:5);
      await expect(root.locator('#add')).toBeVisible();
      const targets=await root.locator('.sectionRow :is(a,button):visible').evaluateAll(els=>els.map(e=>{
        const {width,height,left,right}=e.getBoundingClientRect();
        return Math.min(width,height)>=44 && left>=0 && right<=innerWidth;
      }));
      expect(targets.every(Boolean)).toBe(true);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX-02 A · смена профиля, тема, язык и синхронизация доступны из профиля',async({page,repo,errors})=>{
  await page.goto('/app/');
  await page.locator('[data-grp=profile]').click();
  await expect(page).toHaveURL(/#profile$/);
  await expect(page.locator('#profileShortcut')).toBeHidden();
  const button=page.locator('#pfbtn');
  await button.click();
  await expect(page.locator('#pfp [data-pfnew]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  await page.locator('#mnb').click();
  for(const id of ['langsel','bk','impl','helpopen']) await expect(page.locator('#'+id)).toBeVisible();
  if(await page.locator('#mnp').isVisible()) await page.keyboard.press('Escape');
  await page.locator('#syncSettings').click();
  await expect(page.locator('#sv')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#syncSettings')).toBeFocused();
  const initial=await page.locator('html').getAttribute('data-theme');
  if(await page.locator('#thm').isVisible()) await page.locator('#thm').click();
  else {await page.locator('#mnb').click();await page.locator('#thm2').click();}
  await expect.poll(()=>page.locator('html').getAttribute('data-theme')).not.toBe(initial);
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 A · тестовый профиль обычной сборки всегда обозначен вне настроек',async({page,repo,errors})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('lia_profile','test');
    localStorage.setItem('t:lia_onb','later');
  });
  await page.goto('/app/#progress');
  await expect(page.locator('#shellAlerts .ptag')).toBeVisible();
  await page.locator('[data-grp=train]').click();
  await expect(page.locator('#shellAlerts .ptag')).toBeVisible();
  await expect(page.locator('#pfbtn')).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});
