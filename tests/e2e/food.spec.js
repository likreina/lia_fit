import {test, expect, withToken} from './fixtures.js';

test.describe('питание', () => {
  test.beforeEach(async ({page})=>{
    // This suite uses the included food catalogue and an in-memory GitHub fixture.
    await page.route(/^https:\/\/(search|world)\.openfoodfacts\.org\//,route=>route.fulfill({json:{hits:[]}}));
  });
  test('цель → норма по формулам, запись еды и воды сохраняются в GitHub', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#food');
    await expect(page.locator('#st')).toContainText('Сохранено');
    // цель
    await page.locator('#fgoal summary').click();
    await page.locator('#p_by').fill('1995');
    await page.locator('#p_h').fill('165');
    await page.locator('#p_goal [data-goal=lose]').click();
    await page.locator('#pform button[type=submit]').click();
    // With no sex provided we don't choose one silently or show formula results.
    await expect(page.locator('#presult')).toContainText('Пол: Не указано');
    await expect(page.locator('#presult .ptab tbody tr')).toHaveCount(0);
    await expect.poll(() => repo.data.profile?.goal).toBe('lose');
    expect(repo.data.profile?.sex).toBeUndefined();
    await page.locator('#pform [data-sex=f]').click();
    await page.locator('#pform button[type=submit]').click();
    await expect(page.locator('#presult .ptab tbody tr')).toHaveCount(3);
    await expect(page.locator('#presult')).toContainText('Норма для цели');
    await expect(page.locator('#fsum')).toHaveAttribute('data-state','empty');
    await expect(page.locator('#fsum .fkc b')).toHaveText('0');
    await expect(page.locator('#fsum .fkc .note')).toHaveText(/^из [\d\s]+ ккал$/);
    await expect(page.locator('#fsum .fcalc')).toContainText('Миффлин');
    await expect(page.locator('#fsum .fcalc')).toContainText('с учётом цели −550 ккал');
    await expect.poll(() => repo.data.profile?.goal).toBe('lose');
    // еда из базы продуктов
    await page.locator('[data-fadd=breakfast]').click();
    await page.locator('#fd_q').fill('гречка, вар');
    await page.locator('#fd_sug .fdo').first().click();
    await expect(page.locator('#fd_k')).toHaveValue('110');
    await page.locator('#fd_g').fill('200');
    await expect(page.locator('#fd_tot')).toContainText('220 ккал');
    await page.locator('#fdform button[type=submit]').click();
    await expect(page.locator('#fmeals')).toContainText('Гречка, варёная');
    await expect(page.locator('#fsum .fkc b')).toHaveText('220');
    await expect(page.locator('#fsum .fkc .note').last()).toContainText('из');
    // только калории
    await page.locator('[data-fadd=snack]').click();
    await page.locator('#fd_q').fill('Пирожное');
    await page.locator('#fd_only').check();
    await page.locator('#fd_kc').fill('350');
    await page.locator('#fdform button[type=submit]').click();
    await expect(page.locator('#fsum .fkc b')).toHaveText('570');
    // вода
    await page.locator('#fwater [data-wa="500"]').click();
    await page.locator('#fwater [data-wa="250"]').click();
    await expect(page.locator('#fwater').getByRole('status')).toHaveText(/^750 из 1\s750 мл$/);
    await expect.poll(() => repo.data.food?.length).toBe(2);
    await expect.poll(() => Object.values(repo.data.water || {})[0]).toBe(750);
    // итоги
    await expect(page.locator('#fpsum')).toContainText('1 кг жира ≈ 7');
    await expect(page.locator('#fpsum')).toContainText('учтено дней: 1 из 7');
  });

  test('запись можно изменить и удалить с отменой', async ({page, repo, errors}) => {
    await withToken(page);
    await page.goto('/app/#food');
    await page.locator('[data-fadd=lunch]').click();
    await page.locator('#fd_q').fill('Суп');
    await page.locator('#fd_only').check();
    await page.locator('#fd_kc').fill('200');
    await page.locator('#fdform button[type=submit]').click();
    await page.locator('#fmeals [data-fe]').first().click();
    await page.locator('#fd_del').click();
    await expect(page.locator('#fmeals [data-fe]')).toHaveCount(0);
    await page.locator('.msg button', {hasText: 'Вернуть'}).click();
    await expect(page.locator('#fmeals [data-fe]')).toHaveCount(1);
  });
});
