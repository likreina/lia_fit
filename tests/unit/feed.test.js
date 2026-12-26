import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createFeed, snapshot, POST_LIMIT} from '../../assets/js/account/feed.js';

// Только выдуманные люди и адреса; сеть подменена.
const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {status});
function setup(...answers) {
  const calls = [];
  const fetch = async (url, o) => { calls.push({url, method: o.method, body: o.body && JSON.parse(o.body)}); return answers.shift(); };
  const auth = {user: () => ({id: 'u1'}), token: async () => 't'};
  return {calls, feed: createFeed({url: 'https://example.supabase.co', key: 'k', fetch, auth, space: 'test'})};
}
const ITEMS = [{ex: 'Присед', s: 4, r: 8, w: 60, rpe: 9, note: 'личное'}, {ex: ''}];

test('в пост уходят только упражнения, подходы и повторы; вес — по разрешению', () => {
  assert.deepEqual(snapshot(ITEMS), [{ex: 'Присед', s: 4, r: 8}]);
  assert.deepEqual(snapshot(ITEMS, {weights: true}), [{ex: 'Присед', s: 4, r: 8, w: 60}]);
});

test('пост по умолчанию только для себя, пустой не уходит', async () => {
  const {feed, calls} = setup(reply(201));
  await assert.rejects(feed.publish({body: '  '}), {code: 'empty_post'});
  await feed.publish({body: 'x'.repeat(POST_LIMIT + 5), audience: 'world'});
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.audience, 'me');
  assert.equal(calls[0].body.body.length, POST_LIMIT);
});

test('лента берёт свои посты и тех, на кого подписан', async () => {
  const {feed, calls} = setup(
    reply(200, [{followee: 'u2'}]),
    reply(200, [{id: 'p1', user_id: 'u2', body: 'hi', items: [], audience: 'all', created_at: '2026-12-26T10:00:00Z'}]),
    reply(200, [{user_id: 'u2', nick: 'Sam', visible: true}]),
  );
  const [post] = await feed.list();
  assert.match(calls[1].url, /user_id=in\.\(u1,u2\)/);
  assert.equal(post.author.nick, 'Sam');
  assert.equal(post.own, false);
});

test('поиск не принимает знаки шаблона и не показывает себя', async () => {
  const {feed, calls} = setup(reply(200, []));
  await feed.search('Sa*%_');
  assert.match(calls[0].url, /user_id=neq\.u1&nick=ilike\.\*Sa\*&/);
});

test('миграция: доступ по строкам включён, анонимам ничего', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/0010_community_feed.sql', import.meta.url), 'utf8');
  for (const t of ['community_follows', 'community_posts']) assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
  assert.match(sql, /revoke all on public\.community_follows, public\.community_posts from anon/);
  assert.doesNotMatch(sql, /to anon|for update/);
});
