import test from 'node:test';
import assert from 'node:assert/strict';
import {newRecoveryCode, normalizeCode, newDataKey, wrapDataKey, unwrapDataKey} from '../../assets/js/account/diary-keys.js';
import {toRow, fromRow, sameContent} from '../../assets/js/account/diary-split.js';
import {createDiaryAccount, ON, DK} from '../../assets/js/account/diary-account.js';
import {createCloudDiary} from '../../assets/js/account/cloud-diary.js';

// Только выдуманные данные; база подменена.
const vault = {v: 1, s: 's', i: 'i', c: 'шифр', ts: 5};
const diary = {workouts: [{id: 'w1', date: '2030-01-01', items: [{ex: 'Присед', w: 40}]}], body: [{id: 'b1', w: 57.6}], muscles: {a: {b: 1}},
  machines: [{id: 'm'}], profile: {wgoal: 3, vault}, food: [{id: 'f'}], water: {'2030-01-01': 500}};
const memory = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };
function setup({mangle = x => x, user = {id: 'u1', email: 'owner@example.com'}} = {}) {
  let row = null;
  const cloud = {
    load: async () => row && mangle(structuredClone(row)),
    version: async () => row?.ver ?? null,
    async save(patch, ver) {
      if (ver == null ? row : row?.ver !== ver) throw Object.assign(new Error('conflict'), {code: 'conflict', status: 409});
      row = {...row, ...structuredClone(patch), ver: (ver ?? 0) + 1};
      return row.ver;
    },
  };
  const storage = memory(), current = {user};
  const account = createDiaryAccount({auth: {user: () => current.user}, cloud, storage, iterations: 100_000});
  return {account, storage, current, row: () => row};
}

test('код восстановления: регистр, пробелы и похожие буквы не важны', () => {
  const code = newRecoveryCode();
  assert.match(code, /^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
  assert.equal(normalizeCode(' ' + code.toLowerCase().replace(/-/g, ' ')), code.replace(/-/g, ''));
  assert.throws(() => normalizeCode('1234'), {code: 'bad_code'});
});

test('ключ дневника отпирается только своим кодом', async () => {
  const raw = newDataKey(), code = newRecoveryCode();
  const wrap = await wrapDataKey(raw, code, {iterations: 100_000});
  assert.deepEqual(await unwrapDataKey(wrap, code), raw);
  await assert.rejects(unwrapDataKey(wrap, newRecoveryCode()), {code: 'bad_code'});
});

test('дневник расходится на открытую часть и сейф и собирается обратно без потерь', () => {
  const row = toRow(diary);
  assert.equal(row.data.profile.vault, undefined);
  assert.deepEqual(row.secret, vault);
  assert.deepEqual(fromRow(row), diary);
  assert.equal(toRow({workouts: []}).secret, null);
  assert.ok(sameContent({a: 1, b: [1, {c: 2, d: 3}]}, {b: [1, {d: 3, c: 2}], a: 1}));
  assert.ok(!sameContent({a: [1, 2]}, {a: [2, 1]}));
});

test('перенос включает аккаунт только после сверки с базой', async () => {
  const bad = setup({mangle: r => { r.data.workouts = []; return r; }});
  await assert.rejects(bad.account.prepareMove().upload(diary), {code: 'verify_failed'});
  assert.equal(bad.storage.getItem(ON), null);
  assert.equal(bad.storage.getItem(DK), null);

  const ok = setup(), move = ok.account.prepareMove();
  await move.upload(diary);
  assert.equal(ok.storage.getItem(ON), 'u1');
  assert.equal(ok.storage.getItem(DK), move.key);
  await assert.rejects(ok.account.prepareMove().upload(diary), {code: 'conflict'});
});

test('синхронизация: чтение, «без изменений», запись по версии; новое устройство открывает кодом', async () => {
  const first = setup(), move = first.account.prepareMove();
  await move.upload(diary);
  const got = await first.account.getRemote(move.key);
  assert.equal(got.sha, '1');
  assert.deepEqual(got.data, diary);
  assert.deepEqual(await first.account.getRemote(move.key, '1'), {unchanged: true, sha: '1'});
  assert.equal(await first.account.putRemote(move.key, got.data, '1'), '2');
  await assert.rejects(first.account.putRemote(move.key, got.data, '1'), {status: 409});
  await assert.rejects(first.account.putRemote(move.key, got.data, null), {code: 'no_diary'});

  first.storage.removeItem(ON); first.storage.removeItem(DK);
  await assert.rejects(first.account.unlock(newRecoveryCode()), {code: 'bad_code'});
  assert.equal(first.storage.getItem(DK), null);
  await first.account.unlock(move.code);
  assert.equal(first.storage.getItem(DK), move.key);

  const code = await first.account.renewCode();
  await assert.rejects(first.account.unlock(move.code), {code: 'bad_code'});
  await first.account.unlock(code);
});

test('без входа или под другой учётной записью дневник не читается и не пишется', async () => {
  const x = setup(), move = x.account.prepareMove();
  await move.upload(diary);
  for (const user of [null, {id: 'u2'}]) {
    x.current.user = user;
    await assert.rejects(x.account.getRemote(move.key), {status: 401});
    await assert.rejects(x.account.putRemote(move.key, diary, '1'), {status: 401});
  }
});

test('запросы к базе: тестовая версия ходит только в своё пространство', async () => {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, method: o.method, body: o.body && JSON.parse(o.body)}); return new Response(JSON.stringify([{ver: 2}]), {status: 200}); };
  const cloud = createCloudDiary({url: '', key: 'k', fetch, auth: {user: () => ({id: 'u1'}), token: async () => 't'}, space: 'test'});
  await cloud.load();
  await cloud.save({data: {workouts: []}, secret: null}, 1);
  await cloud.save({data: {workouts: []}, secret: null, key_wrap: {}}, null);
  assert.match(calls[0].url, /user_id=eq\.u1&space=eq\.test&select=data,secret,key_wrap,ver$/);
  assert.match(calls[1].url, /space=eq\.test&ver=eq\.1&select=ver$/);
  assert.equal(calls[1].body.secret, null);
  assert.equal(calls[2].body.space, 'test');
});
