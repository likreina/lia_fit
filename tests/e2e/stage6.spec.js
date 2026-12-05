// Этап 6: тестовый профиль, продукты производителей (Open Food Facts)
import {test, expect, withToken} from './fixtures.js';

test('тестовый профиль: свой файл data-test.json, свои данные на устройстве, возврат в свой дневник', async ({page, repo, errors}) => {
  const test = {data: null, puts: 0};
  await withToken(page);
  // анкета первого входа в тестовом профиле проверяется отдельно
  await page.addInitScript(() => localStorage.setItem('t:lia_onb', 'later'));
  await page.route('https://api.github.com/**/contents/data-test.json**', async route => {
    const req = route.request();
    if (req.method() === 'GET') return test.data ? route.fulfill({json: {content: Buffer.from(JSON.stringify(test.data)).toString('base64'), sha: 't' + test.puts}}) : route.fulfill({status: 404, json: {}});
    test.puts++; test.data = JSON.parse(Buffer.from(req.postDataJSON().content, 'base64').toString('utf8'));
    return route.fulfill({json: {content: {sha: 't' + test.puts}}});
  });
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('Сохранено');
  page.once('dialog', d => d.accept());
  await page.locator('#mnb').click();
  await page.locator('#pswitch').click();
  await expect(page.locator('.ptag')).toBeVisible();
  await expect.poll(() => test.puts).toBeGreaterThan(0);
  expect(test.data.workouts).toEqual([]);
  await expect(page.locator('#sub')).toContainText('Тренировок пока нет');
  const realPuts = repo.puts.length;
  // запись в тестовом профиле не трогает настоящий дневник
  await page.goto('/app/#body');
  await page.evaluate(() => localStorage.setItem('lia_name', 'Тест'));
  expect(await page.evaluate(() => localStorage.getItem('t:lia_name'))).toBe('Тест');
  await page.locator('.ptag').click();
  await expect(page.locator('.ptag')).toHaveCount(0);
  await expect(page.locator('#sub')).not.toContainText('Тренировок пока нет');
  expect(repo.puts.length).toBe(realPuts);
  expect(await page.evaluate(() => localStorage.getItem('lia_name'))).not.toBe('Тест');
});

test('питание: товары производителей из Open Food Facts по названию и штрихкоду', async ({page, repo, errors}) => {
  await withToken(page);
  await page.route('https://world.openfoodfacts.org/cgi/search.pl**', r => r.fulfill({json: {products: [
    {code: '4600000000001', product_name: 'Творог 5%', brands: 'Простоквашино', nutriments: {'energy-kcal_100g': 121, proteins_100g: 17, fat_100g: 5, carbohydrates_100g: 1.8}},
    {code: '4600000000002', product_name: 'Без калорий', brands: 'X', nutriments: {}}]}}));
  await page.route('https://world.openfoodfacts.org/api/v2/product/**', r => r.fulfill({json: {product: {code: '4607000000000', product_name_ru: 'Кефир 1%', brands: 'Домик в деревне', nutriments: {'energy-kcal_100g': 40, proteins_100g: 3, fat_100g: 1, carbohydrates_100g: 4}}}}));
  await page.goto('/app/#food');
  await page.locator('[data-fadd]').first().click();
  await page.locator('#fd_q').fill('творог прост');
  await expect(page.locator('#fd_sug')).toContainText('Товары производителей');
  await expect(page.locator('#fd_sug')).toContainText('Творог 5% (Простоквашино)');
  await expect(page.locator('#fd_sug')).not.toContainText('Без калорий');
  await page.locator('#fd_sug .fdo', {hasText: 'Простоквашино'}).click();
  await expect(page.locator('#fd_k')).toHaveValue('121');
  await expect(page.locator('#fd_p')).toHaveValue('17');
  await page.locator('#fd_q').fill('4607000000000');
  await expect(page.locator('#fd_sug')).toContainText('Кефир 1% (Домик в деревне)');
});
