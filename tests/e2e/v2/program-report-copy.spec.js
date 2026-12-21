import {readFileSync} from 'node:fs';
import ExcelJS from 'exceljs';
import {test, expect, withToken} from '../fixtures.js';

const dates = ['2026-12-02', '2026-12-09'];
const planned = 'Ягодичный мост со штангой';
const custom = 'Со штангой';
const coach = 'Искусственный тестовый тренер';
const copies = {
  ru: {first:'Первый', latest:'Последний', single:'Первый результат', last:'Последний результат', score:'≈1ПМ: +25%',
    equipment:'Со штангой', reps:'Повторы: +25%', load:'Рабочий вес: +25%', kg:'кг', explanation:'Для подходов до 10 повторов', group:'Результаты упражнений'},
  en: {first:'First', latest:'Latest', single:'First result', last:'Latest result', score:'≈1RM: +25%',
    equipment:'With a barbell', reps:'Reps: +25%', load:'Working weight: +25%', kg:'kg', explanation:'sets of up to 10 reps', group:'Exercise results'},
  de: {first:'Erstes', latest:'Letztes', single:'Erstes Ergebnis', last:'Letztes Ergebnis', score:'≈1RM: +25%',
    equipment:'Mit Langhantel', reps:'Wiederholungen: +25%', load:'Arbeitsgewicht: +25%', kg:'kg', explanation:'Sätze mit bis zu 10 Wiederholungen', group:'Übungsergebnisse'},
};
for (const [lang, labels] of Object.entries(copies)) {
  test(`UX-10 report copy and unchanged comparison · ${lang}`, async ({page, repo, errors}, info) => {
    // Printing and the download are exercised with Chromium as in the existing R-06/V-06 export tests.
    test.skip(info.project.name !== 'desktop', 'PDF print view and downloaded XLSX covered for the desktop export route');
    const reps='Отжимания от пола', long='Жим ногами';
    const seed = [{ex:planned,id:'strength',r:8}, {ex:custom,id:'single',r:8}, {ex:reps,id:'reps',r:8}, {ex:long,id:'load',r:15}];
    repo.data.profile.programs = [{id:'copy', name:custom, coach, status:'active', weeks:2, start:dates[0],
      days:[{name:'QA Day', items:seed.map(({ex,id,r})=>({id,ex,src:ex,plan:[{s:1,r,raw:`1×${r}`}]}))}],
      done:dates.map((date,i)=>({date,w:i+1,d:0,wid:`copy-${i}`}))}];
    repo.data.workouts = dates.map((date,i)=>({id:`copy-${i}`,date,gym:'QA',
      items:seed.filter(x=>!i||x.id!=='single').map(x=>({ex:x.ex,pi:x.id,w:x.id==='reps'?0:i?50:40,s:1,r:(x.id==='reps'&&i)?10:x.r}))}));
    await withToken(page);
    await page.addInitScript(l=>{localStorage.setItem('lia_lang',l);localStorage.setItem('lia_disc','1');},lang);
    await page.goto('/app/#journal');
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const report=page.locator('#jres .gprog').first();
    await expect(report).toBeVisible();
    await expect(report.locator('h3')).toHaveText(custom);
    const rows=report.locator('.pgrx > li');
    await expect(rows).toHaveCount(4);
    const row = ex => rows.filter({has:page.locator('.pgrxn > b').filter({hasText:ex})});
    const a=row(planned), lone=row(custom).filter({has:page.locator('.pgsingle')});
    await expect(a.locator('.pgrxfl small')).toHaveText([labels.first,labels.latest]);
    await expect(a.locator('.pgrxfl')).toContainText(`40 ${labels.kg} × 8`);
    await expect(a.locator('.pgrxfl')).toContainText(`50 ${labels.kg} × 8`);
    await expect(a.locator('summary [data-metric=max]')).toHaveText(labels.score.replace(':',''));
    await expect(row(reps).locator('summary [data-metric=reps]')).toHaveText(labels.reps.replace(':',''));
    await expect(row(long).locator('summary [data-metric=weight]')).toHaveText(labels.load.replace(':',''));
    await expect(lone.locator('.pgrxn b')).toHaveText(custom);
    await expect(lone.locator('.pgrxfl small')).toHaveText([labels.single]);
    await expect(lone.locator('.pgrxfl')).not.toContainText('→');
    const expander = a.locator('summary');
    const [more, less] = {ru: ['История тренировок', 'Скрыть историю тренировок'], en: ['Workout history', 'Hide workout history'], de: ['Trainingsverlauf', 'Trainingsverlauf ausblenden']}[lang];
    await expect(expander.locator('.pgvh-show')).toBeVisible();
    await expect(expander.locator('.pgvh-show')).toHaveText(more);
    await expander.click();
    await expect(expander.locator('.pgvh-hide')).toBeVisible();
    await expect(expander.locator('.pgvh-hide')).toHaveText(less);
    await expect(a.locator('.pgvh .pgvhn b')).toHaveText(labels.equipment);
    await expect(a.locator('.pgvh [data-metric=max]')).toHaveCount(0);
    await expect(a.locator('.pg-session-history li')).toHaveCount(2);
    if (lang !== 'ru') await expect(report.locator('.pgtiles')).not.toContainText(/[А-Яа-яЁё]/);
    const criteria=report.locator('.pg-criteria');
    await criteria.locator('summary').click();
    await expect(criteria.locator('p').first()).toBeVisible();
    await expect(criteria).toContainText(labels.explanation);

    const [pop]=await Promise.all([page.context().waitForEvent('page'),report.locator('[data-ppdf]').click()]);
    await expect(pop.locator('html')).toHaveAttribute('lang',lang);
    const printCopy = {
      ru: ['Тренер', '2 недели, 1 тренировка в неделю', 'не заменяет врача и тренера.'],
      en: ['Coach', '2 weeks, 1 workout per week', 'does not replace a doctor or coach.'],
      de: ['Trainer', '2 Wochen, 1 Training pro Woche', 'ersetzt weder ärztlichen Rat noch einen Coach.'],
    }[lang];
    await expect(pop.locator('h1')).toContainText(custom);
    await expect(pop.locator('.sub')).toContainText(`${printCopy[0]}: ${coach}`);
    await expect(pop.locator('.sub')).toContainText(printCopy[1]);
    await expect(pop.locator('.ft')).toContainText(printCopy[2]);
    await expect(pop.getByRole('heading',{name:labels.group})).toBeVisible();
    const table=pop.locator('table').first();
    await expect(table.locator('thead th').nth(1)).toHaveText(labels.single);
    await expect(table.locator('thead th').nth(2)).toHaveText(labels.last);
    await expect(table.getByRole('row').filter({hasText:planned})).toContainText(labels.score);
    await expect(table.getByRole('row').filter({hasText:reps})).toContainText(labels.reps);
    await expect(table.getByRole('row').filter({hasText:long})).toContainText(labels.load);
    await expect(table.getByRole('row').filter({hasText:custom}).filter({hasNotText:planned}).locator('td').nth(2)).toHaveText('—');
    await expect(pop.locator('.notes')).toContainText(labels.explanation);
    await pop.close();

    await page.locator('#tab-journal .jhead .xmore summary').click();
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('#exp2').click()]);
    const wb=new ExcelJS.Workbook();
    await wb.xlsx.load(readFileSync(await dl.path()));
    const ws=wb.getWorksheet('Итоги программ'), out=[];
    ws.eachRow(r=>out.push(r.values));
    expect(ws.getCell('E1').text).toBe(labels.single);
    expect(ws.getCell('F1').text).toBe(labels.last);
    expect(out).toEqual(expect.arrayContaining([expect.arrayContaining([custom,planned,`40 ${labels.kg} × 8`,`50 ${labels.kg} × 8`,expect.stringContaining(labels.score)])]));
    expect(out).toEqual(expect.arrayContaining([expect.arrayContaining([reps,expect.stringContaining(labels.reps)]),expect.arrayContaining([long,expect.stringContaining(labels.load)])]));
    expect(out.find(a=>a[2]===custom)[6]||'').toBe('');
    expect(repo.puts).toHaveLength(0);
    expect(errors).toHaveLength(0);
  });
}
