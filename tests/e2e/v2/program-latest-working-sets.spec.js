import {readFileSync} from 'node:fs';
import ExcelJS from 'exceljs';
import {test,expect,withToken} from '../fixtures.js';

test('program latest result lists all working sets and never counts warmups as the result',async({page,repo},info)=>{
  const ex='Присед со штангой', id='qa-latest-sets', dates=['2026-12-08','2026-12-15','2026-12-16'];
  const latest=[{w:22,r:10,k:'w'},{w:26,r:9,wu:true},{w:65,r:8},{w:75,r:6},{w:85,r:4}];
  repo.data.workouts=dates.map((date,i)=>({date,id:`qa-sets-${i}`,gym:'QA',
    items:[{ex,pi:id,s:3,w:60,r:8,...(i===1?{sets:latest}:i===2?{sets:[{w:36,r:9,k:'w'}]}:{})}]}));
  repo.data.profile.programs=[{id,name:'QA Program sets',status:'active',weeks:3,start:dates[0],
    days:[{items:[{id,ex,plan:[{s:3,r:8,raw:'3×8'}]}]}],done:dates.map((date,i)=>({date,w:i+1,d:0,wid:`qa-sets-${i}`}))}];
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  const exportRoute=info.project.name==='desktop';
  if(!exportRoute)await page.setViewportSize({width:320,height:740});
  await page.goto('/app/#journal');
  const report=page.locator('#jres .gprog').first(), summary=report.locator('.pgrx>li summary').first();
  const facts=summary.locator('[data-qa=latest-work-sets], .pgrxfl > span:last-child').last();
  await expect(facts).toContainText('65 кг');
  for(const expected of ['75 кг','85 кг'])await expect(facts).toContainText(expected);
  await expect(facts).not.toContainText(/(?:22|26|36) кг/);
  expect(repo.puts).toHaveLength(0);
  if(!exportRoute){
    expect(await page.evaluate(()=>({viewport:window.innerWidth,content:document.documentElement.scrollWidth})))
      .toEqual({viewport:320,content:320});
    return; // print and XLSX exercise the desktop export route
  }
  const [download]=await Promise.all([page.waitForEvent('download'),report.locator('[data-pxlsx]').click()]);
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await download.path()));
  const last=wb.worksheets[0].getCell('F3').value;
  for(const expected of ['65 кг','75 кг','85 кг'])expect(last).toContain(expected);
  expect(last).not.toMatch(/(?:22|26|36) кг/);
  expect(wb.worksheets[0].getCell('F3').alignment.wrapText).toBe(true);
  const [print]=await Promise.all([page.context().waitForEvent('page'),report.locator('[data-ppdf]').click()]);
  const result=print.locator('table').first().locator('tbody tr').first().locator('td').nth(2);
  for(const expected of ['65 кг','75 кг','85 кг'])await expect(result).toContainText(expected);
  await expect(result).not.toContainText(/(?:22|26|36) кг/);
  await print.close();
});
