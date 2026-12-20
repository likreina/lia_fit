// Нижняя навигация на телефоне: в центре каждой кнопки раздела верхний элемент — сама кнопка,
// её ничто не перекрывает (20.12: на iPhone кнопки срабатывали не с первого раза).
// Проверяем на всех разделах, при свёрнутой тренировке и после прокрутки страницы.
import {test, expect, withToken} from '../fixtures.js';

const covered = page => page.evaluate(() => [...document.querySelectorAll('#dock .rail > a')].filter(a => a.getClientRects().length).map(a => {
  const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  return {tab: a.getAttribute('href'), ok: !!hit && (hit === a || a.contains(hit)), hit: hit ? (hit.id || hit.className || hit.tagName) : null,
    inView: r.bottom <= innerHeight + 0.5 && r.top >= 0, h: Math.round(r.height)};
}).filter(x => !x.ok || !x.inView || x.h < 44));

for (const size of [{width: 375, height: 667}, {width: 390, height: 844}]) {
  test(`нижняя навигация не перекрыта · ${size.width}×${size.height}`, async ({page, repo, errors}) => {
    await page.setViewportSize(size);
    await withToken(page);
    await page.goto('/app/#progress');
    const links = page.locator('#dock .rail > a');
    await expect(links.first()).toBeVisible();
    for (const href of await links.evaluateAll(as => as.map(a => a.getAttribute('href')))) {
      await page.locator(`#dock .rail > a[href="${href}"]`).click();
      await page.mouse.wheel(0, 2000);
      expect(await covered(page), href).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
