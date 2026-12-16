// Переход v2 → v3 при сбоях (замечание 7 проверки этапа 3). Используются настоящие applyOps (core.js) и getRemote/putRemote
// (github.js) приложения develop d555652; сеть и localStorage подменены. Только синтетика. v3 к выпуску не одобрен.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {formatOf, canWriteFormat, toV3, fromV3, applyQueue, migrateClient} from '../../../assets/js/engine/migrate.js';
const R = resolve(new URL('../../../', import.meta.url).pathname) + '/assets/js/';
const {applyOps, b64e, b64d} = await import(R + 'core.js');
const {getRemote, putRemote} = await import(R + 'github.js');

const it = (ex, w, extra = {}) => ({ex, s: 3, r: 10, w, ...extra});
const v2 = () => ({workouts: [
  {id: 'w-1', date: '2030-01-01', gym: 'Зал А', items: [it('Присед со штангой', 40), it('Жим гантелей лёжа', 10, {wt: 'arm', nd: 2, rir: 2})]},
  {id: 'w-2', date: '2030-01-03', gym: 'Зал А', items: [it('Тяга верхнего блока', 35, {mc: 'M1'})]},
], body: [{id: 'b1', date: '2030-01-01', kg: 60}], muscles: {}, machines: [{id: 'M1'}], profile: {name: 'Тест', h: 170}, food: [], water: {}, extraRoot: {keep: true}});
// сервер с проверкой версии, как GitHub Contents API
const server = d => ({data: structuredClone(d), sha: 's0', n: 0, puts: 0});
const net = (S, {staleFirst = null, failPut = false} = {}) => ({
  async get() { if (staleFirst) { const x = staleFirst; staleFirst = null; return structuredClone(x); } return {data: structuredClone(S.data), sha: S.sha}; },
  async put(d, sha) { if (failPut) { const e = new Error('сеть оборвалась'); e.status = 0; throw e; } if (sha !== S.sha) { const e = new Error('409'); e.status = 409; throw e; } S.data = structuredClone(d); S.sha = 's' + (++S.n); S.puts++; },
});
const store = (init = {}, {fail = () => false} = {}) => { const m = new Map(Object.entries(init)); return {m, get: k => m.get(k) ?? null, set: (k, v) => { if (fail(k, v)) return false; m.set(k, v); return true; }}; };
const ids = d => (formatOf(d) === 3 ? d.workouts.list : d.workouts).map(w => w.id).sort();
// fetch как у GitHub для настоящего getRemote/putRemote старого клиента
function ghFetch(S) {
  globalThis.fetch = async (url, o = {}) => {
    if (o.method === 'PUT') { const b = JSON.parse(o.body); if (b.sha !== S.sha) return {ok: false, status: 409, json: async () => ({})}; S.data = JSON.parse(b64d(b.content)); S.sha = 's' + (++S.n); S.puts++; return {ok: true, status: 200, json: async () => ({content: {sha: S.sha}})}; }
    return {ok: true, status: 200, json: async () => ({sha: S.sha, content: b64e(JSON.stringify(S.data))})};
  };
}

test('M1 v3 детерминирован и идемпотентен; ничего не теряется; старый клиент не может его прочитать и не пишет', async () => {
  const a = toV3(v2()), b = toV3(v2());
  assert.deepEqual(a, b); assert.deepEqual(toV3(a), a); assert.equal(formatOf(a), 3);
  assert.equal(a.extraRoot.keep, true); assert.equal(a.profile.h, 170); assert.equal(a.workouts.list[0].items[1].rir, 2);
  assert.ok(a.workouts.list.every(w => w.items.every(x => x.iid && x.sets.every(s => s.sid))));
  const S = server(a); ghFetch(S);
  await assert.rejects(getRemote('t'), /bad data/);
  assert.equal(S.puts, 0);
});
test('M2 старый клиент с кешем и устаревшим sha: быстрый путь получает 409, затем не может прочитать v3 — файл не меняется', async () => {
  const S = server(toV3(v2())); S.sha = 's7'; ghFetch(S);
  const stale = {sha: 's0', state: {workouts: v2().workouts, body: []}}, pend = [{t: 'up', w: {id: 'w-old', date: '2030-02-01', items: [it('Присед со штангой', 45)]}}];
  let err = null;
  try { await putRemote('t', applyOps(structuredClone(stale.state), pend), stale.sha); } catch (e) { err = e; }
  assert.equal(err?.status, 409);
  await assert.rejects(getRemote('t'), /bad data/);
  assert.equal(S.puts, 0);
  // после обновления этот клиент переносит свою очередь в v3 — запись не потеряна
  const ls = store({lia_pend: JSON.stringify(pend)}), r = await migrateClient({net: net(S), ls, applyOps});
  assert.equal(r.ok, true); assert.ok(ids(S.data).includes('w-old')); assert.equal(ids(S.data).length, 3);
});
test('M3 очередь, накопленная офлайн, при переходе применяется и очищается только после подтверждённой записи', async () => {
  const S = server(v2());
  const pend = [{t: 'up', w: {id: 'w-3', date: '2030-01-05', items: [it('Выпады с гантелями', 8)]}}, {t: 'del', id: 'w-2'}, {t: 'prof', p: {h: 171}}, {t: 'bup', m: {id: 'b2', date: '2030-01-05', kg: 59.5}}];
  const ls = store({lia_pend: JSON.stringify(pend)}), r = await migrateClient({net: net(S), ls, applyOps});
  assert.deepEqual([r.ok, r.wrote, r.pendCleared], [true, true, true]);
  assert.deepEqual(ids(S.data), ['w-1', 'w-3']); assert.equal(S.data.profile.h, 171); assert.equal(S.data.body.length, 2);
  assert.equal(ls.get('lia_pend'), '[]'); assert.equal(formatOf(S.data), 3);
});
test('M4 два устройства переводят одновременно: второе получает 409, видит v3 и добавляет только свою очередь; id одинаковы', async () => {
  const S = server(v2()), snap = {data: v2(), sha: 's0'};
  const A = store({lia_pend: JSON.stringify([{t: 'up', w: {id: 'w-a', date: '2030-01-06', items: [it('Присед со штангой', 50)]}}])});
  const B = store({lia_pend: JSON.stringify([{t: 'up', w: {id: 'w-b', date: '2030-01-07', items: [it('Становая тяга', 60)]}}])});
  const ra = await migrateClient({net: net(S), ls: A, applyOps});
  const rb = await migrateClient({net: net(S, {staleFirst: snap}), ls: B, applyOps});   // B скачал v2 до записи A
  assert.deepEqual([ra.ok, rb.ok, rb.attempts, rb.already], [true, true, 2, true]);
  assert.deepEqual(ids(S.data), ['w-1', 'w-2', 'w-a', 'w-b']);
  const iidsA = toV3(v2()).workouts.list.flatMap(w => w.items.map(x => x.iid));
  assert.deepEqual(S.data.workouts.list.filter(w => ['w-1', 'w-2'].includes(w.id)).flatMap(w => w.items.map(x => x.iid)), iidsA, 'старые строки получили одинаковые id, кто бы ни перевёл');
});
test('M5 прерванный переход: обрыв до записи ничего не меняет; сбой после записи при повторе не дублирует и не пишет снова', async () => {
  const S = server(v2()), pend = [{t: 'up', w: {id: 'w-x', date: '2030-01-08', items: [it('Присед со штангой', 42)]}}];
  const ls = store({lia_pend: JSON.stringify(pend)});
  const r1 = await migrateClient({net: net(S, {failPut: true}), ls, applyOps});
  assert.deepEqual([r1.ok, r1.why, S.puts, formatOf(S.data)], [false, 'net', 0, 2]); assert.equal(JSON.parse(ls.get('lia_pend')).length, 1);
  assert.equal(JSON.parse(ls.get('lia_mig')).state, 'start');
  // запись прошла, а очистить очередь не удалось (приложение закрылось / хранилище отказало)
  const ls2 = store({lia_pend: JSON.stringify(pend)}, {fail: k => k === 'lia_pend'});
  const r2 = await migrateClient({net: net(S), ls: ls2, applyOps});
  assert.deepEqual([r2.ok, r2.pendCleared, S.puts], [true, false, 1]);
  const r3 = await migrateClient({net: net(S), ls: store({lia_pend: JSON.stringify(pend)}), applyOps});
  assert.deepEqual([r3.ok, r3.wrote, S.puts], [true, false, 1], 'повтор той же очереди ничего не меняет');
  assert.equal(S.data.workouts.list.filter(w => w.id === 'w-x').length, 1);
});
test('M6 откат v3 → v2 сохраняет записи, сделанные после перехода; старый клиент читает и пишет без потери', async () => {
  const S = server(toV3(v2()));
  const {data} = applyQueue(S.data, [{t: 'up', w: {id: 'w-new', date: '2030-03-01', items: [it('Присед со штангой', 55, {sets: [{w: 55, r: 10, sid: 'k1', rpe: 8}]})]}}], applyOps);
  const back = fromV3(data); assert.equal(formatOf(back), 2); assert.deepEqual(ids(back), ['w-1', 'w-2', 'w-new']);
  assert.equal(back.workouts.find(w => w.id === 'w-new').items[0].sets[0].rpe, 8); assert.equal(back.extraRoot.keep, true);
  S.data = back; ghFetch(S);
  const {data: d, sha} = await getRemote('t'); assert.equal(d.workouts.length, 3);
  await putRemote('t', applyOps({workouts: d.workouts, body: d.body, muscles: d.muscles, machines: d.machines, profile: d.profile, food: d.food, water: d.water}, [{t: 'prof', p: {h: 172}}]), sha);
  assert.deepEqual(ids(S.data), ['w-1', 'w-2', 'w-new']);
});
test('M7 несовместимый (более новый) формат: клиент не пишет и просит обновиться', async () => {
  const S = server({v: 4, workouts: {format: 4, list: []}, profile: {}});
  assert.equal(canWriteFormat(S.data), false); assert.equal(canWriteFormat(toV3(v2())), true);
  const r = await migrateClient({net: net(S), ls: store(), applyOps}); assert.deepEqual([r.ok, r.why, S.puts], [false, 'future', 0]);
  assert.deepEqual((await migrateClient({net: net(server({foo: 1})), ls: store(), applyOps})).why, 'bad');
});
test('M8 хранилище недоступно: переход не начинается, сервер не трогается', async () => {
  const S = server(v2()), r = await migrateClient({net: net(S), ls: store({}, {fail: () => true}), applyOps});
  assert.deepEqual([r.ok, r.why, S.puts, formatOf(S.data)], [false, 'storage', 0, 2]);
});
test('M9 квота исчерпана при сохранении кеша после записи: данные на сервере полные, кеш помечен устаревшим', async () => {
  const S = server(v2()), ls = store({lia_pend: '[]'}, {fail: k => k === 'lia_fit_v1'});
  const r = await migrateClient({net: net(S), ls, applyOps});
  assert.deepEqual([r.ok, r.cacheFresh, formatOf(S.data), ids(S.data).length], [true, false, 3, 2]);
});
test('M10 операция «восстановить копию целиком» в очереди при переходе не применяется — новые записи с других устройств не стираются', async () => {
  const S = server(v2()), pend = [{t: 'all', list: [{id: 'w-1', date: '2030-01-01', items: []}]}, {t: 'up', w: {id: 'w-y', date: '2030-01-09', items: []}}];
  const ls = store({lia_pend: JSON.stringify(pend)}), r = await migrateClient({net: net(S), ls, applyOps});
  assert.equal(r.ok, true); assert.deepEqual(ids(S.data), ['w-1', 'w-2', 'w-y']);
  assert.deepEqual(JSON.parse(ls.get('lia_pend')).map(o => o.t), ['all'], 'операция ждёт явного решения');
});
