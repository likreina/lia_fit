// Подписки и лента: public.community_follows и public.community_posts (supabase/migrations/0010_community_feed.sql).
// Кто что видит, решают правила базы; приложение только спрашивает.
import {request, fail} from './request.js';
import {cleanProfile} from './community.js';

export const AUDIENCES = ['me', 'followers', 'all'];
export const POST_LIMIT = 1000;
const num = v => (Number.isFinite(+v) && +v > 0 ? +v : 0);

// В пост уходит только выбранное: название, подходы, повторы и вес, если его разрешили показать.
export function snapshot(items, {weights = false} = {}) {
  return (items || []).filter(i => i && i.ex).slice(0, 40).map(i => ({
    ex: String(i.ex).slice(0, 80), s: num(i.s), r: num(i.r), ...(weights && num(i.w) ? {w: num(i.w)} : {}),
  }));
}

export function createFeed({url, key, fetch, auth, space = 'main'}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  const get = path => call(path, {method: 'GET'});
  const people = async filter => (await get(`/rest/v1/community_profiles?space=eq.${space}${filter}&select=user_id,nick,city,about,goals,exp,sports,photo,visible`))
    .map(r => ({id: r.user_id, ...cleanProfile(r)}));
  const following = async () => (await get(`/rest/v1/community_follows?follower=eq.${encodeURIComponent(me())}&space=eq.${space}&select=followee`)).map(r => r.followee);
  return {
    following,
    // знаки шаблона из запроса убираем: ищется только сам текст имени
    search(query) {
      const q = String(query ?? '').replace(/[*%_\\]/g, '').trim();
      return people(`&visible=is.true&user_id=neq.${encodeURIComponent(me())}${q ? `&nick=ilike.${encodeURIComponent(`*${q}*`)}` : ''}&order=nick.asc&limit=30`);
    },
    follow: id => call('/rest/v1/community_follows', {prefer: 'resolution=ignore-duplicates,return=minimal', body: {follower: me(), followee: id, space}}),
    unfollow: id => call(`/rest/v1/community_follows?follower=eq.${encodeURIComponent(me())}&followee=eq.${encodeURIComponent(id)}&space=eq.${space}`, {method: 'DELETE'}),
    // лента подписок: свои посты и тех, на кого подписан, новые сверху
    async list() {
      const ids = [me(), ...await following()].map(encodeURIComponent).join(',');
      const posts = await get(`/rest/v1/community_posts?space=eq.${space}&user_id=in.(${ids})&select=id,user_id,body,items,audience,created_at&order=created_at.desc&limit=50`);
      const authors = posts.length ? await people(`&user_id=in.(${[...new Set(posts.map(p => p.user_id))].map(encodeURIComponent).join(',')})`) : [];
      return posts.map(p => ({id: p.id, own: p.user_id === me(), body: String(p.body ?? ''), items: snapshot(p.items, {weights: true}),
        audience: p.audience, date: String(p.created_at).slice(0, 10), author: authors.find(a => a.id === p.user_id) ?? null}));
    },
    async publish({body, items = [], audience}) {
      const text = String(body ?? '').trim().slice(0, POST_LIMIT);
      if (!text && !items.length) throw fail('empty_post');
      await call('/rest/v1/community_posts', {prefer: 'return=minimal', body: {user_id: me(), space, body: text, items, audience: AUDIENCES.includes(audience) ? audience : 'me'}});
    },
    remove: id => call(`/rest/v1/community_posts?id=eq.${encodeURIComponent(id)}`, {method: 'DELETE'}),
  };
}
