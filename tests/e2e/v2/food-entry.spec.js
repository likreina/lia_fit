import {test,expect} from '../fixtures.js';

const date='2026-12-10',id='qa-meal',name='Гречка, варёная';
const lex={
  ru:['Порция, г','Ужин','Перекус','Сохранить','Калории порции','Удалить','Вернуть','Укажи калории порции'],
  en:['Portion, g','Dinner','Snack','Save','Calories per portion','Delete','Undo','Enter the calories per portion'],
  de:['Portion, g','Abendessen','Zwischenmahlzeit','Speichern','Kalorien pro Portion','Löschen','Rückgängig','Gib die Kalorien pro Portion ein'],
};
const queue=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));

async function start(page,repo,{width,height,lang,theme,entry}){
  await page.setViewportSize({width,height});
  repo.data={workouts:[],body:[],muscles:{},machines:[],profile:{},food:[entry],
    water:{}};
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
  });
  await page.addInitScript(({lang,theme})=>{
    for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'})) localStorage.setItem(k,v);
  },{lang,theme});
  await page.clock.setFixedTime(new Date(date+'T12:00:00Z'));
  await page.goto('/test/app/#food');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}

for(const [lang,theme,width,height] of [['ru','dark',320,568],['en','light',390,844],['de','dark',320,568],['de','light',768,1024]]){
  test('UX20 archive meal editor '+lang+'/'+theme+'/'+width,async({page,repo,errors},info)=>{
    const entry={id,date,name,meal:'breakfast',g:60,k100:111.125,p100:5,f100:2,c100:17};
    await start(page,repo,{width,height,lang,theme,entry});
    const opener=page.locator('[data-fe="'+id+'"]'),editor=page.getByRole('dialog',{name,exact:true});
    const [portionName,dinnerName,snackName,saveName]=lex[lang];
    await opener.press('Enter');
    await expect(editor).toBeVisible();
    const heading=editor.locator('#fdvt');
    await expect(heading).toBeFocused();
    const titleBox=await heading.boundingBox(),closeBox=await editor.locator('.x').boundingBox();
    expect(titleBox.x>=closeBox.x+closeBox.width||titleBox.x+titleBox.width<=closeBox.x).toBe(true);
    await expect(editor.locator('#fd_q')).toBeHidden();
    await expect(editor.locator('#fd_k')).toBeHidden();
    const portion=editor.getByRole('textbox',{name:portionName,exact:true});
    const dinner=editor.getByRole('button',{name:dinnerName,exact:true});
    const snack=editor.getByRole('button',{name:snackName,exact:true});
    const save=editor.getByRole('button',{name:saveName,exact:true});
    await expect(portion).toHaveValue('60');
    expect(await editor.locator('#fdform').evaluate(f=>f.scrollWidth===f.clientWidth)).toBe(true);
    for(const hit of [portion,dinner,snack,save,editor.locator('#fd_del')]){
      const box=await hit.boundingBox();expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const box=await editor.locator('#fdform').boundingBox();
    // Match the archive's full-width primary action and bottom sheet, not a full-screen page.
    expect((await save.boundingBox()).width).toBeCloseTo((await portion.boundingBox()).width,0);
    if(width<600){
      expect(Math.abs(box.y+box.height-height)).toBeLessThanOrEqual(1);
      expect(box.y).toBeGreaterThanOrEqual(44);
    }else expect(Math.abs(box.y+box.height/2-height/2)).toBeLessThanOrEqual(1);
    await page.screenshot({path:info.outputPath('meal-editor.png')});
    await portion.fill('72,25');
    await portion.press('Enter');
    await expect(editor).toBeVisible();
    await expect(portion).not.toBeFocused();
    expect(await queue(page)).toEqual([]);
    await dinner.press('Space');
    await expect(dinner).toHaveAttribute('aria-pressed','true');
    await page.keyboard.press('Escape');
    const guard=page.locator('#leave');
    await expect(guard).toBeVisible();
    await guard.locator('[value=stay]').click();
    await expect(portion).toHaveValue('72,25');
    await expect(dinner).toHaveAttribute('aria-pressed','true');
    await editor.locator('#fd_cancel').click();
    await guard.locator('[value=leave]').click();
    await expect(editor).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await queue(page)).toEqual([]);
    await opener.click();
    await expect(portion).toHaveValue('60');
    await expect(dinner).toHaveAttribute('aria-pressed','false');
    await portion.fill('76.5');await snack.click();await save.press('Enter');
    await expect(editor).toBeHidden();
    expect(await queue(page)).toEqual([{t:'fup',e:{...entry,meal:'snack',g:76.5}}]);
    await page.reload();await expect(page.locator('#splash')).toHaveCount(0);
    await expect(opener).toHaveCount(1);
    await opener.click();
    await expect(portion).toHaveValue(lang==='en'?'76.5':'76,5');
    await expect(snack).toHaveAttribute('aria-pressed','true');
    expect(repo.puts).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('UX20 calories-only edit, validation, removal and exact Undo',async({page,repo,errors})=>{
  const entry={id,date,name:'QA <portion>',meal:'lunch',kcal:0};
  await start(page,repo,{width:390,height:844,lang:'ru',theme:'light',entry});
  const opener=page.locator('[data-fe="'+id+'"]'),editor=page.getByRole('dialog',{name:entry.name});
  await opener.click();
  const [,dinnerName,,saveName,energyName,deleteName,undoName,errorName]=lex.ru;
  const energy=editor.getByRole('textbox',{name:energyName,exact:true});
  const save=editor.getByRole('button',{name:saveName,exact:true});
  await expect(energy).toHaveValue('0');
  await expect(editor.locator('#fd_g')).toBeHidden();
  await energy.fill('');await save.click();
  await expect(editor.getByRole('alert')).toHaveText(errorName);
  expect(await queue(page)).toEqual([]);
  await energy.fill('0');
  await editor.getByRole('button',{name:dinnerName,exact:true}).click();
  await save.click();await expect(editor).toBeHidden();
  const next={...entry,meal:'dinner',kcal:0};
  expect(await queue(page)).toEqual([{t:'fup',e:next}]);
  await opener.click();await editor.getByRole('button',{name:deleteName,exact:true}).click();
  await expect(opener).toHaveCount(0);
  await page.locator('#msg').getByRole('button',{name:undoName,exact:true}).click();
  await expect(opener).toHaveCount(1);
  expect(await queue(page)).toEqual([{t:'fup',e:next},{t:'fdel',id},{t:'fup',e:next}]);
  expect(repo.puts).toEqual([]);
  expect(errors).toEqual([]);
});
