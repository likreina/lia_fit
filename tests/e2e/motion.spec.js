// Анимации включены (как у большинства пользователей): окна открываются и закрываются с анимацией,
// повторное открытие во время закрытия не теряет окно, плавная прокрутка к карточке упражнения.
import {test, expect, withToken} from './fixtures.js';

test.use({reducedMotion: 'no-preference'});

test('с анимациями: окно закрывается и сразу открывается снова, карточка упражнения открывается', async ({page, repo, errors}) => { void repo;
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  const ex = page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first();
  await ex.click();
  await expect(page.locator('#detail [data-tq]')).toBeVisible();
  // кнопка техники открывает окно; закрытие идёт с анимацией 230 мс — открываем повторно, не дожидаясь
  await page.locator('#detail [data-tq]').evaluate(b => b.click());
  await expect(page.locator('#tqv')).toBeVisible();
  await page.evaluate(() => { document.querySelector('#tqv [data-close]').click(); document.querySelector('#detail [data-tq]').click(); });
  await page.waitForTimeout(400);
  await expect(page.locator('#tqv')).toBeVisible();
  await expect(page.locator('#tqv')).not.toHaveClass(/\bout\b/);
  await page.locator('#tqv [data-close]').evaluate(b => b.click());
  await expect(page.locator('#tqv')).toBeHidden();
});
