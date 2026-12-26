import {test,expect,withToken,workoutAction} from '../fixtures.js';

for(const [lang,title,save,close] of [
  ['ru','Прошедшая тренировка','Сохранить','Закрыть'],
  ['en','Past workout','Save','Close'],
  ['de','Vergangenes Training','Speichern','Schließen'],
]) for(const theme of ['light','dark']){
  test('UX-02 · полноэкранная запись '+lang+' '+theme,async({page,repo,errors},info)=>{
    test.skip(info.project.name==='mobile','Браузерная раскладка одинаковых точных размеров проверяется один раз');
    await page.addInitScript(([language,color])=>{
      localStorage.setItem('lia_lang',language);
      localStorage.setItem('lia_theme',color);
    },[lang,theme]);
    await page.goto('/app/?demo#journal?form=workout');
    const modal=page.locator('#ov'), header=modal.locator('.full-form-bar');
    const heading=header.locator('h2'), saveButton=header.getByRole('button',{name:save,exact:true});
    await expect(modal).toBeVisible({timeout:25000});
    await expect(heading).toHaveText(title);
    await expect(modal.locator('button[type=submit]')).toHaveCount(1);
    await expect(modal.getByRole('button',{name:close,exact:true})).toHaveCount(1);
    await expect(page.locator('#dock')).toBeHidden();
    for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,800]]){
      await page.setViewportSize({width,height});
      await modal.locator('#form').evaluate(form=>form.scrollTop=form.scrollHeight);
      const [action,x]=await Promise.all([saveButton.boundingBox(),header.locator('#cancel').boundingBox()]);
      expect(Math.min(action.width,action.height,x.width,x.height)).toBeGreaterThanOrEqual(44);
      if(width>=1024){
        // Макет 29:262: окно по центру, крестик справа вверху, «Сохранить» справа внизу и всегда на экране.
        const box=await modal.locator('#form').boundingBox();
        expect(box.width).toBeLessThan(width/2+80);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y+box.height).toBeLessThanOrEqual(height);
        expect(x.y).toBeLessThan(box.y+60);
        expect(x.x+x.width).toBeGreaterThan(box.x+box.width-40);
        expect(action.y+action.height).toBeLessThanOrEqual(box.y+box.height);
        expect(action.x+action.width).toBeGreaterThan(box.x+box.width-40);
      }else{
        expect((await header.boundingBox()).y).toBeCloseTo(0,0);
        expect(x.x+x.width).toBeLessThanOrEqual(action.x);
      }
      expect(action.x+action.width).toBeLessThanOrEqual(width);
      expect(await modal.locator('#form').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
      const watch=modal.locator('.fwatch');
      const [fieldset,legend]=await Promise.all([watch.boundingBox(),watch.locator('legend').boundingBox()]);
      expect(legend.x).toBeGreaterThanOrEqual(fieldset.x-1);
      expect(legend.x+legend.width).toBeLessThanOrEqual(fieldset.x+fieldset.width+1);
      const overflow=await modal.locator('.row .top2 select').evaluateAll(selects=>selects.some(select=>{
        const box=select.getBoundingClientRect(), parent=select.parentElement.getBoundingClientRect();
        return box.right>parent.right+1 || box.left<parent.left-1;
      }));
      expect(overflow).toBe(false);
    }
    await header.locator('#cancel').click();
    await expect(modal).toBeHidden();
    await expect(page).toHaveURL(/#journal$/);
    expect(repo.puts).toHaveLength(0);
  });
}

test('UX-02 · × и история: не терять изменения до подтверждения',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#journal');
  const modal=page.locator('#ov'), open=page.locator('#add'), field=modal.locator('#fdur');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await open.click();
  await expect(modal).toBeVisible();
  await field.fill('57');
  await field.press('Enter');
  await expect(modal).toBeVisible();
  await page.locator('#cancel').click();
  const leave=page.locator('#leave');
  await expect(leave).toBeVisible();
  await leave.locator('[value=stay]').click();
  await expect(field).toHaveValue('57');
  await page.goBack();
  await expect(leave).toBeVisible();
  await leave.locator('[value=leave]').click();
  await expect(modal).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await expect(field).not.toHaveValue('57');
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · одна запись после повторной попытки, ошибка не выдаёт квитанцию',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  const original=repo.data.workouts.length;
  await page.locator('#wk [data-card]').first().click();
  await page.locator('#workoutDetailBody [data-cp]').click();
  const form=page.locator('#form'), action=form.locator('button[type=submit]');
  await form.locator('#fdur').fill('57');
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='lia_pend'){Storage.prototype.setItem=set;throw new DOMException('quota','QuotaExceededError');}
      return set.call(this,k,v);
    };
  });
  const state=await action.evaluate(el=>{
    el.click();el.click();
    return [el.textContent,el.form.getAttribute('aria-busy'),el.getAttribute('aria-disabled')];
  });
  expect(state).toEqual(['Сохраняю…','true','true']);
  await expect(form.locator('#ferr')).toHaveText('Не удалось сохранить на устройстве');
  await expect(form.locator('#fdur')).toHaveValue('57');
  await expect(action).toHaveText('Сохранить');
  await expect(page.locator('#msg')).not.toContainText('Тренировка записана');
  expect(repo.puts).toHaveLength(0);
  await action.click();
  await expect(form).toBeHidden();
  await expect.poll(()=>repo.puts.length).toBe(1);
  expect(repo.data.workouts).toHaveLength(original+1);
});

test('UX-02 · запись бега: кнопка × подтверждает отмену и сохраняет черновик при отказе',async({page,repo,errors})=>{
  await page.goto('/app/?demo#other');
  const form=page.locator('#aform'), header=page.locator('#sectionHead');
  await expect(header.locator('#sectionTitle')).toHaveText('Тренировка');
  await expect(header.locator('#routeBack')).toHaveAccessibleName('Закрыть');
  await expect(header.locator('#routeMore')).toBeHidden();
  await expect(header.locator('#a_save')).toBeVisible();
  await expect(form.locator('button[type=submit]')).toHaveCount(0);
  await form.locator('#a_min').fill('42');
  await header.locator('#routeBack').click();
  const leave=page.locator('#leave');
  await expect(leave).toBeVisible();
  await leave.locator('[value=stay]').click();
  await expect(form.locator('#a_min')).toHaveValue('42');
  await page.keyboard.press('Escape');
  await expect(leave).toBeVisible();
  await leave.locator('[value=leave]').click();
  await expect(page).toHaveURL(/#journal$/);
  await page.goto('/app/?demo#other');
  await expect(form.locator('#a_min')).toHaveValue('');
  expect(repo.puts).toHaveLength(0);
});

test('UX-02 · «Выйти» срабатывает, даже если окно открыли сразу после «Остаться»',async({page,errors})=>{
  await page.goto('/app/?demo#other');
  await page.locator('#aform #a_min').fill('42');
  await page.locator('#sectionHead #routeBack').click();
  const leave=page.locator('#leave');
  await expect(leave).toBeVisible();
  // Второй показ до того, как браузер доставил событие close от первого.
  await page.evaluate(()=>{document.querySelector('#leave [value=stay]').click();document.querySelector('#sectionHead #routeBack').click();});
  await expect(leave).toBeVisible();
  await leave.locator('[value=leave]').click();
  await expect(page).toHaveURL(/#journal$/);
  expect(errors).toEqual([]);
});

test('UX-02 · отмена правки бега после смены интенсивности не меняет запись',async({page,repo,errors})=>{
  const run={id:'qa-a1',date:'2026-12-10',type:'run',min:30,km:5,lvl:'mid'};
  repo.data.profile.acts=[run];
  await withToken(page);
  await page.goto('/app/#journal');
  await page.locator('#wk [data-card="activity:qa-a1"]').click();
  const detail=page.url();
  const edit=()=>workoutAction(page,'[data-aed="qa-a1"]');
  await (await edit()).click();
  await expect(page.locator('#aform [data-alvl=mid]')).toHaveAttribute('aria-pressed','true');
  await page.locator('#aform [data-alvl=high]').click();
  await page.locator('#routeBack').click();
  const leave=page.locator('#leave');
  await expect(leave).toBeVisible();
  await leave.locator('[value=leave]').click();
  await expect(page).toHaveURL(detail);
  await (await edit()).click();
  await expect(page.locator('#aform [data-alvl=mid]')).toHaveAttribute('aria-pressed','true');
  expect(repo.puts).toHaveLength(0);
});
