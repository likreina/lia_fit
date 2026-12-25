import {test, expect} from '../fixtures.js';

// Замечание владельца 25.12: соседние кнопки «Предыдущая» и «Следующая» были разной высоты.
for (const width of [390, 1280]) {
  test(`«Гид»: соседние кнопки и карточки одной высоты (${width})`, async ({page}) => {
    await page.addInitScript(() => {
      localStorage.setItem('lia_onb', 'later');
      localStorage.setItem('lia_disc', '1');
    });
    await page.setViewportSize({width, height: 900});
    for (const n of [4, 14, 33]) {
      await page.goto(`/app/#guide?a=${n}`);
      await expect(page.locator('#tab-guide .gd-pages a').first()).toBeVisible();
      const heights = await page.locator('#tab-guide .gd-pages a').evaluateAll(as => as.map(a => Math.round(a.getBoundingClientRect().height)));
      expect(new Set(heights).size, `статья ${n}: ${heights}`).toBe(1);
    }
    await page.goto('/app/#guide');
    await expect(page.locator('#tab-guide .gd-cards').first()).toBeVisible();
    const uneven = await page.locator('#tab-guide .gd-cards').evaluateAll(lists => lists.flatMap(list => {
      const rows = new Map();
      for (const li of list.children) {
        const r = li.firstElementChild.getBoundingClientRect();
        if (r.height) rows.set(Math.round(r.top), [...(rows.get(Math.round(r.top)) || []), Math.round(r.height)]);
      }
      return [...rows.values()].filter(h => new Set(h).size > 1);
    }));
    expect(uneven).toEqual([]);
  });
}
