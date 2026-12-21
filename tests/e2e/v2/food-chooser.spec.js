import {test,expect} from '../fixtures.js';

const date='2026-12-10',yesterday='2026-12-09';
const text={
  ru:['Недавние','Мои','Рецепты','Без интернета доступны','Записать калории вручную'],
  de:['Zuletzt','Meine','Rezepte','Offline.','Kalorien manuell eingeben'],
};
const pending=page=>page.evaluate(()=>JSON.parse(localStorage['t:lia_pend']||'[]'));
async function start(page,repo,lang){
  await page.setViewportSize({width:320,height:568});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    return ['localhost','127.0.0.1','api.github.com','search.openfoodfacts.org','world.openfoodfacts.org'].includes(u.hostname)?route.fallback():route.abort();
  });
  repo.data={workouts:[],body:[],water:{},muscles:{},machines:[],food:[
    {id:'item-cals',date:yesterday,name:'QA manual source',meal:'snack',kcal:145},
    {id:'item-grams',date:yesterday,name:'QA saved item',meal:'dinner',g:65,k100:175,p100:1,f100:2,c100:3},
  ],profile:{recipes:[{id:'recipe-1',name:'QA local recipe',serv:2,items:[{name:'QA food',g:200,k100:150,p100:1,f100:2,c100:3}]}]}};
  await page.addInitScript(lang=>{
    for(const [k,v] of Object.entries({lia_lang:lang,lia_theme:lang==='ru'?'dark':'light','t:lia_disc':'1','t:lia_onb':'later'}))localStorage.setItem(k,v);
  },lang);
  await page.clock.setFixedTime(new Date(date+'T12:00:00Z'));
  await page.goto('/test/app/#food');
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
}
const catalog=/^https:\/\/(search|world)\.openfoodfacts\.org\//;
for(const lang of ['ru','de']){
  test('UX20 real chooser tabs, offline local search and manual record '+lang,async({page,context,repo,errors},info)=>{
    let requests=0;
    await start(page,repo,lang);
    await page.route(catalog,route=>{requests++;return route.fulfill({json:{hits:[]}})});
    await page.locator('[data-fadd=breakfast]').click();
    const form=page.locator('#fdform'),input=form.locator('#fd_q'),tips=form.locator('#fd_sug .fdo');
    await expect(input).toBeFocused();
    const switches=form.locator('#fd_sources button');
    await expect(switches).toHaveText(text[lang].slice(0,3));
    await expect(switches.first()).toHaveAttribute('aria-pressed','true');
    await expect(tips).toHaveCount(2);
    await form.getByRole('button',{name:text[lang][1],exact:true}).press('Space');
    await expect(tips).toHaveCount(1);
    await expect(tips.first()).toContainText('QA saved item');
    await form.getByRole('button',{name:text[lang][2],exact:true}).click();
    await expect(tips).toHaveCount(1);
    await expect(tips.first()).toContainText('QA local recipe');
    await expect(switches.last()).toBeFocused();
    expect(await switches.evaluateAll(nodes=>nodes.every(b=>b.offsetWidth>=44&&b.offsetHeight>=44))).toBe(true);
    expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('nutrition-chooser.png')});
    await tips.first().click();
    await expect(input).toHaveValue('QA local recipe');
    await expect(form.locator('#fd_g')).toHaveValue('100');
    await expect(form.locator('#fd_k')).toHaveValue('150');
    expect(await pending(page)).toEqual([]);
    await context.setOffline(true);
    await expect.poll(()=>page.evaluate(()=>navigator.onLine)).toBe(false);
    await input.fill('гречка, вар');await input.press('Enter');
    await expect(tips.first()).toContainText('Гречка, варёная');
    await expect(form.locator('#fd_off')).toContainText(text[lang][3]);
    expect(await pending(page)).toEqual([]);
    await form.getByRole('button',{name:text[lang][4],exact:true}).click();
    const kcal=form.locator('#fd_kc');await expect(kcal).toBeFocused();
    await expect(tips).toHaveCount(0);
    await input.fill('QA offline manual');
    await kcal.fill('113');
    await form.locator('button[type=submit]').click();
    await expect(form).toBeHidden();
    expect(await pending(page)).toEqual([{t:'fup',e:{name:'QA offline manual',meal:'breakfast',kcal:113,id:expect.any(String),date}}]);
    expect(requests).toBe(0);
    await context.setOffline(false);await page.reload();
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'QA offline manual',exact:true})).toHaveCount(1);
    expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
  });
}

test('UX20 pending public catalogue cannot alter manual layout after user switches modes',async({page,repo,errors})=>{
  await start(page,repo,'ru');
  let requests=0,release;
  const hold=new Promise(resolve=>{release=resolve});
  await page.route(catalog,async route=>{
    requests++;await hold;
    try{await route.fulfill({json:{hits:[{product_name:'QA late manufacturer',nutriments:{'energy-kcal_100g':400}}]}})}catch{/* canceled by the chooser */}
  });
  await page.locator('[data-fadd=snack]').click();
  const form=page.locator('#fdform');
  await form.locator('#fd_q').fill('QA manual entry');
  await expect.poll(()=>requests).toBe(1);
  await form.locator('#fd_quick').click();
  release();
  await expect(form.locator('#fd_kc')).toBeFocused();
  await form.locator('#fd_kc').fill('120');
  await form.locator('[type=submit]').click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('button',{name:'QA manual entry',exact:true})).toHaveCount(1);
  await expect(page.getByText('QA late manufacturer',{exact:true})).toHaveCount(0);
  expect((await pending(page))[0].e.kcal).toBe(120);
  expect(repo.puts).toEqual([]);expect(errors).toEqual([]);
});
