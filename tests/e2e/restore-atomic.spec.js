// F2 · Замена дневника резервной копией: предпросмотр до записи, атомарная фиксация, отмена без потери
// последующих правок, конфликт устройств и доведение прерванной замены после перезапуска.
// Все данные выдуманные (tests/fixtures/diary.json и синтетическая копия ниже).
import {test, expect, withToken, DATA, addBtn, openProfileActions} from './fixtures.js';

const backup = {v: 2, workouts: [{id: 'b1', date: '2026-03-01', gym: 'A', items: [{ex: 'Тест', s: 2, w: 10, r: 8}]}], body: [], local: {cycle: {len: 28}}};
const file = obj => ({name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj))});
const saved = page => expect(page.locator('#st')).toContainText('Сохранено');

async function load(page, obj = backup) {
  await page.locator('#imp').setInputFiles(file(obj));
  const dlg = page.locator('#fixv');
  await expect(dlg).toBeVisible();
  return dlg;
}

// Облако как настоящий GitHub: запись поверх устаревшей версии получает конфликт
async function strictSha(page, repo) {
  await page.route('https://api.github.com/**', async route => {
    const req = route.request();
    if (req.method() !== 'PUT') return route.fallback();
    const body = req.postDataJSON();
    if (body.sha && body.sha !== repo.sha) return route.fulfill({status: 409, json: {message: 'sha mismatch'}});
    return route.fallback();
  });
}

test('F2 · предпросмотр до записи: «Отмена» не меняет ни дневник, ни облако, ни локальные разделы', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  const before = JSON.stringify(repo.data), puts = repo.puts.length;
  const cycle = await page.evaluate(() => localStorage.getItem('lia_cycle'));
  const dlg = await load(page);
  await expect(dlg.locator('#fixt')).toHaveText('Заменить дневник копией?');
  const first = dlg.locator('#fixl tbody tr').first();
  await expect(first.locator('td').nth(1)).toHaveText(String(DATA.workouts.length));
  await expect(first.locator('td').nth(2)).toHaveText('1');
  await expect(dlg.locator('#fixe')).toContainText('в течение 24 часов');
  await expect(page.locator('#fixno')).toBeFocused();
  await page.locator('#fixno').click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('.msg', {hasText: 'Копия загружена'})).toHaveCount(0);
  expect(repo.puts.length).toBe(puts);
  expect(JSON.stringify(repo.data)).toBe(before);
  expect(await page.evaluate(() => localStorage.getItem('lia_cycle'))).toBe(cycle);
});

test('F2 · битый файл отклоняется до предпросмотра', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  const puts = repo.puts.length;
  await page.locator('#imp').setInputFiles(file({v: 2, workouts: [{date: '2026-13-40', items: []}]}));
  await expect(page.locator('.msg', {hasText: 'Файл не распознан'})).toBeVisible();
  await expect(page.locator('#fixv')).toBeHidden();
  expect(repo.puts.length).toBe(puts);
});

test('F2 · «Вернуть» возвращает прежний дневник и сохраняет правку, сделанную после замены', async ({page, repo, errors}) => {
  const day = '2026-12-10';
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  await load(page);
  await page.locator('#fixok').click();
  await expect.poll(() => repo.data.workouts.map(w => w.id)).toEqual(['b1']);
  expect(repo.data.body).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('lia_cycle'))).toBe('{"len":28}');
  await saved(page);
  // правка после замены
  await page.goto('/app/#body');
  await saved(page);
  await (await page.locator('#badd').isVisible() ? page.locator('#badd') : addBtn(page)).click();
  await page.locator('#b_d').fill(day);
  await page.locator('#b_w').fill('61,4');
  await page.locator('#bform button[type=submit]').click();
  await expect.poll(() => repo.data.body.length).toBe(1);
  await saved(page);
  // отмена из меню — доступна и после перезапуска
  await page.reload();
  await saved(page);
  await openProfileActions(page);
  await expect(page.locator('#impundo')).toBeVisible();
  await page.locator('#impundo').click();
  await expect(page.locator('.msg', {hasText: 'Новые правки сохранены'})).toBeVisible();
  await expect.poll(() => repo.data.workouts.map(w => w.id).sort()).toEqual(DATA.workouts.map(w => w.id).sort());
  expect(repo.data.body).toHaveLength(DATA.body.length + 1);
  expect(repo.data.body.some(m => m.date === day && m.w === 61.4)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('lia_cycle'))).toBeNull();
  await openProfileActions(page);
  await expect(page.locator('#impundo')).toBeHidden();
});

test('F2 · облако изменили на другом устройстве: копия не перезаписывает его без решения', async ({page, repo, errors}) => {
  await strictSha(page, repo);
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  // другое устройство записало файл, пока это устройство было в сети без синхронизации
  const other = {...structuredClone(repo.data), workouts: [...repo.data.workouts, {id: 'other', date: '2026-12-11', gym: 'B', items: []}]};
  repo.data = other; repo.sha = 'sha-other';
  const puts = repo.puts.length;
  await load(page);
  await page.locator('#fixok').click();
  await expect(page.locator('#st')).toContainText('Копия не отправлена');
  expect(repo.puts.length).toBe(puts);
  expect(repo.data.workouts.some(w => w.id === 'other')).toBe(true);
  // явное решение — замена облака копией
  await openProfileActions(page);
  await expect(page.locator('#impforce')).toBeVisible();
  page.once('dialog', d => { expect(d.message()).toContain('Эти изменения будут потеряны'); d.accept(); });
  await page.locator('#impforce').click();
  await expect.poll(() => repo.data.workouts.map(w => w.id)).toEqual(['b1']);
  await saved(page);
});

test('F2 · облако изменили на другом устройстве: «Вернуть» оставляет облачный дневник', async ({page, repo, errors}) => {
  await strictSha(page, repo);
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  repo.data = {...structuredClone(repo.data), workouts: [...repo.data.workouts, {id: 'other', date: '2026-12-11', gym: 'B', items: []}]};
  repo.sha = 'sha-other';
  await load(page);
  await page.locator('#fixok').click();
  await expect(page.locator('#st')).toContainText('Копия не отправлена');
  await openProfileActions(page);
  await page.locator('#impundo').click();
  // сначала читаем статус, потом подталкиваем отправку: «online» сразу ставит «Синхронизация…»,
  // и чтение сразу после события не видит «Сохранено», даже когда всё уже отправлено
  await expect.poll(() => page.evaluate(() => {
    const status = document.querySelector('#st').textContent;
    if (!status.includes('Сохранено')) dispatchEvent(new Event('online'));
    return status;
  })).toContain('Сохранено');
  expect(repo.data.workouts.some(w => w.id === 'other')).toBe(true);
  expect(repo.data.workouts.some(w => w.id === 'b1')).toBe(false);
});

test('F2 · замена прервалась посреди записи: перезапуск доводит её по журналу', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  // журнал есть, операция уже в очереди, локальный раздел не успел записаться
  await page.evaluate(() => {
    const op = {t: 'all', rid: 'r-test', list: [{id: 'b1', date: '2026-03-01', gym: 'A', items: [{ex: 'Тест', s: 2, w: 10, r: 8}]}], body: []};
    localStorage.setItem('lia_pend', JSON.stringify([op]));
    localStorage.setItem('lia_restore_tx', JSON.stringify({id: 'r-test', kind: 'restore', next: {lia_cycle: '{"len":28}'}, prev: {lia_cycle: null}}));
  });
  await page.reload();
  await expect(page.locator('.msg', {hasText: 'завершена после перезапуска'})).toBeVisible();
  await expect.poll(() => repo.data.workouts.map(w => w.id)).toEqual(['b1']);
  expect(await page.evaluate(() => [localStorage.getItem('lia_cycle'), localStorage.getItem('lia_restore_tx')])).toEqual(['{"len":28}', null]);
});

test('F2 · замена прервалась до фиксации: перезапуск оставляет дневник как был', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  // Сам дневник (тренировки, замеры, питание, вода) не должен измениться. Локальный раздел цикла после
  // перезапуска штатно уходит в облако зашифрованным (profile.vault) — это обычная синхронизация, не замена.
  const diary = d => JSON.stringify({workouts: d.workouts, body: d.body, food: d.food, water: d.water, wgoal: d.profile?.wgoal});
  const before = diary(repo.data);
  await page.evaluate(() => {
    localStorage.setItem('lia_cycle', '{"len":30}');
    localStorage.setItem('lia_restore_tx', JSON.stringify({id: 'r-test', kind: 'restore', next: {lia_cycle: '{"len":28}'}, prev: {lia_cycle: '{"len":30}'}}));
  });
  await page.reload();
  await expect(page.locator('.msg', {hasText: 'Прежний дневник сохранился'})).toBeVisible();
  await saved(page);
  expect(diary(repo.data)).toBe(before);
  expect(repo.data.workouts.some(w => w.id === 'b1')).toBe(false);
  expect(await page.evaluate(() => [localStorage.getItem('lia_cycle'), localStorage.getItem('lia_restore_tx')])).toEqual(['{"len":30}', null]);
});

test('F2 · нет места на устройстве: замена не начинается, дневник и облако не меняются', async ({page, repo, errors}) => {
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  const before = JSON.stringify(repo.data), puts = repo.puts.length;
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'lia_restore_tx' || k === 'lia_pend') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); };
  });
  await load(page);
  await page.locator('#fixok').click();
  await expect(page.locator('.msg', {hasText: 'Недостаточно места'})).toBeVisible();
  await expect(page.locator('#fixv')).toBeVisible();
  expect(repo.puts.length).toBe(puts);
  expect(JSON.stringify(repo.data)).toBe(before);
});

test('F2/F5 · отказ только очереди не создаёт ложную точку отмены',async({page,repo,errors})=>{
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  const snapshot=()=>page.evaluate(()=>['lia_restore_undo','lia_restore_tx','lia_pend','lia_fit_v1','lia_cycle'].map(k=>localStorage.getItem(k)));
  const before=await snapshot(),writes=repo.puts.length;
  await load(page);
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='lia_pend')throw new DOMException('full','QuotaExceededError');
      return set.call(this,k,v);
    };
  });
  await page.locator('#fixok').click();
  await expect(page.locator('.msg',{hasText:'Недостаточно места'})).toBeVisible();
  await expect(page.locator('#fixv')).toBeVisible();
  expect(await snapshot()).toEqual(before);
  await page.reload();
  await saved(page);
  expect(await snapshot()).toEqual(before);
  expect(repo.puts).toHaveLength(writes);
  expect(errors).toEqual([]);
});

test('F2 · старый массив заменяет только тренировки и только после подтверждения', async ({page, repo, errors}) => {
  repo.data.body = [{id:'keep-measurement',date:'2026-02-01',kg:62}];
  repo.data.water = {'2026-02-01':750};
  await withToken(page);
  await page.goto('/app/#journal');
  await saved(page);
  const before=structuredClone(repo.data), writes=repo.puts.length;
  const dlg=await load(page,backup.workouts);
  expect(repo.puts).toHaveLength(writes);
  expect(repo.data).toEqual(before);
  await dlg.locator('#fixok').click();
  await expect(dlg).toBeHidden();
  await expect.poll(()=>repo.data.workouts.map(w=>w.id)).toEqual(['b1']);
  expect(repo.data.body).toEqual(before.body);
  expect(repo.data.water).toEqual(before.water);
  expect(repo.data.profile).toEqual(before.profile);
});
