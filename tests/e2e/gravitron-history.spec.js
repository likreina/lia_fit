import {test,expect,withToken} from './fixtures.js';

// П-5 (решение владелицы 16.12): одна история гравитрона при любой помощи; прогресс и рекорды — по помощи и повторам
const g=(w,r,s=3)=>({ex:'Подтягивания в гравитроне',w,r,s,mc:'qa-gravitron'});
for(const lang of ['ru','en','de']){
  test(`П-5 гравитрон: одна история при помощи 40, 30 и 25 кг · ${lang}`,async({page,repo,errors})=>{
    await page.setViewportSize({width:1280,height:800});
    await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
    repo.data.workouts=[
      {id:'qa-g1',date:'2026-12-01',gym:'Север',items:[g(40,8)]},
      {id:'qa-g2',date:'2026-12-05',gym:'Север',items:[g(30,8)]},
      {id:'qa-g3',date:'2026-12-10',gym:'Север',items:[g(25,6)]},
    ];
    repo.data.profile.acts=[];
    await withToken(page);
    await page.addInitScript(l=>{localStorage.setItem('lia_disc','1');localStorage.setItem('lia_lang',l);},lang);
    await page.goto('/app/#growth');
    await expect(page.locator('#splash,html.boot')).toHaveCount(0);
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced',{timeout:20000});
    await page.locator('#list [data-k=pullup]').click();
    const detail=page.locator('#detail');
    await expect(detail.locator('[data-ser]')).toHaveCount(0);
    await expect(detail.locator('#ch g:not(.hov) circle')).toHaveCount(3);
    const facts=detail.locator('.insight .facts li');
    const want={ru:['Подтверждённый уровень помощи на 6+ повт.: 40 → 25 кг','Наименьшая помощь на каждое число повторов'],
      en:['Confirmed assistance for 6+ reps: 40 → 25 kg','Least assistance for each rep count'],
      de:['Bestätigte Unterstützung bei 6+ Wdh.: 40 → 25 kg','Geringste Unterstützung je Wiederholungszahl']}[lang];
    await expect(facts.first()).toHaveText(want[0]);
    await expect(detail.locator('h4.sub').filter({hasText:want[1]})).toBeVisible();
    await expect(detail.locator('.recs > div')).toHaveCount(2);
    await expect(detail.locator('.recs')).toContainText('25');
    await expect(detail.locator('.recs')).toContainText('30');
    if(lang!=='ru')expect(await detail.locator('.insight').innerText()).not.toMatch(/[А-Яа-яЁё]/);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
