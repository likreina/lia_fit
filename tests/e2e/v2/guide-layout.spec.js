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

test('«Гид»: пункт списка с жирным началом читается строкой, чипы «В статье» в одну строку', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('lia_onb', 'later');
    localStorage.setItem('lia_disc', '1');
  });
  await page.setViewportSize({width: 390, height: 844});
  for (const n of [19, 28, 31, 34, 37]) {
    await page.goto(`/app/#guide?a=${n}`);
    await expect(page.locator('#tab-guide .gd-steps li').first()).toBeVisible();
    // жирное начало идёт в одну строку с текстом, а не отдельной узкой колонкой
    const narrow = await page.locator('#tab-guide .gd-steps b').evaluateAll(bs => bs.filter(b => b.getBoundingClientRect().height > 50 && b.getBoundingClientRect().width < 120).map(b => b.textContent));
    expect(narrow, `статья ${n}`).toEqual([]);
  }
  await page.goto('/app/#guide?a=12');
  await expect(page.locator('#tab-guide .gd-anchors button').first()).toBeVisible();
  const rows = await page.locator('#tab-guide .gd-anchors button').evaluateAll(bs => new Set(bs.map(b => Math.round(b.getBoundingClientRect().top))).size);
  expect(rows).toBe(1);
});

test('«Гид»: двузначные номера в боковом списке статьи не переносятся', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('lia_onb', 'later');
    localStorage.setItem('lia_disc', '1');
  });
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto('/app/#guide?a=6');
  await expect(page.locator('#tab-guide .gd-rail li span').first()).toBeVisible();
  const tall = await page.locator('#tab-guide .gd-rail li span').evaluateAll(list => list.filter(e => e.getBoundingClientRect().height > 20).map(e => e.textContent));
  expect(tall).toEqual([]);
});
