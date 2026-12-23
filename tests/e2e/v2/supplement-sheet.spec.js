import {test,expect} from '../fixtures.js';

const day='2026-12-10';
const names={
  ru:['Пока ничего не добавлено','Добавить','Новая добавка','Изменить добавку','Отмена','Вернуть'],
  de:['Keine Präparate','Hinzufügen','Neues Präparat','Präparat bearbeiten','Abbrechen','Rückgängig'],
};
const cache=page=>page.evaluate(()=>localStorage['t:lia_supps']??null);
for(const [lang,theme,width,height] of [['ru','dark',320,568],['de','light',390,844]]){
  test('Archive 06 supplement empty sheet, real marks and undo '+lang,async({page,repo,errors},info)=>{
    await page.setViewportSize({width,height});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
    });
    repo.data={workouts:[],body:[],water:{},muscles:{},machines:[],food:[],profile:{}};
    await page.addInitScript(({lang,theme})=>{
      for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
    },{lang,theme});
    await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
    await page.goto('/test/app/#supps');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const [emptyName,addLabel,addTitle,editTitle,cancelLabel,undoLabel]=names[lang];
    const tab=page.locator('#tab-supps'),empty=tab.locator('#sp_list');
    const form=page.locator('#sp_form'),dialog=page.locator('#sp_editor');
    const saved=await cache(page);
    await page.screenshot({path:info.outputPath('supplements-before-or-empty.png')});
    await expect(form).toBeHidden();
    await expect(empty.getByText(emptyName,{exact:true})).toBeVisible();
    const add=empty.getByRole('button',{name:addLabel,exact:true});
    const box=await add.boundingBox();expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
    await add.press('Enter');
    await expect(dialog).toHaveAccessibleName(addTitle);
    const input=form.locator('#sp_n'),quantity=form.locator('#sp_d');
    await expect(input).toBeFocused();
    await input.fill('QA discarded');await input.press('Enter');expect(await cache(page)).toBe(saved);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();await expect(add).toBeFocused();expect(await cache(page)).toBe(saved);
    await add.click();
    await expect(input).toHaveValue('');await input.fill('QA entry');await quantity.fill('QA amount');
    // 2026-12-10 — четверг: снимаем пятницу, сегодняшний приём должен остаться.
    await form.locator('[data-spw="5"]').click();
    await expect(form.locator('[data-spw="5"]')).toHaveAttribute('aria-pressed','false');
    const save=form.locator('[type=submit]'),cancel=form.locator('#sp_cancel'),fields=form.locator('.ux-supp-fields');
    const actionReachable=button=>button.evaluate(el=>{
      const b=el.getBoundingClientRect();
      return b.width>=44&&b.height>=44&&b.bottom<=innerHeight&&el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    });
    expect(await actionReachable(save)).toBe(true);expect(await actionReachable(cancel)).toBe(true);
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    const sheet=await dialog.evaluate(el=>{
      const style=getComputedStyle(el);
      return {top:parseFloat(style.borderTopLeftRadius),bottom:style.borderBottomRightRadius,shadow:getComputedStyle(el.querySelector('form')).boxShadow};
    });
    expect(sheet.top).toBeGreaterThan(0);expect(sheet.bottom).toBe('0px');expect(sheet.shadow).toBe('none');
    await page.screenshot({path:info.outputPath('supplements-editor.png')});
    const fieldBox=await fields.boundingBox(),actionBox=await save.boundingBox();
    expect(fieldBox.y+fieldBox.height).toBeLessThanOrEqual(actionBox.y);
    if(width===320){
      expect(await fields.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
      const initialTop=await fields.evaluate(el=>el.scrollTop);
      if(info.project.use.hasTouch){
        await expect(fields).toHaveCSS('overflow-y',/auto|scroll/);
        await fields.locator('#sp_note').evaluate(el=>el.scrollIntoView({block:'end'}));
      }else{
        await page.mouse.move(fieldBox.x+fieldBox.width/2,fieldBox.y+fieldBox.height/2);
        await page.mouse.wheel(0,620);
      }
      await expect.poll(()=>fields.evaluate(el=>el.scrollTop)).toBeGreaterThan(initialTop);
    }
    const note=form.locator('#sp_note');
    await note.fill('QA note');await expect(note).toBeFocused();
    expect(await actionReachable(save)).toBe(true);
    await save.click();
    await expect(dialog).toBeHidden();
    const initial=JSON.parse(await cache(page));expect(initial.list).toHaveLength(1);
    const stored=initial.list[0];expect(stored).toMatchObject({name:'QA entry',dose:'QA amount',times:['am'],note:'QA note',days:[1,2,3,4,6,7]});
    const mark=tab.locator('[data-spk="'+stored.id+'"][data-spt2=am]');
    await mark.press('Space');await expect(mark).toBeFocused();await expect(mark).toHaveAttribute('aria-pressed','true');
    expect(JSON.parse(await cache(page)).log[day][stored.id]).toEqual(['am']);
    await page.reload();await expect(page.locator('#splash')).toHaveCount(0);
    await expect(mark).toHaveAttribute('aria-pressed','true');
    await mark.press('Space');await expect(mark).toBeFocused();await expect(mark).toHaveAttribute('aria-pressed','false');
    expect(JSON.parse(await cache(page)).log[day][stored.id]).toEqual([]);
    const edit=tab.locator('[data-spe="'+stored.id+'"]');
    await edit.click();await expect(dialog).toHaveAccessibleName(editTitle);
    await expect(quantity).toHaveValue('QA amount');await quantity.fill('QA unsaved');
    await form.getByRole('button',{name:cancelLabel,exact:true}).click();
    await expect(dialog).toBeHidden();await expect(edit).toBeFocused();
    expect(JSON.parse(await cache(page)).list[0]).toEqual(stored);
    await tab.locator('[data-spd="'+stored.id+'"]').click();
    await expect(empty.getByText(emptyName,{exact:true})).toBeVisible();
    await page.locator('#msg').getByRole('button',{name:undoLabel,exact:true}).click();
    expect(JSON.parse(await cache(page)).list).toEqual([stored]);
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}
