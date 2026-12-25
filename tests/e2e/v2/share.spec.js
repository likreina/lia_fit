import {test, expect, startJournalWorkout} from '../fixtures.js';
import {confirmLiveWorkout} from './ux04-test-tools.js';

const sheet = page => page.locator('#shareSheet');
const slides = page => sheet(page).locator('.share-slide img');

async function openProgress(page) {
  await page.goto('/app/?demo#sports');
  await page.locator('#jheat [data-sharing="year"]').waitFor();
}

test('empty diary shows no share buttons', async ({page}) => {
  await page.goto('/app/#sports');
  await expect(page.locator('#overview-analytics')).toContainText('Здесь появится прогресс');
  await expect(page.locator('[data-sharing]')).toHaveCount(0);
});

// WebKit сам меняет пробелы в имени скачиваемого файла на «_»
for (const [theme, width] of [['light', 320], ['dark', 1440]]) {
  test(`week and year pictures preview and download, ${theme} ${width}`, async ({page}) => {
    await page.emulateMedia({colorScheme: theme});
    await page.setViewportSize({width, height: 800});
    await openProgress(page);
    await page.locator('#jheat [data-sharing="year"]').click();
    await expect(sheet(page).locator('h2')).toHaveText('Поделиться регулярностью');
    await expect(slides(page)).toHaveCount(1);
    await expect(sheet(page).locator('.share-formats button')).toHaveText(['История', 'Пост']);
    await expect(sheet(page).locator('[data-option="gym"]')).toBeHidden();
    const file = page.waitForEvent('download');
    await sheet(page).locator('[data-act="save"]').click();
    expect((await file).suggestedFilename()).toMatch(/^STREBIVO[ _]регулярность[ _]\d{4}-\d{2}-\d{2}\.png$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await sheet(page).locator('.share-close').click();
    await expect(sheet(page)).toBeHidden();

    await page.locator('[data-sharing="week"]').click();
    await expect(slides(page)).toHaveCount(1);
    await sheet(page).locator('.share-formats [data-format="post"]').click();
    await expect.poll(() => slides(page).evaluate(i => `${i.naturalWidth}x${i.naturalHeight}`)).toBe('1080x1350');
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
  });
}

test('a finished workout shares story, post, sticker and text', async ({page, repo, errors}) => {
  await page.goto('/app/#journal');
  await startJournalWorkout(page);
  await page.locator('#lv_q').fill('Ягодичный мост');
  await page.locator('#lv_q').press('Enter');
  const exercise = page.locator('#lv_list .lvx').first();
  await exercise.locator('[data-f=w]').first().fill('45');
  await exercise.locator('[data-f=r]').first().fill('12');
  await page.locator('#lv_set_action').click();
  await confirmLiveWorkout(page);
  await page.locator('.msg').getByRole('button', {name: 'Поделиться'}).click();
  await expect(sheet(page).locator('h2')).toHaveText('Поделиться тренировкой');
  await expect(sheet(page).locator('.share-formats button')).toHaveText(['История', 'Пост', 'Стикер', 'Текст']);
  await expect(slides(page).first()).toBeVisible();
  await sheet(page).locator('[data-format="sticker"]').click();
  await expect.poll(() => slides(page).first().evaluate(i => i.naturalWidth)).toBe(1080);
  await sheet(page).locator('[data-format="text"]').click();
  await expect(sheet(page).locator('.share-text')).toContainText('STREBIVO · Тренировка');
  await expect(sheet(page).locator('.share-text')).toContainText('1. Ягодичный мост — 1 × 12 · 45 кг');
  await sheet(page).locator('[data-option="weight"] input').click();
  await expect(sheet(page).locator('.share-text')).not.toContainText('45 кг');
  const file = page.waitForEvent('download');
  await sheet(page).locator('[data-act="save"]').click();
  expect((await file).suggestedFilename()).toMatch(/^STREBIVO[ _]тренировка[ _]\d{4}-\d{2}-\d{2}\.txt$/);
});
