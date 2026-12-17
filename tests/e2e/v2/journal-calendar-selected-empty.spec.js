import {test,expect,withToken} from '../fixtures.js';

const labels={
  ru:{month:'В этом месяце тренировок нет',day:'В этот день тренировок нет',action:'Записать силовую на 12 ноября',date:/12 ноября/},
  en:{month:'No workouts this month',day:'No workouts on this day',action:'Log a strength workout for 12 November',date:/November 12|12 November/},
};

for(const [lang,width] of [['ru',320],['en',768]]){
  test(`Calendar: selected empty day has its own state in an empty month (${lang}/${width})`,async({page,repo,errors})=>{
    await page.setViewportSize({width,height:700});
    await withToken(page);
    await page.addInitScript(lang=>{
      localStorage.setItem('lia_lang',lang);
      localStorage.setItem('lia_disc','1');
      localStorage.setItem('t:lia_tok','test-token');
      localStorage.setItem('t:lia_onb','later');
      localStorage.setItem('t:lia_disc','1');
    },lang);
    repo.data.workouts=[];
    repo.data.profile={sports:[{id:'strength'}]};
    await page.clock.setFixedTime(new Date('2026-12-14T14:00:00+03:00'));
    await page.goto('/app/#journal?view=calendar&month=2026-11');
    await expect(page.locator('#st')).toHaveAttribute('data-s','ok');
    const panel=page.locator('#journalCalendarDay'), grid=page.locator('#journalCalendar');
    const strings=labels[lang];
    await expect(panel.getByText(strings.month,{exact:true})).toBeVisible();
    await expect(panel.locator('[data-calendar-action="today"]')).toBeVisible();
    await expect(panel.locator('[data-calendar-action="create"]')).toHaveCount(0);
    const selected=grid.locator('button[data-date="2026-11-12"]');
    await selected.press('Enter');
    await expect(selected).toBeFocused();
    await expect(selected).toHaveAttribute('aria-pressed','true');
    await expect(panel.getByRole('heading',{name:strings.date})).toBeVisible();
    await expect(panel.getByRole('button', {name:strings.action})).toBeVisible();
    await expect(panel.getByText(strings.day,{exact:true})).toBeVisible({timeout:1500});
    await expect(panel.getByText(strings.month,{exact:true})).toHaveCount(0);
    await expect(panel.locator('button[data-card]')).toHaveCount(0);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toEqual([]);
  });
}
