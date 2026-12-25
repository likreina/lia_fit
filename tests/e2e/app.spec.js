import {test, expect, DATA, withToken, addBtn, openProfile, openProfileActions, revealProgressSubnav} from './fixtures.js';

test.describe('просмотр', () => {
  test('загружает дневник из GitHub и показывает прогресс', async ({page, repo, errors}, info) => {
    await page.goto('/app/');
    await expect(page).toHaveTitle('STREBIVO');
    await expect(page.locator('#bento #ovtoday, #bento .ovempty').first()).toBeVisible(); // V-05: пустой дневник — без нулевых карточек
    await expect(page.locator('#st')).toContainText('Только просмотр');
    await page.goto('/app/#growth');
    await expect(page.locator('#list .ex').first()).toBeVisible();
    if (info.project.name !== 'desktop') await page.locator('#list .ex').first().click(); // на телефоне упражнение открывается отдельным экраном
    await expect(page.locator('#detail svg').first()).toBeVisible();
  });

  test('поиск по упражнениям фильтрует список', async ({page, repo, errors}) => {
    await page.goto('/app/#growth');
    const total = await page.locator('#list .ex').count();
    await page.locator('#q').fill('ягодичн');
    await expect(page.locator('#list .ex')).not.toHaveCount(total);
    for (const name of await page.locator('#list .ex .nm').allTextContents()) expect(name.toLowerCase()).toContain('ягодичн');
    await page.locator('#q').fill('несуществующее упражнение');
    await expect(page.locator('#list .empty')).toBeVisible();
  });

  test('разделы и подразделы открываются по ссылкам', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await expect(page.locator('#subnav')).toBeHidden(); // «Сегодня» — без подразделов
    await page.locator('.tabs a[data-grp=train]').click();
    await expect(page).toHaveURL(/#journal$/);
    await expect(page.locator('#tab-journal')).toBeVisible();
    await expect(page.locator('#wk [data-card]').first()).toBeVisible();
    await page.locator('#subw a', {hasText: 'Программы'}).click();
    await expect(page.locator('#tab-program')).toBeVisible();
    await page.locator('.tabs a[data-grp=progress]').click();
    await expect(page.locator('#tab-sports')).toBeVisible();
    await expect(page.locator('#subw a')).toHaveText(['Общий', 'Силовые', 'Мышцы', 'Восстановление', 'Вес и замеры', 'Шаги']);
    await revealProgressSubnav(page);
    const recovery = page.locator('#subw a[href="#recovery"]');
    await recovery.click();
    await expect(page).toHaveURL(/#recovery$/);
    await expect(page.locator('#tab-recovery')).toBeVisible();
    await expect(recovery).toHaveAttribute('aria-current', 'page');
    await page.goBack();
    await expect(page.locator('#tab-sports')).toBeVisible();
    await revealProgressSubnav(page);
    await page.locator('#subw a', {hasText: 'Вес и замеры'}).click();
    await expect(page.locator('#tab-body')).toBeVisible();
    await expect(page.locator('#btb tr:not(.yr)')).toHaveCount(DATA.body.length);
    await expect(page.locator('#tab-progress')).toBeHidden();
    // раздел помнит последний подраздел
    await page.locator('.tabs a[data-grp=train]').click();
    await expect(page.locator('#tab-program')).toBeVisible();
    await page.goto('/app/#profile');
    await expect(page.locator('#subw a')).toHaveText(['Профиль', 'Здоровье', 'Добавки и витамины']); // «Цикл» — только если в анкете женский пол
  });

  test('работает без сети: показывает стартовые данные и сообщает об ошибке', async ({page, repo, errors}) => {
    repo.status = 500;
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('GitHub недоступен');
    await expect(page.locator('#bento #ovtoday, #bento .ovempty').first()).toBeVisible(); // V-05: пустой дневник — без нулевых карточек
  });

  test('переключатель темы запоминает выбор', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await openProfile(page);
    if (await page.locator('#thm').isVisible()) await page.locator('#thm').click();
    else { await openProfileActions(page); await page.locator('#thm2').click(); }
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('запись', () => {
  test('новая тренировка сохраняется и отправляется в GitHub (ветка main)', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Сохранено');

    await addBtn(page).click();
    await page.locator('#fd').fill('2030-01-15');
    await page.locator('#fgp button', {hasText: 'Новый зал'}).click();
    await page.locator('#fg').fill('Тестовый зал');
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption('__new');
    await row.locator('.exn').fill('Тестовое упражнение');
    await row.locator('.fw').fill('12,5');
    await row.locator('.fs').fill('3');
    await row.locator('.fr').fill('10');
    await page.locator('#form button[type=submit]').click();

    await expect(page).toHaveURL(/#journal$/);
    await expect.poll(() => repo.data.workouts.some(w => w.date === '2030-01-15')).toBe(true);
    const put = repo.puts.at(-1);
    expect(put.branch).toBe('main');
    expect(put.auth).toBe('Bearer test-token');
    const saved = repo.data.workouts.find(w => w.date === '2030-01-15');
    expect(saved.gym).toBe('Тестовый зал');
    expect(saved.items[0]).toMatchObject({ex: 'Тестовое упражнение', s: 3, r: 10, w: 12.5, wt: 'total'});
    expect(repo.data.workouts).toHaveLength(DATA.workouts.length + 1);
    const entry = page.locator(`#wk [data-card="${saved.id}"]`);
    await expect(entry).toHaveCount(1);
    await entry.click();
    await expect(entry).toHaveAttribute('aria-expanded', 'true');
    const detail = page.locator('#workoutDetailBody article');
    await expect(detail).toBeVisible();
    await expect(detail).toContainText('Тестовый зал');
    await expect(detail.locator('.journal-sets li')).toContainText('Тестовое упражнение');
  });

  test('форма тренировки валидирует обязательные поля', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/');
    await addBtn(page).click();
    await expect(page.locator('#st')).toContainText('Сохранено');
    const before = repo.puts.length;
    const row = page.locator('#rows .row').first();
    await row.locator('select.exs').selectOption('__new');
    await page.locator('#form button[type=submit]').click();
    await expect(page.locator('#ferr')).toContainText('Впиши название');
    expect(repo.puts).toHaveLength(before);
  });

  test('замер тела добавляется на вкладке «Тело»', async ({page, repo, errors}) => {
    const day='2026-12-10';
    // The archive scopes the visible table to the selected period, which ends today.
    await page.clock.setFixedTime(new Date(day+'T12:00:00Z'));
    await withToken(page);
    await page.goto('/app/#body');
    await expect(page.locator('#st')).toContainText('Сохранено');
    // на телефоне замер записывает плавающая кнопка
    await (await page.locator('#badd').isVisible() ? page.locator('#badd') : addBtn(page)).click();
    await page.locator('#b_d').fill(day);
    await page.locator('#b_w').fill('61,4');
    await page.locator('#bform button[type=submit]').click();
    await expect(page.locator('#btb tr:not(.yr)')).toHaveCount(DATA.body.length + 1);
    await expect.poll(() => repo.data.body.some(m => m.date === day && m.w === 61.4)).toBe(true);
  });

  test('неверный ключ — понятное сообщение, данные остаются на устройстве', async ({page, repo, errors}) => {
    await withToken(page, 'bad');
    repo.status = 401;
    await page.goto('/app/');
    await expect(page.locator('#st')).toContainText('Ключ не подошёл');
  });
});
