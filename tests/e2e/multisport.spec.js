import {test, expect, withToken} from './fixtures.js';

test('виды спорта: выбор в профиле, запись бега отрезками, плавания и бокса', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, sex: 'f'};
  await withToken(page);
  await page.goto('/app/#profile');
  // по умолчанию — только силовые: «Записать тренировку» сразу открывает силовую
  await expect(page.locator('[data-spt="strength"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-spt="run"]').click();
  await page.locator('[data-spt="swim"]').click();
  await expect(page.locator('.pfsp summary b')).toHaveText(['Силовые', 'Бег', 'Плавание']);
  await page.locator('.pfsp', {hasText: 'Бег'}).locator('summary').click();
  await page.locator('[data-spf="run"][data-v="3"]').click();
  await page.locator('[data-spgoal="run"] [data-gm]').fill('5');
  await page.locator('[data-spgoal="run"] [data-gs]').fill('25:00');
  await page.locator('[data-spgoal="run"] button[type=submit]').click();
  await expect.poll(() => repo.data.profile.sports?.find(s => s.id === 'run')?.goal).toBe('5 км за 25:00');
  expect(repo.data.profile.sports.find(s => s.id === 'run').freq).toBe(3);

  // запись: сначала выбор вида
  await page.goto('/app/');
  await page.locator('#add').click();
  await expect(page.locator('#spkv')).toBeVisible();
  await page.locator('[data-spk="run"]').click();
  await page.locator('#spk_past').click();
  await expect(page.locator('#tab-other')).toBeVisible();
  await page.locator('#a_type').selectOption('run');
  const seg = page.locator('#a_segs .aseg');
  await seg.nth(0).locator('.a_sm').fill('1');
  await seg.nth(0).locator('.a_ss').fill('5:10');
  await page.locator('[data-segadd]').click();
  await seg.nth(1).locator('.a_sm').fill('4');
  await seg.nth(1).locator('.a_ss').fill('20:20');
  await expect(page.locator('#a_pace')).toHaveText('Итого 5 км · за 25:30 · темп 5:06 мин/км');
  await page.locator('[data-arpe="7"]').click();
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts?.length).toBe(1);
  const run = repo.data.profile.acts[0];
  expect(run).toMatchObject({type: 'run', sport: 'run', min: 26, km: 5, rpe: 7});
  expect(run.blocks[0].items).toEqual([{m: 1000, s: 310}, {m: 4000, s: 1220}]);
  await expect(page.locator('#a_list')).toContainText('5 км · темп 5:06 мин/км');

  // плавание: бассейн 50 м, темп на 100 м
  await page.locator('#a_type').selectOption('swim');
  await page.locator('[data-pool="50"]').click();
  await page.locator('#a_segs .a_sm').first().fill('400');
  await page.locator('#a_segs .a_ss').first().fill('8:00');
  await expect(page.locator('#a_pace')).toContainText('темп 2:00 на 100 м');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts?.length).toBe(2);
  expect(repo.data.profile.acts.find(a => a.type === 'swim')).toMatchObject({sport: 'swim', pool: 50, min: 8});

  // бокс: раунды
  await page.locator('#a_type').selectOption('box');
  await page.locator('#a_rn').fill('6');
  await expect(page.locator('#a_pace')).toHaveText('Итого 23:00 с отдыхом');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts?.length).toBe(3);
  expect(repo.data.profile.acts.find(a => a.type === 'box').blocks).toEqual([{kind: 'rounds', n: 6, work: 180, rest: 60}]);
  // прогресс: общие показатели и карточки видов спорта с рекордом и целью
  await page.goto('/app/#sports');
  await expect(page.locator('.spall')).toContainText('Нагрузка');
  const rc = page.locator('.spcard', {has: page.locator('h3', {hasText: /^Бег$/})});
  await expect(rc).toContainText('Лучший темп');
  await expect(rc).toContainText('5:05 мин/км');
  await expect(rc).toContainText('Цель 5 км за 25:00 — факт: 25:30 на 5 км');
  await expect(page.locator('.spcard', {hasText: 'Плавание'})).toContainText('2:00 на 100 м');
});

test('только силовые: «Записать тренировку» открывает силовую сразу', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/');
  await page.locator('#add').click();
  await expect(page.locator('#dt')).toBeVisible();
  await expect(page.locator('#spkv')).toBeHidden();
});

test('старые «Другие тренировки» открываются и сохраняются без потерь', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2, acts: [{id: 'a1', date: '2026-11-20', type: 'run', min: 30, km: 5, lvl: 'mid', hr: 150, n: 'парк'}]};
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#wk')).toContainText('5 км');
  await page.locator('#wk [data-aed="a1"]').click();
  await expect(page.locator('#a_segs .a_sm').first()).toHaveValue('5');
  await expect(page.locator('#a_segs .a_ss').first()).toHaveValue('30:00');
  await page.locator('#a_save').click();
  await expect.poll(() => repo.data.profile.acts[0].blocks?.[0]?.items?.[0]).toEqual({m: 5000, s: 1800});
  expect(repo.data.profile.acts[0]).toMatchObject({id: 'a1', hr: 150, n: 'парк', km: 5, min: 30});
});

test('залы: полное название вместо кода — в журнале и в фильтре, записи не меняются', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2};
  repo.data.workouts = [{id: 'g1', date: '2026-12-01', gym: 'BF', items: [{ex: 'Присед со штангой', s: 3, r: 8, w: 40}]}];
  await withToken(page);
  await page.goto('/app/#profile');
  await page.locator('[data-gymn="BF"]').fill('Body Factory');
  await page.locator('#pf_gymf button[type=submit]').click();
  await expect.poll(() => repo.data.profile.gymNames?.BF).toBe('Body Factory');
  await page.goto('/app/#journal');
  await expect(page.locator('#wk article').first()).toContainText('Body Factory');
  expect(repo.data.workouts[0].gym).toBe('BF');
});
