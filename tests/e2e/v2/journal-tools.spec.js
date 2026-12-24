import {test,expect,withToken} from '../fixtures.js';

// «Журнал» по макету: над и под списком нет дат, действий и отчёта, всё это открывает «⋯».
for (const width of [390, 1280]) {
  test(`инструменты журнала закрыты, пока не нажата «⋯» · ${width}`, async ({page, repo, errors}) => {
    await page.setViewportSize({width, height: 844});
    await withToken(page);
    await page.addInitScript(() => { localStorage.setItem('lia_lang', 'ru'); localStorage.setItem('lia_jtools', '0'); });
    await page.goto('/app/#journal');
    await expect(page.locator('#wk [data-card]').first()).toBeVisible();
    const more = page.locator('#journalMore'), extras = page.locator('#tab-journal :is(.jfilt, .jhead, #jres, #jall)');
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    for (const el of await extras.all()) await expect(el).toBeHidden();
    await expect(page.locator('#journalView')).toBeVisible({visible: width >= 1024});
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#journalView')).toBeVisible();
    await expect(page.locator('#tab-journal .jfilt > summary')).toBeVisible();
    await expect(page.locator('#tab-journal .jhead summary')).toBeVisible();
    expect((await more.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
