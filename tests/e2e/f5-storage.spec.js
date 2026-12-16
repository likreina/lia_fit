// F5 · Отказы хранилища на устройстве: снимок дневника в localStorage не записывается, IndexedDB недоступна,
// очередь правок упирается в квоту. Проверяется, что правка не теряется после перезапуска и доходит до облака,
// когда сеть возвращается. Все данные выдуманные.
import {test, expect, withToken} from './fixtures.js';

const W0 = {id: 'f5', date: '2026-12-01', gym: 'G', items: [{ex: 'Жим лёжа', m: false, s: 3, r: 8, w: 40, v: '', l: '', n: '', wt: 'total'}]};

// Отказы включаются флагами в sessionStorage, чтобы переживать перезагрузку вкладки
async function faults(page) {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage) {
        if (sessionStorage.getItem('qa_full') && String(k).startsWith('lia_fit_v1')) throw new DOMException('full', 'QuotaExceededError');
        const q = Number(sessionStorage.getItem('qa_quota'));
        if (q) {
          let used = 0;
          for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key !== k) used += key.length + localStorage.getItem(key).length; }
          if (used + String(k).length + String(v).length > q) throw new DOMException('full', 'QuotaExceededError');
        }
      }
      return set.call(this, k, v);
    };
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...a) {
      if (!sessionStorage.getItem('qa_noidb')) return open.apply(this, a);
      const req = {};
      setTimeout(() => { req.error = new DOMException('blocked', 'UnknownError'); req.onerror?.(); }, 0);
      return req;
    };
  });
}

async function setup(page, repo) {
  repo.data = {v: 2, workouts: [structuredClone(W0)], body: [], profile: {wgoal: 3, pseed: 2}, food: [], water: {}};
  await faults(page);
  const net = {offline: false};
  await page.route('https://api.github.com/**', r => net.offline ? r.abort() : r.fallback());
  await withToken(page);
  await page.goto('/app/#journal');
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'ok', {timeout: 15000});
  return net;
}

async function openEdit(page) {
  // на телефоне после правки карточка тренировки остаётся открытой поверх списка — строку журнала тогда не нажать
  const row = page.locator('#wk [data-card]').first(), open = page.locator('#workoutDetailActions #routeMore, #workoutDetailBody [data-ed]');
  await expect(row.or(open).first()).toBeVisible();
  if (!(await open.first().isVisible())) await row.click();
  const more = page.locator('#workoutDetailActions #routeMore');
  if (await more.isVisible()) { await more.click(); await page.locator('#routeMenu [data-ed]').click(); }
  else await page.locator('#workoutDetailBody [data-ed]').click();
  await expect(page.locator('#rows .fw').first()).toBeVisible();
}

const weightOnEdit = async page => { await openEdit(page); return page.locator('#rows .fw').first().inputValue(); };
const local = page => page.evaluate(() => ({pend: localStorage.getItem('lia_pend'), large: localStorage.getItem('lia_large'), snap: localStorage.getItem('lia_fit_v1')}));
const idbWeight = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('strebivo-diary'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const v = await new Promise(res => { const r = db.transaction('snapshots').objectStore('snapshots').get(localStorage.lia_large); r.onsuccess = () => res(r.result); });
  db.close();
  return v?.workouts?.find(w => w.id === 'f5')?.items?.[0]?.w ?? null;
});
const online = async page => page.evaluate(() => dispatchEvent(new Event('online')));

test('F5 · снимок не записывается: правка переживает перезапуск офлайн и уходит в облако, база переезжает в IndexedDB', async ({page, repo, errors}) => {
  test.setTimeout(60000);
  const net = await setup(page, repo);
  await page.evaluate(() => sessionStorage.setItem('qa_full', '1'));
  net.offline = true;
  await openEdit(page);
  await page.locator('#rows .fw').first().fill('47');
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ov')).toBeHidden();
  const pend = JSON.parse((await local(page)).pend);
  expect(pend).toHaveLength(1);
  expect(pend[0].w.items[0].w).toBe(47);
  // снимок на устройстве остался старым — после перезапуска правка восстанавливается из очереди
  expect(JSON.parse((await local(page)).snap).find(w => w.id === 'f5').items[0].w).toBe(40);
  await page.reload();
  expect(await weightOnEdit(page)).toBe('47');
  await page.keyboard.press('Escape');
  // сеть вернулась: облако получает правку, подтверждённая база ложится в IndexedDB, очередь очищается
  net.offline = false;
  await expect.poll(async () => { await online(page); return (await local(page)).pend; }, {timeout: 20000}).toBe('[]');
  expect(repo.data.workouts.find(w => w.id === 'f5').items[0].w).toBe(47);
  const st = await local(page);
  expect(st.large).toBeTruthy();
  expect(st.snap).toBeNull();
  expect(await idbWeight(page)).toBe(47);
  await page.reload();
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'ok', {timeout: 15000});
  expect(await weightOnEdit(page)).toBe('47');
});

test('F5 · снимок и IndexedDB недоступны: очередь не очищается, пока подтверждённая база не сохранена на устройстве', async ({page, repo, errors}) => {
  test.setTimeout(60000);
  const net = await setup(page, repo);
  await page.evaluate(() => { sessionStorage.setItem('qa_full', '1'); sessionStorage.setItem('qa_noidb', '1'); });
  net.offline = true;
  await openEdit(page);
  await page.locator('#rows .fw').first().fill('47');
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ov')).toBeHidden();
  net.offline = false;
  // облако приняло правку, но сохранить подтверждённую базу негде — очередь остаётся, статус честно сообщает об ошибке
  await expect.poll(async () => { await online(page); return repo.data.workouts.find(w => w.id === 'f5').items[0].w; }, {timeout: 20000}).toBe(47);
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'bad');
  expect(JSON.parse((await local(page)).pend)).toHaveLength(1);
  // перезапуск без сети: правка на месте
  net.offline = true;
  await page.reload();
  expect(await weightOnEdit(page)).toBe('47');
  await page.keyboard.press('Escape');
  // IndexedDB снова доступна, сеть вернулась: повторная отправка не дублирует правку, очередь подтверждается
  await page.evaluate(() => sessionStorage.removeItem('qa_noidb'));
  net.offline = false;
  await page.reload();
  await expect.poll(async () => { await online(page); return (await local(page)).pend; }, {timeout: 20000}).toBe('[]');
  expect(repo.data.workouts.filter(w => w.id === 'f5')).toHaveLength(1);
  expect(repo.data.workouts.find(w => w.id === 'f5').items[0].w).toBe(47);
  expect(await idbWeight(page)).toBe(47);
});

test('F5 · квота localStorage исчерпана: форма не теряет правку, база переезжает в IndexedDB, повторное сохранение проходит', async ({page, repo, errors}) => {
  test.setTimeout(60000);
  await setup(page, repo);
  await openEdit(page);
  await page.locator('#rows .fw').first().fill('47');
  // места остаётся меньше, чем нужно очереди с новой правкой
  await page.evaluate(() => {
    let used = 0;
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); used += k.length + localStorage.getItem(k).length; }
    sessionStorage.setItem('qa_quota', String(used + 20));
  });
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ov')).toBeVisible();
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'bad');
  expect(repo.data.workouts.find(w => w.id === 'f5').items[0].w).toBe(40);
  // место освобождено переносом базы в IndexedDB
  await expect.poll(async () => (await local(page)).large, {timeout: 10000}).toBeTruthy();
  expect((await local(page)).snap).toBeNull();
  await page.locator('#form button[type=submit]').click();
  await expect(page.locator('#ov')).toBeHidden();
  await expect.poll(() => repo.data.workouts.find(w => w.id === 'f5').items[0].w, {timeout: 20000}).toBe(47);
  await expect.poll(async () => (await local(page)).pend, {timeout: 20000}).toBe('[]');
  expect(await idbWeight(page)).toBe(47);
  await page.reload();
  await expect(page.locator('#st')).toHaveAttribute('data-s', 'ok', {timeout: 15000});
  expect(await weightOnEdit(page)).toBe('47');
});
