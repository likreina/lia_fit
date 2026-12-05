import {test, expect, withToken} from './fixtures.js';

test.describe('профиль, сводка, программы', () => {
  test('профиль без входа: данные анкеты и частота сводки', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#profile');
    await expect(page.locator('#tab-profile')).toBeVisible();
    await expect(page.locator('#pf_edit')).toHaveText('Заполнить анкету');
    await expect(page.locator('[data-pfsum="28"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-pfsum="7"]').click();
    await expect(page.locator('[data-pfsum="7"]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => repo.data.profile.sumEvery).toBe(7);
    await page.locator('#pf_edit').click();
    await expect(page.locator('#onbv')).toBeVisible();
  });

  test('сводка за 4 недели на главной: PDF и «Понятно»', async ({page, repo, errors}) => {
    await withToken(page);
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => { window.open = () => null; window.print = () => {}; HTMLIFrameElement.prototype.print = () => {}; });
    await page.goto('/app/');
    await expect(page.locator('#ovsum')).toBeVisible();
    await expect(page.locator('#osh')).toContainText('Сводка за 4 недели');
    await page.locator('[data-sumpdf]').click();
    await page.locator('[data-sumok]').click();
    await expect(page.locator('#ovsum')).toHaveCount(0);
    await expect.poll(() => repo.data.profile.sumSeen).toBe('2026-12-05');
  });

  test('две программы из дневника появляются сами, с итогами и заменами', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3};
    await withToken(page);
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.goto('/app/#program');
    await expect.poll(() => (repo.data.profile.programs || []).map(p => p.id).sort().join()).toBe('pg-gym4,pg-plan8');
    const A = repo.data.profile.programs.find(p => p.id === 'pg-gym4');
    expect(A.status).toBe('done');
    expect(A.done.filter(s => !s.skip).length).toBe(31);
    await expect(page.locator('.pgres', {hasText: 'Итоги программы «Тренировка в зале'})).toContainText('31 из 32');
    await expect(page.locator('.pgres', {hasText: 'Итоги программы «Тренировка в зале'})).toContainText('замены:');
  });

  test('цикл: день и рекомендации к тренировкам — только у женщин', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 1, sex: 'f'};
    await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
    await page.addInitScript(() => localStorage.setItem('lia_cycle', JSON.stringify({on: true, len: 28, plen: 5, periods: [{start: '2026-12-04'}]})));
    await page.goto('/app/');
    await expect(page.locator('#ovtoday .cyline')).toContainText('День 2 цикла');
    await expect(page.locator('#ovtoday .cyline')).toContainText('Лёгкий режим');
    await page.goto('/app/#cycle');
    await expect(page.locator('.cytrain')).toContainText('Не поднимай максимальные веса');
  });

  test('у мужчин нет подраздела «Цикл»', async ({page, repo, errors}) => {
    repo.data.profile = {wgoal: 3, pseed: 1, sex: 'm'};
    await page.goto('/app/#body');
    await expect(page.locator('#subw')).toContainText('Вес и замеры');
    await expect(page.locator('#subw a[href="#cycle"]')).toHaveCount(0);
  });
});
