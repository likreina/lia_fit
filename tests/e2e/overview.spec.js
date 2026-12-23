import {test, expect, withToken, addBtn,choosePeriod} from './fixtures.js';

test.describe('обзор', () => {
  test('«Что сегодня»: давно не тренированные мышцы и тренировка, которую можно повторить', async ({page, repo, errors}) => {
    await page.clock.setFixedTime(new Date('2026-12-08T10:00:00'));
    await page.goto('/app/');
    await expect(page.locator('#ovtoday h3')).toContainText('Сегодня');
    await expect(page.locator('#today-date')).toContainText('8 декабря');
    await expect(page.locator('#mhint .ovstale li').first()).toContainText(/дн/, {useInnerText: false});
    const rep = page.locator('#ovtoday [data-ovday]');
    if (await rep.count()) {
      await page.locator('#ovtoday [data-ovform]').click();
      await expect(page.locator('#ov')).toBeVisible();
      await expect(page.locator('#dt')).toHaveText('Тренировка дня');
      await expect(page.locator('#qmsg')).toContainText('с учётом прогрессии');
      expect(await page.locator('#rows .row').count()).toBeGreaterThan(0);
      await page.locator('#cancel').click();
      await rep.click();
      await expect(page.locator('#lv')).toBeVisible();
      expect(await page.locator('#lv_list .lvx').count()).toBeGreaterThan(0);
    }
  });

  test('итоги: цель на неделю, серия, переключение периода, цели упражнений', async ({page, repo, errors}) => {
    await withToken(page);
    await page.clock.setFixedTime(new Date('2026-11-30T20:00:00+03:00'));
    await page.goto('/app/#sports');
    await expect(page.locator('#st')).toContainText('Сохранено');
    await expect(page.locator('#overview-analytics .trep h3')).toHaveText('Итоги периода');
    await expect(page.locator('#overview-analytics .trep .trk > div').first()).toContainText('Тренировки');
    await choosePeriod(page, 30);
    await expect(page.locator('#overview-period')).toHaveValue('30');
    await expect(page.locator('.pvo-scoreboard > div').first().locator('dd').first()).toContainText('/ 13');
    await expect(page.locator('.pvo-goal')).toHaveText('Цель на месяц');
    // цель тренировок в неделю меняется в анкете
    await page.locator('a[data-grp=profile]').click();
    await page.locator('#pf_edit').click();
    await page.locator('#onb_sex [data-osex=f]').click();
    await page.locator('#onb_wg [data-owg="4"]').click();
    await page.locator('#onb_ok').check();
    await page.locator('#onbform button[type=submit]').click();
    await expect.poll(() => repo.data.profile?.wgoal).toBe(4);
    await page.goto('/app/#sports');
    await choosePeriod(page, 7);
    await expect(page.locator('.pvo-scoreboard > div').first().locator('dd').first()).toContainText('/ 4');
    await page.locator('#og_ex').selectOption('Ягодичный мост');
    await page.locator('#og_w').fill('80');
    await page.locator('#og_r').fill('8');
    await page.locator('#ovgf button[type=submit]').click();
    await expect(page.locator('#overview-analytics .ovgoals li .gt')).toHaveText('Ягодичный мост');
    await expect(page.locator('#overview-analytics .ovgoals li .gc')).toHaveText('цель 80 кг × 8');
    await expect.poll(() => repo.data.profile?.goals?.length).toBe(1);
    await page.locator('#overview-analytics [data-gdel]').click();
    await expect(page.locator('#overview-analytics .ovgoals li')).toHaveCount(0);
  });

  test('в форме — совет прогрессии', async ({page, repo, errors}) => {
    await page.goto('/app/');
    await addBtn(page).click();
    await page.locator('#rows .row select.exs').first().selectOption('Боковые отведения');
    await expect(page.locator('#rows .row .hint').first()).toContainText('Прошлый раз');
  });
});
