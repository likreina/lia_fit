// D-08: новая версия сайта не включается посреди незавершённой работы.
// Проверяется в настоящем браузере с настоящим сервис-воркером: в собранной тестовой версии (/test/)
// файл sw.js на время теста меняется — браузер находит «новую версию» и ставит её в ожидание.
// Остальные тесты сервис-воркер не используют (serviceWorkers: 'block'), а /test/ — отдельная область.
import {test, expect, addBtn, startJournalWorkout} from './fixtures.js';
import {readFileSync, writeFileSync} from 'node:fs';

test.use({serviceWorkers: 'allow'});
test.describe.configure({mode: 'serial'});

const SW = new URL('../../dist/test/sw.js', import.meta.url);

async function controlled(page) {
  await page.addInitScript(() => { localStorage.setItem('t:lia_onb', 'later'); localStorage.setItem('t:lia_disc', '1'); });
  await page.goto('/test/app/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

// «выпускает» новую версию: sw.js меняется, браузер ставит её в ожидание
// keep — не возвращать прежний sw.js сразу: иначе после перезагрузки браузер может найти «ещё одну» версию
// (прежний файл) и снова поставить её в ожидание. Тогда возвращается функция, которая восстановит файл.
async function release(page, n, keep = false) {
  const orig = readFileSync(SW, 'utf8');
  const restore = () => writeFileSync(SW, orig);
  writeFileSync(SW, orig + `\n// новая версия ${n} ${Date.now()}\n`);
  try {
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting), {timeout: 15000}).toBe(true);
  } catch (e) { restore(); throw e; }
  if (!keep) restore();
  return restore;
}

test('первое открытие: плашки «Доступна новая версия» нет', async ({page, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'достаточно одного браузера');
  await page.addInitScript(() => {
    localStorage.setItem('t:lia_onb', 'later'); localStorage.setItem('t:lia_disc', '1');
    new MutationObserver(() => { if (document.querySelector('.updbar')) window.__updbar = true; }).observe(document, {childList: true, subtree: true});
  });
  await page.goto('/test/app/');
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state), {timeout: 15000}).toBe('activated');
  await page.waitForTimeout(500); // опрос вкладок перед показом плашки длится 300 мс
  expect(await page.evaluate(() => !!window.__updbar)).toBe(false);
  expect(errors).toEqual([]);
});

test('во время тренировки новая версия ждёт, после — предлагает обновиться', async ({page, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'достаточно одного браузера');
  await controlled(page);
  await page.goto('/test/app/#journal');
  await startJournalWorkout(page);
  await expect(page.locator('#lv')).toBeVisible();
  const before = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL);
  const restore = await release(page, 1, true);
  try {
    // идёт тренировка: только сообщение, без перезагрузки и без кнопки
    await expect(page.locator('.updbar')).toContainText('включится после завершения записи');
    await expect(page.locator('.updbar [data-upd]')).toHaveCount(0);
    await expect(page.locator('#lv')).toBeVisible();
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // тренировка закрыта — появляется кнопка «Обновить», страница перезагружается по нажатию
    await page.locator('#lv_done').click();
    await page.locator('#lve_drop').click(); // пустая тренировка — выйти без сохранения
    await expect(page.locator('#lv')).toBeHidden();
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('.updbar [data-upd]')).toBeVisible();
    await Promise.all([page.waitForEvent('load'), page.locator('.updbar [data-upd]').click()]);
    await expect.poll(() => page.evaluate(async () => !(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
    expect(before).toContain('/test/sw.js');
  } finally { restore(); }
});

test('черновик записи в другой вкладке не даёт обновиться и в этой', async ({page, context, repo, errors}, info) => {
  test.skip(info.project.name !== 'desktop', 'достаточно одного браузера');
  await controlled(page);
  const other = await context.newPage();
  await other.goto('/test/app/');
  // во второй вкладке открыта форма записи — несохранённый черновик
  await addBtn(other).click(); // «Сегодня»: видимое быстрое действие записи
  await expect(other.locator('.ov.on').first()).toBeVisible();
  await release(page, 2);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('.updbar')).toContainText('включится после завершения записи');
  await expect(page.locator('.updbar [data-upd]')).toHaveCount(0);
  // вторая вкладка закрыла форму — можно обновляться
  await expect(async () => { await other.keyboard.press('Escape'); await expect(other.locator('.ov.on')).toHaveCount(0, {timeout: 500}); }).toPass();
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('.updbar [data-upd]')).toBeVisible();
});
