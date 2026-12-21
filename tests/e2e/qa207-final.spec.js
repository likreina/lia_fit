import {test, expect, withToken} from './fixtures.js';
import {assistance} from '../fixtures/assistance.js';

for (const w of [25, 30, 35]) test('B02 · помощь ' + w + ' кг в плане и печати', async ({page, repo}) => {
  const {programs, workouts} = assistance(w);
  repo.data.profile.programs = programs;
  repo.data.workouts = workouts;
  await withToken(page);
  await page.goto('/app/#program');
  await page.locator('[data-pgtab=res]:visible').click();
  const fact = page.locator('.pgfact:visible').first();
  await expect(fact).toContainText('Подходов по плану: ' + (w > 30 ? 0 : 2) + ' из 2');
  const print = await page.locator('.pgres [data-ppdf]').first().evaluate(button => {
    let html = '';
    window.open = () => ({document: {open() {}, write(s) { html += s; }, close() {}}, focus() {}, print() {}});
    button.click();
    return new DOMParser().parseFromString(html, 'text/html').body.textContent;
  });
  for (const text of [await fact.innerText(), print]) {
    expect(text).not.toContain('с весом ниже плана');
    expect(text.includes('Подходов с помощью выше плана — 2')).toBe(w > 30);
  }
});

for (const [lang, label] of [['ru', 'Самостоятельно'], ['en', 'On my own'], ['de', 'Selbstständig']]) {
  test('U07 · профиль ' + lang, async ({page, repo}) => {
    await page.addInitScript(l => localStorage.setItem('lia_lang', l), lang);
    await page.goto('/app/?demo#profile');
    const mode = page.locator('.pfcard dd').filter({hasText: label}).first();
    await expect(mode).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1280, 1024, 768, 390, 320, 1920]) {
      await page.setViewportSize({width, height: 850});
      expect(await mode.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1 &&
          el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth;
      }), lang + width).toBe(true);
    }
    expect(repo.puts).toHaveLength(0);
  });
}

test('U08 · действия цикла не растягиваются до высоты календаря', async ({page, repo}) => {
  await page.goto('/app/?demo#cycle');
  const link = page.locator('#cyRecoveryLink');
  await expect(link).toBeVisible();
  for (const width of [1280, 390, 320, 768, 1024, 1920]) {
    await page.setViewportSize({width, height: 850});
    const card = await page.locator('#cy_now').boundingBox();
    const last = await link.boundingBox();
    const calendar = await page.locator('.cycal').first().boundingBox();
    expect(card.y + card.height - last.y - last.height).toBeLessThan(32);
    expect(width > 800 ? calendar.x >= card.x + card.width : calendar.y >= card.y + card.height).toBe(true);
  }
  expect(repo.puts).toHaveLength(0);
});
