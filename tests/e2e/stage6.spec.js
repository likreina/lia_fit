// Этап 6: тестовый профиль, продукты производителей (Open Food Facts)
import {test, expect, withToken, addBtn, openProfile, openProfileActions, openProfileSwitcher} from './fixtures.js';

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
  await expect(page.locator('#splash')).toBeHidden();
  await openProfileSwitcher(page);
  page.once('dialog', d => d.accept());
  await Promise.all([page.waitForEvent('load'), page.locator('#pfp [data-pf="test"]').click()]);
  await expect(page.locator('.ptag')).toBeVisible();
  await expect.poll(() => test.puts).toBe(1);
  expect(test.data.workouts).toEqual([]);
  await expect(page.locator('#st')).toHaveAttribute('data-sync', 'synced');
  await expect(page.locator('#splash')).toBeHidden();
  await openProfile(page);
  await expect(page.locator('#sub')).toBeVisible();
  await expect(page.locator('#sub')).toContainText('Тренировок пока нет');
  // запись в тестовом профиле не трогает настоящий дневник
  await page.goto('/app/#body');
  await page.evaluate(() => localStorage.setItem('lia_name', 'Тест'));
  expect(await page.evaluate(() => localStorage.getItem('t:lia_name'))).toBe('Тест');
  await Promise.all([page.waitForEvent('load'), page.locator('.ptag').click()]);
  await expect(page.locator('.ptag')).toHaveCount(0);
  await expect(page.locator('#st')).toHaveAttribute('data-sync', 'synced');
  await expect(page.locator('#splash')).toBeHidden();
  await openProfile(page);
  await expect(page.locator('#sub')).toBeVisible();
  await expect(page.locator('#sub')).not.toContainText('Тренировок пока нет');
  expect(test.puts).toBe(1);
  expect(repo.puts).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem('lia_name'))).not.toBe('Тест');
});

test('питание: товары производителей из Open Food Facts по названию и штрихкоду', async ({page, repo, errors}) => {
  await withToken(page);
  await page.route('https://search.openfoodfacts.org/search**', r => r.fulfill({json: {hits: [
    {code: '4600000000001', product_name: 'Творог 5%', brands: ['xx:Простоквашино'], nutriments: {'energy-kcal_100g': 121, proteins_100g: 17, fat_100g: 5, carbohydrates_100g: 1.8}},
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

test('замеры: дополнительные поля, график «Другие замеры» и столбец в таблице', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#body');
  await expect(page.locator('#bmc [data-mk=calf]')).toHaveCount(0);
  await (await page.locator('#badd').isVisible() ? page.locator('#badd') : addBtn(page)).click();
  await page.locator('#b_d').fill('2021-01-05');
  await page.locator('#b_a').fill('66');
  await page.locator('#bmore summary').click();
  await page.locator('#bx_calf').fill('35');
  await page.locator('#bx_arm').fill('29');
  await page.locator('#bform button[type=submit]').click();
  await expect.poll(() => repo.data.body.find(m => m.date === '2021-01-05')?.calf).toBe(35);
  expect(repo.data.body.find(m => m.date === '2021-01-05').arm).toBe(29);
  await page.locator('[data-bp=all]').click();
  await expect(page.locator('#bmc [data-mk=calf]')).toContainText('35');
  await expect(page.locator('#btb')).toContainText('голень 35');
});

test('резервная копия .json: добавляет только новое, метка «беременность» видна в журнале', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  const before = repo.data.workouts.length;
  const bk = {v: 2, workouts: [repo.data.workouts[0], {id: 'w-h-1', date: '2025-04-21', gym: 'SS Adler', preg: true, items: [{ex: 'Ягодичный мост', s: 3, r: 12, w: 40, wt: 'total', l: '', v: '', n: ''}]}],
    body: [{id: 'm-h-1', date: '2021-01-05', waist: 66, hips: 97, thigh: 58, calf: 35, arm: 29, n: ''}], profile: {acts: [{id: 'a-h-1', date: '2025-05-02', kind: 'stepper', min: 20}]}};
  page.once('dialog', d => d.accept());
  await page.locator('#tab-journal .jhead .xmore summary').click();
  await page.locator('#djopen2').click();
  await page.locator('#dj_file').setInputFiles({name: 'lia-fit-2025.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bk))});
  await expect.poll(() => repo.data.workouts.length).toBe(before + 1);
  await expect.poll(() => repo.data.body.some(m => m.id === 'm-h-1')).toBe(true);
  await expect.poll(() => (repo.data.profile.acts || []).length).toBe(1);
  const entry = page.locator('#wk [data-card="w-h-1"]');
  if (!(await entry.isVisible())) await page.locator('#jall').click();
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(page).toHaveURL(/workout=w-h-1/);
  const selected = page.locator('#workoutDetailBody [data-id="w-h-1"]');
  await expect(selected.locator('.tpreg')).toBeVisible();
  await expect(selected.locator('.tpreg')).toContainText('беременность');
});

test('бренд: знак в меню, в заставке — значок, маскота нет, условия в справке', async ({page, repo, errors}) => {
  await withToken(page);
  // Заставка удаляется таймером. Проверяем её до запуска таймера даже на медленном CI.
  await page.clock.install({time: new Date('2026-12-10T09:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-10T09:01:00Z'));
  await page.goto('/app/');
  const brand = page.locator('.tabs .sbrand img');
  await expect(brand).toHaveAttribute('src', /icon\.svg/);
  if (page.viewportSize().width >= 1024) await expect(brand).toBeVisible();
  else await expect(brand).toBeHidden();
  await expect(page.locator('#sectionTitle')).toHaveText('Сегодня');
  await expect(page.locator('header h1 .hlogo')).toHaveCount(0);
  await expect(page.locator('#splash img')).toHaveAttribute('src', /icon\.svg/);
  await page.clock.resume();
  await openProfileActions(page);
  await page.locator('#helpopen').click();
  await expect(page.locator('#helpv .hsec > summary .ht b')).toHaveText(['Начать', 'Записать тренировку', 'Бег, плавание и другие виды спорта', 'Шаг веса', 'Программа тренера', 'Питание', 'Цикл', 'Резервная копия и удаление данных', 'Если что-то не работает', 'Ответственность и условия', 'Частые вопросы']);
  await expect(page.locator('#helpv img[src*=fox]')).toHaveCount(0);
  // поиск по справке
  await page.locator('#hq').fill('штрихкод');
  await expect(page.locator('#helpv .hsec:visible')).toHaveCount(1);
  await expect(page.locator('#h-food')).toHaveAttribute('open', '');
  await page.locator('#hq').fill('абракадабра');
  await expect(page.locator('#hnone')).toBeVisible();
});

test('кнопка «?» открывает справку на нужном разделе', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#program');
  await page.locator('#tab-program .qhelp').click();
  await expect(page.locator('#helpv')).toBeVisible();
  await expect(page.locator('#h-program')).toHaveAttribute('open', '');
  await expect(page.locator('#h-workout')).not.toHaveAttribute('open', '');
});
