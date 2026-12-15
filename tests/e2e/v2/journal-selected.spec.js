import {test,expect,withToken} from '../fixtures.js';

// The split-detail contract requires a desktop input context even when the matrix starts from a phone device.
test.use({isMobile:false,hasTouch:false,viewport:{width:1280,height:800}});

const record={id:'qa-archive-selected',title:'QA Тренировка по архиву',date:'2026-12-14',gym:'A',items:[{ex:'Присед со штангой',w:37,s:3,r:8}]};
async function selected(page,repo,theme='light',hash='') {
  expect(page.viewportSize()).toEqual({width:1280,height:800});
  expect(await page.evaluate(()=>matchMedia('(min-width:1024px)').matches&&navigator.maxTouchPoints===0)).toBe(true);
  repo.data.workouts=[structuredClone(record),{...structuredClone(record),id:'qa-archive-second',title:'QA Другая тренировка',date:'2026-12-13'}];
  await page.addInitScript(t=>{
    localStorage.setItem('lia_theme',t);
    localStorage.setItem('lia_disc','1');
  },theme);
  await withToken(page);
  await page.goto('/app/#journal?workout='+record.id+hash);
  await expect(page.locator('#workoutCard')).toBeVisible();
}
const geometry=page=>page.evaluate(()=>{
  const l=document.querySelector('#sectionHead .sectionRow'), r=document.querySelector('.workout-detail-head');
  return [l.getBoundingClientRect().top,r.getBoundingClientRect().top,document.querySelector('#journalSplit .wkscroll').offsetWidth];
});

for(const theme of ['light','dark']){
  test('UX-02 · архивная шапка и выбранная строка '+theme,async({page,repo,errors})=>{
    await selected(page,repo,theme);
    const title=page.locator('#workoutDetailTitle'), button=page.locator('#workoutDetailActions #routeMore');
    for(const [width,height] of [[1280,800],[1920,1080]]){
      await page.setViewportSize({width,height});
      await expect.poll(async()=>{const [a,b]=await geometry(page);return Math.abs(a-b)}).toBeLessThanOrEqual(1);
      await expect(title).toHaveCSS('font-size','28px');
      await expect(title).toHaveCSS('line-height','36px');
      await expect(title).toHaveCSS('font-weight','700');
      const row=page.locator('#wk [data-card="'+record.id+'"]');
      await expect(row).toHaveAttribute('aria-expanded','true');
      const selection=await row.evaluate(el=>{
        const c=getComputedStyle(el,'::after'), accent=getComputedStyle(el,'::before');
        return {width:c.borderInlineStartWidth,color:c.borderInlineStartColor,opacity:accent.opacity};
      });
      expect(selection).toEqual({width:'3px',color:'rgb(214, 45, 32)',opacity:theme==='light'?'0.07':'0.12'});
      const r=await button.boundingBox();
      expect(Math.min(r.height,r.width)).toBeGreaterThanOrEqual(44);
    }
    const filter=page.locator('.jfilt > summary');
    await filter.click();
    await expect(page.locator('#jf')).toBeVisible();
    const bottom=await page.locator('.jfilt').evaluate(e=>e.getBoundingClientRect().bottom);
    await expect.poll(async()=>{const [,y]=await geometry(page);return y}).toBeGreaterThanOrEqual(bottom-1);
    await filter.click();
    await expect.poll(async()=>{const [a,b]=await geometry(page);return Math.abs(a-b)}).toBeLessThanOrEqual(1);
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX-02 · действия карточки в desktop ⋯ без дублей, Esc и возврат фокуса',async({page,repo,errors})=>{
  await selected(page,repo);
  const btn=page.locator('#workoutDetailActions #routeMore'), menu=page.locator('#routeMenu');
  const detail=page.locator('#workoutDetailBody');
  await btn.click();
  await expect(menu.getByRole('menuitem')).toHaveText(['Изменить','Поделиться','Сохранить как шаблон','Удалить','Закрыть']);
  await expect(detail.locator('[data-ed],[data-share],[data-del],[data-tpl]')).toHaveCount(0);
  await expect(detail.locator('[data-cp]')).toBeVisible();
  await expect(menu.locator('[data-ed]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(btn).toBeFocused();
  await btn.click();
  await menu.locator('[data-ed]').click();
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#rows .fw').first()).toHaveValue('37');
  await page.locator('#cancel').click();
  await expect(page.locator('#ov')).toBeHidden();
  await expect(btn).toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(detail.locator('[data-ed]')).toBeVisible();
  await expect(detail.locator('.xmore summary')).toBeVisible();
  await expect(page.locator('#routeMore')).toBeVisible();
  await page.locator('#routeMore').click();
  await expect(menu.getByRole('menuitem')).toHaveText(['Как пользоваться','Тема оформления']);
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · удаление из ⋯ и отмена сохраняют исходную синтетику',async({page,repo,errors})=>{
  await selected(page,repo);
  const row=page.locator('#wk [data-card="'+record.id+'"]');
  const trigger=page.locator('#workoutDetailActions #routeMore'), remove=page.locator('#routeMenu [data-del]');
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
  await expect(page.locator('#workoutDetailTitle')).toHaveText(record.title);
  await expect.poll(()=>repo.puts.length).toBe(2);
  expect(repo.data.workouts.find(w=>w.id===record.id)).toMatchObject(record);
  expect(repo.data.workouts).toHaveLength(2);
});
