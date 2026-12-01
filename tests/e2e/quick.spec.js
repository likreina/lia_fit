import {test, expect, withToken} from './fixtures.js';

test.describe('быстрая запись', () => {
  test('текст разбирается в строки тренировки и сохраняется', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#add').click();
    await page.locator('#qin').fill('присед глубокий 3х10 40; мост 3 по 12 60 кг; фронтальный присед 4 по 6 30');
    await page.locator('#qadd').click();
    await expect(page.locator('#qmsg')).toContainText('Добавлено');
    const rows = page.locator('#rows .row');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).locator('select.exs')).toHaveValue('Присед в Смите глубокий');
    await expect(rows.nth(0).locator('.fw')).toHaveValue('40');
    await expect(rows.nth(1).locator('select.exs')).toHaveValue('Ягодичный мост');
    await expect(rows.nth(1).locator('.fr')).toHaveValue('12');
    await expect(rows.nth(2).locator('select.exs')).toHaveValue('Фронтальный присед');
    await page.locator('#form button[type=submit]').click();
    await expect.poll(() => repo.data.workouts.some(w => w.items.length === 3 && w.items[2].ex === 'Фронтальный присед' && w.items[2].s === 4)).toBe(true);
  });

  test('непонятое не теряется и подсказывает формат', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await page.locator('#add').click();
    await page.locator('#qin').fill('ерунда какая-то');
    await page.locator('#qin').press('Enter');
    await expect(page.locator('#qmsg')).toContainText('Не поняла');
    await expect(page.locator('#qin')).toHaveValue('ерунда какая-то');
  });

  test('«Подход сделан» считает подходы и запускает таймер отдыха', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await page.locator('#add').click();
    await page.locator('#qin').fill('мост 3 по 12 60');
    await page.locator('#qadd').click();
    await page.locator('#rows .row .setd').first().click();
    await expect(page.locator('#rows .row .setc').first()).toHaveText('Сделано: 1 из 3');
    await expect(page.locator('#rest')).toBeVisible();
    await expect(page.locator('#rtime')).toHaveText(/^1:(2\d|30)$/);
    await page.locator('#rest [data-rt="15"]').click();
    await expect(page.locator('#rtime')).toHaveText(/^1:(3\d|4[0-5])$/);
    await page.locator('#rstop').click();
    await expect(page.locator('#rest')).toBeHidden();
  });

  test('черновик восстанавливается, если закрыть окно посреди тренировки', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await page.locator('#add').click();
    await page.locator('#qin').fill('мост 3 по 12 60');
    await page.locator('#qadd').click();
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#add').click();
    await expect(page.locator('#qmsg')).toContainText('черновик');
    await expect(page.locator('#rows .row select.exs').first()).toHaveValue('Ягодичный мост');
    await expect(page.locator('#rows .row .fw').first()).toHaveValue('60');
  });

  test('рекорд отмечается при сохранении', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await page.locator('#add').click();
    await page.locator('#qin').fill('мост 3 по 12 200 кг');
    await page.locator('#qadd').click();
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('.msg', {hasText: '🏆 Рекорд: Ягодичный мост'})).toBeVisible();
  });
});
