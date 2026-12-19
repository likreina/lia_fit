import {test,expect} from '../fixtures.js';

async function setup(page,repo,width,lang){
  await page.setViewportSize({width,height:width===320?568:844});
  repo.data.workouts=[];
  await page.addInitScript(lang=>{
    localStorage.setItem('lia_lang',lang);
    for(const p of ['', 't:']){
      localStorage.setItem(p+'lia_tok','qa-ux19-no-results');
      localStorage.setItem(p+'lia_onb','later');localStorage.setItem(p+'lia_disc','1');
    }
  },lang);
  await page.goto('/app/#library');await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
}
for(const [width,lang,label] of [[320,'ru','Сбросить фильтры'],[390,'de','Filter zurücksetzen']]){
  test(`empty filtered results recover known matches without losing search/history · ${lang}`,async({page,repo,errors})=>{
    await setup(page,repo,width,lang);
    const q=page.locator('#lq');
    await q.fill('ягодичный мост');
    await expect(page.locator('#llist [data-library-open]').first()).toBeVisible();
    if (await page.locator('#libraryFilterToggle').isVisible()) await page.locator('#libraryFilterToggle').click();
    await page.locator('#leq').selectOption('db');
    const box=page.locator('#llist .ux19-library-empty');
    const reset=box.getByRole('button',{name:label,exact:true});
    await expect(reset).toBeVisible();
    await expect(page.locator('#llist [data-library-open]')).toHaveCount(0);
    const historyLength=await page.evaluate(()=>history.length);
    await expect(page).toHaveURL(/equipment=db/);
    await reset.focus();await page.keyboard.press('Enter');
    await expect(q).toHaveValue('ягодичный мост');
    await expect(page.locator('#leq')).toHaveValue('');
    await expect(page).not.toHaveURL(/equipment=/);
    await expect(page).toHaveURL(/q=/);
    expect(await page.evaluate(()=>history.length)).toBe(historyLength);
    const result=page.locator('#llist [data-library-open]').first();
    await expect(result).toBeFocused();
    await result.press('Enter');
    await expect(page.locator('#tqv')).toBeVisible();
    await page.goBack();await expect(result).toBeFocused();await expect(q).toHaveValue('ягодичный мост');
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
test('an unknown query offers editing, not an unrelated exercise',async({page,repo,errors})=>{
  await setup(page,repo,390,'en');
  const query='ZZZ no match QA';
  const q=page.locator('#lq');
  await q.fill(query);
  const box=page.locator('#llist .ux19-library-empty');
  const edit=box.getByRole('button',{name:'Edit search',exact:true});
  await expect(edit).toBeVisible();
  await expect(box.getByRole('button',{name:'Reset filters',exact:true})).toHaveCount(0);
  await expect(page.locator('#llist [data-library-open]')).toHaveCount(0);
  await edit.focus();await page.keyboard.press('Enter');
  await expect(q).toBeFocused();await expect(q).toHaveValue(query);
  expect(await q.evaluate(el=>[el.selectionStart,el.selectionEnd])).toEqual([0,query.length]);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
