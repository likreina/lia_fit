import {readFileSync} from 'node:fs';
import ExcelJS from 'exceljs';
import {test, expect, withToken} from '../fixtures.js';

test('Report shows actual lower-row changes, distinguishes Smith groups and opens the old dumbbell entry', async ({page, repo, errors}) => {
  const names = ['Нижний блок (тренажёр)', 'Присед в Смите глубокий', 'Болгарские выпады'];
  const dates = ['2026-12-08','2026-12-15'];
  const values = [[{w:20,r:6},{w:15,r:8,mc:'qa-smith-old'},{w:5,r:12}], [{w:15,r:20},{w:17.5,r:8,mc:'qa-smith'},{w:15,r:12,wt:'arm',nd:1,sp:1,st:1}]];
  repo.data.workouts = dates.map((date,i)=>({id:'report-'+i,date,gym:'QA',
    items:names.map((ex,j)=>({ex,pi:'row-'+j,s:3,...values[i][j]}))}));
  repo.data.profile.programs = [{id:'qa-report', name:'QA Report', status:'active', weeks:2, start:dates[0],
    days:[{items:names.map((ex,j)=>({id:'row-'+j,ex,plan:[{s:1,r:12,raw:'1×12'}]}))}],
    done:dates.map((date,i)=>({date,w:i+1,d:0,wid:'report-'+i}))}];
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/#journal');
  const rows=page.locator('#jres .gprog .pgrx > li');
  await expect(rows.nth(0).locator('summary [data-metric=weight]')).toHaveText('Вес снаряда −25%');
  await expect(rows.nth(0).locator('summary [data-metric=reps]')).toHaveText('Повторы +233,3%');
  await expect(rows.nth(0).locator('summary [data-metric=max]')).toHaveText('≈1ПМ —');
  await rows.nth(1).locator('summary').click();
  await expect(rows.nth(1).locator('.pgvh')).toContainText('Тренажёр указан');
  await expect(rows.nth(1)).not.toContainText('Условия облегчены');
  await expect(rows.nth(0).locator('summary .pgrxmetrics')).toContainText('Тоннаж +150%');
  // Числа показателей на одной линии, даже если подпись переносится на узком экране
  const vp=page.viewportSize();
  await page.setViewportSize({width:360,height:740});
  const statTops=await rows.nth(0).locator('summary .pgrxmetrics b').evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().top));
  expect(Math.max(...statTops)-Math.min(...statTops)).toBeLessThanOrEqual(1);
  await page.setViewportSize(vp);
  const exp=page.locator('#jres .gprog [data-pxlsx]').first();
  await expect(exp).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent('download'),exp.click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await dl.path()));
  expect(wb.worksheets.map(s=>s.name)).toEqual(['Итоги программ']);
  expect(JSON.stringify(wb.worksheets[0].getSheetValues())).toContain('Вес снаряда: −25%');
  const clarify=rows.nth(2).getByRole('button',{name:/Уточнить количество гантелей/});
  await expect(clarify).toHaveAttribute('data-ie','report-0');
  await expect(clarify).toHaveAttribute('data-ii','2');
  await clarify.click();
  await expect(page.locator('#iev')).toBeVisible();
  expect(repo.puts).toHaveLength(0);
  expect(errors).toHaveLength(0);
});

test('Smith report ignores the original plan’s stale equipment code in the same recorded gym', async ({page,repo})=>{
  const ex='Присед в Смите глубокий', dates=['2026-11-27','2026-12-08','2026-12-15'];
  repo.data.workouts=dates.map((date,i)=>({id:'smith-'+i,date,gym:'BF',
    items:[{ex,pi:'smith',s:3,r:i===1?10:8,w:i===2?17.5:15,...(i===2?{nd:0,sd:1,rom:'deep',src:'Приседания с резинкой',vid:'band'}:{})}]}));
  repo.data.profile.programs=[{id:'smith-p',name:'QA Smith',status:'active',weeks:3,start:dates[0],
    days:[{items:[{id:'smith',ex,plan:[{s:3,r:8,raw:'3×8'}]}]}],
    done:dates.map((date,i)=>({date,w:i+1,d:0,wid:'smith-'+i}))}];
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/#journal');
  const row=page.locator('#jres .pgrx > li').first();
  await expect(row.locator('summary [data-metric=weight]')).toHaveText('Рабочий вес +16,7%');
  // Макет «Силовые» (Лия, 21.12): «Первый» и «Последний» — две выровненные строки, стрелка не нужна.
  const ends=await row.locator('summary .pgrxfl > span').evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect()));
  expect(Math.abs(ends[2].left-ends[0].left)).toBeLessThanOrEqual(1);
  expect(ends[2].top).toBeGreaterThanOrEqual(ends[0].bottom-1);
  await expect(row.locator('summary .pgrxfl > span[aria-hidden]')).toBeHidden();
  await row.locator('summary').click();
  await expect(row.locator('.pgvh > li')).toHaveCount(1);
  await expect(row.locator('summary .pgrxn')).toContainText('3 тренировки');
  await expect(row.locator('.pg-session-history li')).toHaveCount(3);
  await expect(row).not.toContainText('Условия');
  expect(repo.puts).toHaveLength(0);
  expect(repo.data.workouts[2].gym).toBe('BF');
});

test('Six workouts: progress uses matching reps and history does not repeat headline numbers', async({page,repo})=>{
  const name='Нижний блок (тренажёр)';
  const values=[[20,6,3],[15,15,3],[17.5,12,4],[17.5,15,4],[25,6,3],[15,20,3]];
  const days=['2026-11-27','2026-11-29','2026-12-05','2026-12-07','2026-12-15','2026-12-16'];
  repo.data.workouts=days.map((date,i)=>({id:'bench-'+i,date,gym:'Q',
    items:[{ex:name,wt:'arm',pi:'qa-pull',w:values[i][0],r:values[i][1],s:values[i][2]}]}));
  repo.data.profile.programs=[{id:'qa-progress',name:'QA full history',status:'active',weeks:6,start:days[0],
    days:[{items:[{id:'qa-pull',ex:name,plan:[{s:3,r:15,raw:'3×15'}]}]}],
    done:days.map((date,i)=>({date,w:i+1,d:0,wid:'bench-'+i}))}];
  await withToken(page);
  await page.addInitScript(()=>{localStorage.setItem('lia_lang','ru');localStorage.setItem('lia_theme','dark');localStorage.setItem('lia_disc','1');});
  await page.goto('/app/#journal');
  const row=page.locator('#jres .gprog .pgrx > li').first();
  await expect(row.locator('summary [data-reps="6"]')).toContainText('20 → 25 кг на руку');
  await expect(row.locator('summary [data-reps="6"] b')).toHaveText('+25%');
  await expect(row.locator('summary [data-reps="15"] b')).toHaveText('+16,7%');
  await expect(row.locator('summary [data-metric="ton"] b')).toHaveText('+150%');
  await row.locator('summary').click();
  await expect(row.locator('.pgvh [data-reps]')).toHaveCount(0);
  await expect(row.locator('.pgvh [data-metric="max"] b')).toHaveText('+25%');
  await expect(row.locator('.pgvh .pg-session-history li')).toHaveCount(6);
  await page.setViewportSize({width:320,height:740});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  const pairTops=await row.locator('summary .pg-progress-track > .pg-progress-row:not(.sr) > b').evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().top));
  expect(pairTops.length).toBeGreaterThan(1);
  expect(Math.max(...pairTops)-Math.min(...pairTops)).toBeLessThanOrEqual(1);
  // «было → стало» и процент не наезжают друг на друга
  const pair=row.locator('summary .pg-progress-track [data-reps="15"]');
  const wBox=await pair.locator(':scope > span').nth(1).boundingBox(), pBox=await pair.locator(':scope > b').boundingBox();
  expect(wBox.y+wBox.height).toBeLessThanOrEqual(pBox.y+1);
  const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#jres [data-pxlsx]').first().click()]);
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await dl.path()));
  const rows=JSON.stringify(wb.worksheets[0].getSheetValues());
  expect(rows).toContain('Вес на 6 повт.: 20 → 25 кг на руку (+25%');
  expect(rows).toContain('Вес на 15 повт.: 15 → 17,5 кг на руку (+16,7%');
  expect(repo.puts).toHaveLength(0);
});
