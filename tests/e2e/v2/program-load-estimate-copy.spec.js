import {test,expect,withToken} from '../fixtures.js';

for(const [lang,copy,value] of [
  ['ru','Совет (оценка): 22,5 кг','22,5'],
  ['en','Suggested: approx. 22.5 kg','22.5'],
  ['de','Empfehlung: ca. 22,5 kg','22,5'],
]){
  test(`47×5 only: computed weight is labelled and applied only on explicit selection · ${lang}`,async({page,repo,errors})=>{
    const pull='Верхний блок, обратный хват', mc='qa-upper';
    repo.data.workouts=[{id:'only47',date:'2026-12-13',gym:'A',items:[{ex:pull,mc,w:47,r:5,s:3,sets:[{w:47,r:5},{w:47,r:5},{w:47,r:5}]}]}];
    repo.data.profile={mode:'program',programs:[{id:'qa-p',name:'QA 47 only',status:'active',weeks:1,start:'2026-12-15',
      days:[{name:'QA day',items:[{ex:'Присед в Смите глубокий',plan:[{s:3,r:12,raw:'3×12'}]},{ex:pull,mc,plan:[{s:3,r:20,raw:'3×20'}]}]}],done:[]}]};
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+03:00'));
    await page.setViewportSize({width:390,height:844});
    await withToken(page);
    await page.addInitScript(([language,key])=>{
      localStorage.setItem('lia_lang',language);localStorage.setItem('lia_theme','dark');localStorage.setItem('lia_disc','1');
      localStorage.setItem('lia_steps',JSON.stringify({[key]:2.5}));
    },[lang,pull+'|'+mc]);
    const record=async pane=>{
      await expect(pane).toContainText(copy+' · ');
      await expect(pane).toContainText(lang==='ru'?'47 кг × 5 повт.':lang==='en'?'47 kg × 5 reps':'47 kg × 5 Wdh.');
      await expect(pane).toContainText(/13/);
    };
    await page.goto('/app/#program');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    await record(page.locator('.ux08-exercises li').nth(1).locator('.ux08-load-hint'));
    await page.goto('/app/#progress');
    await expect(page.locator('#ovtoday')).toHaveAttribute('data-today-state','planned');
    await page.locator('.today-plan-open').click();
    const sheet=page.locator('#todayPlanSheet');
    await record(sheet.locator('li').nth(1).locator('.today-plan-hint'));
    await sheet.locator('.today-plan-start').click();
    await record(page.locator('#lv_next [data-next-weight]'));
    await page.locator('#lv_next button').click();
    const live=page.locator('#lv .lvx:visible');
    await record(live.locator('.lv-ref-rec'));
    const w=live.locator('[data-f=w]:visible').first();
    await expect(w).toHaveValue('');
    await expect(w).toHaveAttribute('placeholder','');
    await page.locator('#lv_set_action').click();
    await expect(w).toBeFocused();
    await expect(w).toHaveValue('');
    await live.locator('.lv-ref-rec').click();
    await expect(w).toHaveValue(value);
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
