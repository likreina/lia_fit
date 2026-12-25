import {test,expect,withToken} from '../fixtures.js';

// The split-detail contract requires a desktop input context even when the matrix starts from a phone device.
test.use({isMobile:false,hasTouch:false,viewport:{width:1280,height:800}});

const record={id:'qa-archive-selected',title:'QA Тренировка по архиву',date:'2026-12-14',gym:'A',items:[{ex:'Присед со штангой',w:37,s:3,r:8}]};
async function selected(page,repo,theme='light',workout=record) {
  expect(page.viewportSize()).toEqual({width:1280,height:800});
  expect(await page.evaluate(()=>matchMedia('(min-width:1024px)').matches&&navigator.maxTouchPoints===0)).toBe(true);
  repo.data.workouts=[structuredClone(workout),{...structuredClone(record),id:'qa-archive-second',title:'QA Другая тренировка',date:'2026-12-13'}];
  await page.addInitScript(t=>{
    localStorage.setItem('lia_theme',t);
    localStorage.setItem('lia_disc','1');
  },theme);
  await withToken(page);
  await page.goto('/app/#journal?workout='+workout.id);
  await expect(page.locator('#workoutCard')).toBeVisible();
}
for(const theme of ['light','dark']){
  test('UX-02 · ровная шапка карточки и отдельный список '+theme,async({page,repo})=>{
    await selected(page,repo,theme);
    for(const [width,height] of [[1280,800],[1920,1080]]){
      await page.setViewportSize({width,height});
      const title=page.locator('#sectionTitle'), row=page.locator('#sectionHead .sectionRow'), card=page.locator('#workoutCard');
      await expect(title).toHaveText(record.title);
      await expect(title).toHaveCSS('font-weight','700');
      await expect(page.locator('#wk')).toBeHidden();
      await expect(page.locator('#jf')).toBeHidden();
      expect(Math.abs((await row.boundingBox()).x-(await card.boundingBox()).x)).toBeLessThanOrEqual(1);
      const r=await page.locator('#routeBack').boundingBox();
      expect(Math.min(r.height,r.width)).toBeGreaterThanOrEqual(44);
    }
    await page.locator('#routeBack').click();
    await expect(page.locator('#wk [data-card="'+record.id+'"]')).toBeFocused();
    await page.locator('.jfilt > summary').click();
    await expect(page.locator('#journalPeriodSheet')).toBeVisible();
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX-02 · действия карточки в desktop ⋯ без дублей, Esc и возврат фокуса',async({page,repo,errors})=>{
  await selected(page,repo);
  const btn=page.locator('#routeMore'), menu=page.locator('#routeMenu');
  const detail=page.locator('#workoutDetailBody');
  await btn.click();
  await expect(menu.locator('[data-share],[data-tpl],[data-del]')).toHaveText(['Поделиться','Сохранить как шаблон','Удалить']);
  await expect(detail.locator('[data-share],[data-del],[data-tpl]')).toHaveCount(0);
  await expect(detail.locator('[data-ed]')).toBeVisible();
  await expect(detail.locator('[data-cp]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(btn).toBeFocused();
  await detail.locator('[data-ed]').click();
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#rows .fw').first()).toHaveValue('37');
  await page.locator('#cancel').click();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(detail.locator('[data-ed]')).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(detail.locator('[data-ed]')).toBeVisible();
  await expect(detail.locator('.xmore')).toHaveCount(0);
  await expect(page.locator('#routeMore')).toBeVisible();
  await page.locator('#routeMore').click();
  await expect(menu.getByRole('menuitem')).toHaveText(['Гид','Тема оформления','Поделиться','Сохранить как шаблон','Удалить']);
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · закрытие редактора восстанавливает фокус после пересборки карточки',async({page,repo,errors})=>{
  await selected(page,repo);
  const editor=page.locator('#ov');
  const edit=page.locator('#workoutDetailBody [data-ed]');
  const original=await edit.elementHandle();
  await edit.click();
  await expect(editor).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  // Разметка карточки одна на всех ширинах: кнопка остаётся той же, фокусу есть куда вернуться.
  expect(await original.evaluate(node=>node.isConnected)).toBe(true);
  await expect(editor).toBeVisible();
  await page.locator('#cancel').click();
  await expect(editor).toBeHidden();
  await expect(edit).toBeFocused();
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · удаление из ⋯ и отмена сохраняют исходную синтетику',async({page,repo,errors})=>{
  await selected(page,repo);
  const row=page.locator('#wk [data-card="'+record.id+'"]');
  const trigger=page.locator('#routeMore'), remove=page.locator('#routeMenu [data-del]');
  await trigger.click();
  page.once('dialog',d=>d.dismiss());
  await remove.click();
  await expect(row).toHaveCount(1);
  await expect(trigger).toBeFocused();
  expect(repo.puts).toHaveLength(0);
  await trigger.click();
  page.once('dialog',d=>d.accept());
  await remove.click();
  await expect(row).toHaveCount(0);
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts.some(w=>w.id===record.id)).toBe(false);
  await page.locator('#msg').getByRole('button',{name:'Вернуть'}).click();
  await expect(row).toHaveCount(1);
  await expect(page.locator('#sectionTitle')).toHaveText(record.title);
  await expect.poll(()=>repo.puts.length).toBe(2);
  expect(repo.data.workouts.find(w=>w.id===record.id)).toMatchObject(record);
  expect(repo.data.workouts).toHaveLength(2);
});

test('Журнал закрывает вторую выбранную карточку и возвращает фокус к её строке', async({page,repo,errors})=>{
  await selected(page,repo,'dark');
  await page.goto('/app/#journal?startDate=2026-12-12');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const first=page.locator('#wk [data-card="'+record.id+'"]');
  const second=page.locator('#wk [data-card="qa-archive-second"]');
  await first.click();
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout',record.id);
  await page.locator('#routeBack').click();
  await expect(first).toBeFocused();
  await second.click();
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout','qa-archive-second');
  await page.locator('#routeBack').press('Enter');
  await expect(page.locator('#routeMenu')).toBeHidden();
  await expect(page.locator('#workoutCard')).toBeHidden();
  await expect(second).toBeFocused();
  await expect(page.locator('#jf')).toHaveValue('2026-12-12');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('На широком экране заголовок над журналом, диапазон подходов не переносится и команды выровнены', async({page,repo,errors})=>{
  await selected(page,repo,'dark',{...record,items:[{...record.items[0],s:4},{...record.items[0],ex:'QA Two-digit range',s:12}]});
  await page.setViewportSize({width:1920,height:1080});
  const geometry=await page.evaluate(()=>{
    const x=sel=>document.querySelector(sel).getBoundingClientRect().left;
    const lineCounts=[...document.querySelectorAll('.journal-training-sets th')].map(header=>{
      const range=document.createRange();
      range.selectNodeContents(header);
      return [header.textContent,range.getClientRects().length];
    });
    return {headerGap:Math.abs(x('#sectionHead .sectionRow')-x('#workoutCard')),lineCounts};
  });
  expect.soft(geometry.headerGap).toBeLessThanOrEqual(1);
  expect.soft(geometry.lineCounts).toEqual([['1–4',1],['1–12',1]]);
  await page.locator('#routeMore').click();
  const actions=await page.locator('#routeMenu [data-share],#routeMenu [data-tpl],#routeMenu [data-del]').evaluateAll(nodes=>nodes.map(b=>{
    const range=document.createRange();
    range.selectNodeContents(b);
    return [...range.getClientRects()].map(r=>r.x);
  }));
  expect(actions.map(a=>a.length)).toEqual([1,1,1]);
  expect(actions.map(a=>a[0])).toEqual([actions[0][0],actions[0][0],actions[0][0]]);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('Закрытие карточки сохраняет фильтр, заданный в настольном списке', async({page,repo,errors})=>{
  await selected(page,repo,'dark');
  await page.goto('/app/#journal?startDate=2026-12-12');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const row=page.locator('#wk [data-card="'+record.id+'"]');
  await page.locator('.jfilt > summary').click();
  await page.locator('#jf').fill('2026-12-13');
  await expect(page).toHaveURL(/startDate=2026-12-13/);
  await page.keyboard.press('Escape');
  await row.click();
  await expect(page.locator('#jf')).toBeHidden();
  await page.locator('#routeBack').click();
  await expect(page.locator('#workoutCard')).toBeHidden();
  await expect(row).toBeFocused();
  await expect(page.locator('#jf')).toHaveValue('2026-12-13');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('без выбранной тренировки журнал только со списком на всю доступную ширину',async({page,repo})=>{
  await selected(page,repo);
  await page.goto('/app/#journal');
  await page.setViewportSize({width:1920,height:1080});
  const list=page.locator('#journalSplit > .wkscroll');
  const first=page.locator('#wk [data-card="'+record.id+'"]');
  await expect(first).toBeVisible();
  await expect(page.locator('#workoutPlaceholder')).toHaveCount(0);
  await expect(page.locator('#workoutCard')).toBeHidden();
  expect((await list.boundingBox()).width).toBeGreaterThan(750);
  await first.click();
  await expect(page.locator('#workoutCard')).toBeVisible();
  await expect(list).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});
