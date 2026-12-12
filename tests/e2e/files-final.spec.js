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
  // Локальные пакеты из lock-файла вместо сетевой зависимости от CDN.
  await page.route('**/ocr-test/*', route => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    const lang = file.slice(0, 3);
    const path = /^(rus|eng)\.traineddata\.gz$/.test(file) ? '@tesseract.js-data/' + lang + '/4.0.0_best_int/' + file :
      file.startsWith('tesseract-core') ? 'tesseract.js-core/' + file : 'tesseract.js/dist/' + file;
    return route.fulfill({path: 'node_modules/' + path});
  });
  await page.addScriptTag({url: '/ocr-test/tesseract.min.js'});
  const image = await page.evaluate(rows => {
    const dir = location.origin + '/ocr-test';
    const create = window.Tesseract.createWorker;
    window.Tesseract.createWorker = (l, o, opts) => create(l, o, {...opts, workerPath: dir + '/worker.min.js', corePath: dir, langPath: dir, workerBlobURL: false});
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
