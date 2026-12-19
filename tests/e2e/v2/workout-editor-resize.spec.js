import {test,expect,withToken} from '../fixtures.js';

test('Journal restores the visible edit opener after resizing an open workout editor',async({page,repo,errors})=>{
  const id='qa-edit-resize';
  repo.data.workouts=[{id,date:'2026-12-03',gym:'BF',items:[{ex:'Присед в Смите',s:3,r:8,w:15}]}];
  await withToken(page);
  await page.addInitScript(()=>localStorage.setItem('lia_disc','1'));
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
  await page.locator('#wk [data-card="'+id+'"]').press('Enter');
  await page.locator('#workoutDetailBody [data-ed="'+id+'"]').press('Enter');
  await expect(page.locator('#ov.on')).toHaveAttribute('data-mode','edit');

  await page.setViewportSize({width:390,height:844});
  await page.keyboard.press('Escape');
  await expect(page.locator('#ov.on')).toHaveCount(0);
  const visibleEdit=page.locator('#workoutCard [data-ed="'+id+'"]:visible');
  await expect(visibleEdit).toBeFocused();
  await expect(page.locator('#workoutCard')).toHaveAttribute('data-workout',id);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
