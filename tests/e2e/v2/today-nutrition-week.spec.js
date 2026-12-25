import {test,expect,withToken} from '../fixtures.js';

test('UX03 food-only Today shows fixed weekly nutrition and measured weight change',async({page,repo,errors})=>{
  await page.setViewportSize({width:390,height:844});
  await page.clock.setFixedTime(new Date('2026-12-16T12:00:00Z'));
  repo.data.workouts=[];
  repo.data.profile={sex:'f',by:1990,h:165,w:60,act:1.375,goal:'keep',rate:.5,f:'mifflin'};
  repo.data.body=[{id:'w1',date:'2026-12-14',w:60},{id:'w2',date:'2026-12-16',w:59.5}];
  repo.data.food=[{id:'f1',name:'QA meal',date:'2026-12-14',meal:'breakfast',kcal:600,p:100},{id:'f2',name:'QA meal',date:'2026-12-16',meal:'dinner',kcal:1000}];
  repo.data.water={'2026-12-15':1800};
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_diary_mode','nutrition');localStorage.setItem('lia_lang','ru');});
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect(page.locator('#ovtoday')).toHaveAttribute('data-today-state','nutrition');
  const week=page.locator('.today-nutrition-week');
  await expect(week.locator('dd:not(.note)')).toHaveText(['800 ккал','1 из 3 дн.','1 из 3 дн.']);
  await expect(week.locator('dd.note')).toHaveText('учтено дней: 2 из 3');
  await expect(page.locator('.today-weight-change')).toContainText('−0,5 кг');
  await expect(page.locator('.today-week #today-week-title')).toHaveCount(0);
  // Каждый показатель в своей карточке, пояснение под значением, а не вплотную к соседнему.
  const cards=await week.locator('dl > div').evaluateAll(els=>els.map(e=>{const q=e.getBoundingClientRect();return {x:q.x,y:q.y,b:q.bottom}}));
  expect(cards).toHaveLength(3);
  for(let i=1;i<3;i++){expect(cards[i].x).toBe(cards[0].x);expect(cards[i].y).toBeGreaterThanOrEqual(cards[i-1].b+8);}
  expect(await week.locator('dd').evaluateAll(cells=>cells.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});
