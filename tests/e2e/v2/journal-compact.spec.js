import {test,expect,withToken,workoutAction} from '../fixtures.js';

const strength=(id,date,title='')=>({id,date,title,gym:'BF',items:[{ex:'Присед со штангой',w:44,s:3,r:8}]});
const run={id:'qa-run',name:'QA run',type:'run',sport:'run',date:'2026-12-10',sec:1200,min:20,lvl:'mid',n:'QA synthetic note',
  blocks:[{kind:'intervals',items:[{m:1000,s:300},{m:3000,s:900}]}]};
function fixtures(repo) {
  repo.data.workouts=[strength('qa-lift','2026-12-14','QA Lift'),{...strength('qa-sep','2026-09-20'),dur:52},strength('qa-prev','2025-12-27')];
  repo.data.profile.acts=[run];
}
const matrix=[
  ['ru','Тренировка','декабря'],
  ['en','Workout','December'],
  ['de','Training','Dezember'],
];
for(const [lang,fallback,month] of matrix){
  test('UX-02 · короткий журнал и отдельная карточка '+lang,async({page,repo,errors},info)=>{
    fixtures(repo);
    await withToken(page);
    await page.addInitScript(l=>localStorage.setItem('lia_lang',l),lang);
    const width=info.project.name==='mobile'?390:1280;
    await page.setViewportSize({width,height:844});
    await page.goto('/app/#journal?startDate=2026-01-01');
    const journal=page.locator('#wk'), detail=page.locator('#workoutCard');
    await expect(journal.locator('.journal-week')).toHaveCount(3,{timeout:25000});
    expect(await journal.locator('.journal-week').evaluateAll(rows=>rows.map(row=>row.dataset.weekStart))).toEqual([
      '2026-12-14','2026-12-07','2026-09-14',
    ]);
    await expect(journal.locator('.journal-period').first().locator('h3')).toContainText(new RegExp(month,'i'));
    await expect(journal.locator('[data-week-start="2026-12-14"] [data-card]')).toHaveAttribute('data-card','qa-lift');
    await expect(journal.locator('[data-week-start="2026-12-07"] [data-card]')).toHaveAttribute('data-card','activity:qa-run');
    await expect(journal.locator('[data-card="qa-sep"] b')).toContainText(fallback+' · ');
    expect((await journal.locator('[data-card="qa-lift"] .journal-meta').innerText())).not.toMatch(/0:00|44|52/);
    expect((await journal.locator('[data-card="qa-sep"] .journal-meta').innerText())).toContain('52');
    await expect(journal.locator('[data-ed],[data-cp],[data-aed],.journal-sets')).toHaveCount(0);
    await expect(detail).toBeHidden();
    const row=journal.locator('[data-card="qa-lift"]');
    const box=await row.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(56);
    expect(box.width).toBeGreaterThanOrEqual(200);
    await row.press('Enter');
    await expect(detail).toBeVisible();
    const paneTitle=page.locator('#sectionTitle');
    await expect(paneTitle).toHaveText('QA Lift');
    await expect(paneTitle).toBeFocused();
    await expect(detail.locator('[data-ed="qa-lift"]')).toHaveCount(1);
    await expect(detail.locator('[data-cp="qa-lift"]')).toBeVisible();
    await expect(detail.locator('.journal-sets li')).toContainText('44');
    if(lang==='ru')await expect(detail.locator('.journal-sets li')).toContainText('Присед со штангой');
    if(width<1024) {
      await expect(journal).toBeHidden();
      await expect(page.locator('#jsp')).toBeHidden();
    }
    else {
      await expect(row).toHaveAttribute('aria-expanded','true');
      await expect(journal).toBeHidden();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.goBack();
    await expect(detail).toBeHidden();
    await expect(row).toBeFocused();
    if(width<1024) {
      await page.setViewportSize({width:320,height:568});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(56);
    }
    await expect(page).toHaveURL(/startDate=2026-01-01/);
    await page.goForward();
    await expect(detail.locator('[data-ed="qa-lift"]')).toHaveCount(1);
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX-02 · из карточки доступны силовые действия без дублирования',async({page,repo,errors})=>{
  fixtures(repo);
  await withToken(page);
  await page.goto('/app/#journal');
  const row=page.locator('#wk [data-card="qa-lift"]'), detail=page.locator('#workoutDetailBody');
  await row.click();
  await expect(detail.locator('.journal-sets li')).toHaveCount(1);
  for(const action of ['share','tpl','del'])await expect(await workoutAction(page,'[data-'+action+']')).toBeVisible();
  const edit=await workoutAction(page,'[data-ed="qa-lift"]');
  const opener=await edit.getAttribute('role')==='menuitem'?page.locator('#routeMore'):edit;
  await edit.click();
  await expect(page.locator('#ov')).toHaveAttribute('data-mode','edit');
  await expect(page.locator('#rows .fw').first()).toHaveValue('44');
  await page.locator('#cancel').click();
  await expect(opener).toBeFocused();
  await detail.locator('[data-cp="qa-lift"]').click();
  await expect(page.locator('#ov')).toHaveAttribute('data-mode','create');
  await expect(page.locator('#rows .fw').first()).toHaveValue('44');
  await page.locator('#cancel').click();
  await expect(detail).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · активность открывается по прямой ссылке и редактируется только из карточки',async({page,repo,errors})=>{
  fixtures(repo);
  await withToken(page);
  const url='/app/#journal?workout=activity%3Aqa-run';
  await page.goto(url);
  const detail=page.locator('#workoutCard');
  await expect(detail).toBeVisible();
  await expect(detail.locator('.journal-facts')).toContainText('20:00');
  await expect(detail.locator('.journal-facts')).toContainText(/4\s*км/);
  await expect(detail.locator('.journal-sets li')).toHaveCount(2);
  await expect(detail).toContainText('QA synthetic note');
  await expect(await workoutAction(page,'[data-adel="qa-run"]')).toBeVisible();
  await page.reload();
  await expect(detail).toBeVisible();
  const edit=await workoutAction(page,'[data-aed="qa-run"]');
  const opener=await edit.getAttribute('role')==='menuitem'?page.locator('#routeMore'):edit;
  await edit.click();
  await expect(page.locator('#aform #a_note')).toHaveValue('QA synthetic note');
  await page.locator('#routeBack').click();
  await expect(page).toHaveURL(/workout=activity%3Aqa-run/);
  await expect(opener).toBeFocused();
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · точка графика открывает именно запись журнала',async({page,repo,errors})=>{
  fixtures(repo);
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#list .ex').first()).toBeVisible();
  if(await page.locator('#detail').isHidden())await page.locator('#list .ex').first().click(); // на телефоне упражнение открывается отдельным экраном
  const svg=page.locator('#detail #ch');
  await expect(svg.locator('circle.pt,circle.hotp')).not.toHaveCount(0);
  await svg.click();
  await expect(page).toHaveURL(/#journal\?(all=1&)?workout=qa-/);
  await expect(page.locator('#workoutDetailBody .journal-sets')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
});

test('Desktop workout has a distinct detail card, with metrics and actions before the sets',async({page,repo},info)=>{
  fixtures(repo);
  await page.setViewportSize({width:1680,height:900});
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_theme','dark');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/#journal');
  await page.locator('#wk [data-card="qa-lift"]').click();
  const detail=page.locator('#workoutCard');
  const metrics=detail.locator('.journal-training-summary'), exercise=detail.locator('.journal-training-exercise').first();
  await expect(exercise).toBeVisible();
  const [m,x]=await Promise.all([metrics.boundingBox(),exercise.boundingBox()]);
  expect(m.y+m.height).toBeLessThanOrEqual(x.y);
  expect(Math.abs(m.width-x.width)).toBeLessThanOrEqual(1);
  expect(await detail.evaluate(el=>getComputedStyle(el).overflowY)).toBe('visible');
  const [card,edit] = await Promise.all([detail.boundingBox(),detail.locator('[data-ed=qa-lift]').boundingBox()]);
  await expect(page.locator('#journalSplit > .wkscroll')).toBeHidden();
  await expect(page.locator('#jall')).toBeHidden();
  await expect(page.locator('#jres')).toBeHidden();
  await expect(page.getByRole('button',{name:'К журналу'})).toBeVisible();
  expect(edit.y+edit.height).toBeLessThan(x.y);
  expect(await detail.evaluate(el=>getComputedStyle(el).borderTopWidth)).toBe('1px');
  const write = await page.locator('#sectionHead .sectionRow').boundingBox();
  expect(write.x+write.width).toBeLessThanOrEqual(1680);
  expect(Math.abs(write.x-card.x)).toBeLessThanOrEqual(2);
  await page.screenshot({path:info.outputPath('journal-dark-desktop.png')});
  await page.getByRole('button',{name:'К журналу'}).click();
  await expect(page.locator('#wk [data-card=qa-lift]')).toBeFocused();
  await page.goForward();
  await expect(detail).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(detail.locator('[data-ed=qa-lift]')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({path:info.outputPath('journal-dark-mobile.png')});
  expect(repo.puts).toHaveLength(0);
});
