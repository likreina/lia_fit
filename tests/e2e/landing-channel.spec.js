import {test, expect} from './fixtures.js';

for (const prefix of ['', '/test']) {
  test(`локализованные ссылки лендинга остаются в канале ${prefix || 'stable'}`, async ({page, request}) => {
    const base = `${prefix}/`;
    expect((await (await request.get(`${base}version.json`)).json()).channel).toBe(prefix ? 'test' : 'stable');
    for (const lang of ['ru', 'en', 'de']) {
      await page.goto(lang === 'ru' ? base : `${base}${lang}/`);
      const ctas = page.locator('.hero-copy a[href]');
      await expect(ctas).toHaveCount(2);
      expect(await ctas.evaluateAll(links => links.map(link => {
        const url = new URL(link.href);
        return url.pathname + url.search;
      }))).toEqual([`${base}app/?demo`, `${base}app/?login`]);
      const demoBySport = page.locator('#sports a.spc');
      await expect(demoBySport).toHaveCount(6);
      for (const href of await demoBySport.evaluateAll(links => links.map(link => link.href))) {
        const url = new URL(href);
        expect(url.pathname).toBe(`${base}app/`);
        expect(url.searchParams.has('demo')).toBe(true);
        expect(url.searchParams.get('sport')).toBeTruthy();
      }
    }
  });
}
