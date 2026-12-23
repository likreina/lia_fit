import {test,expect,withToken, revealProgressSubnav} from '../fixtures.js';

const size=async locator=>{
  await expect(locator).toBeVisible();
  const r=await locator.boundingBox();
  expect(Math.min(r.width,r.height),String(locator)).toBeGreaterThanOrEqual(44);
};
test('UX02-01/03 · журнал, фокус, верхний слой, история и размеры',async({page,repo,errors})=>{
  await page.goto('/app/#journal?startDate=2020-01-01');
  const card=page.locator('#wk [data-card]').nth(11);
  const desktop=page.viewportSize().width>=1024;
  await size(card);
  const pos=()=>page.evaluate(()=>scrollY+document.querySelector('#appView').scrollTop);
  await card.scrollIntoViewIfNeeded();
  await expect.poll(pos).toBeGreaterThan(60);
  if(!desktop) await expect(page.locator('#sectionHead')).toHaveClass(/compact/);
  const y=await pos(), list=page.url();
  await card.click();
  const panel=page.locator('#workoutCard');
  await expect(panel).toBeVisible();
  const direct=page.url();
  await size(page.locator('#routeBack'));
  await expect(page.locator('#sectionTitle')).toBeFocused();
  await size(page.locator('#routeMore'));
  await page.locator('#routeMore').click();
  if(desktop){
    const edit=page.locator('#workoutDetailBody [data-ed]');
    await size(edit);
    await size(page.locator('#routeMenu [data-share]'));
    await page.locator('#routeMore').click();
    await edit.click();
    await expect(page.locator('#ov')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#ov')).toBeHidden();
  } else {
    await size(page.locator('#routeHelp'));
    await size(page.locator('#routeTheme'));
    await page.locator('#routeHelp').click();
    await expect(page.locator('#tab-guide')).toBeVisible();
    await page.goBack();
    await expect(panel).toBeVisible();
  }
  // На телефоне «Гид» — отдельный экран, а не окно: после «Назад» фокус на «⋯» не возвращается.
  if(desktop) await expect(panel.locator('[data-ed]')).toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await expect(page).toHaveURL(list);
  await expect.poll(pos).toBeCloseTo(y,0);
  await page.goForward();
  await expect(panel).toBeVisible();
  await page.reload();
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(card).toBeFocused();
  await expect.poll(pos).toBeCloseTo(y,0);
  await card.click();
  await size(page.locator('#routeBack'));
  await page.locator('#routeBack').click();
  await expect(card).toBeFocused();
  await page.goto('/app/');
  await page.goto(direct);
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await expect(page).toHaveURL(list);
});

const steps=async page=>{
  await page.locator('#s_n').fill('2468');
  await page.locator('#sform2 button[type=submit]').click();
};
for(const [lang,notice] of [['ru','исчезнут'],['en','disappear'],['de','Neuladen']]){
  test('UX02-02 · временная запись в демо '+lang,async({page,repo,errors})=>{
    test.setTimeout(90000);
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.goto('/app/?demo#steps');
    await steps(page);
    const msg=page.locator('#msg .msg').last();
    await expect(msg).toContainText(notice);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','demo');
    await expect(page.locator('#s_today .stbar')).toHaveAttribute('aria-valuenow','2468');
    await page.reload();
    await expect(page.locator('#st')).toHaveAttribute('data-sync','demo',{timeout:20000});
    await expect(page.locator('#s_today .stbar')).toHaveCount(0);
    await expect(page.locator('#s_today .stempty')).toContainText({ru:'За сегодня нет записи о шагах',en:'No steps logged today',de:'Heute wurden noch keine Schritte erfasst'}[lang]);
    await page.goto('/app/?demo#body?form=measure');
    await page.locator('#b_w').fill('77');
    await page.locator('#bform button[type=submit]').click();
    await expect(msg).toContainText(notice);
    await page.locator('#msg').evaluate(el=>el.replaceChildren());
    await page.goto('/app/?demo#food?form=food');
    await page.locator('#fd_only').check();
    await page.locator('#fd_kc').fill('123');
    await page.locator('#fdform button[type=submit]').click();
    await expect(msg).toContainText(notice);
    await page.goto('/app/?demo#journal');
    await page.locator('#wk [data-card]').first().click();
    await page.locator('#workoutDetailBody [data-cp]').click();
    await page.locator('#msg').evaluate(el=>el.replaceChildren());
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('#msg')).toContainText(notice);
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX02-02 · отказ записи, повтор, очередь и подтверждённый PUT фикстуры',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#steps');
  const status=page.locator('#st');
  await expect(status).toHaveAttribute('data-sync','synced');
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='lia_pend'){Storage.prototype.setItem=set;throw new DOMException('quota','QuotaExceededError')}
      return set.call(this,k,v);
    };
  });
  await steps(page);
  await expect(page.locator('#s_err')).toContainText('Не удалось');
  await expect(status).toHaveAttribute('data-sync','error');
  await expect(page.locator('#s_n')).toHaveValue('2468');
  await expect(page.locator('#msg')).not.toContainText('Сохранено');
  repo.status=503;
  await steps(page);
  await expect(page.locator('#syncStatus')).toContainText('Сохранено на устройстве');
  await expect(status).toContainText('GitHub недоступен');
  await expect(status).toHaveAttribute('data-sync','pending');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_pend')))).toMatchObject([{n:2468}]);
  repo.status=null;
  await page.evaluate(()=>dispatchEvent(new Event('online')));
  await expect(status).toHaveAttribute('data-sync','synced');
  expect(Object.values(repo.data.profile.steps)).toContain(2468);
  expect(await page.evaluate(()=>localStorage.getItem('lia_pend'))).toBe('[]');
});

async function draft(page,lang,theme){
  await withToken(page);
  await page.addInitScript(([l,t])=>{
    if(localStorage.getItem('lia_live'))return;
    localStorage.setItem('lia_lang',l);
    localStorage.setItem('lia_theme',t);
    const cur={t0:Date.now(),gym:'A',list:[{ex:'Жим',sets:[{w:40,r:8,done:true,k:'n'}]}]};
    localStorage.setItem('lia_live',JSON.stringify({ts:Date.now(),cur,drafts:[]}));
  },[lang,theme]);
  await page.goto('/app/#steps');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
}
test('UX02-04 · отдых, смена языка, пауза и окончание',async({page,repo,errors})=>{
  test.setTimeout(90000);

  await draft(page,'ru','light');
  const mini=page.locator('#lvmini'),timer=page.locator('#lvm_t');
  await expect(timer).toHaveText(/^\d+:\d\d$/);
  await mini.click();
  await page.locator('#lv_rbtn').click();
  await page.locator('#lv_rsel [data-rs="120"]').click();
  await page.locator('#lv_min').click();
  await expect(timer).toHaveText(/^Отдых \d+:\d\d$/);
  for(const [lang,rest,pause] of [['en','Rest','Paused'],['de','Pause','Angehalten']]){
    await Promise.all([page.waitForEvent('load'),page.locator('#langsel').evaluate((el,l)=>{
      el.value=l;el.dispatchEvent(new Event('change'));
    },lang)]);
    await expect(timer).toContainText(rest,{timeout:20000});
    await expect(mini).not.toContainText(/[а-яё]/i);
    await mini.click();
    await page.locator('#lv_rpause').press('Enter');
    await page.locator('#lv_min').click();
    await expect(timer).toContainText(pause);
    await mini.click();
    await page.locator('#lv_rpause').press('Enter');
    await page.locator('#lv_min').click();
    await expect(timer).toContainText(rest,{timeout:20000});
  }
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now()+125000)));
  await expect(timer).toHaveText(/^\d+:\d\d$/);
  await expect(page.locator('#lv_say')).toContainText('Pause vorbei');
});

for(const lang of ['ru','en','de']) for(const theme of ['dark','light']){
  test('UX02-03 · поворот, поле, последняя строка и подходы '+lang+' '+theme,async({page,repo,errors})=>{
    test.setTimeout(90000);
    await draft(page,lang,theme);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const field=page.locator('#s_n'), mini=page.locator('#lvmini');
    await field.fill('3456');
    const clear=async el=>{
      await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      await expect.poll(()=>el.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return r.bottom<=innerHeight+1 && r.top>=0 && [r.top+2,r.bottom-2].every(y=>
          e.contains(document.elementFromPoint(r.left+r.width/2,y)));
      })).toBe(true);
    };
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,800],[1920,1080]]){
      await page.setViewportSize({width,height});
      // Профиль теперь вкладка нижнего меню: при открытой клавиатуре оно скрыто целиком.
      await page.evaluate(()=>document.activeElement?.blur());
      await expect(page.locator('.tabs [data-grp=profile]')).toBeVisible();
      await revealProgressSubnav(page);
      await expect(page.locator((width<1024?'#sectionHead':'.tabs')+' #subw a').first()).toBeVisible();
      const targets=await page.locator('[data-grp]:visible,#subw a:visible').evaluateAll(nodes=>nodes.map(el=>{
        const {width,height}=el.getBoundingClientRect();
        return {name:el.textContent.trim(),width,height};
      }));
      expect(targets.length).toBeGreaterThan(5);
      expect(targets.filter(r=>Math.min(r.width,r.height)<44)).toEqual([]);
      await field.focus();
      await clear(field);
      await page.setViewportSize({width:height,height:width});
      await expect(field).toHaveValue('3456');
      await clear(field);
      await page.setViewportSize({width,height});
      await field.blur();
      await size(mini);
      await clear(page.locator('#s_list').locator('li:last-child, p').last());
      await mini.click();
      const set=await page.locator('#lv_list .lvx').first().evaluate(el=>[
        el.querySelector('.lvok').getAttribute('aria-pressed'),
        el.querySelector('[data-f=w]').value,el.querySelector('[data-f=r]').value,
      ]);
      expect(set).toEqual(['true','40','8']);
      await page.locator('#lv_min').click();
      await expect(mini).toBeVisible();
      await expect(field).toHaveValue('3456');
    }
  });
}
