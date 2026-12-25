import {test, expect, withToken, openStrengthList} from './fixtures.js';

test.describe('карточка упражнения', () => {
  test('«Изменить» в таблице правит только эту запись, не всю тренировку', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#growth');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    // R-01: в карточке семейства — вся история (и «Ягодичный мост (тренажёр)»); правим именно «Ягодичный мост»
    const btn = page.locator('#detail [data-ie][data-iex="Ягодичный мост"]').first();
    const wid = await btn.getAttribute('data-ie');
    const before = structuredClone(repo.data.workouts.find(w => w.id === wid));
    await btn.click();
    await expect(page.locator('#iev')).toBeVisible();
    await expect(page.locator('#ievt')).toHaveText('Ягодичный мост');
    await page.locator('#ie_w').fill('77,5');
    await page.locator('#ie_r').fill('9');
    await page.locator('#ieform button[type=submit]').click();
    await expect(page.locator('#iev')).toBeHidden();
    await expect.poll(() => repo.data.workouts.find(w => w.id === wid)?.items.find(i => i.ex === 'Ягодичный мост')?.w).toBe(77.5);
    const after = repo.data.workouts.find(w => w.id === wid);
    expect(after.items.length).toBe(before.items.length);
    for (const [k, it] of after.items.entries()) if (it.ex !== 'Ягодичный мост') expect(it).toEqual(before.items[k]);
  });

  test('запись можно удалить из тренировки с отменой', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#growth');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    const n = await page.locator('#detail tbody tr').count();
    await page.locator('#detail [data-ie]').first().click();
    // по макету «Изменить запись» ссылка удаления видна сразу, не внутри «Ещё»
    await expect(page.locator('#ie_del')).toBeVisible();
    await expect(page.locator('#ieform .iefoot button')).toHaveCount(2);
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('#ie_del').click();
    await expect(page.locator('#detail tbody tr')).toHaveCount(n);
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#ie_del').click();
    await expect(page.locator('#detail tbody tr')).toHaveCount(n - 1);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(page.locator('#detail tbody tr')).toHaveCount(n);
  });

  test('график: точки — сила за тренировку, линия — тренд, без ложных нулей', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
    await openStrengthList(page);
    await page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first().click();
    await expect(page.locator('#detail .legend')).toContainText('тренд');
    await expect(page.locator('#ch path[stroke="var(--acc)"]')).toHaveCount(1);
    expect(await page.locator('#ch circle').count()).toBeGreaterThan(3);
    const labels = await page.locator('#ch text[font-weight="700"]').allTextContents();
    expect(labels).not.toContain('0');
  });

  test('новое упражнение из справочника с гантелями — вес «на руку» по умолчанию', async ({page, repo, errors}) => {
    await page.goto('/app/#journal');
    const past = page.locator('#tab-journal #jpast');
    if (!(await past.isVisible())) await page.locator('#tab-journal .jhead .xmore summary').click();
    await expect(past).toBeVisible();
    await past.click();
    await expect(page.locator('#ov')).toBeVisible();
    await page.locator('#rows .row select.exs').first().selectOption('Жим Арнольда');
    const one = page.locator('#rows .row [data-wt=one]').first();
    await expect(one).toHaveAttribute('aria-pressed', 'true');
    await expect(one).toHaveText('на 1 руку');
  });
});

test('A1.1: локальные поля и компактные действия редактора соответствуют упражнению',async ({page,repo})=>{
  await page.setViewportSize({width:320,height:568});
  const names=['Болгарские выпады','Боковые отведения','Жим гантелей 45°'];
  const items=names.map(ex=>({ex,wt:'arm',w:7.5,s:3,r:8,nd:2,n:'QA'}));
  const original=structuredClone(items);
  repo.data.workouts=[{id:'a11-item-form',date:'2026-12-17',gym:'QA',items}];
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  for(const [ii,ex] of names.entries()){
    // Use the real history row opener, independent of series/variant filters.
    await page.evaluate(({ii,ex})=>{
      const b=document.createElement('button');
      Object.assign(b.dataset,{ie:'a11-item-form',ii:String(ii),iex:ex});
      document.body.append(b);b.click();b.remove();
    },{ii,ex});
    const dlg=page.locator('#iev');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#ie_band')).toBeHidden();
    if(ii===0){
      await expect(dlg.locator('#ie_w_label')).toHaveText('Вес одной гантели, кг');
      await expect(dlg.locator('#ie_r_label')).toHaveText('Повторы на ногу');
      await expect(dlg.locator('#ie_load')).toHaveText('На рабочую ногу: 15 кг');
      await expect(dlg.locator('#ie_wtf')).not.toContainText('на 1 руку');
    }else{
      await expect(dlg.locator('#ie_wtf')).toBeHidden();
      await expect(dlg.locator('#ie_ndf')).toBeHidden();
    }
    const buttons=dlg.locator('.iefoot button');
    await expect(buttons).toHaveCount(2);
    for(const b of await buttons.all()) {
      const fits=await b.evaluate(el=>{
        const node=el.firstChild, range=document.createRange();
        range.selectNodeContents(node);
        const rect=el.getBoundingClientRect();
        return [...range.getClientRects()].every(r=>r.left>=rect.left&&r.right<=rect.right);
      });
      expect(fits).toBe(true);
    }
    await dlg.locator('#ie_cancel').click();
  }
  expect(repo.puts).toHaveLength(0);
  expect(repo.data.workouts[0].items).toEqual(original);
});

test('A1.1: ручная форма показывает рассчитанный вес ноги, а не руки',async ({page,repo})=>{
  repo.data.workouts=[{id:'a11-manual',date:'2026-12-10',gym:'QA',items:[
    {ex:'Боковые отведения',wt:'total',w:12,s:3,r:15},
    {ex:'Болгарские выпады',w:7.5,wt:'arm',nd:2,s:3,r:8},
  ]}];
  await withToken(page);
  await page.goto('/app/#journal');
  const past=page.locator('#tab-journal #jpast');
  if(!(await past.isVisible()))await page.locator('#tab-journal .jhead .xmore summary').click();
  await past.click();
  const row=page.locator('#rows .row').first();
  await row.locator('.exs').selectOption('Болгарские выпады');
  await row.locator('.fw').fill('7,5');
  await row.locator('[data-fnd="2"]').click();
  await expect(row.locator('.fwl')).toHaveText('Вес одной гантели, кг');
  await expect(row.locator('.frl')).toHaveText('Повторы на ногу');
  await expect(row.locator('.fload')).toHaveText('На рабочую ногу: 15 кг');
  await expect(row.locator('.fl')).toBeHidden();
  await row.locator('.exs').selectOption('Боковые отведения');
  await expect(row.locator('.fwt,.fnd')).toHaveCount(2);
  for(const options of await row.locator('.fwt,.fnd').all())await expect(options).toBeHidden();
  await expect(row.locator('.fwl')).toHaveText('Вес на руку');
  expect(repo.puts).toHaveLength(0);
});
