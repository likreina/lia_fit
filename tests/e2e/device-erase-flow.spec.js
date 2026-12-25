// Q16 (#146): очистка целиком в настоящем приложении — кнопка, подтверждение, перезапуск, хранилище.
import {test, expect, withToken} from './fixtures.js';

const keys = page => page.evaluate(() => Object.keys(localStorage));
const booted = page => expect(page.locator('html')).toHaveAttribute('data-writer-gate', 'held');

async function open(page) {
  await withToken(page);
  await page.goto('/app/#journal');
  await booted(page);
  await expect.poll(() => keys(page)).toContain('lia_fit_v1');
  // соседний профиль и общие настройки должны пережить очистку
  await page.evaluate(() => {
    localStorage.setItem('p-sib:lia_fit_v1', '[]');
    localStorage.setItem('lia_theme', 'dark');
    // место кнопки в меню «Профиля» задаёт дизайн; очистке нужен только #deviceerase
    if (!document.querySelector('#deviceerase')) document.querySelector('#appView').insertAdjacentHTML('afterbegin', '<button type="button" id="deviceerase">Стереть</button>');
  });
}

async function confirm(page) {
  await page.locator('#deviceerase').click();
  const dialog = page.locator('dialog.device-erase-sheet');
  await dialog.getByText('Продолжить без копии').click();
  const loss = dialog.getByText('Понимаю, что неотправленные изменения будут удалены');
  if (await loss.count()) await loss.click();
  await dialog.locator('input[type=text]').fill('УДАЛИТЬ');
  await dialog.locator('.device-erase-confirm').click();
}

test('Q16 · стирает выбранный дневник и не трогает остальное', async ({page, repo, errors}) => {
  await open(page);
  await confirm(page);
  await expect(page.locator('#deviceerase-screen')).toContainText('удалены с устройства');
  const left = await keys(page);
  expect(left).not.toContain('lia_fit_v1');
  expect(left).toEqual(expect.arrayContaining(['lia_tok', 'lia_theme', 'p-sib:lia_fit_v1']));
  // до «Начать заново» дневник не запускается и после перезагрузки
  await page.reload();
  await expect(page.locator('#deviceerase-screen')).toContainText('удалены с устройства');
  await page.getByRole('button', {name: 'Начать заново'}).click();
  await booted(page);
  await expect(page.locator('#deviceerase-screen')).toHaveCount(0);
});

test('Q16 · при открытой второй вкладке ничего не удаляет; отмена возвращает дневник', async ({page, context, repo, errors}) => {
  await open(page);
  const second = await context.newPage();
  await second.goto('/app/');
  await booted(second);
  await confirm(page);
  await expect(page.locator('#deviceerase-screen')).toContainText('Закрой другие вкладки');
  expect(await keys(page)).toContain('lia_fit_v1');
  await page.getByRole('button', {name: 'Отмена'}).click();
  await booted(page);
  expect(await keys(page)).toContain('lia_fit_v1');
});

test('Q16 · сбой на середине: повтор доводит удаление до конца', async ({page, repo, errors}) => {
  await page.addInitScript(() => {
    const remove = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (key) {
      if (key === 'lia_fit_v1' && !sessionStorage.getItem('failed_once')) { sessionStorage.setItem('failed_once', '1'); throw new Error('boom'); }
      return remove.call(this, key);
    };
  });
  await open(page);
  await confirm(page);
  await expect(page.locator('#deviceerase-screen')).toContainText('Не получилось проверить хранилище');
  await page.getByRole('button', {name: 'Повторить'}).click();
  await expect(page.locator('#deviceerase-screen')).toContainText('удалены с устройства');
  expect(await keys(page)).not.toContain('lia_fit_v1');
});
