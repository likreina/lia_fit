import {test,expect,withToken} from './fixtures.js';

test('U09 · missing and recorded zero survive saving, reload and deletion',async({page,repo})=>{
  await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
  repo.data.profile.steps={'2026-12-16':8000};
  await withToken(page);
  await page.goto('/app/#steps');
  const avg=page.locator('#s_kpi dd').first(), today=page.locator('#s_today .stbig');
  await expect(avg).toHaveText(/8\s*000/);
  const empty=page.locator('#s_today .stempty');
  await expect(empty).toContainText('За сегодня нет записи о шагах');
  await expect(empty).toContainText(/Цель: 8\s*000 шагов/);
  await expect(today).toHaveCount(0);
  await expect(page.locator('#s_today .stbar')).toHaveCount(0);
  await page.locator('#s_n').fill('0');
  await page.locator('#sform2 button[type=submit]').click();
  await expect(avg).toHaveText(/4\s*000/);
  await expect.poll(()=>repo.data.profile.steps['2026-12-17']).toBe(0);
  await page.reload();
  await expect(today).toHaveText(/^0\s*\//);
  await expect(empty).toHaveCount(0);
  await expect(page.locator('#s_today .stbar')).toHaveAttribute('aria-valuenow','0');
  await expect(avg).toHaveText(/4\s*000/);
  await page.locator('[data-sdel="2026-12-17"]').click();
  await expect(today).toHaveCount(0);
  await expect(empty).toContainText('За сегодня нет записи о шагах');
  await expect(avg).toHaveText(/8\s*000/);
  await expect.poll(()=>repo.data.profile.steps['2026-12-17']).toBeUndefined();
});

test('390 · open exercise on first touch while search has focus',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/app/?demo#library');
  const q=page.locator('#lq');
  await q.fill('жим');
  const first=page.locator('[data-library-open]').first();
  await expect(first).toContainText(/жим/i);
  await expect(q).toBeFocused();
  if(await page.evaluate(()=>navigator.maxTouchPoints>0))await first.tap();
  else await first.click();
  await expect(page.locator('#tqv')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tqv')).toBeHidden();
  await expect(q).toHaveValue('жим');
});

test('U02 · keyboard access to every sport filter without horizontal scrolling',async({page})=>{
  await page.goto('/app/?demo#journal');
  const chips=page.locator('#jsp .chip');
  // На компьютере вместо чипов список выбора: все виды доступны из него.
  if(page.viewportSize().width>=1024){
    expect(await page.locator('#jsport option').count()).toBeGreaterThan(3);
    await page.setViewportSize({width:390,height:844});
  }
  await expect(chips.last()).toBeVisible();
  expect(await chips.count()).toBeGreaterThan(3);
  await chips.first().focus();
  for(const chip of await chips.all()){
    await expect(chip).toBeFocused();
    expect(await chip.evaluate(e=>e.offsetHeight>=44 && e.scrollWidth<=e.clientWidth)).toBe(true);
    await page.keyboard.press('Tab');
  }
  expect(await page.locator('#jsp').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
});
