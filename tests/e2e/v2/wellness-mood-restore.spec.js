import {test,expect,withToken} from '../fixtures.js';

test('WL-03: a backup with synthetic rating 4 restores “Отлично” without filling absent days',async({page,repo,errors})=>{
  const day='2026-12-18', before='2026-12-17';
  const fixture={v:2,workouts:[],body:[],local:{well:{v:1,days:{[day]:{mood:4}}}}};
  repo.data.profile.onb="2026-12-10";
  await withToken(page);
  await page.clock.setFixedTime(new Date(day+'T10:00:00Z'));
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#imp').setInputFiles({name:'synthetic-rating.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
  await expect(page.locator('#fixv')).toBeVisible();
  await page.locator('#fixok').click();
  await expect(page.locator('#fixv')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>String(JSON.parse(localStorage.getItem('lia_well')||'{}').days?.['2026-12-18']?.mood))).toBe('4');
  await page.goto('/app/#progress');
  await expect(page.getByText('отлично',{exact:false}).first()).toBeVisible();
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('lia_well')||'{}').days);
  expect(String(stored[day].mood)).toBe('4');
  expect(stored[before]).toBeUndefined();
});
