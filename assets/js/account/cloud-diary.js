// Дневник в аккаунте: строка public.diaries на пользователя и пространство (supabase/migrations/0005_account_diary.sql).
// Версию увеличивает триггер; запись идёт только поверх той версии, которую читали.
import {request, fail} from './request.js';

export function createCloudDiary({url, key, fetch, auth, space = 'main'}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  const mine = () => `/rest/v1/diaries?user_id=eq.${encodeURIComponent(me())}&space=eq.${space}`;
  const one = async columns => (await call(`${mine()}&select=${columns}`, {method: 'GET'}))[0] ?? null;
  return {
    load: () => one('data,secret,key_wrap,ver'),
    version: async () => (await one('ver'))?.ver ?? null,
    // первая запись — вместе с запертой копией ключа; дальше key_wrap меняется только при новом коде
    async save({data, secret, key_wrap}, prevVer) {
      const first = prevVer == null;
      if (first && !key_wrap) throw fail('bad_key');
      const body = {...(data ? {data} : {}), ...(secret !== undefined ? {secret} : {}), ...(key_wrap ? {key_wrap} : {})};
      let rows;
      try {
        rows = first
          ? await call('/rest/v1/diaries?select=ver', {prefer: 'return=representation', body: {user_id: me(), space, ...body}})
          : await call(`${mine()}&ver=eq.${Number(prevVer)}&select=ver`, {method: 'PATCH', prefer: 'return=representation', body});
      } catch (e) {
        if (first && e.status === 409) throw fail('conflict', 409);
        throw e;
      }
      if (!rows.length) throw fail('conflict', 409);
      return rows[0].ver;
    },
  };
}
