import {test,expect,withToken,addBtn} from '../fixtures.js';

test('UX-02 · четыре раздела, профиль и подразделы при смене ширины',async({page,repo,errors})=>{
  await page.goto('/app/#journal');
  for(const width of [320,390,599,600,768,1023,1024,1280,1920]){
    await page.setViewportSize({width,height:width===320?568:844});
    const nav=page.locator('nav.tabs');
    await expect(nav.locator('a[data-grp]')).toHaveCount(width<600?4:5);
    await expect(page.locator((width<600?'header':'.tabs')+' a[data-grp=profile]')).toBeVisible();
    await expect(page.locator((width<1024?'#sectionHead':'.tabs')+' #subw a')).toHaveText(['Журнал','Программы','Упражнения']);
    await expect(page.locator('#sectionTitle')).toHaveText(width<1024?'Тренировки':'Журнал');
    if(width<1024) await expect(page.locator('#sectionGroup')).toBeHidden();
    else await expect(page.locator('#sectionGroup')).toHaveText('Тренировки');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(width<600){
      const r=await nav.boundingBox();
      expect(Math.abs(r.y+r.height-page.viewportSize().height)).toBeLessThan(2);
      for(const a of await nav.locator('a').all()) {
        expect(await a.evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=14 && e.scrollWidth<=e.clientWidth+1 && e.clientHeight>=44)).toBe(true);
      }
    }
  }
});

test('UX-02 · поиск и карточка упражнения переживают перезагрузку и Назад',async({page,repo,errors})=>{
  await page.goto('/app/#library');
  const q=page.locator('#lq');
  await q.fill('жим');
  await page.locator('#llist details').first().evaluate(e=>{e.open=true});
  const btn=page.locator('[data-ltq]:visible').first();
  await btn.click();
  await expect(page.locator('#tqv')).toBeVisible();
  const name=await page.locator('#tqvt').textContent();
  expect(decodeURIComponent(page.url())).toContain('q=жим');
  await expect(page).toHaveURL(/exercise=/);
  await page.reload();
  await expect(page.locator('#tqv')).toBeVisible();
  await expect(page.locator('#tqvt')).toHaveText(name);
  await page.goBack();
  await expect(page.locator('#tqv')).toBeHidden();
  await expect(q).toHaveValue('жим');
  await page.reload();
  await expect(q).toHaveValue('жим');
});

test('UX-02 · из карточки журнала обратно к дате и позиции списка',async({page,repo,errors})=>{
  await page.goto('/app/#journal?startDate=2020-01-01');
  const desktop=page.viewportSize().width>=1024;
  const list=page.locator('#journalSplit .wkscroll');
  const pageTop=()=>page.evaluate(()=>scrollY+document.querySelector('#appView').scrollTop);
  const position=desktop?()=>list.evaluate(el=>el.scrollTop):pageTop;
  await expect(list).toHaveCSS('overflow-y',desktop?'auto':'visible');
  const card=list.locator('[data-card]').last();
  await expect(card).toBeAttached();
  if(desktop){
    // A real wheel targets the list; scrollIntoViewIfNeeded can move every
    // ancestor and therefore cannot establish independent pane scrolling.
    await expect.poll(pageTop).toBe(0);
    await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(0);
    const r=await list.boundingBox();
    await page.mouse.move(r.x+r.width/2,r.y+Math.min(r.height/2,80));
    await page.mouse.wheel(0,await list.evaluate(el=>el.scrollHeight));
  }else await card.scrollIntoViewIfNeeded();
  await expect(card).toBeInViewport({ratio:1});
  const y=await position(), id=await card.getAttribute('data-card');
  expect(y).toBeGreaterThan(0);
  if(desktop){
    await expect.poll(pageTop).toBe(0);
    // Use the already visible row's real hit point, without a second automation
    // auto-scroll changing the position just before the route saves it.
    expect(await card.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })).toBe(true);
    const r=await card.boundingBox();
    await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
  }else{
    expect(await list.evaluate(el=>el.scrollTop)).toBe(0);
    await card.click();
  }
  const detail=page.locator('#workoutCard');
  await expect(detail).toBeVisible();
  await expect(detail).toHaveAttribute('data-workout',id);
  expect(new URLSearchParams(new URL(page.url()).hash.split('?')[1]).get('workout')).toBe(id);
  if(desktop) await page.keyboard.press('Escape');
  else await page.locator('#routeBack').click();
  await expect(detail).toBeHidden();
  await expect(card).toBeFocused();
  await expect(page.locator('#jf')).toHaveValue('2020-01-01');
  await expect.poll(position).toBeCloseTo(y,0);
  if(desktop) await expect.poll(pageTop).toBe(0);
  await page.locator('[data-grp=train]').click();
  await expect.poll(position).toBe(0);
});

test('UX-02 · отмена выхода возвращает ввод, подтверждение закрывает форму',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#journal');
  await addBtn(page).click();
  const field=page.locator('#rows .fw').first();
  await field.fill('42');
  await page.goBack();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave [value=stay]').click();
  await page.setViewportSize({width:844,height:390});
  await expect(field).toHaveValue('42');
  await page.keyboard.press('Escape');
  await page.locator('#leave [value=leave]').click();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(page).toHaveURL(/#journal$/);
});

test('UX-02 · профиль, синхронизация и возврат с клавиатуры',async({page,repo,errors})=>{
  await page.goto('/app/');
  await page.locator('[data-grp=profile]').click();
  await expect(page.locator('#sectionTitle')).toBeFocused();
  await page.locator('#syncSettings').click();
  await expect(page).toHaveURL(/#profile\?sync=1/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#syncSettings')).toBeFocused();
});

test('UX-02 · при ошибке хранилища поля не теряются и операция не дублируется',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await addBtn(page).click();
  const row=page.locator('#rows .row').first();
  await row.locator('select.exs').selectOption('__new');
  await row.locator('.exn').fill('Тест локальной записи');
  await row.locator('.fw').fill('40');
  await row.locator('.fs').fill('3');
  await row.locator('.fr').fill('8');
  await page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='lia_pend'){Storage.prototype.setItem=original;throw new DOMException('quota','QuotaExceededError')}
      return original.call(this,k,v);
    };
  });
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ferr')).toHaveText('Не удалось сохранить на устройстве');
  await expect(row.locator('.fw')).toHaveValue('40');
  await page.locator('#form button[type=submit]').click();
  await expect.poll(()=>repo.data.workouts.filter(w=>w.items.some(x=>x.ex==='Тест локальной записи')).length).toBe(1);
});

test('UX-02 · встроенная форма, Enter, отмена перехода, возврат без потери ввода',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#steps');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const field=page.locator('#s_n');
  await field.fill('5743');
  await field.press('Enter');
  await field.blur();
  await page.locator('[data-grp=train]').click();
  await expect(page.locator('#leave')).toBeVisible();
  await page.locator('#leave [value=stay]').click();
  await expect(field).toHaveValue('5743');
  await page.locator('[data-grp=train]').click();
  await page.locator('#leave [value=leave]').click();
  await expect(page.locator('#tab-journal')).toBeVisible();
});

test('UX-02 · рецепт и фильтр восстанавливаются из адреса',async({page,repo,errors})=>{
  await page.goto('/app/#recipes');
  await page.locator('#rq').fill('овсян');
  const card=page.locator('[data-rid]').first();
  await card.click();
  await expect(page).toHaveURL(/recipe=/);
  const name=await page.locator('#rdt').textContent();
  await page.reload();
  await expect(page.locator('#rdt')).toHaveText(name);
  await page.keyboard.press('Escape');
  await expect(page.locator('#rdv')).toBeHidden();
  await expect(page.locator('#rq')).toHaveValue('овсян');
});
