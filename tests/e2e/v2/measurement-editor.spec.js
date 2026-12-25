import {test,expect, revealRecord} from '../fixtures.js';

const date='2026-12-10',id='qa-extent-a';
const text={
  ru:['Изменить замер','Сохранить','Одно бедро, см'],
  en:['Edit measurement','Save','One thigh, cm'],
  de:['Messung bearbeiten','Speichern','Ein Oberschenkel, cm'],
};
const queued=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));
async function setup(page,repo,{width,height,lang,theme,entry}){
  await page.setViewportSize({width,height});
  repo.data={workouts:[],body:entry?[entry]:[],muscles:{},machines:[],profile:{},food:[],water:{}};
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['localhost','127.0.0.1','api.github.com'].includes(u.hostname)?route.fallback():route.abort();
  });
  await page.addInitScript(({lang,theme})=>{
    for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:theme,'t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
  },{lang,theme});
  await page.clock.setFixedTime(new Date(date+'T12:00:00Z'));
  await page.goto('/test/app/#body');
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await expect(page.locator('#splash')).toHaveCount(0);
}

for(const [lang,theme,width,height] of [['ru','dark',320,568],['en','light',390,844],['de','dark',768,1024]]){
  test('UX15 archive measurement editor '+lang+'/'+width,async({page,repo,errors},info)=>{
    const entry={id,date,w:61.876,waist:68.125,hips:null,thigh:null,n:'QA исходная заметка'};
    await setup(page,repo,{width,height,lang,theme,entry});
    const [title,saveText,thighName]=text[lang],opener=page.locator('#btb [data-be="'+id+'"]');
    await revealRecord(page,opener);
    await opener.press('Enter');
    const dialog=page.locator('#bv'),form=dialog.locator('#bform'),heading=dialog.locator('#bvt');
    const d=form.locator('#b_d'),w=form.locator('#b_w'),a=form.locator('#b_a'),h=form.locator('#b_h'),n=form.locator('#b_n');
    const save=form.getByRole('button',{name:saveText,exact:true}),more=form.locator('#bmore > summary');
    await expect(dialog).toBeVisible();
    await expect(heading).toHaveText(title);
    await expect(d).toHaveAttribute('type','date');
    await expect(w).toHaveAttribute('inputmode','decimal');
    await expect(h).toHaveValue('');
    await expect(form.getByRole('textbox',{name:thighName,exact:true})).toHaveValue('');
    await expect(form.locator('#bmore')).not.toHaveAttribute('open','');
    await expect(n).toHaveValue(entry.n);
    const pos=(el)=>el.boundingBox();
    const [sheet,head,close,dBox,wBox,aBox,nBox,moreBox,sBox]=await Promise.all([
      pos(form),pos(heading),pos(form.locator('.x')),pos(d),pos(w),pos(a),pos(n),pos(more),pos(save),
    ]);
    expect(head.x>=close.x+close.width||head.x+head.width<=close.x).toBe(true);
    expect(Math.abs(wBox.y-aBox.y)).toBeLessThanOrEqual(1);
    // На телефоне «Сохранить» во всю ширину, на компьютере по макету 31:685 у правого края полей.
    if(width<600)expect(Math.abs(dBox.width-sBox.width)).toBeLessThanOrEqual(1);
    else expect(Math.abs(dBox.x+dBox.width-sBox.x-sBox.width)).toBeLessThanOrEqual(1);
    expect(moreBox.y).toBeGreaterThan(nBox.y); // порядок по макету «Новый замер»
    for(const b of [dBox,wBox,aBox,nBox,moreBox,sBox,close]){
      expect(Math.min(b.width,b.height)).toBeGreaterThanOrEqual(44);
    }
    if(width<600)expect(Math.abs(sheet.y+sheet.height-height)).toBeLessThanOrEqual(1);
    else expect(Math.abs(sheet.y+sheet.height/2-height/2)).toBeLessThanOrEqual(1);
    expect(await form.evaluate(f=>f.scrollWidth===f.clientWidth)).toBe(true);
    const [scrollport,footer]=await Promise.all([pos(form.locator('.ux-measurement-fields')),pos(form.locator('.dfoot'))]);
    expect(scrollport.y+scrollport.height).toBeLessThanOrEqual(footer.y);
    await page.screenshot({path:info.outputPath('measurement-editor.png')});
    await n.scrollIntoViewIfNeeded();
    expect(await n.evaluate(input=>{
      const b=input.getBoundingClientRect(),target=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
      return target===input;
    })).toBe(true);
    await a.fill('70,25');
    await a.press('Enter');
    await expect(dialog).toBeVisible();await expect(h).toBeFocused();
    expect(await queued(page)).toEqual([]);
    await more.press('Enter');
    await expect(form.locator('#bx_arm')).toBeVisible();
    await form.locator('#bx_arm').fill('29.5');
    await page.keyboard.press('Escape');
    const leave=page.locator('#leave');
    await leave.locator('[value=stay]').click();
    await expect(form.locator('#bx_arm')).toHaveValue('29.5');
    await form.locator('#bcancel').click();
    await leave.locator('[value=leave]').click();
    await expect(dialog).toBeHidden();await expect(opener).toBeFocused();
    expect(await queued(page)).toEqual([]);
    await opener.click();
    await expect(form.locator('#bmore')).not.toHaveAttribute('open','');
    await expect(a).toHaveValue(lang==='en'?'68.13':'68,13');
    await a.fill('70,25');await n.fill('QA новая заметка');
    await save.click();await expect(dialog).toBeHidden();
    expect(await queued(page)).toEqual([{t:'bup',m:{...entry,waist:70.25,n:'QA новая заметка'}}]);
    await page.reload();await expect(page.locator('#splash')).toHaveCount(0);
    await expect(opener).toHaveCount(1);
    await revealRecord(page,opener);
    await opener.click();await expect(a).toHaveValue(lang==='en'?'70.25':'70,25');
    await expect(n).toHaveValue('QA новая заметка');
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}

test('UX15 details remain editable; failed local write keeps the validated edit open',async({page,repo,errors})=>{
  const entry={id,date,w:null,waist:70.125,hips:null,thigh:null,n:'',calf:31.567,arm:29};
  await setup(page,repo,{width:390,height:844,lang:'ru',theme:'light',entry});
  await revealRecord(page,page.locator('[data-be="'+id+'"]'));
  await page.locator('[data-be="'+id+'"]').click();
  const editor=page.locator('#bv'),save=editor.locator('[type=submit]'),arm=editor.locator('#bx_arm');
  await expect(editor.locator('#bmore')).toHaveAttribute('open','');
  await expect(editor.locator('#b_w')).toHaveValue('');
  await expect(editor.locator('#bx_calf')).toHaveValue('31,57');
  await arm.fill('0');
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    window.measurementFailureHits=0;
    Storage.prototype.setItem=function(k,v){
      // Intercept the app contract before its existing isolated-profile wrapper prefixes raw writes.
      if(this===localStorage&&k==='lia_pend'){
        window.measurementFailureHits++;
        throw new DOMException('Synthetic quota failure','QuotaExceededError');
      }
      return set.call(this,k,v);
    };
    window.releaseMeasurementFailure=()=>{Storage.prototype.setItem=set;};
  });
  await save.click();
  expect(await page.evaluate(()=>window.measurementFailureHits)).toBe(1);
  await expect(editor.getByRole('alert')).toHaveText('Не удалось сохранить на устройстве');
  await expect(editor).toBeVisible();await expect(arm).toHaveValue('0');
  expect(await queued(page)).toEqual([]);
  await page.evaluate(()=>window.releaseMeasurementFailure());
  await save.click();await expect(editor).toBeHidden();
  expect(await queued(page)).toEqual([{t:'bup',m:{...entry,arm:0}}]);
  expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
});
