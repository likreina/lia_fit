// Одна зашифрованная запись на аккаунт: public.vaults (supabase/migrations/0001_vault.sql).
// Версию увеличивает триггер; запись идёт только поверх той версии, которую читали.
import {request, fail} from './request.js';

export function createCloudVault({url, key, fetch, auth}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return encodeURIComponent(u.id); };
  return {
    async load() {
      const rows = await call(`/rest/v1/vaults?user_id=eq.${me()}&select=blob,salt,ver`, {method: 'GET'});
      return rows[0] ?? null;
    },
    async save({blob, salt}, prevVer) {
      const first = prevVer == null;
      let rows;
      try {
        rows = first
          ? await call('/rest/v1/vaults?select=ver', {prefer: 'return=representation', body: {user_id: auth.user()?.id, blob, salt}})
          : await call(`/rest/v1/vaults?user_id=eq.${me()}&ver=eq.${Number(prevVer)}&select=ver`, {method: 'PATCH', prefer: 'return=representation', body: {blob, salt}});
      } catch (e) {
        if (first && e.status === 409) throw fail('conflict', 409);
        throw e;
      }
      if (!rows.length) throw fail('conflict');
      return rows[0].ver;
    },
  };
}
