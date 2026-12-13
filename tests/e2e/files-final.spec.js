import {test, expect, withToken} from './fixtures.js';
import ExcelJS from 'exceljs';

test('R-10: импорт XLSX, PDF и фото программы с настоящим OCR', async ({page, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'page.pdf поддерживается Chromium');
  test.setTimeout(90000);
  const lines = [['День 1'], ['Приседания', '3x10'], ['Жим штанги лёжа', '4x12']];
  const wb = new ExcelJS.Workbook();
  wb.addWorksheet('План').addRows(lines);
  await page.setContent('<div style="font:32px Arial">' + lines.map(a => a.join('     ')).join('<br>') + '</div>');
  const pdf = await page.pdf();
  await withToken(page);
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const check = async (name, mimeType, buffer) => {
    await page.locator('#pg_file').setInputFiles({name, mimeType, buffer});
    await expect(page.locator('#pgv')).toBeVisible({timeout: 20000});
    await expect(page.locator('#pgform .pg_c[data-w="0"]').first()).toHaveValue(/3\D+10/);
    await page.locator('#pg_cancel').click();
    await expect(page.locator('#pgv')).toBeHidden();
  };
  await check('plan.xlsx', 'application/octet-stream', await wb.xlsx.writeBuffer());
  await check('plan.pdf', 'application/pdf', pdf);
  const image = await page.evaluate(rows => {
    const c = document.createElement('canvas');
    c.width = 640; c.height = 180;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'black'; ctx.font = '30px Arial';
    rows.forEach((r, i) => ctx.fillText(r.join(' '), 18, i * 50 + 44));
    return c.toDataURL().split(',')[1];
  }, lines);
  await check('plan.png', 'image/png', Buffer.from(image, 'base64'));
});

test('B-02: кириллица, сетка, вес и наклонный JPEG через пользовательский импорт', async ({page, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'реальный OCR в Chromium');
  test.setTimeout(90000);
  await withToken(page);
  await page.goto('/app/#program');
  await expect(page.locator('#st')).toContainText('Сохранено');
  for (const file of ['ocr-table.png', 'ocr-text.png', 'ocr-camera.jpg']) {
    await page.locator('#pg_file').setInputFiles('tests/fixtures/' + file);
    await expect(page.locator('#pgv'), file).toBeVisible({timeout: 20000});
    const exercises = page.locator('#pgform .pg_ex'), sets = page.locator('#pgform .pg_c[data-w="0"]');
    await expect(exercises).toHaveCount(2);
    await expect(exercises.nth(0)).toHaveAccessibleName(/Присед в Смите/);
    await expect(exercises.nth(1)).toHaveAccessibleName(/Ягодичный мост/);
    await expect(sets.nth(0)).toHaveValue(/^3\D+10$/);
    await expect(sets.nth(1)).toHaveValue(/^4\D+12$/);
    await page.locator('#pg_cancel').click();
    await expect(page.locator('#pgv')).toBeHidden();
  }
});

for (const asset of ['tesseract.min.js*', 'rus.traineddata.gz']) {
  test('B-02: понятная ошибка загрузки ' + asset, async ({page, repo, errors}) => {
    await page.route('**/vendor/ocr/' + asset, route => route.abort());
    await withToken(page);
    await page.goto('/app/#program');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#pg_file').setInputFiles('tests/fixtures/ocr-text.png');
    await expect(page.locator('#pg_st')).toContainText('проверь интернет или загрузи PDF / Excel');
  });
}
