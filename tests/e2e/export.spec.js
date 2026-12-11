import {test, expect} from './fixtures.js';
import ExcelJS from 'exceljs';
import {readFileSync} from 'node:fs';

test('журнал скачивается таблицей Excel с листами и оформлением', async ({page, repo, errors}) => {
  await page.goto('/app/#journal');
  await expect(page.locator('#wk article').first()).toBeVisible();
  await page.locator('#tab-journal .jhead .xmore summary').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#exp2').click()]);
  expect(dl.suggestedFilename()).toMatch(/^dnevnik-sily-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await dl.path()));
  expect(wb.worksheets.map(s => s.name)).toEqual(['Журнал', 'Тренировки', 'Недели', 'Упражнения', 'Мышцы', 'Тело', 'Питание']);
  expect(wb.getWorksheet('Журнал').rowCount).toBeGreaterThan(100);
  await expect(page.locator('.msg', {hasText: 'Google Таблиц'})).toBeVisible();
});
