import {test,expect} from '../fixtures.js';

const bridge='Ягодичный мост', squat='Присед со штангой', hack='Гакк-присед';
async function open(page,repo,width,lang){
  await page.setViewportSize({width,height:width===320?568:844});
  await page.addInitScript(lang=>{
    localStorage.setItem('lia_lang',lang);
    localStorage.setItem('lia_theme',lang==='de'?'dark':'light');
    for(const p of ['', 't:']){
      localStorage.setItem(p+'lia_tok','qa-ux19-media');
      localStorage.setItem(p+'lia_onb','later');localStorage.setItem(p+'lia_disc','1');
    }
  },lang);
  await page.goto('/app/#library');
  await expect(page.locator('#splash')).toBeHidden();
  await expect(page.locator('#st')).toHaveAttribute('data-sync','synced');
  expect(repo.puts).toHaveLength(0);
}
async function show(page,ex,query){
  await page.locator('#lq').fill(query);
  const opener=page.locator(`#llist [data-library-open="${ex}"]`);
  await opener.click();
  const card=page.locator('#tqv');
  await expect(card).toBeVisible();
  return {card,opener,more:card.locator('#exerciseDetailMore'),menu:card.locator('#exerciseDetailActions')};
}
async function keyboardMenu(page,more,menu,count){
  await expect(more).toBeVisible();
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link')).toHaveCount(count);
  if(!await menu.getByRole('link').first().evaluate(link=>link===document.activeElement))await page.keyboard.press('Tab');
  await expect(menu.getByRole('link').first()).toBeFocused();
}
for(const [width,lang,failure] of [
  [320,'ru','Не удалось загрузить иллюстрацию. Подсказки по технике и ссылки остаются доступны.'],
  [1280,'de','Die Illustration konnte nicht geladen werden. Hinweise zur Technik und Links bleiben verfügbar.'],
]){
  test(`broken local illustration does not offer a dead keyboard link and recovers across cards · ${lang}`,async({page,repo,errors})=>{
    let blocked=0,external=0;
    await page.route(/https:\/\/(?:www\.)?youtube\.com\//,route=>{external++;return route.abort()});
    await page.route('**/assets/img/ex/hip-thrust.webp*',route=>{blocked++;return route.abort('failed')});
    await open(page,repo,width,lang);
    const {card,opener,more,menu}=await show(page,bridge,'ягодичный мост');
    const figure=card.locator('#tqill');
    await figure.scrollIntoViewIfNeeded();
    await expect(figure.getByText(failure,{exact:true})).toBeVisible();
    await expect(figure.getByRole('link')).toHaveCount(0);
    await expect(card.locator('#tqinfo .tqc li').first()).toBeVisible();
    await expect(card.locator('#tq_lbl')).toBeVisible();
    await keyboardMenu(page,more,menu,1);
    await expect(menu.getByRole('link')).toHaveAttribute('href',/^https:\/\/www\.youtube\.com\/results\?/);
    await page.keyboard.press('Escape');await expect(menu).toBeHidden();await expect(more).toBeFocused();
    await card.getByRole('tab',{name:lang==='de'?'Muskeln':'Мышцы',exact:true}).click();
    await expect(figure).toBeHidden();await expect(more).toBeHidden();
    await expect(card.locator('#tqbody .bm.hot').first()).toBeVisible();
    await page.keyboard.press('Escape');await expect(card).toBeHidden();await expect(opener).toBeFocused();
    await show(page,squat,'присед со штангой');
    await expect(figure.getByText(failure,{exact:true})).toBeHidden();
    await expect(figure.getByRole('link')).toBeVisible();
    await expect.poll(()=>figure.locator('img').evaluate(i=>i.naturalWidth)).toBeGreaterThan(0);
    await keyboardMenu(page,more,menu,2);
    expect(blocked).toBeGreaterThan(0);expect(external).toBe(0);
    expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
  });
}
test('catalogue without an illustration is not a load error and retains keyboard YouTube access',async({page,repo,errors})=>{
  await open(page,repo,390,'en');
  const {card,more,menu}=await show(page,hack,'гакк');
  await expect(card.locator('#tqill')).toBeHidden();
  await expect(card.getByText('The illustration could not be loaded.',{exact:false})).toHaveCount(0);
  await keyboardMenu(page,more,menu,1);
  await expect(menu.getByRole('link')).toHaveAttribute('href',/^https:\/\/www\.youtube\.com\/results\?/);
  expect(repo.puts).toHaveLength(0);expect(errors).toHaveLength(0);
});
