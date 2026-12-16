import {test,expect} from '../fixtures.js';

const apiPath='/repos/likreina/lia_fit-qa-data/contents/data.json';
const id='qa-ux07-inline-diff', beforeDate='2026-12-12', afterDate='2026-12-11';
const original={
  id,date:beforeDate,title:'QA Saved Training',gym:'QA Studio',dur:0,extension:{zero:0,keep:[false,null]},
  items:[
    {ex:'Болгарские выпады',s:2,r:8,w:23.5,wt:'arm',pi:'qa-p',nd:2,n:'QA unchanged',v:'QA variant one',extension:{row:1}},
    {ex:'Болгарские выпады',s:2,r:8,w:26.5,wt:'arm',pi:'qa-p',nd:1,n:'QA previous note',v:'QA variant two',extension:{row:2}},
    {ex:'Ягодичный мост',s:2,r:8,w:40,wt:'total',sets:[{w:40,r:8},{w:43,r:5}]},
  ],
};
const typedNote='QA <b>не HTML</b> '+('longsyntheticnote'.repeat(9));
const form=page=>page.locator('#ov #form');
const marker=(input,kind)=>input.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," f ")][1]')
  .locator('.workout-edit-diff[data-kind="'+kind+'"]');
const remoteRecord=repo=>repo.data.workouts[0];
const stored=page=>page.evaluate(id=>JSON.parse(localStorage.getItem('t:lia_fit_v1')||'[]').find(w=>w.id===id),id);
const pend=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('t:lia_pend')||'[]'));

async function openEditor(page,repo,lang,w,h){
  repo.data.workouts=[structuredClone(original)];
  repo.data.profile={sports:[{id:'strength'}]};
  await page.setViewportSize({width:w,height:h});
  await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));
  await page.addInitScript(l=>{
    localStorage.setItem('t:lia_tok','qa-workout-diff-fixture');
    localStorage.setItem('t:lia_onb','later');
    localStorage.setItem('t:lia_disc','1');
    localStorage.setItem('lia_lang',l);
    localStorage.setItem('lia_theme',l==='de'?'dark':'light');
  },lang);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='127.0.0.1'||u.hostname==='localhost'||(u.origin==='https://api.github.com'&&u.pathname===apiPath))return route.fallback();
    return route.abort();
  });
  await page.goto('/test/app/#journal');
  await expect(page.locator('html')).toHaveAttribute('data-channel','test');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  await expect.poll(()=>stored(page)).toEqual(original);
  await page.locator('#wk [data-card="'+id+'"]').press('Enter');
  const menu=page.locator('#workoutDetailActions #routeMore');
  if(await menu.isVisible()){
    await menu.press('Enter');
    const edit=page.locator('#routeMenu [data-ed="'+id+'"]');
    await expect(edit).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(form(page)).toBeVisible();
    return menu;
  }
  const edit=page.locator('#workoutDetailBody [data-ed="'+id+'"]');
  await edit.press('Enter');
  await expect(form(page)).toBeVisible();
  return edit;
}

const sizes=[[320,568],[768,1024],[1280,800]];
for(const [lang,before,after,dateName,weightNumber,startingWidth,startingHeight] of [
  ['ru','Было','Стало','Дата','26,50',320,568],
  ['en','Before','After','Date','26.50',768,1024],
  ['de','Vorher','Nachher','Datum','26,50',1280,800],
]){
  test('UX-07 · only actual draft fields get before and after · '+lang,async({page,repo,errors},info)=>{
    const opener=await openEditor(page,repo,lang,startingWidth,startingHeight);
    const edit=form(page), all=edit.locator('.workout-edit-diff');
    const date=edit.locator('#fd'), rows=edit.locator('#rows .row'), older=rows.nth(0), selected=rows.nth(1);
    const weight=selected.locator('.fw'), note=selected.locator('.fn');
    await expect(all).toHaveCount(0);
    await date.fill(afterDate);
    const dateDiff=marker(date,'date');
    const fmtDates=await page.evaluate(([lang,oldDate,newDate])=>{
      const formatter=new Intl.DateTimeFormat(lang==='en'?'en-GB':lang,{dateStyle:'medium',timeZone:'UTC'});
      return [oldDate,newDate].map(d=>formatter.format(new Date(d+'T00:00:00Z')));
    },[lang,beforeDate,afterDate]);
    await expect(dateDiff.locator('s')).toHaveText(fmtDates[0]);
    await expect(dateDiff.locator('strong')).toHaveText(fmtDates[1]);
    await expect(date).toHaveAccessibleName(dateName);
    await expect(date).toHaveAccessibleDescription(new RegExp(before+'.*'+after));
    await weight.fill(weightNumber);
    await expect(marker(weight,'weight')).toHaveCount(0); // Equivalent numeric formatting isn't a changed field.
    await weight.fill('0');
    const weightDiff=marker(weight,'weight');
    await expect(weightDiff.locator('s')).toHaveText(new RegExp('26[,.]5\\s*(кг|kg)'));
    await expect(weightDiff.locator('strong')).toHaveText(/^0\s*(кг|kg)$/);
    await expect(weight).toHaveAccessibleDescription(new RegExp(before+'.*'+after));
    await note.fill(typedNote);
    const noteDiff=marker(note,'note');
    await expect(noteDiff.locator('s')).toHaveText('QA previous note');
    await expect(noteDiff.locator('strong')).toHaveText(typedNote);
    await expect(noteDiff.locator('strong b')).toHaveCount(0);
    await expect(note).toHaveAccessibleDescription(new RegExp(before+'.*'+after));
    await expect(older.locator('.workout-edit-diff')).toHaveCount(0);
    await expect(all).toHaveCount(3);
    await expect(note).toBeFocused();
    expect(repo.puts).toHaveLength(0);
    expect(await pend(page)).toEqual([]);
    expect(await stored(page)).toEqual(original);

    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await expect(note).toBeFocused();
      const geometry=await edit.evaluate(root=>{
        const content=root.querySelector('.full-form-content').getBoundingClientRect();
        return {overflow:root.scrollWidth-root.clientWidth,diffs:[...root.querySelectorAll('.workout-edit-diff')].map(el=>{
          const r=el.getBoundingClientRect(), own=el.parentElement.getBoundingClientRect();
          return {w:r.width,actual:r.left>=content.left&&r.right<=content.right&&r.left>=own.left&&r.right<=own.right&&el.scrollWidth<=el.clientWidth};
        })};
      });
      expect(geometry.overflow).toBe(0);
      expect(geometry.diffs).toHaveLength(3);
      for(const diff of geometry.diffs){expect(diff.w).toBeGreaterThan(40);expect(diff.actual).toBe(true);}
      await noteDiff.scrollIntoViewIfNeeded();
      await expect(noteDiff).toBeInViewport({ratio:1});
      await expect(note).toHaveAccessibleDescription(new RegExp(before+'.*'+after));
      await page.screenshot({path:info.outputPath('inline-diff-'+width+'.png'),scale:'css'});
    }
    await page.setViewportSize({width:startingWidth,height:startingHeight});
    // Reverting one field removes its visual mark and description, not the other two.
    await date.fill(beforeDate);
    await expect(dateDiff).toHaveCount(0);
    await expect(date).not.toHaveAttribute('aria-describedby',/.+/);
    await expect(all).toHaveCount(2);
    await date.fill(afterDate);
    await expect(all).toHaveCount(3);

    await note.press('Escape');
    const leave=page.locator('#leave');
    await expect(leave).toBeVisible();
    await leave.locator('[value=stay]').press('Enter');
    await expect(note).toBeFocused();
    await expect(note).toHaveValue(typedNote);
    await expect(all).toHaveCount(3);

    if(lang==='ru'){
      await note.press('Escape');
      await leave.locator('[value=leave]').press('Enter');
      await expect(edit).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(opener).toBeInViewport({ratio:1});
      await expect.poll(()=>opener.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
      })).toBe(true);
      await expect(all).toHaveCount(0);
      expect(repo.puts).toHaveLength(0);
      expect(await stored(page)).toEqual(original);
      expect(await pend(page)).toEqual([]);

      await opener.press('Enter');
      await expect(edit).toBeVisible();
      await expect(note).toHaveValue('QA previous note');
      await expect(weight).toHaveValue('26,5');
      await expect(date).toHaveValue(beforeDate);
      await expect(all).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(edit).toBeHidden();
      await expect(leave).toBeHidden();
      await expect(opener).toBeFocused();

      // The existing neighboring measurement dialog keeps its own return target.
      await page.goto('/test/app/#body');
      await expect(page.locator('#splash')).toHaveCount(0);
      const add=page.locator('#add');
      await add.press('Enter');
      const measurement=page.locator('#bv');
      await expect(measurement).toBeVisible();
      await expect(measurement.locator('.workout-edit-diff')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(measurement).toBeHidden();
      await expect(add).toBeFocused();
      expect(repo.puts).toHaveLength(0);
      expect(await pend(page)).toEqual([]);
    }else{
      await edit.locator('button[type=submit]').press('Enter');
      await expect(edit).toBeHidden();
      await expect.poll(()=>repo.puts.length).toBe(1);
      const expected=structuredClone(original);
      expected.date=afterDate;
      expected.items[1].w=0;
      expected.items[1].n=typedNote;
      expect(JSON.stringify(remoteRecord(repo))).toBe(JSON.stringify(expected));
      await page.reload();
      await expect(page.locator('#splash')).toHaveCount(0);
      await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
      expect(await stored(page)).toEqual(expected);
      expect(await pend(page)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test('UX-07 · unsupported item correction is not presented as a pending value',async({page,repo,errors})=>{
  await openEditor(page,repo,'ru',320,568);
  const edit=form(page), weight=edit.locator('#rows .row').last().locator('.fw');
  await weight.fill('44,5');
  await expect(marker(weight,'weight')).toHaveCount(0);
  await expect(weight).not.toHaveAttribute('aria-describedby',/.+/);
  await edit.locator('button[type=submit]').press('Enter');
  await expect(edit.locator('#ferr')).toContainText('сохранены отдельные подходы');
  await expect(weight).toBeFocused();
  expect(await stored(page)).toEqual(original);
  expect(await pend(page)).toEqual([]);
  expect(repo.puts).toHaveLength(0);
  expect(errors).toEqual([]);
});
