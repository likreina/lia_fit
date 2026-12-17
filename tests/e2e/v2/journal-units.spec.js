import {test, expect, withToken} from '../fixtures.js';

const names = {workout:'Тихая бухта 100 м', note:'Заметка «Поворот 5 км»'};
const sets = [{ex:'Жим лёжа', w:20, s:1, r:8}];
const cases = {
  ru: {short:'58 мин', exact:'1 ч', long:'1 ч 4 мин', run:'9,2 км', swim:'2500 м', swimNote:'2500 м (бассейн 25 м) · темп 2:00 на 100 м',
    runNote:'9,2 км · темп 5:00 мин/км', interval:'700 м · 14:00'},
  en: {short:'58 min', exact:'1 h', long:'1 h 4 min', run:'9.2 km', swim:'2500 m', swimNote:'2500 m (pool 25 m) · pace 2:00 per 100 m',
    runNote:'9.2 km · pace 5:00 min/km', interval:'700 m · 14:00'},
  de: {short:'58 Min.', exact:'1 Std.', long:'1 Std. 4 Min.', run:'9,2 km', swim:'2500 m', swimNote:'2500 m (Becken 25 m) · Tempo 2:00 pro 100 m',
    runNote:'9,2 km · Tempo 5:00 Min./km', interval:'700 m · 14:00'},
};

for (const [lang, c] of Object.entries(cases)) {
  test('UX-02 Journal generated time, distance and pace · '+lang, async ({page, repo, errors}) => {
    const workout = (id, date, sec, title) => ({id,date,sec,title,items:sets});
    repo.data.workouts = [
      workout('j-units-short','2026-12-13',58*60,names.workout),
      workout('j-units-hour','2026-12-12',60*60),
      workout('j-units-long','2026-12-11',64*60),
    ];
    repo.data.profile.acts = [
      {id:'j-units-run',date:'2026-12-10',type:'run',sport:'run',sec:46*60,n:names.note,
        blocks:[{kind:'intervals',items:[{m:9200,s:46*60}]}]},
      {id:'j-units-swim',date:'2026-12-09',type:'swim',sport:'swim',sec:50*60,pool:25,
        blocks:[{kind:'intervals',items:[{m:700,s:14*60},{m:1800,s:36*60}]}]},
    ];
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    await page.clock.setFixedTime(new Date('2026-12-14T14:00:00Z'));
    await withToken(page);
    await page.goto('/app/#journal');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang',lang);

    const row = id => page.locator('#wk [data-card="'+id+'"]');
    const detail = page.locator('#workoutDetailBody .work-detail');
    const open = async (id, stats) => {
      await expect(row(id).locator('.journal-meta')).toContainText(stats);
      await row(id).click();
      await expect(detail).toBeVisible();
    };

    await expect(row('j-units-short').locator('b')).toHaveText(names.workout);
    for (const [id, v] of [['j-units-short',c.short],['j-units-hour',c.exact],['j-units-long',c.long]]) {
      await open(id,v);
      await expect(detail.locator('.journal-facts dd').nth(1)).toHaveText(v);
      await page.goBack();
      await expect(detail).toBeHidden();
    }
    await open('activity:j-units-run',c.run);
    await expect(detail.locator('.journal-facts dd').nth(0)).toHaveText('46:00');
    await expect(detail.locator('.journal-facts dd').nth(1)).toHaveText(c.run);
    await expect(detail.getByText(c.runNote,{exact:true})).toBeVisible();
    await expect(detail.getByText(names.note,{exact:true})).toBeVisible();
    await page.goBack();
    await expect(detail).toBeHidden();
    await open('activity:j-units-swim',c.swim);
    await expect(detail.locator('.journal-facts dd').nth(0)).toHaveText('50:00');
    await expect(detail.locator('.journal-facts dd').nth(1)).toHaveText(c.swim);
    await expect(detail.getByText(c.swimNote,{exact:true})).toBeVisible();
    await expect(detail.locator('.journal-sets li').first().locator('span').nth(1)).toHaveText(c.interval);
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}
