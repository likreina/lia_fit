// Профиль сообщества: строка public.community_profiles (supabase/migrations/0009_community_profiles.sql).
import {request, fail} from './request.js';

export const PHOTO_PREFIX = 'data:image/jpeg;base64,';
export const LIMITS = {nick: [3, 24], city: 60, about: 300, goals: 200};
const FIELDS = 'nick,city,about,goals,exp,sports,photo,visible';

// В базу уходят только известные поля: ничего из дневника сюда случайно не попадёт.
export function cleanProfile(p) {
  const text = (k, max) => String(p?.[k] ?? '').trim().slice(0, max);
  const photo = String(p?.photo ?? '');
  return {
    nick: text('nick', LIMITS.nick[1]), city: text('city', LIMITS.city), about: text('about', LIMITS.about), goals: text('goals', LIMITS.goals),
    exp: ['new', 'y1', 'y3', 'y3p'].includes(p?.exp) ? p.exp : '',
    sports: [...new Set((p?.sports || []).filter(s => typeof s === 'string'))].slice(0, 20),
    photo: photo.startsWith(PHOTO_PREFIX) ? photo : '',
    visible: p?.visible === true,
  };
}

export function createCommunity({url, key, fetch, auth, space = 'main'}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  return {
    // null — профиля ещё нет
    async load() {
      const rows = await call(`/rest/v1/community_profiles?user_id=eq.${encodeURIComponent(me())}&space=eq.${space}&select=${FIELDS}`, {method: 'GET'});
      return rows[0] ? cleanProfile(rows[0]) : null;
    },
    async save(input) {
      const profile = cleanProfile(input);
      if (profile.nick.length < LIMITS.nick[0]) throw fail('short_nick');
      try {
        await call('/rest/v1/community_profiles?on_conflict=user_id,space', {prefer: 'resolution=merge-duplicates,return=minimal', body: {user_id: me(), space, ...profile}});
      } catch (e) {
        if (e.status === 409) throw fail('nick_taken', 409);
        throw e;
      }
      return profile;
    },
  };
}
