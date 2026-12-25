import {test, expect, withToken, DATA, revealProgressSubnav,choosePeriod,chooseGrowth, chooseMuscles, openStrengthList} from './fixtures.js';
import {resolve} from '../../assets/js/exercises.js';

// Свои периоды: «Рост силы» показывает только упражнения из выбранных дат, «Мышцы» и «Обзор» считают за них
test('рост силы за свои даты — в списке только упражнения из этого периода', async ({page, repo, errors}) => {
  await page.goto('/app/#growth');
  const heading=page.locator('#sectionTitle');
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText(page.viewportSize().width>=1024?'Силовые':'Прогресс');
  await revealProgressSubnav(page);
  const current=page.locator('#subw a[href="#growth"]');
  await expect(current).toBeVisible();
  await expect(current).toHaveText('Силовые');
  await expect(current).toHaveAttribute('aria-current','page');
  await openStrengthList(page);
  await expect(page.locator('#list .ex .nm', {hasText: /^Скорпион$/})).toHaveCount(1);
  await chooseGrowth(page,'custom');
  await expect(page.locator('#gpd')).toBeVisible();
  await page.locator('#gp_f').fill('2026-09-15');
  await page.locator('#gp_t').fill('2026-09-17');
  await page.locator('#gp_t').dispatchEvent('change');
  await expect(page.locator('#list .ex .nm', {hasText: /^Скорпион$/})).toHaveCount(0);
  await expect(page.locator('#list .ex .nm', {hasText: /^Вертикальная тяга$/})).toHaveCount(1); // R-01: синонимы — одна строка семейства
  const n = new Set(DATA.workouts.filter(w => w.date >= '2026-09-15' && w.date <= '2026-09-17').flatMap(w => w.items.map(i => resolve(i).fid))).size;
  await expect(page.locator('#list .ex')).toHaveCount(n);
  // выбор запоминается
  await page.reload();
  await expect(page.locator('#gper [data-gp=custom]')).toHaveAttribute('aria-pressed', 'true');
  await openStrengthList(page);
  await expect(page.locator('#list .ex')).toHaveCount(n);
});

test('мышцы и обзор: свои даты', async ({page, repo, errors}) => {
  await page.goto('/app/#muscles');
  await chooseMuscles(page, 'custom');
  await page.locator('#mp_f').fill('2026-10-01');
  await page.locator('#mp_t').fill('2026-10-31');
  await page.locator('#mp_t').dispatchEvent('change');
  await expect(page.locator('#msum')).toContainText('период 01.10 — 31.10');
  await page.goto('/app/#sports');
  await choosePeriod(page,'custom');
  await page.locator('#op_f').fill('2026-10-01');
  await page.locator('#op_t').fill('2026-10-31');
  await page.locator('#op_t').dispatchEvent('change');
  await expect(page.locator('.pvo-metrics-range')).toHaveAttribute('data-from','2026-10-01');
  await expect(page.locator('.pvo-metrics-range')).toHaveAttribute('data-to','2026-10-31');
});

test('сохранение: правки подряд уходят одной записью, повторная — без скачивания дневника', async ({page, repo, errors}) => {
  await withToken(page);
  const gets = [];
  page.on('request', r => { if (new URL(r.url()).hostname === 'api.github.com' && r.method() === 'GET') gets.push(r.url()); });
  await page.goto('/app/#sports');
  await expect(page.locator('#st')).toContainText('Сохранено');
  const g0 = gets.length, p0 = repo.puts.length;
  // две правки подряд в одном тике — от скорости машины не зависит
  const goals = list => page.evaluate(list => {
    for (const [w, r] of list) {
      document.getElementById('ovgadd').open = true;
      document.getElementById('og_ex').selectedIndex = 1;
      document.getElementById('og_w').value = w;
      document.getElementById('og_r').value = r;
      document.getElementById('ovgf').requestSubmit();
    }
  }, list);
  await goals([['80', '8'], ['90', '6']]);
  await expect.poll(() => repo.data.profile?.goals?.length).toBe(2);
  await expect(page.locator('#st')).toContainText('Сохранено');
  expect(repo.puts.length - p0).toBe(1);
  await goals([['100', '5']]);
  await expect.poll(() => repo.data.profile?.goals?.length).toBe(3);
  expect(repo.puts.length - p0).toBe(2);
  expect(gets.length).toBe(g0);
});
