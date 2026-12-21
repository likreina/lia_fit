import {test, expect, withToken} from './fixtures.js';

const dates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'];
const workouts = items => items.map((item, i) => ({id: 'w' + i, date: dates[i], gym: 'A',
  items: [{ex: 'Жим лёжа', s: 1, w: 50, r: 8, ...item}]}));

for (const on of [false, true]) {
  test('B-03: самочувствие в Прогрессе, цикл ' + on, async ({page, repo, errors}) => {
    await page.setViewportSize({width: 320, height: 740});
    repo.data.profile.sex = 'f';
    const variants=[{ex:'Подтягивания в гравитроне'},{ex:'Болгарские выпады',wt:'arm'},{r:11},{}];
    repo.data.workouts=dates.flatMap((date,i)=>Array.from({length:3},(_,j)=>({
      id:'qa-rx-'+i+'-'+j,date,gym:'A',items:[{ex:'Жим лёжа',s:1,w:50,r:8,...variants[i]}],
    })));
    await page.addInitScript(({on, dates}) => {
      localStorage.lia_cycle = JSON.stringify({on, periods: [{start: dates[0]}]});
      const days=Object.fromEntries(dates.map((d,i)=>[d,{mood:String(4-i)}]));
      // Reach the accepted seven-day display gate without inventing extra workouts in a group.
      for (const date of ['2026-12-04','2026-12-05','2026-12-06'])days[date]={mood:'2'};
      localStorage.lia_well=JSON.stringify({days});
    }, {on, dates});
    await page.clock.setFixedTime(new Date('2026-12-10T14:00:00'));
    await withToken(page);
    await page.goto('/app/#recovery');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const section=page.locator('#recoveryView');
    await expect(section).toBeVisible();
    await expect(section.getByRole('heading',{name:'Сила по фазам цикла'})).toHaveCount(on?1:0);
    const mood=section.getByRole('table',{name:'Сила и самочувствие',exact:true});
    // Archive 05 presents result before observations; check both facts by named mood.
    for(const [label,result] of [['отлично','—'],['хорошо','—'],['так себе','—'],['плохо','100 %']]){
      const row=mood.getByRole('row',{name:new RegExp('^'+label+'\\s')});
      const cells=row.getByRole('cell');
      await expect(cells).toHaveCount(2);
      await expect(cells.first()).toHaveText(result);
      await expect(cells.last()).toHaveText(result==='—'?/^3\s*Мало данных$/:/^3$/);
    }
    expect(await mood.evaluate(e=>e.getBoundingClientRect().right<=innerWidth)).toBe(true);
    await page.evaluate(()=>{location.hash='growth';});
    await expect(section).toBeHidden();
    await page.evaluate(()=>{location.hash='recovery';});
    await expect(mood).toBeVisible();
  });
}

for (const [lang, label, note] of [
  ['ru', 'Тренировок за неделю · 2 из 3', 'для длинных подходов'],
  ['en', 'Workouts 2 of 3', 'For 11 or more'],
  ['de', 'Trainings 2 von 3', 'Ab 11 Wiederholungen'],
]) {
  test('B-06/07: кольцо без питания и сводка для печати · ' + lang, async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-10T14:00:00'));
    repo.data.workouts = workouts([{}, {w: 55}]);
    await page.addInitScript(l => { localStorage.lia_lang = l; window.open = () => null; }, lang);
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText({ru: 'Сохранено', en: 'Saved', de: 'Gespeichert'}[lang], {timeout: 15000});
    await expect(page.locator('#today-stat-train + .today-stat-value .sr')).toHaveText(label);
    await page.evaluate(() => { location.hash = 'journal'; });
    await page.locator('.jfilt summary').click();
    await page.locator('#jsum').click();
    await expect(page.locator('#jsumout')).toContainText(note);
    await page.locator('[data-jsumpdf]').click();
    await expect(page.frameLocator('iframe').locator('.notes')).toContainText(note);
  });
}
