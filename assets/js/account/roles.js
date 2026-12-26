// Роли пользователя: строка public.account_roles (supabase/migrations/0008_account_roles.sql).
import {request, fail} from './request.js';

export const ROLES = ['athlete', 'coach', 'client'];
const clean = list => ROLES.filter(r => list?.includes(r));

export function createRoles({url, key, fetch, auth, space = 'main'}) {
  const call = async (path, o) => request({url, key, fetch}, path, {...o, token: await auth.token()});
  const me = () => { const u = auth.user(); if (!u) throw fail('signed_out'); return u.id; };
  return {
    // null — роли ещё не выбраны
    async load() {
      const rows = await call(`/rest/v1/account_roles?user_id=eq.${encodeURIComponent(me())}&space=eq.${space}&select=roles`, {method: 'GET'});
      const roles = clean(rows[0]?.roles);
      return roles.length ? roles : null;
    },
    async save(list) {
      const roles = clean(list);
      if (!roles.length) throw fail('no_roles');
      await call('/rest/v1/account_roles?on_conflict=user_id,space', {prefer: 'resolution=merge-duplicates,return=minimal', body: {user_id: me(), space, roles}});
      return roles;
    },
  };
}
