import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBuddy, cleanCard, match} from '../../assets/js/account/buddy.js';

// Только выдуманные люди и адреса; сеть подменена.
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});
function setup(...answers) {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, method: o.method, body: o.body && JSON.parse(o.body)}); return answers.shift(); };
  const auth = {user: () => ({id: 'u1'}), token: async () => 't'};
  return {calls, buddy: createBuddy({url: 'https://example.supabase.co', key: 'k', fetch, auth, space: 'test'})};
}
const card = o => ({...cleanCard({city: 'Testville', sports: ['run'], days: [2, 4], time_from: 18, time_to: 21, ...o}), nick: o.nick ?? 'x'});

test('подбор: нужны общий спорт и город, выше — у кого больше общих часов', () => {
  const found = match(card({}), [
    card({nick: 'other-city', city: 'Elsewhere'}), card({nick: 'other-sport', sports: ['walk']}),
    card({nick: 'no-time', days: [1]}), card({nick: 'thursday', city: ' testville ', days: [4], time_from: 19, time_to: 20}),
  ]);
  assert.deepEqual(found.map(f => f.card.nick), ['thursday', 'no-time']);
  assert.deepEqual([found[0].days, found[0].from, found[0].to], [[4], 19, 20]);
  assert.deepEqual(found[1].days, []);
});

test('по умолчанию анкета скрыта; без города и спорта не уходит', async () => {
  assert.equal(cleanCard({}).status, 'hidden');
  assert.equal(cleanCard({time_from: 23, time_to: 5}).time_to, 24);
  const {buddy, calls} = setup();
  await assert.rejects(buddy.save({city: 'Testville'}, 'Sam'), {code: 'short_card'});
  assert.equal(calls.length, 0);
});

test('повторная заявка той же паре — понятный код, ответ меняет только статус', async () => {
  const {buddy, calls} = setup(reply(409, {code: '23505'}), reply(204));
  await assert.rejects(buddy.offer({id: 'u2', nick: 'Kim'}, 'Sam', {sport: 'run'}), {code: 'already_asked'});
  await buddy.answer('r1', 'accepted');
  assert.deepEqual(calls[1].body, {status: 'accepted'});
  assert.equal(calls[1].method, 'PATCH');
});

test('миграция: доступ по строкам включён, анонимам ничего, менять в заявке можно только статус', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/0011_community_buddy.sql', import.meta.url), 'utf8');
  for (const t of ['buddy_cards', 'buddy_requests']) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
  assert.match(sql, /revoke all on public\.buddy_cards, public\.buddy_requests from anon/);
  assert.match(sql, /grant update \(status\) on public\.buddy_requests/);
  assert.doesNotMatch(sql, /to anon/);
});
