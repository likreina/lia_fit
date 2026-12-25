import test from 'node:test';
import assert from 'node:assert/strict';
import {newRecoveryCode, normalizeCode, newDataKey, wrapDataKey, unwrapDataKey, sealSecret, openSecret, encodeKey, decodeKey} from '../../assets/js/account/diary-keys.js';
import {openPart, prepareMove, fromRow} from '../../assets/js/account/diary-split.js';
import {createCloudDiary} from '../../assets/js/account/cloud-diary.js';

// Только выдуманные данные; итерации PBKDF2 снижены, чтобы тест шёл быстро (в коде 600 000).
const FAST = {iterations: 100_000};
const diary = () => ({v: 2, workouts: [{d: '2026-12-01', ex: [{n: 'Присед', s: [[60, 5]]}]}], body: [{d: '2026-12-01', w: 60}],
  profile: {sports: ['strength'], vault: {v: 1, s: 'c2FsdA==', i: 'aXY=', c: 'Y2lwaGVy', ts: 1700000000000}}, food: []});
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});

test('код восстановления: 32 знака без похожих букв, читается с ошибками регистра и разделителей', () => {
  const code = newRecoveryCode();
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.notEqual(newRecoveryCode(), code);
  const typed = code.toLowerCase().replace(/-/g, ' ');
  assert.equal(normalizeCode(typed), code.replace(/-/g, ''));
  assert.equal(normalizeCode('o'.repeat(32)), '0'.repeat(32));
  assert.throws(() => normalizeCode('short'), e => e.code === 'bad_code');
  assert.throws(() => normalizeCode('U'.repeat(32)), e => e.code === 'bad_code');
});

test('ключ дневника открывается только верным кодом', async () => {
  const key = newDataKey(), code = newRecoveryCode();
  const wrap = await wrapDataKey(key, code, FAST);
  assert.equal(wrap.v, 1);
  assert.equal(JSON.stringify(wrap).includes(code.replace(/-/g, '')), false);
  assert.deepEqual(await unwrapDataKey(wrap, code.toLowerCase()), key);
  await assert.rejects(unwrapDataKey(wrap, newRecoveryCode()), e => e.code === 'bad_code');
  await assert.rejects(unwrapDataKey({...wrap, n: 10}, code), e => e.code === 'bad_format');
  assert.deepEqual(decodeKey(encodeKey(key)), key);
});

test('личная часть: шифруется ключом дневника, чужой ключ не подходит', async () => {
  const key = newDataKey(), values = {lia_name: 'Тестовое имя', lia_cycle: '{"len":28}'};
  const secret = await sealSecret(key, values, 5);
  assert.equal(secret.ts, 5);
  assert.equal(JSON.stringify(secret).includes('Тестовое'), false);
  assert.deepEqual(await openSecret(key, secret), values);
  await assert.rejects(openSecret(newDataKey(), secret), e => e.code === 'bad_key');
});

test('открытая часть — data.json без сейфа, исходник не меняется', () => {
  const d = diary();
  const data = openPart(d);
  assert.equal('vault' in data.profile, false);
  assert.deepEqual(data.workouts, d.workouts);
  assert.ok(d.profile.vault, 'исходный дневник не тронут');
  assert.deepEqual(fromRow({data}), data);
  assert.throws(() => openPart({}), e => e.code === 'bad_data');
});

test('перенос из data.json: сейф расшифрован ключом GitHub и заперт заново, код открывает ключ', async () => {
  const seen = [];
  const unseal = async v => { seen.push(v); return {lia_name: 'Тестовое имя', lia_supps: '[]'}; };
  const {row, key, code} = await prepareMove(diary(), {unseal, ...FAST});
  assert.equal(seen[0].c, 'Y2lwaGVy');
  assert.equal('vault' in row.data.profile, false);
  assert.equal(row.secret.ts, 1700000000000);
  assert.deepEqual(await openSecret(await unwrapDataKey(row.key_wrap, code), row.secret), {lia_name: 'Тестовое имя', lia_supps: '[]'});
  assert.deepEqual(await openSecret(key, row.secret), {lia_name: 'Тестовое имя', lia_supps: '[]'});
});

test('перенос: без ключа GitHub сейф не теряется молча; без сейфа личной части нет', async () => {
  await assert.rejects(prepareMove(diary(), FAST), e => e.code === 'vault_locked');
  await assert.rejects(prepareMove(diary(), {unseal: async () => { throw new Error('bad'); }, ...FAST}), e => e.code === 'vault_locked');
  const d = diary(); delete d.profile.vault;
  const {row} = await prepareMove(d, FAST);
  assert.equal(row.secret, null);
  assert.ok(row.key_wrap.c);
});

test('база: первая запись с запертым ключом, дальше только поверх прочитанной версии', async () => {
  const calls = [], answers = [reply(201, [{ver: 1}]), reply(200, [{ver: 2}]), reply(200, []), reply(200, [{data: {workouts: []}, secret: null, key_wrap: {v: 1}, ver: 2}])];
  const fetch = async (url, o = {}) => { calls.push({url, method: o.method, body: o.body && JSON.parse(o.body)}); return answers.shift(); };
  const auth = {token: async () => 'jwt', user: () => ({id: 'u1'})};
  const cloud = createCloudDiary({url: 'https://db', key: 'pk', fetch, auth});
  await assert.rejects(cloud.save({data: {workouts: []}}), e => e.code === 'bad_key');
  assert.equal(await cloud.save({data: {workouts: []}, key_wrap: {v: 1, c: 'x'}}), 1);
  assert.equal(calls[0].body.user_id, 'u1');
  assert.equal(await cloud.save({data: {workouts: [1]}}, 1), 2);
  assert.match(calls[1].url, /ver=eq\.1/);
  assert.equal('key_wrap' in calls[1].body, false);
  await assert.rejects(cloud.save({data: {workouts: []}}, 1), e => e.code === 'conflict');
  assert.equal((await cloud.load()).ver, 2);
});
