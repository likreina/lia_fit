import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuth} from '../../assets/js/account/auth.js';
import {createCloudVault} from '../../assets/js/account/cloud-vault.js';
import {sealDiary, openDiary} from '../../assets/js/account/diary-crypto.js';

// Только выдуманные адреса, ключи и токены; сеть подменена.
const URL_ = 'https://example.supabase.co', KEY = 'sb_publishable_test', EMAIL = 'tester@example.com';
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});
const memory = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k)}; };
const tokens = (n, expires_in = 3600) => ({access_token: 'a' + n, refresh_token: 'r' + n, expires_in, user: {id: 'u1', email: EMAIL}});
function server(...answers) {
  const calls = [];
  const fetch = async (url, o = {}) => {
    calls.push({path: url.slice(URL_.length), method: o.method, headers: o.headers, body: o.body && JSON.parse(o.body)});
    const a = answers.shift();
    if (a instanceof Error) throw a;
    return a;
  };
  return {fetch, calls};
}
function setup(...answers) {
  const s = server(...answers), storage = memory(), clock = {t: 1_000_000};
  const cfg = {url: URL_, key: KEY, fetch: s.fetch};
  const auth = createAuth({...cfg, storage, now: () => clock.t});
  return {auth, storage, clock, calls: s.calls, vault: createCloudVault({...cfg, auth})};
}

test('код на почту по умолчанию не создаёт новых пользователей', async () => {
  const {auth, calls} = setup(reply(200, {}));
  await auth.sendCode(' Tester@Example.com ');
  assert.deepEqual(calls[0].body, {email: EMAIL, create_user: false});
  assert.equal(calls[0].path, '/auth/v1/otp');
  assert.equal(calls[0].headers.apikey, KEY);
});

test('вход по коду сохраняет сеанс; неверный код сеанса не создаёт', async () => {
  const {auth, calls} = setup(reply(403, {error_code: 'otp_expired'}), reply(200, tokens(1)));
  await assert.rejects(auth.verifyCode(EMAIL, '000000'), {status: 403, code: 'otp_expired'});
  assert.equal(auth.user(), null);
  await auth.verifyCode(EMAIL, ' 123456 ');
  assert.deepEqual(calls[1].body, {type: 'email', email: EMAIL, token: '123456'});
  assert.equal(auth.user().id, 'u1');
  assert.equal(await auth.token(), 'a1');
});

test('истекающий сеанс обновляется один раз на параллельные запросы', async () => {
  const {auth, clock, calls} = setup(reply(200, tokens(1)), reply(200, tokens(2)));
  await auth.verifyCode(EMAIL, '123456');
  clock.t += 3600_000;
  assert.deepEqual(await Promise.all([auth.token(), auth.token()]), ['a2', 'a2']);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].path, '/auth/v1/token?grant_type=refresh_token');
  assert.deepEqual(calls[1].body, {refresh_token: 'r1'});
});

test('отозванный сеанс стирается, а обрыв сети и сбой сервера — нет', async () => {
  const {auth, clock} = setup(reply(200, tokens(1)), new TypeError('offline'), reply(503, {}), reply(400, {error_code: 'refresh_token_not_found'}));
  await auth.verifyCode(EMAIL, '123456');
  clock.t += 3600_000;
  await assert.rejects(auth.token(), TypeError);
  await assert.rejects(auth.token(), {status: 503});
  assert.equal(auth.user().id, 'u1');
  await assert.rejects(auth.token(), {status: 400});
  assert.equal(auth.user(), null);
  await assert.rejects(auth.token(), {code: 'signed_out'});
});

test('выход убирает сеанс с устройства даже без сети', async () => {
  const {auth, calls} = setup(reply(200, tokens(1)), new TypeError('offline'));
  await auth.verifyCode(EMAIL, '123456');
  await auth.signOut();
  assert.equal(auth.user(), null);
  assert.equal(calls[1].path, '/auth/v1/logout?scope=local');
});

test('выход во время обновления сеанса не возвращает вход', async () => {
  const {auth, clock} = setup(reply(200, tokens(1)), reply(200, tokens(2)), reply(204));
  await auth.verifyCode(EMAIL, '123456');
  clock.t += 3600_000;
  const pending = assert.rejects(auth.token(), {code: 'signed_out'});
  await auth.signOut();
  await pending;
  assert.equal(auth.user(), null);
});

test('удаление аккаунта: сеанс стирается только после подтверждения сервера', async () => {
  const {auth, calls} = setup(reply(200, tokens(1)), reply(500, {}), reply(204));
  await auth.verifyCode(EMAIL, '123456');
  await assert.rejects(auth.deleteAccount(), {status: 500});
  assert.equal(auth.user().id, 'u1');
  await auth.deleteAccount();
  assert.equal(calls[2].path, '/rest/v1/rpc/delete_me');
  assert.equal(calls[2].headers.Authorization, 'Bearer a1');
  assert.equal(auth.user(), null);
});

test('облачный дневник: пусто, первая запись, обновление по версии и конфликт', async () => {
  const {auth, vault, calls} = setup(reply(200, tokens(1)), reply(200, []), reply(201, [{ver: 1}]), reply(200, [{ver: 2}]), reply(200, []), reply(409, {code: '23505'}));
  await auth.verifyCode(EMAIL, '123456');
  assert.equal(await vault.load(), null);
  const box = {blob: 'v1.x', salt: 'c2FsdHNhbHRzYWx0c2FsdA=='};
  assert.equal(await vault.save(box, null), 1);
  assert.deepEqual(calls[2].body, {user_id: 'u1', ...box});
  assert.equal(await vault.save(box, 1), 2);
  assert.equal(calls[3].path, '/rest/v1/vaults?user_id=eq.u1&ver=eq.1&select=ver');
  assert.equal(calls[3].method, 'PATCH');
  await assert.rejects(vault.save(box, 1), {code: 'conflict'});
  await assert.rejects(vault.save(box, null), {code: 'conflict'});
});

test('дневник шифруется паролем: открывается только им, открытого текста нет', async () => {
  const data = {v: 2, workouts: [{id: 'w1', note: 'присед '.repeat(500)}]};
  const a = await sealDiary('пароль дневника', data), b = await sealDiary('пароль дневника', data);
  assert.ok(!a.blob.includes('присед'));
  assert.ok(a.blob.length < JSON.stringify(data).length, 'сжимается перед шифрованием');
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.blob, b.blob);
  assert.ok(a.salt.length >= 16 && a.salt.length <= 64);
  assert.deepEqual(await openDiary('пароль дневника', a), data);
  await assert.rejects(openDiary('другой пароль', a), {code: 'bad_password'});
  await assert.rejects(openDiary('пароль дневника', {blob: 'v2.1.a.b', salt: a.salt}), {code: 'bad_format'});
});

test('слишком короткий пароль не принимается', async () => {
  await assert.rejects(sealDiary('1234567', {}), {code: 'weak_password'});
});
