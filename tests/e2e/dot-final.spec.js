import {test, expect, withToken} from './fixtures.js';
import ExcelJS from 'exceljs';
import {readFileSync} from 'node:fs';

const date = '2026-12-10';
const day = new Date(date + 'T10:00:00');
for (const mixed of [false, true]) {
  test('F-02: тренировка с гравитроном, календарь и сводка ' + (mixed ? 'с жимом' : 'без жима'), async ({page, repo, errors}) => {
    await page.clock.setFixedTime(day);
    const items = [{ex: 'Подтягивания в гравитроне', w: 20, r: 8, s: 1}];
    if (mixed) items.push({ex: 'Жим лёжа', w: 40, r: 8, s: 1});
    repo.data.workouts = [{id: 'w', date, gym: 'A', items}];
    repo.data.body = [{id: 'b', date, w: 75}];
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    const kg = mixed ? '320 кг' : '—';
    await page.goto('/app/#sports');
    await expect(page.locator('#overview-analytics .trk > div').nth(1).locator('dd').first()).toHaveText(mixed ? kg : 'Нет внешнего веса');
    const calendar = page.locator('#jheat rect.on title').first();
    await expect(calendar).toContainText('тренировка');
    await expect(calendar).not.toContainText('440');
    if (mixed) await expect(calendar).toContainText(kg);
    await page.goto('/app/#journal');
    await page.locator('.jfilt summary').click();
    await page.locator('#jpick [data-jpm="custom"]').click();
    await page.locator('#jf').fill(date);
    await page.locator('#jt').fill(date);
    await page.locator('#jsum').click();
    await expect(page.locator('#jsumout .jresk dd').nth(1)).toHaveText(kg);
  });
}

for (const [lang, title, sport] of [['en', 'Sleep, energy', 'Running'], ['de', 'Schlaf, Energie', 'Laufen']]) {
  test('V-07: у бегуна нет записей за сегодня и самочувствие — ' + lang, async ({page, repo, errors}) => {
    await page.addInitScript(l => localStorage.setItem('lia_lang', l), lang);
    await page.clock.setFixedTime(day);
    repo.data.workouts = [{id: 'y', date: '2026-12-09', gym: 'A', items: [{ex: 'Жим лёжа', s: 1, r: 8, w: 20}]}];
    repo.data.body = [];
    repo.data.profile.sports = [{id: 'run'}];
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText(lang === 'en' ? 'Saved' : 'Gespeichert', {timeout: 15000});
    await expect(page.locator('#ovtoday .ovpt')).toContainText(sport);
    await expect(page.locator('.wmood .wmore').first()).toContainText(title);
    await page.locator('.wmood .wmore').first().click();
    await expect(page.locator('#well-scales')).toBeVisible();
    await expect(page.locator('#bento .wmood')).not.toContainText(/[а-яё]/i);
    await expect(page.locator('#ovtoday')).not.toContainText(/[а-яё]/i);
    await expect(page.locator('#bento [data-qa=sport]').first()).toContainText(sport);
  });
}

test('R-06 и V-06: два подхода, один без степа, один день в интерфейсе, PDF и Excel', async ({page, repo, errors}) => {
  const ex = 'Болгарские выпады';
  repo.data.profile.programs = [{id: 'p', name: 'Тест', status: 'active', weeks: 2, start: date,
    days: [{name: 'A', items: [{id: 'a', ex, src: ex + ' без степа', plan: [{s: 2, r: 8, raw: '2×8'}]}]}],
    done: [{w: 1, d: 0, date, wid: 'w'}]}];
  repo.data.workouts = [{id: 'w', date, gym: 'A', items: [0, 1].map(st => ({ex, pi: 'a', st, wt: 'arm', nd: 2, w: 5, s: 1, r: 8}))}];
  await withToken(page);
  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab=res]').click();
  const report = page.locator('#tab-program .pgres').first();
  await expect(page.locator('#tab-program .pfst')).toContainText('Частично');
  await expect(report.locator('.pgtiles')).toContainText(/Рабочие подходы\s*100%\s*2 из 2/);
  await expect(report.locator('.pgtiles')).toContainText(/По условиям тренера\s*50%\s*1 из 2/);
  await expect(report.locator('.pgrxfl')).not.toContainText('→');
  await expect(report.locator('.pgvh li')).toHaveCount(2);
  const [pop] = await Promise.all([page.context().waitForEvent('page'), page.locator('#tab-program [data-ppdf]:visible').first().click()]);
  await expect(pop.locator('body')).toContainText(/По условиям тренера\s*50%\s*1 из 2/);
  await expect(pop.locator('body')).toContainText(/Рабочие подходы\s*100%/);
  await expect(pop.locator('body')).toContainText('Частично');
  await pop.close();
  await page.goto('/app/#journal');
  await page.locator('#tab-journal .jhead .xmore summary').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#exp2').click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await dl.path()));
  const sheet = wb.getWorksheet('Итоги программ');
  expect(sheet.getCell('G2').value).toContain('Частично');
  expect(sheet.getCell('G2').value).toContain('По условиям тренера: 50% (1 из 2)');
  expect(sheet.getCell('G2').value).toContain('Рабочие подходы: 100% (2 из 2)');
  expect(sheet.getCell('F3').value || '').toBe('');
});
