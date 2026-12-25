// Анимации включены (как у большинства пользователей): окна открываются и закрываются с анимацией,
// повторное открытие во время закрытия не теряет окно, плавная прокрутка к карточке упражнения.
import {test, expect, withToken, openStrengthList} from './fixtures.js';

test.use({reducedMotion: 'no-preference'});

test('с анимациями: окно закрывается и сразу открывается снова, карточка упражнения открывается', async ({page, repo, errors}) => { void repo;
  await withToken(page);
  await page.goto('/app/#growth');
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false);
  await openStrengthList(page);
  const ex = page.locator('#list .ex', {hasText: 'Ягодичный мост'}).first();
  await ex.click();
  const opener = page.locator('#detail [data-tq]');
  const overlay = page.locator('#tqv');
  const close = overlay.getByRole('button', {name: 'Закрыть', exact: true});
  await expect(opener).toBeVisible();
  await opener.click();
  await expect(overlay).toBeVisible();
  await expect(close).toBeVisible();

  // Закрываем настоящей кнопкой. Пока фон inert, повторный вызов того же
  // элемента синтетически воспроизводит гонку, а не имитирует второй тап.
  await page.clock.install();
  await overlay.evaluate(ov => {
    window.motionOverlap = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (!ov.classList.contains('out')) return;
        observer.disconnect();
        const animation = getComputedStyle(ov).animationName;
        document.querySelector('#detail [data-tq]').click();
        resolve(animation);
      });
      observer.observe(ov, {attributes: true, attributeFilter: ['class']});
    });
  });
  await close.click();
  expect(await page.evaluate(() => window.motionOverlap)).not.toBe('none');
  await expect(overlay).not.toHaveClass(/\bout\b/);
  // Проверяем после исходного интервала, когда устаревший таймер уже мог бы закрыть окно.
  await page.clock.runFor(400);
  await expect(overlay).toBeVisible();
  await expect(overlay).not.toHaveClass(/\bout\b/);
  await close.click();
  await page.clock.runFor(230);
  await expect(overlay).toBeHidden();
});
