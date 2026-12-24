import {test,expect,withToken} from '../fixtures.js';

const listData=Array.from({length:28},(_,i)=>({
  id:'qa-split-'+i, title:'QA Training '+i, date:'2026-12-'+String(28-i).padStart(2,'0'), gym:'A',
  items:Array.from({length:i>23?38:1},(_,j)=>({ex:'QA exercise '+j,w:40,s:3,r:8})),
}));
const listOf=p=>p.locator('#journalSplit .wkscroll');
const detailOf=p=>p.locator('#workoutCard');
const scrollTop=e=>e.evaluate(el=>el.scrollTop);
const windowTop=p=>p.evaluate(()=>scrollY);
const desktop=async page=>{
  expect(page.viewportSize()).toEqual({width:1280,height:800});
  expect(await page.evaluate(()=>matchMedia('(min-width:1024px)').matches&&navigator.maxTouchPoints===0)).toBe(true);
};
const loaded=async(page,repo,hash='')=>{
  repo.data.workouts=structuredClone(listData);
  await withToken(page);
  await page.goto('/app/#journal'+hash);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
};

test.describe('Desktop journal input',()=>{
  test.use({isMobile:false,hasTouch:false,viewport:{width:1280,height:800}});
  test('Desktop workout and journal each use the page scroll, preserving the return position',async({page,repo})=>{
    await desktop(page);
    await loaded(page,repo,'?startDate=2026-12-01');
    const list=listOf(page), detail=detailOf(page), last=list.locator('[data-card="qa-split-27"]');
    await page.locator('.jfilt').evaluate(el=>{el.open=false});
    await expect(list).toHaveCSS('overflow-y','visible');
    await last.scrollIntoViewIfNeeded();
    // Шапка раздела сжимается уже после прокрутки и укорачивает страницу на 12 px: меряем после этого.
    await expect(page.locator('#sectionHead')).toHaveClass(/compact/);
    const start=await windowTop(page);
    expect(start).toBeGreaterThan(600);
    expect(await scrollTop(list)).toBe(0);
    await last.press('Enter');
    await expect(page.locator('#sectionTitle')).toHaveText('QA Training 27');
    await expect(page.locator('#sectionTitle')).toBeFocused();
    await expect(list).toBeHidden();
    await expect(detail).toHaveCSS('overflow-y','visible');
    await expect.poll(()=>windowTop(page)).toBe(0);
    await expect(detail.locator('[data-cp="qa-split-27"]')).toBeInViewport({ratio:1});
    const lastExercise=detail.locator('.journal-training-exercise').last();
    await lastExercise.scrollIntoViewIfNeeded();
    await expect(lastExercise.locator('td')).toHaveText(/3×8 · 40 кг/);
    await expect(page.locator('#sectionHead')).toHaveClass(/compact/);
    const workoutPos=await windowTop(page);
    expect(workoutPos).toBeGreaterThan(600);
    await page.goBack();
    await expect(detail).toBeHidden();
    await expect(last).toBeFocused();
    await expect(page.locator('#jf')).toHaveValue('2026-12-01');
    await expect.poll(()=>windowTop(page)).toBe(start);
    await page.goForward();
    await expect(page.locator('#sectionTitle')).toHaveText('QA Training 27');
    await expect.poll(()=>windowTop(page)).toBe(workoutPos);
    expect(repo.puts).toHaveLength(0);
  });

  test('Desktop deep link opens the right workout and returns to the list after reload',async({page,repo})=>{
    await desktop(page);
    await loaded(page,repo,'?workout=qa-split-25');
    const list=listOf(page),detail=detailOf(page);
    await expect(page.locator('#sectionTitle')).toHaveText('QA Training 25');
    await expect(list).toBeHidden();
    await page.reload();
    await expect(page.locator('#sectionTitle')).toHaveText('QA Training 25');
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    const show=page.locator('#jall');
    await expect(show).toBeVisible();
    await show.click();
    const last=list.locator('[data-card="qa-split-27"]');
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ratio:1});
    expect(repo.puts).toHaveLength(0);
  });
});

test('UX-02 mobile · список остаётся в прокрутке страницы, в карточке нет второй прокрутки',async({page,repo,errors})=>{
  // Keep the native phone viewport for Galaxy/iPhone/Pixel; narrow other profiles.
  const launchViewport=page.viewportSize();
  if(!launchViewport||launchViewport.width>=600) await page.setViewportSize({width:390,height:844});
  await loaded(page,repo,'?startDate=2026-12-01');
  expect(await page.evaluate(()=>matchMedia('(max-width:599px)').matches)).toBe(true);
  const list=listOf(page), detail=detailOf(page), last=list.locator('[data-card="qa-split-27"]');
  await expect(list).toHaveCSS('overflow-y','visible');
  await expect(page.locator('#splash')).toBeHidden();
  await last.scrollIntoViewIfNeeded();
  expect(await scrollTop(list)).toBe(0);
  expect(await scrollTop(page.locator('#appView'))).toBeGreaterThan(600);
  const pos=await scrollTop(page.locator('#appView'));
  await last.click();
  await expect(list).toBeHidden();
  await expect(detail).toHaveCSS('overflow-y','visible');
  await expect(page.locator('#sectionTitle')).toHaveText('QA Training 27');
  await page.locator('#routeBack').click();
  await expect(detail).toBeHidden();
  await expect(last).toBeFocused();
  await expect.poll(()=>scrollTop(page.locator('#appView'))).toBe(pos);
  expect(repo.puts).toHaveLength(0);
});
