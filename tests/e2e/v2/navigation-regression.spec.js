import {test,expect,withToken} from '../fixtures.js';

test('UX-02: Назад скрывает клавиатуру, затем спрашивает о черновике',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/app/?demo#body');
  await page.locator('#add').click();
  const form=page.locator('#bv'), field=form.locator('#b_w');
  await field.fill('42');
  // Сигнал visualViewport эмулируем отдельно; системную клавиатуру этот тест не проверяет.
  await field.evaluate(el=>{
    el.focus();
    Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>innerHeight-250});
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('html')).toHaveClass(/kbopen/);
  const formURL=page.url();
  await page.goBack();
  await expect(form).toBeVisible();
  await expect(page.locator('#leave')).toBeHidden();
  await expect(field).not.toBeFocused();
  await expect(field).toHaveValue('42');
  await expect(page).toHaveURL(formURL);
  await page.evaluate(()=>{
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await page.goBack();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave [value=stay]').click();
  await expect(field).toHaveValue('42');
  await page.goBack();
  await page.locator('#leave [value=leave]').click();
  await expect(form).toBeHidden();
  await expect(page).toHaveURL(/#body$/);
});

test('UX-02: подтверждённый Back из встроенной формы сохраняет Вперёд',async({page})=>{
  await page.goto('/app/?demo#journal');
  await page.locator('[data-grp=food]').click();
  await expect(page).toHaveURL(/#food$/);
  await page.locator('[data-grp=progress]').click();
  const steps=page.locator('#subw a[href="#steps"]');
  await steps.click();
  await page.locator('#s_n').fill('3456');
  const changed=page.url();
  await page.goBack();
  await page.locator('#leave [value=stay]').click();
  await expect(page.locator('#s_n')).toHaveValue('3456');
  await page.goBack();
  await page.locator('#leave [value=leave]').click();
  await expect(page).toHaveURL(/#sports$/);
  await page.goForward();
  await expect(page).toHaveURL(changed);
  await expect(page.locator('#s_n')).not.toHaveValue('3456');
});

test('UX-02: отсутствующая карточка журнала не скрывает режим списка',async({page})=>{
  await page.goto('/app/?demo#journal?startDate=2020-01-01&workout=missing-qa');
  await expect(page).toHaveURL(/#journal\?startDate=2020-01-01&workout=missing-qa$/);
  await expect(page.locator('#workoutCard')).toBeHidden();
  await expect(page.locator('#sectionHead')).not.toHaveClass(/nested/);
  await expect(page.locator('#jf')).toHaveValue('2020-01-01');
  await expect(page.locator('#wk [data-card]').first()).toBeVisible();
});

test('UX-02: прямая ссылка на тренировку ждёт данные журнала',async({page,repo,errors})=>{
  await withToken(page);
  let finish;
  const ready=new Promise(resolve=>{finish=resolve});
  await page.route('https://api.github.com/**',async route=>{
    await ready;
    await route.fallback();
  });
  const id=repo.data.workouts[0].id;
  try {
    await page.goto('/app/#journal?startDate=2020-01-01&workout='+encodeURIComponent(id));
    await expect(page.locator('#sectionHead')).toBeVisible();
    await expect(page.locator('#sectionHead')).not.toHaveClass(/nested/);
    await expect(page.locator('#workoutCard')).toBeHidden();
    expect(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toBe(id);
  } finally { finish(); }
  await expect(page.locator('#workoutCard')).toBeVisible();
  if(page.viewportSize().width<1024) await expect(page.locator('#sectionHead')).toHaveClass(/nested/);
  else {
    await expect(page.locator('#sectionHead')).not.toHaveClass(/nested/);
    await expect(page.locator('#workoutDetailTitle')).toBeVisible();
  }
});

test('UX-02: Назад сначала закрывает открытое меню карточки',async({page})=>{
  await page.goto('/app/?demo#journal');
  await page.locator('#wk [data-card]').first().click();
  const where=page.url();
  const menu=page.locator('#routeMenu');
  await page.locator('#routeMore').click();
  await expect(menu).toBeVisible();
  await page.goBack();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(where);
  await expect(page.locator('#routeMore')).toBeFocused();
  await page.goBack();
  await expect(page.locator('#workoutCard')).toBeHidden();
});

for(const lang of ['ru','en','de']) for(const theme of ['light','dark']){
  test('UX-02: пять размеров и шапки трёх уровней '+lang+' '+theme,async({page},info)=>{
    test.skip(info.project.name!=='desktop','Один и тот же Chromium с точными CSS-размерами');
    test.setTimeout(90000);
    await page.addInitScript(([l,t])=>{
      localStorage.setItem('lia_lang',l);
      localStorage.setItem('lia_theme',t);
    },[lang,theme]);
    await page.goto('/app/?demo#journal');
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const noOverflow=async width=>expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,800],[1920,1080]]){
      await page.setViewportSize({width,height});
      const nav=page.locator('nav.tabs'), profile=page.locator('[data-grp=profile]');
      await expect(nav.locator('[data-grp]')).toHaveCount(width<600?4:5);
      await expect(profile).toBeVisible();
      await expect(page.locator(`${width<1024?'#sectionHead':'.tabs'} #subw a`)).toHaveCount(3);
      await noOverflow(width);
      const clips=await nav.locator('[data-grp]:visible').evaluateAll(nodes=>nodes.filter(el=>{
        const r=el.getBoundingClientRect();
        return Math.min(r.width,r.height)<44 || el.scrollWidth>el.clientWidth+1;
      }).map(el=>el.textContent.trim()));
      expect(clips).toEqual([]);
      if(process.env.DOT_UX02_EVIDENCE)await page.screenshot({path:info.outputPath(`navigation-${width}-${lang}-${theme}.png`)});
      const opener=page.locator('#wk [data-card]').first();
      const listTitle=await page.locator('#sectionTitle').innerText();
      await opener.click();
      await expect(page.locator('#routeMore')).toBeVisible();
      if(width<1024){
        await expect(page.locator('#sectionHead')).toHaveClass(/nested/);
        await expect(page.locator('#routeBack')).toBeVisible();
        await expect(page.locator('#subnav')).toBeHidden();
        await expect(page.locator('#sectionTitle')).not.toHaveText(listTitle);
      } else {
        await expect(page.locator('#sectionHead')).not.toHaveClass(/nested/);
        await expect(page.locator('#sectionTitle')).toHaveText(listTitle);
        await expect(page.locator('#workoutDetailDate')).toBeVisible();
        await expect(page.locator('#workoutDetailTitle')).toBeFocused();
        await expect(page.locator('#workoutDetailActions #routeMore')).toBeVisible();
        await expect(page.locator('#routeBack')).toBeHidden();
        await expect(opener).toHaveAttribute('aria-expanded','true');
      }
      if(width<600)await expect(profile).toBeHidden();
      await noOverflow(width);
      if(width<1024)await page.locator('#routeBack').click();
      else {
        await page.locator('#routeMore').click();
        await page.locator('#routeCloseWorkout').click();
      }
      await expect(page.locator('#workoutCard')).toBeHidden();

      await page.goto('/app/?demo#body?form=measure');
      const modal=page.locator('#bv'), close=modal.locator('[data-close]');
      await expect(modal).toBeVisible();
      await expect(modal.locator('h2')).toBeVisible();
      await expect(modal.locator('button[type=submit]')).toBeVisible();
      if(width<600){
        await expect(nav).toBeHidden();
        const header=await modal.locator('h2').boundingBox(), button=await close.boundingBox();
        expect(Math.min(button.width,button.height)).toBeGreaterThanOrEqual(44);
        expect(button.x).toBeLessThanOrEqual(header.x+2);
      }
      await noOverflow(width);
      await close.click();
      await expect(modal).toBeHidden();
      await page.goto('/app/?demo#journal');
    }
  });
}

test('UX-02: сворачивание не добавляет пустые шаги истории и не меняет подходы',async({page,repo,errors})=>{
  await withToken(page);
  await page.addInitScript(()=>{
    localStorage.setItem('lia_onb','later');
    const cur={t0:Date.now(),gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur,drafts:[]}));
  });
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
  await page.locator('[data-grp=food]').click();
  await expect(page).toHaveURL(/#food$/);
  const mini=page.locator('#lvmini'), live=page.locator('#lv');
  for(let i=0;i<2;i++){
    await mini.click();
    await expect(live.locator('.lvok').first()).toHaveAttribute('aria-pressed','true');
    await expect(live.locator('[data-f="w"]').first()).toHaveValue('40');
    if(!i){
      await live.locator('#lv_rbtn').click();
      await live.locator('#lv_rsel [data-rs="120"]').click();
    }
    await live.locator('#lv_min').click();
    await expect(page.locator('#leave')).toBeHidden();
    await expect(live).toBeHidden();
    await expect(mini).toBeVisible();
    await expect(mini).toBeFocused();
    await expect(mini.locator('#lvm_t')).toHaveText(/^Отдых \d+:\d\d$/);
  }
  await page.goBack();
  await expect(page).toHaveURL(/#journal$/);
  await expect(mini).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-grp=progress]').click();
  await page.locator('#subw a[href="#body"]').click();
  await expect(page.locator('#badd')).toBeVisible();
  await page.locator('#badd').click();
  await expect(page.locator('#bv')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-02: desktop Journal reserves the detail pane and actions reach 44 px',async({page})=>{
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/app/?demo#journal');
  await expect(page.locator('#workoutPlaceholder')).toBeVisible();
  const row=page.locator('#wk [data-card]').first();
  await expect(row).toBeVisible();
  const bounds=await row.boundingBox();
  expect(Math.min(bounds.width,bounds.height)).toBeGreaterThanOrEqual(44);
  await row.click();
  const panel=page.locator('#workoutDetailBody');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.acts > button')).toHaveCount(1);
  const trigger=page.locator('#workoutDetailActions #routeMore');
  await trigger.click();
  const controls=page.locator('#routeMenu [role=menuitem]:visible');
  await expect(controls).toHaveCount(5);
  for(const control of await controls.all()){
    const r=await control.boundingBox();
    expect(Math.min(r.width,r.height)).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(page.locator('#workoutDetailTitle')).toBeVisible();
  await expect(page.locator('#workoutPlaceholder')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#workoutPlaceholder')).toBeVisible();
});
