import {test,expect,withToken} from '../fixtures.js';

const messages={
  ru:'Переключай месяцы стрелками. Кнопка «Сегодня» вернёт к текущей дате.',
  en:'Use the arrows to browse months or return to today.',
  de:'Blättere mit den Pfeilen durch die Monate oder gehe zurück zu heute.',
};

for(const [lang,width,theme] of [['ru',320,'dark'],['en',768,'light'],['de',1280,'dark']]){
  test(`Archive 04 calendar: recorded titles and empty-month guidance ${lang}/${width}/${theme}`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:800});
    await withToken(page);
    await page.addInitScript(({lang,theme})=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_theme',theme);
      localStorage.setItem('lia_disc','1');
      // The published TEST channel has a separate synthetic profile namespace.
      localStorage.setItem('t:lia_tok','test-token');
      localStorage.setItem('t:lia_disc','1');
      localStorage.setItem('t:lia_onb','later');
    },{lang,theme});
    repo.data.workouts=[{id:'qa-lift',date:'2026-12-02',title:'QA Lift',gym:'A',items:[{ex:'Присед со штангой',w:42,s:1,r:8}]}];
    repo.data.profile={sports:[{id:'strength'},{id:'run'}],acts:[
      {id:'qa-run',name:'QA Run',type:'run',sport:'run',date:'2026-12-02',sec:1200,min:20,blocks:[]},
    ]};
    await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
    await page.goto('/app/#journal?view=calendar&month=2026-12&day=2026-12-02');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const grid=page.locator('#journalCalendar');
    const day=page.locator('#journalCalendarDay');
    const picked=grid.locator('button[data-date="2026-12-02"]');
    await expect(picked.locator('.journal-calendar-record')).toHaveCount(2);
    await expect.soft(picked).toHaveAccessibleDescription('QA Lift; QA Run',{timeout:1500});
    await expect(day.locator('button[data-card] b')).toHaveText(['QA Lift','QA Run']);
    await expect(day.getByText(messages[lang],{exact:true})).toHaveCount(0);

    await grid.locator('[data-calendar-action="prev"]').click();
    await expect(grid.locator('.journal-calendar-record')).toHaveCount(0);
    await expect(day.locator('[data-calendar-action="today"]')).toBeVisible();
    await expect.soft(day.getByText(messages[lang],{exact:true})).toBeVisible({timeout:1500});
    await day.locator('[data-calendar-action="today"]').click();
    await expect(grid.locator('button[data-date="2026-12-14"]')).toBeFocused();
    await expect(day.getByText(messages[lang],{exact:true})).toHaveCount(0);

    await page.goto('/app/#journal?view=calendar&month=2026-11&sport=run&startDate=2026-12-01');
    await expect(day.locator('[data-calendar-action="today"]')).toBeVisible();
    await expect(day.getByText(messages[lang],{exact:true})).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
