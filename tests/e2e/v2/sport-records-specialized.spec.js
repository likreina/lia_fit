import {test,expect,withToken} from '../fixtures.js';

test('SP-10: walking interval and yoga pose are entered and recorded from the real forms',async({page,repo,errors})=>{
  repo.data.profile.sports=[{id:'walk'},{id:'yoga'}];
  await withToken(page);
  await page.goto('/app/#other');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('#a_type').selectOption('walk');
  await page.locator('#a_segs .a_sm').first().fill('1');
  await page.locator('#a_segs .a_ss').first().fill('8:00');
  await page.locator('#a_save').click();
  await expect.poll(()=>repo.data.profile.acts?.find(a=>a.sport==='walk')?.blocks?.[0]?.items).toEqual([{m:1000,s:480}]);
  await page.locator('#a_type').selectOption('yoga');
  await page.locator('#a_segs .a_hn').first().fill('Планка');
  await page.locator('#a_segs .a_hs').first().fill('45');
  await page.locator('#a_save').click();
  await expect.poll(()=>repo.data.profile.acts?.find(a=>a.sport==='yoga')?.blocks?.[0]?.items).toEqual([{name:'Планка',s:45}]);
});

test('SP-11: progress shows the repeatable pool record, not a faster result from another pool',async({page,repo,errors})=>{
  repo.data.profile.sports=[{id:'swim'}];
  // No strength sessions so the active view is the sport-specific one.
  repo.data.workouts=[];
  const swim=(id,date,pool,s)=>({id,date,type:'swim',sport:'swim',pool,sec:s,blocks:[{kind:'intervals',items:[{m:100,s,style:'free'}]}]});
  repo.data.profile.acts=[swim('s1','2026-12-10',25,90),swim('s2','2026-12-13',25,80),swim('s3','2026-12-15',50,60)];
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-18T09:00:00Z'));
  await page.goto('/app/#sports');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const record=page.locator('#sp_swim').locator('..').locator('.sp-comparable');
  await record.locator('summary').click();
  await expect(record.locator('li')).toHaveCount(1);
  await expect(record.locator('li')).toContainText('Бассейн: 25 м');
  await expect(record.locator('li b')).toHaveText('1:20');
  await expect(record.locator('li')).not.toContainText('Бассейн: 50 м');
});
