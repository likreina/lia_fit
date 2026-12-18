import {readFileSync} from 'node:fs';
import ExcelJS from 'exceljs';
import {test, expect, withToken} from '../fixtures.js';

const names = ['Присед в Смите глубокий', 'Болгарские выпады', 'Жим одной ногой, тренажёр 45° с блинами'];
const dates = ['2026-10-01', '2026-10-08'];
const copy = {
  ru: ['10 кг на ногу × 12', '15 кг на ногу × 12', 'Вес вырос при тех же повторах', 'Вес снаряда: +66,7%'],
  en: ['10 kg per leg × 12', '15 kg per leg × 12', 'Weight increased at the same number of reps', 'Load: +66.7%'],
  de: ['10 kg pro Bein × 12', '15 kg pro Bein × 12', 'Mehr Gewicht bei gleicher Wiederholungszahl', 'Lastgewicht: +66,7%'],
};

for (const [lang, [dbFirst, dbLast, dbChange, legChange]] of Object.entries(copy)) {
  test(`Post208: corrected report, PDF and Excel · ${lang}`, async ({page, repo, errors}, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop report and export path');
    repo.data.profile.programs = [{id:'post208', name:'QA Report', status:'active', weeks:2, start:dates[0],
      days:[{items:names.map((ex,id)=>({id:`qa-${id}`,ex,src:ex,plan:[{s:1,r:12,raw:'1×12'}]}))}],
      done:dates.map((date,i)=>({date,w:i+1,d:0,wid:`post208-${i}`}))}];
    const values = [
      [{w:15,r:8,rom:'deep'}, {w:5,r:12,nd:2}, {w:7.5,r:12,wt:'leg'}],
      [{w:17.5,r:8,wt:'total',sd:1}, {w:15,r:12,wt:'arm',nd:1,sp:1,st:1}, {w:12.5,r:15,wt:'leg'}],
    ];
    repo.data.workouts = dates.map((date,i)=>({id:`post208-${i}`,date,gym:'QA',
      items:names.map((ex,id)=>({ex,pi:`qa-${id}`,s:1,...values[i][id]}))}));
    await withToken(page);
    await page.addInitScript(l=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_disc','1');},lang);
    await page.goto('/app/#journal');
    const report = page.locator('#jres .gprog').first(), rows=report.locator('.pgrx > li');
    await expect(report).toBeVisible();
    await expect(rows).toHaveCount(names.length);
    const smith=rows.nth(0), db=rows.nth(1), leg=rows.nth(2);
    await expect(smith.locator('summary [data-metric=max] b')).toHaveText(lang==='en'?'+16.7%':'+16,7%');
    await expect(db.locator('.pgrxfl')).toContainText(dbFirst);
    await expect(db.locator('.pgrxfl')).toContainText(dbLast);
    await expect(db.locator('summary .pgrxt')).toContainText(dbChange);
    await expect(leg.locator('summary [data-metric=weight]')).toHaveText(legChange.replace(':',''));

    const [pop] = await Promise.all([page.context().waitForEvent('page'), report.locator('[data-ppdf]').click()]);
    const table = pop.locator('table').first();
    await expect(table).toContainText(dbFirst);
    await expect(table).toContainText(dbLast);
    await expect(table).toContainText(dbChange);
    await expect(table).toContainText(legChange);
    await pop.close();

    await page.locator('#tab-journal .jhead .xmore summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#exp2').click()]);
    const wb=new ExcelJS.Workbook();
    await wb.xlsx.load(readFileSync(await dl.path()));
    const out=[];
    wb.getWorksheet('Итоги программ').eachRow(r=>out.push(r.values));
    expect(out).toEqual(expect.arrayContaining([expect.arrayContaining([dbFirst,dbLast,expect.stringContaining(dbChange)]),
      expect.arrayContaining([expect.stringContaining(legChange)])]));
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
