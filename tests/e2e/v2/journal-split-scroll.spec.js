import {test,expect,withToken} from '../fixtures.js';

const listData=Array.from({length:28},(_,i)=>({
  id:'qa-split-'+i, title:'QA Training '+i, date:'2026-12-'+String(28-i).padStart(2,'0'), gym:'A',
  items:Array.from({length:i>23?38:1},(_,j)=>({ex:'QA exercise '+j,w:40,s:3,r:8})),
}));
const listOf=p=>p.locator('#journalSplit .wkscroll');
const detailOf=p=>p.locator('#workoutCard');
const scrollTop=e=>e.evaluate(el=>el.scrollTop);
const windowTop=p=>p.evaluate(()=>scrollY);
const scrollEnd=e=>e.evaluate(el=>{el.scrollTop=el.scrollHeight});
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
  // WebKit phone contexts cannot dispatch a mouse wheel: create desktop input before opening any page.
  test.use({isMobile:false,hasTouch:false,viewport:{width:1280,height:800}});

  test('UX-02 desktop · две прокрутки, Back и Forward сохраняют геометрию и фокус',async({page,repo,errors})=>{
    await desktop(page);
    await loaded(page,repo,'?startDate=2026-12-01');
    await page.locator('.jfilt').evaluate(el=>{el.open=false});
    const list=listOf(page), detail=detailOf(page), last=list.locator('[data-card="qa-split-27"]');
    await expect(last).toHaveCount(1);
    await expect(list).toHaveCSS('overflow-y','auto');
    await expect(page.locator('#jf')).toBeHidden();
    await expect.poll(()=>list.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeGreaterThan(600);
    await expect(page.locator('#splash')).toBeHidden();
    const outer=await windowTop(page), bounds=await list.boundingBox();
    await page.mouse.move(bounds.x+bounds.width/2,bounds.y+Math.min(bounds.height/2,70));
    await page.mouse.wheel(0,4000);
    await expect.poll(()=>scrollTop(list)).toBeGreaterThan(600);
    expect(await windowTop(page)).toEqual(outer);
    const pos=await scrollTop(list);
    await last.press('Enter');
    await expect(detail.locator('#workoutDetailTitle')).toHaveText('QA Training 27');
    await expect(detail.locator('#workoutDetailTitle')).toBeFocused();
    await expect.poll(()=>scrollTop(list)).toBe(pos);
    await expect(detail).toHaveCSS('overflow-y','auto');
    // Archive 04 places the workout action with the desktop summary at the top.
    await expect(detail.locator('[data-cp="qa-split-27"]')).toBeInViewport({ratio:1});
    const header=detail.locator('.workout-detail-head');
    const headerY=(await header.boundingBox()).y;
    const paneBox=await detail.boundingBox();
    await page.mouse.move(paneBox.x+paneBox.width/2,paneBox.y+100);
    await page.mouse.wheel(0,450);
    await expect.poll(()=>scrollTop(detail)).toBeGreaterThan(200);
    expect(await scrollTop(list)).toBe(pos);
    expect(await windowTop(page)).toEqual(outer);
    expect((await header.boundingBox()).y).toBeCloseTo(headerY,0);
    const detailPos=await scrollTop(detail);
    await expect.poll(()=>page.evaluate(()=>history.state.journalRight)).toBe(detailPos);
    await page.goBack();
    await expect(detail).toBeHidden();
    await expect(last).toBeFocused();
    await expect(page.locator('#jf')).toHaveValue('2026-12-01');
    await expect.poll(()=>scrollTop(list)).toBe(pos);
    await page.goForward();
    await expect(detail.locator('#workoutDetailTitle')).toHaveText('QA Training 27');
    await expect.poll(()=>scrollTop(list)).toBe(pos);
    await expect.poll(()=>scrollTop(detail)).toBe(detailPos);
    const lastExercise=detail.locator('.journal-training-exercise').last();
    await expect(lastExercise.locator('h3')).toHaveText('QA exercise 37');
    await page.mouse.move(paneBox.x+paneBox.width/2,paneBox.y+100);
    await page.mouse.wheel(0,12000);
    await expect(lastExercise).toBeInViewport({ratio:1});
    await expect(lastExercise.locator('td')).toHaveText(/3×8 · 40 кг/);
    expect(await scrollTop(list)).toBe(pos);
    expect(await windowTop(page)).toEqual(outer);
    expect(repo.puts).toHaveLength(0);
  });

  test('UX-02 desktop · прямая ссылка показывает дальнюю запись и не прокручивает страницу',async({page,repo,errors})=>{
    await desktop(page);
    await loaded(page,repo,'?workout=qa-split-25');
    const list=listOf(page), detail=detailOf(page), row=list.locator('[data-card="qa-split-25"]');
    await expect(detail.locator('#workoutDetailTitle')).toHaveText('QA Training 25');
    await expect(row).toBeInViewport({ratio:1});
    expect(await scrollTop(list)).toBeGreaterThan(300);
    expect(await windowTop(page)).toBe(0);
    await page.reload();
    await expect(row).toBeInViewport({ratio:1});
    await expect(detail.locator('#workoutDetailTitle')).toHaveText('QA Training 25');
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    const show=page.locator('#jall');
    await expect(show).toBeInViewport({ratio:1});
    await show.click();
    const last=list.locator('[data-card="qa-split-27"]');
    await expect(last).toBeAttached();
    await scrollEnd(list);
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
