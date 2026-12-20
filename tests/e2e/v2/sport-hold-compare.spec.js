import {readFileSync} from 'node:fs';
import {test,expect,withToken} from '../fixtures.js';

for(const sport of ['yoga','pilates']) test('SP-08/15 hold plan and fact: '+sport,async({page,repo,errors})=>{
  repo.data.profile.sportPlans=[{id:'test-holds',rev:'v1',title:'Проверка удержаний',plan:{v:1,sport,rows:[
    {id:'p1',kind:'holds',label:'Планка',s:45},
    {id:'p2',kind:'holds',label:'Боковая планка',s:30,rest:10},
    {id:'p3',kind:'holds',label:'Лодочка',s:15},
  ]}}];
  repo.data.profile.acts=[{id:'recorded-holds',date:'2026-12-10',type:sport,sport,sec:75,
    blocks:[{kind:'holds',items:[{name:'Планка',s:45},{name:'Боковая планка',s:20},{name:'Дополнительное удержание',s:10}]}]}];
  const before=structuredClone(repo.data.profile.acts);
  await withToken(page);
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const panel=page.locator('#pg_sport_plans');
  await panel.locator('summary').click();
  await panel.locator('[data-sp-compare]').click();
  const review=panel.locator('#pg_sport_compare_form');
  await review.locator('[name=reviewAct]').selectOption('recorded-holds');
  const match=review.locator('[data-sp-match] select');
  await match.nth(0).selectOption('0');
  await match.nth(1).selectOption('1');
  await match.nth(2).selectOption('extra');
  await review.locator('[data-sp-skip] select').selectOption('2');
  await review.locator('[data-sp-addskip]').click();
  await expect(review.locator('[data-sp-stats] dd')).toHaveText(['1','1','1','0','1']);
  const [popup]=await Promise.all([page.context().waitForEvent('page'),review.locator('[data-sp-print]').click()]);
  await expect(popup.locator('tbody tr').nth(1).locator('td').nth(4)).toHaveText('Боковая планка · 20 с');
  await expect(popup.locator('tbody tr').nth(2).locator('td').nth(4)).toBeEmpty();
  await popup.close();
  const [download]=await Promise.all([page.waitForEvent('download'),review.locator('[data-sp-excel]').click()]);
  const {default:Excel}=await import('exceljs');
  const wb=new Excel.Workbook();
  await wb.xlsx.load(readFileSync(await download.path()));
  const sheet=wb.getWorksheet('План и факт'), values=[];
  sheet.eachRow(row=>values.push(row.values.slice(1)));
  expect(values).toContainEqual(['Боковая планка',1,1,30,10,'Боковая планка',20,'Частично']);
  expect(repo.data.profile.acts).toEqual(before);
  expect(repo.puts).toHaveLength(0);
});
