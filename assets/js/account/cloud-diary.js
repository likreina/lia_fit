// Дневник в аккаунте: одна запись public.diaries на пользователя (supabase/migrations/0005_account_diary.sql).
// Версию увеличивает триггер; запись идёт только поверх той версии, которую читали.
import {request, fail} from './request.js';

export function createCloudDiary({url, key, fetch, auth}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  return {
    async load() {
      const rows = await call(`/rest/v1/diaries?user_id=eq.${encodeURIComponent(me())}&select=data,secret,key_wrap,ver`, {method: 'GET'});
      return rows[0] ?? null;
    },
    // первая запись — вместе с запертой копией ключа; дальше key_wrap меняется только при новом коде
    async save({data, secret = null, key_wrap}, prevVer) {
      const first = prevVer == null;
      if (first && !key_wrap) throw fail('bad_key');
      const body = {data, secret, ...(key_wrap ? {key_wrap} : {})};
      let rows;
      try {
        rows = first
          ? await call('/rest/v1/diaries?select=ver', {prefer: 'return=representation', body: {user_id: me(), ...body}})
          : await call(`/rest/v1/diaries?user_id=eq.${encodeURIComponent(me())}&ver=eq.${Number(prevVer)}&select=ver`,
            {method: 'PATCH', prefer: 'return=representation', body});
      } catch (e) {
        if (first && e.status === 409) throw fail('conflict', 409);
        throw e;
      }
      if (!rows.length) throw fail('conflict');
      return rows[0].ver;
    },
  };
}
