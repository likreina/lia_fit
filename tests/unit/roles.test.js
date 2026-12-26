import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRoles, ROLES} from '../../assets/js/account/roles.js';
import {createAuth} from '../../assets/js/account/auth.js';

// Только выдуманные адреса и ключи; сеть подменена.
const cfg = {url: 'https://example.supabase.co', key: 'sb_publishable_test'};
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});
function setup(...answers) {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, body: o.body && JSON.parse(o.body), headers: o.headers}); return answers.shift(); };
  const auth = {user: () => ({id: 'u1'}), token: async () => 't'};
  return {calls, roles: createRoles({...cfg, fetch, auth, space: 'test'}), fetch};
}

test('роли: читаются и пишутся только свои, в своём пространстве', async () => {
  const {roles, calls} = setup(reply(200, []), reply(201), reply(200, [{roles: ['coach', 'x']}]));
  assert.equal(await roles.load(), null);
  assert.deepEqual(await roles.save(['client', 'athlete', 'admin']), ['athlete', 'client']);
  assert.deepEqual(calls[1].body, {user_id: 'u1', space: 'test', roles: ['athlete', 'client']});
  assert.match(calls[0].url, /user_id=eq\.u1&space=eq\.test/);
  assert.deepEqual(await roles.load(), ['coach']);
});

test('без единой роли запись не уходит', async () => {
  const {roles, calls} = setup();
  await assert.rejects(roles.save([]), {code: 'no_roles'});
  assert.equal(calls.length, 0);
});

test('миграция разрешает те же роли, что и приложение', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/0008_account_roles.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes(`array[${ROLES.map(r => `'${r}'`).join(', ')}]`));
  assert.match(sql, /enable row level security/);
});

test('регистрация: без сеанса — ждём подтверждения почты', async () => {
  const storage = new Map();
  const answers = [reply(200, {id: 'u2'}), reply(200, {access_token: 'a', refresh_token: 'r', expires_in: 3600, user: {id: 'u2', email: 'a@example.com'}})];
  const auth = createAuth({...cfg, fetch: async () => answers.shift(), storage: {getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k)}});
  assert.equal(await auth.signUp('a@example.com', 'p'), false);
  assert.equal(auth.user(), null);
  assert.equal(await auth.signUp('a@example.com', 'p'), true);
  assert.equal(auth.user().id, 'u2');
});
