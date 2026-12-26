import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCommunity, cleanProfile, LIMITS} from '../../assets/js/account/community.js';

// Только выдуманные люди и адреса; сеть подменена.
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});
function setup(...answers) {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, body: o.body && JSON.parse(o.body)}); return answers.shift(); };
  const auth = {user: () => ({id: 'u1'}), token: async () => 't'};
  return {calls, community: createCommunity({url: 'https://example.supabase.co', key: 'k', fetch, auth, space: 'test'})};
}

test('в профиль уходят только его поля: дневник и чужое фото по ссылке не проходят', async () => {
  const {community, calls} = setup(reply(201));
  await community.save({nick: '  Sam  ', about: 'hi', weight: 60, health: 'x', photo: 'https://example.com/a.png', visible: 'yes', exp: 'zzz', sports: ['run', 'run', 5]});
  assert.deepEqual(calls[0].body, {user_id: 'u1', space: 'test', nick: 'Sam', city: '', about: 'hi', goals: '', exp: '', sports: ['run'], photo: '', visible: false});
});

test('короткое имя не уходит в базу, занятое — понятная ошибка', async () => {
  const {community, calls} = setup(reply(409, {code: '23505'}));
  await assert.rejects(community.save({nick: 'ab'}), {code: 'short_nick'});
  assert.equal(calls.length, 0);
  await assert.rejects(community.save({nick: 'taken'}), {code: 'nick_taken'});
});

test('профиля ещё нет — null; читается только свой в своём пространстве', async () => {
  const {community, calls} = setup(reply(200, []));
  assert.equal(await community.load(), null);
  assert.match(calls[0].url, /user_id=eq\.u1&space=eq\.test/);
});

test('пределы приложения совпадают с миграцией; профиль по умолчанию скрыт', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/0009_community_profiles.sql', import.meta.url), 'utf8');
  assert.ok(sql.includes(`between ${LIMITS.nick[0]} and ${LIMITS.nick[1]}`));
  for (const k of ['city', 'about', 'goals']) assert.ok(sql.includes(`length(${k}) <= ${LIMITS[k]}`), k);
  assert.match(sql, /visible boolean not null default false/);
  assert.equal(cleanProfile({}).visible, false);
});
