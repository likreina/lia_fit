import {test,expect,withToken} from '../fixtures.js';

const day='2026-12-15', now=new Date(day+'T12:00:00Z');
for(const multiple of [false,true]){
  test('PS02 · paired before/after control, '+(multiple?'two explicit sports, all filter':'unconfigured sports'),async({page,repo,errors})=>{
    const profile={onb:day,wgoal:3,acts:[{id:'paired-run',type:'run',date:day,km:3,min:20}]};
    if(multiple)profile.sports=[{id:'strength'},{id:'run'}];
    repo.data.profile=profile;
    repo.data.workouts=[{id:'paired-strength',date:day,min:45,items:[{ex:'Жим',w:40,r:8,s:3}]}];
    repo.data.body=[{id:'paired-measurement',date:day,w:62.25}];
    repo.data.food=[{id:'paired-breakfast',date:day,n:'Breakfast',meal:'breakfast',kcal:340}];
    const snapshot=structuredClone(repo.data);
    await page.clock.setFixedTime(now);await withToken(page);
    await page.goto('/app/#progress');
    await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
    if(multiple){const sport=page.locator('#ctxs');await sport.selectOption('run');await sport.selectOption('all')}
    const hero=page.locator('#ovtoday');
    const selection=()=>hero.evaluate(el=>({
      mode:el.dataset.todayState,sport:document.body.dataset.ctx,
      links:[...el.querySelectorAll('.today-completed-list a')].map(a=>a.getAttribute('href'))
    }));
    // Record the live, unmodified default before either mode is changed.
    const baseline=await selection();
    expect(baseline.links).toContain('#journal?workout=paired-strength');
    expect(baseline.links).toHaveLength(multiple?2:1);
    if(multiple)expect(baseline.links.some(s=>s.includes('sport=run'))).toBe(true);
    const toggle=async mode=>{
      await page.goto('/app/#profile');
      await page.locator('#settings_diary_mode').selectOption(mode);
      await page.goto('/app/#progress');
    };
    await toggle('nutrition');await expect(hero).toHaveAttribute('data-today-state','nutrition');
    await expect(page.locator('.today-completed-list li')).toHaveCount(2);
    await expect(page.locator('.today-body-weight')).toContainText('62,25');
    await page.reload();await expect(hero).toHaveAttribute('data-today-state','nutrition');
    await toggle('training');
    await expect.poll(selection).toEqual(baseline);
    expect(repo.data).toEqual(snapshot);expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
    console.log('PS02_PAIRED',JSON.stringify({multiple,baseline,restored:await selection()}));
  });
}

test('PS02 · view originating workout and measurement without changing the diary',async({page,repo,errors})=>{
  repo.data.workouts=[{id:'mode-view',date:day,min:40,items:[{ex:'Жим',w:40,r:8,s:3}]}];
  repo.data.body=[{id:'mode-weigh',date:day,w:63.75}];
  const before=structuredClone(repo.data);
  await withToken(page);await page.clock.setFixedTime(now);
  await page.addInitScript(()=>localStorage.setItem('lia_diary_mode','nutrition'));
  await page.goto('/app/#progress');
  await page.locator('.today-completed-list a').click();
  await expect(page.locator('#workoutCard article')).toHaveAttribute('data-id','mode-view');
  await page.goBack();await expect(page.locator('#ovtoday')).toHaveAttribute('data-today-state','nutrition');
  await page.locator('.today-body-weight a').click();
  await expect(page.locator('#bwnow')).toContainText('63,75');
  await page.goBack();await expect(page.locator('#ovtoday')).toHaveAttribute('data-today-state','nutrition');
  expect(repo.data).toEqual(before);expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
for(const [lang,label] of [['en','Nutrition and measurements only'],['de','Nur Ernährung und Messwerte']]){
  test('PS02 · localized preference '+lang,async({page})=>{
    await withToken(page);
    await page.addInitScript(lang=>localStorage.setItem('lia_lang',lang),lang);
    await page.goto('/app/#profile');
    await expect(page.locator('#settings_diary_mode option[value=nutrition]')).toHaveText(label);
  });
}
