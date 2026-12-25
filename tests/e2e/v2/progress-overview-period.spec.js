import {env} from 'node:process';
import {test,expect,withToken,choosePeriod} from '../fixtures.js';

const today=new Date('2026-12-13T13:00:00+03:00'); // воскресенье: вся календарная неделя уже позади
const workout=(id,date,dur)=>({id,date,dur,gym:'QA',items:[{ex:'Ягодичный мост',w:35,r:8,s:3}]});
const activity=(id,date,sec,km,type='run')=>({id,date,sec,type,km,blocks:[{kind:'intervals',items:[{m:km*1000,s:sec}]}]});
const language={
  ru:{period:'Период',sports:'Вид спорта',summary:'Итоги периода'},
  de:{period:'Zeitraum',sports:'Sportart',summary:'Zusammenfassung des Zeitraums'},
};
for(const [viewport,theme,lang] of [[{width:320,height:568},'dark','de'],[{width:1280,height:800},'light','ru']]){
  test(`UX-11 one Overview period and sport using saved data · ${viewport.width} ${lang}`,async({page,repo,errors},info)=>{
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(today);
    repo.data.workouts=[workout('recent-strength','2026-12-13',42),workout('previous-strength','2026-12-03',25)];
    repo.data.profile.sports=[{id:'strength'},{id:'run'},{id:'swim'}];
    repo.data.profile.acts=[activity('recent-run','2026-12-13',900,2),activity('other-run','2026-12-10',1800,4),activity('other-swim','2026-12-06',1200,1,'swim')];
    await withToken(page);
    await page.addInitScript(([l,t])=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_theme',t);localStorage.setItem('lia_disc','1');},[lang,theme]);
    await page.goto('/app/');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await expect(page.locator('#ctxs')).toHaveValue('all');
    await page.locator('#dock a[data-grp=progress]').click();
    const view=page.locator('#overview-analytics'), toolbar=page.locator('.pvo-toolbar'), periods=toolbar.getByRole(viewport.width>=1024?'group':'combobox',{name:language[lang].period});
    const sport=toolbar.locator('#overview-sport-button'), range=view.locator('.pvo-metrics-range'), results=view.locator('#spt .spall');
    const numbers=results.locator('.pvo-metrics dd');
    await expect(resultTitle()).toHaveText(language[lang].summary);
    await expect(periods).toHaveCount(1);await expect(sport).toHaveCount(1);
    await expect(sport).toHaveAttribute('data-sport','all');
    await expect(range).toHaveAttribute('data-from','2026-12-07');await expect(range).toHaveAttribute('data-to','2026-12-13');
    const strength=results.locator('.pvo-scoreboard > div');
    await expect(strength.nth(0).locator('dd').first()).toHaveText(/^3 \/ \d+$/);
    await expect(strength.nth(2).locator('dd')).toContainText(/1.*27/);
    await expect(results.locator('.pvo-active-days')).toContainText('2');
    if (lang==='de') await expect(results.locator('.pvo-scoreboard')).not.toContainText(/[А-Яа-яЁё]/);
    if (env.DOT_QA_CAPTURE) await page.screenshot({path:info.outputPath('overview-week.png'),scale:'css'});
    const mobileGeometry=await toolbar.evaluate(n=>{
      const v=n.getBoundingClientRect(),rail=n.querySelector('.pvo-filter-rail').getBoundingClientRect();
      const controls=[...n.querySelectorAll('button,select')].filter(e=>e.getClientRects().length);
      return rail.left>=v.left-1&&rail.right<=v.right+1&&[...controls].every(e=>{
        const r=e.getBoundingClientRect();
        return r.width>=44&&r.height>=44;
      });
    });
    expect(mobileGeometry).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    await expect(await choosePeriod(page,'30')).toBeFocused();
    await expect(range).toHaveAttribute('data-from','2026-11-14');
    await expect(strength.first().locator('dd').first()).toHaveText(/^5 \/ \d+$/);await expect(results.locator('.pvo-active-days')).toContainText('4');
    await sport.click();
    await expect(page.locator('#overviewSportSheet [data-pvo-choice]')).toHaveCount(4);
    await page.locator('#overviewSportSheet [data-pvo-choice=run]').click();
    await expect(sport).toBeFocused();
    await expect(numbers.nth(0)).toHaveText('2');await expect(numbers.nth(2)).toHaveText('2');
    await expect(numbers.nth(1)).toContainText('45');
    await expect(view.locator('.spcard')).toHaveCount(1);
    await expect(view.locator('.trep')).toHaveCount(0);
    await expect(page.locator('#ctxs')).toHaveValue('all');

    await expect(await choosePeriod(page,'custom')).toBeFocused();
    await page.locator('#op_f').fill('2026-12-10');
    await page.locator('#op_t').fill('2026-12-10');
    await expect(range).toHaveAttribute('data-from','2026-12-10');await expect(range).toHaveAttribute('data-to','2026-12-10');
    await expect(numbers.nth(0)).toHaveText('1');await expect(numbers.nth(1)).toContainText('30');await expect(numbers.nth(2)).toHaveText('1');
    await page.locator('#op_f').fill('2026-12-09');
    await page.locator('#op_t').fill('2026-12-09');
    await expect(numbers.nth(0)).toHaveText('0');await expect(numbers.nth(1)).toHaveText('—');await expect(numbers.nth(2)).toHaveText('0');
    await page.locator('#dock a[data-grp=today]').click();
    await expect(page.locator('#ovtoday')).toBeVisible();await expect(page.locator('#ctxs')).toHaveValue('all');
    await page.goBack();
    await expect(sport).toHaveAttribute('data-sport','run');await expect(range).toHaveAttribute('data-to','2026-12-09');
    const direction=await page.locator('#overview-analytics').evaluate(e=>{
      const [a,b]=[document.querySelector('.pvo-toolbar'),e.querySelector('.spall')];
      return a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top&&!!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(direction).toBe(true);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
    function resultTitle(){return results.locator('h3');}
  });
}

test('UX-11 a new diary does not display invented zero workouts or time',async({page,repo,errors})=>{
  repo.data={...repo.data,workouts:[],body:[],profile:{sports:[{id:'strength'},{id:'run'}]}};
  await withToken(page);await page.goto('/app/#sports');
  await expect(page.locator('#splash,html.boot')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
  await expect(page.locator('#overview-analytics')).toContainText('Здесь появится прогресс');
  await expect(page.locator('#overview-analytics .pvo-metrics,.pvo-toolbar,#jheat svg')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
