// A1.1 — только синтетический дневник, API GitHub подменяется фикстурой.
import {test,expect,withToken,chooseGrowth, openStrengthList} from './fixtures.js';
const ex='Болгарские выпады';
const diary=n=>Array.from({length:n},(_,i)=>({
  id:'history-'+i,date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),gym:'QA',
  items:[{iid:'row-'+i,ex,wt:'arm',v:'Вариант '+(i%5+1),s:3,r:8,w:7.5,extra:{keep:i}}],
}));
test('A1.1: Сегодня не разворачивает 354 строки; пять групп, диапазон, исключение, просмотр, отмена и одна запись',async({page,repo,errors})=>{
  const original=diary(354);
  repo.data.workouts=structuredClone(original);
  await withToken(page);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const card=page.locator('#todayClarify'),dlg=page.locator('#historyReview'),fix=page.locator('#fixv');
  await expect(card).toContainText('Записей: 354');
  await expect(card.locator('[data-ie]')).toHaveCount(0);
  await card.locator('[data-history=defer]').click();
  await expect(card.locator('[data-history=defer]')).toHaveCount(0);
  await card.locator('[data-history=open]').click();
  await expect(dlg.locator('[data-history=group]')).toHaveCount(5);
  await dlg.getByRole('button',{name:/Вариант 1/}).click();
  const p=dlg.locator('[data-history=preview]');
  await expect(p).toBeDisabled();
  await dlg.locator('[name=history-format][value=period]').check();
  await dlg.locator('[data-history-filter=start]').fill('2025-01-01');
  await dlg.locator('[data-history-filter=end]').fill('2025-01-11');
  await dlg.locator('[name=history-format][value=total]').check();
  await dlg.locator('#historyReviewExclusions summary').click();
  // V2 inputs default to 100% width; radio and checkbox controls must not push text off-screen.
  await expect.poll(()=>dlg.locator('.dlg').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(dlg.locator('[data-history-exclude]')).toHaveCount(3);
  await dlg.locator('[data-history-exclude=history-5]').uncheck();
  await p.click();
  await expect(fix.locator('tbody tr')).toHaveCount(2);
  await expect(fix.locator('#fixok')).toHaveText('Применить (2)');
  await fix.locator('#fixno').click();
  expect(repo.puts).toHaveLength(0);
  await p.click();
  await fix.locator('#fixok').click();
  await expect.poll(()=>repo.data.workouts[0].items[0].wt).toBe('total');
  await expect.poll(()=>repo.data.workouts[10].items[0].wt).toBe('total');
  expect(repo.data.workouts[5]).toEqual(original[5]);
  expect(repo.data.workouts[0].items[0]).toEqual({...original[0].items[0],wt:'total'});
  expect(repo.puts).toHaveLength(1);
  await dlg.getByRole('button',{name:'Вернуть',exact:true}).click();
  await expect.poll(()=>repo.data.workouts[0].items[0].wt).toBe('arm');
  expect(repo.data.workouts).toEqual(original);
  expect(repo.puts).toHaveLength(2);
  expect(errors).toEqual([]);
});

test('A1.1: HTTP 409 не затирает изменённый на другом устройстве набор подходов',async({page,repo})=>{
  const source=diary(6);source[0].items[0].sets=[{w:7.5,r:8}];repo.data.workouts=source;
  await withToken(page);
  let conflicts=0;
  await page.route('https://api.github.com/**',async route=>{
    if(route.request().method()==='PUT'&&!conflicts){
      conflicts++;repo.sha='qa-remote-409';repo.data.workouts[0].items[0].sets[0].w=9;
      await route.fulfill({status:409,json:{message:'QA conflict'}});
    }else await route.fallback();
  });
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('[data-history=open]').click();
  const dlg=page.locator('#historyReview');
  await dlg.getByRole('button',{name:/Вариант 1/}).click();
  await dlg.locator('[name=history-format][value="2"]').check();
  await dlg.locator('[data-history=preview]').click();
  await page.locator('#fixok').click();
  await expect.poll(()=>repo.data.workouts[5].items[0].nd).toBe(2);
  expect(conflicts).toBe(1);
  expect(repo.data.workouts[0].items[0].nd).toBeUndefined();
  expect(repo.data.workouts[0].items[0].sets[0].w).toBe(9);
});

test('A1.1: смешанный формат подходов открывает Журнал без записи, массовая правка недоступна',async({page,repo})=>{
  const source=diary(1);
  source[0].items[0].sets=[{w:7.5,r:8,nd:2,marker:'preserve'},{w:7.5,r:8}];
  repo.data.workouts=structuredClone(source);
  await withToken(page);
  await page.goto('/app/#progress');
  await expect(page.locator('#st')).toContainText('Сохранено');
  await page.locator('[data-history=open]').click();
  const dlg=page.locator('#historyReview');
  await dlg.locator('[data-history=group]').click();
  await expect(dlg).toContainText('групповое уточнение отключено');
  await expect(dlg.locator('[data-history=preview]')).toBeDisabled();
  await dlg.getByRole('button',{name:'Открыть тренировку'}).click();
  await expect(page).toHaveURL(/#journal\?workout=history-0$/);
  await expect(dlg).toBeHidden();
  expect(repo.puts).toHaveLength(0);
  expect(repo.data.workouts).toEqual(source);
  await page.goto('/app/#growth');
  await chooseGrowth(page,'all');
  await openStrengthList(page);
  await page.locator('#list .ex',{hasText:ex}).first().click();
  await expect(page.locator('#detail [data-ndall]')).toHaveCount(0);
  expect(repo.puts).toHaveLength(0);
});
