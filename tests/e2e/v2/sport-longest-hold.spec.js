import {test,expect,withToken} from '../fixtures.js';

for (const sport of ['yoga','pilates']) {
  test(`SP-10 · ${sport} shows the longest measured hold separately from the sum`, async ({page,repo,errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-13T13:00:00+03:00' /* воскресенье: записи 12–13 декабря в текущей неделе */));
    repo.data.workouts=[];
    repo.data.profile.sports=[{id:sport},{id:'swim'}];
    repo.data.profile.acts=[
      {id:'holds',date:'2026-12-12',sport,sec:900,blocks:[{kind:'holds',items:[{s:120},{s:180}]}]},
      {id:'no-hold',date:'2026-12-13',sport,sec:600},
      {id:'swim',date:'2026-12-12',sport:'swim',sec:1800},
    ];
    await withToken(page);
    await page.addInitScript(()=>Object.assign(localStorage,{lia_lang:'ru',lia_disc:'1',lia_onb:'later'}));
    await page.goto('/app/#sports');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    const controls=page.locator('#overview-analytics');
    const card=controls.locator(`section[aria-labelledby=sp_${sport}]`);
    await controls.locator('#overview-period').selectOption('7');
    await expect(card.getByText('Самое долгое удержание',{exact:true})).toHaveCount(1);
    await controls.locator('#overview-sport-button').click();
    await page.locator(`#overviewSportSheet [data-pvo-choice="${sport}"]`).click();
    const strip=card.locator('.ux-holding-summary');
    const record=card.locator('.sp-hold-record');
    await expect(strip.locator('dt')).toHaveCount(3);
    await expect(strip.locator('.ux-distance-value').last()).toHaveText('5 мин');
    await expect(record.locator('dt')).toHaveText('Самое долгое удержание');
    await expect(record.locator('dd')).toHaveText('3:00');
    await controls.locator('#overview-period').selectOption('custom');
    await controls.locator('#op_f').fill('2026-12-13');
    await controls.locator('#op_t').fill('2026-12-13');
    await expect(strip.locator('dt')).toHaveCount(3);
    await expect(record).toHaveCount(0);
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
