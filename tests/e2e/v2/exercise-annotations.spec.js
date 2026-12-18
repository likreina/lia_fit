import {test,expect,withToken} from '../fixtures.js';

test('generic program wording does not mark a saved exercise or active exercise as another variant', async ({page,repo,errors}) => {
  const ex='Верхний блок, обратный хват',src='Верхний блок';
  const items=[{ex,src,v:'верхний блок, обратный хват',w:47,s:3,r:5}];
  repo.data.workouts=[{id:'qa-alias',date:'2026-12-15',title:'QA Alias',gym:'A',items}];
  repo.data.profile={wgoal:3,mode:'program',programs:[{
    id:'qa-alias-program',name:'QA Alias Program',start:'2026-12-08',weeks:2,status:'active',
    days:[{name:'День 1',items:[{ex,src,plan:[{s:3,r:20,raw:'3×20'}]}]}],done:[],
  }]};
  await withToken(page);
  await page.clock.setFixedTime(new Date('2026-12-17T10:00:00+03:00'));
  await page.goto('/app/#journal');
  await page.locator('#wk [data-card="qa-alias"]').press('Enter');
  await expect(page.locator('.journal-training-exercise h3')).toHaveText(ex);
  await expect(page.locator('.journal-training-exercise')).not.toContainText('Другой вариант');
  await expect(page.locator('.journal-training-annotation')).toHaveCount(0);
  await page.goto('/app/#program');
  await page.locator('[data-pgo]').first().click();
  const active=page.locator('#lv_list .lvx:visible');
  await expect(active.locator('h3')).toHaveText(ex);
  await expect(active.locator('.lvwas')).toHaveCount(0);
  await expect(active.locator('[data-var]')).toHaveText('Изменить вариант');
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
