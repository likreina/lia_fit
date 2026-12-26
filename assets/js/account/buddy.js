// Бадди: public.buddy_cards и public.buddy_requests (supabase/migrations/0011_community_buddy.sql).
import {request, fail} from './request.js';

const FIELDS = 'user_id,nick,status,city,district,sports,exp,goal,days,time_from,time_to,tz,regular';
const hour = (v, min, max, def) => (Number.isInteger(+v) && +v >= min && +v <= max ? +v : def);

export function cleanCard(c) {
  const text = (k, max) => String(c?.[k] ?? '').trim().slice(0, max);
  const from = hour(c?.time_from, 0, 23, 18), to = hour(c?.time_to, 1, 24, 21);
  return {
    status: ['seek', 'pause', 'hidden'].includes(c?.status) ? c.status : 'hidden',
    city: text('city', 60), district: text('district', 60), goal: text('goal', 100), tz: text('tz', 60),
    exp: ['new', 'y1', 'y3', 'y3p'].includes(c?.exp) ? c.exp : '',
    sports: [...new Set((c?.sports || []).filter(s => typeof s === 'string'))].slice(0, 20),
    days: [...new Set((c?.days || []).map(Number).filter(d => d >= 1 && d <= 7))].sort(),
    time_from: from, time_to: to > from ? to : Math.min(24, from + 1), regular: c?.regular !== false,
  };
}

const norm = s => String(s).trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');

// Обязательны общий спорт и город; выше — у кого больше общих дней и часов. Ограничения молча не ослабляются.
export function match(mine, cards) {
  return cards.flatMap(card => {
    const sports = card.sports.filter(s => mine.sports.includes(s));
    if (!sports.length || norm(card.city) !== norm(mine.city)) return [];
    const days = card.days.filter(d => mine.days.includes(d));
    const from = Math.max(mine.time_from, card.time_from), to = Math.min(mine.time_to, card.time_to);
    const hours = days.length && to > from ? to - from : 0;
    return [{card, sports, days: hours ? days : [], from, to, score: days.length * hours}];
  }).sort((a, b) => b.score - a.score || a.card.nick.localeCompare(b.card.nick));
}

export function createBuddy({url, key, fetch, auth, space = 'main'}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  const get = path => call(path, {method: 'GET'});
  const id = () => encodeURIComponent(me());
  return {
    // null — анкеты ещё нет
    async load() {
      const rows = await get(`/rest/v1/buddy_cards?user_id=eq.${id()}&space=eq.${space}&select=${FIELDS}`);
      return rows[0] ? cleanCard(rows[0]) : null;
    },
    async save(input, nick) {
      const card = cleanCard(input);
      if (!card.city || !card.sports.length) throw fail('short_card');
      await call('/rest/v1/buddy_cards?on_conflict=user_id,space', {prefer: 'resolution=merge-duplicates,return=minimal', body: {user_id: me(), space, nick, ...card}});
      return card;
    },
    async others() {
      const rows = await get(`/rest/v1/buddy_cards?space=eq.${space}&status=eq.seek&user_id=neq.${id()}&select=${FIELDS}&limit=200`);
      return rows.map(r => ({id: r.user_id, nick: String(r.nick), ...cleanCard(r)}));
    },
    async requests() {
      const rows = await get(`/rest/v1/buddy_requests?space=eq.${space}&or=(from_user.eq.${id()},to_user.eq.${id()})&select=id,from_user,to_user,from_nick,to_nick,sport,when_text,hello,status&order=created_at.desc&limit=100`);
      return rows.map(r => {
        const out = r.from_user === me();
        return {id: r.id, out, other: out ? r.to_user : r.from_user, nick: String(out ? r.to_nick : r.from_nick),
          sport: String(r.sport), when: String(r.when_text ?? ''), hello: String(r.hello ?? ''), status: r.status};
      });
    },
    async offer(card, nick, {sport, when, hello}) {
      try {
        await call('/rest/v1/buddy_requests', {prefer: 'return=minimal', body: {from_user: me(), to_user: card.id, space, from_nick: nick, to_nick: card.nick,
          sport, when_text: String(when ?? '').trim().slice(0, 100), hello: String(hello ?? '').trim().slice(0, 200)}});
      } catch (e) {
        if (e.status === 409) throw fail('already_asked', 409);
        throw e;
      }
    },
    answer: (requestId, status) => call(`/rest/v1/buddy_requests?id=eq.${encodeURIComponent(requestId)}`, {method: 'PATCH', prefer: 'return=minimal', body: {status}}),
  };
}
