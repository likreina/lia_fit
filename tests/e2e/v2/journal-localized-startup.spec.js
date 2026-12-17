import {test, expect} from '@playwright/test';

for (const [lang, pool, pace] of [
  ['ru', 'бассейн 25 м', 'темп'],
  ['en', 'pool 25 m', 'pace'],
  ['de', 'Becken 25 m', 'Tempo'],
]) {
  test('Cold demo Journal opens and translates its new details · '+lang, async ({page, baseURL}) => {
    const origin = new URL(baseURL).origin, errors = [], outbound = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.origin === origin) return r.continue();
      if (u.hostname === 'api.github.com') outbound.push(u.pathname);
      return r.abort();
    });
    await page.addInitScript(l => localStorage.setItem('lia_lang', l), lang);
    // Real browser timers: the user should reach the real content within the normal assertion budget.
    const started = performance.now();
    await page.goto('/app/?demo#journal?all=1');
    await expect(page.locator('#splash')).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    const swim = page.locator('#wk [data-card$="-swim"]').first();
    await expect(swim).toBeVisible();
    expect(performance.now() - started, 'cold navigation to an unobstructed, usable Journal').toBeLessThan(5_000);
    await swim.click();
    const details = page.locator('#workoutDetailBody .work-detail');
    await expect(details).toContainText(pool);
    await expect(details).toContainText(pace);
    await page.goBack();
    await expect(details).toBeHidden();
    await expect(swim).toBeFocused();
    expect(outbound).toEqual([]);
    expect(errors).toEqual([]);
  });
}
