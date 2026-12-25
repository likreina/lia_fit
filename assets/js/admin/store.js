// Где лежат правки. Два хранилища с одним набором методов: база Supabase и черновик в браузере
// (пока база не подключена — чтобы посмотреть экраны и ничего не потерять).
import {request, fail} from '../account/request.js';

const byKey = list => list.reduce((m, r) => { (m[r.key] ||= {})[r.lang] = r.value; return m; }, {});
const PAGE = 1000;

export function supabaseStore({url, key, fetch, auth}) {
  const cfg = {url, key, fetch};
  const at = (k, lang) => `/rest/v1/content_overrides?key=eq.${encodeURIComponent(k)}&lang=eq.${lang}`;
  return {
    async isAdmin() {
      return await request(cfg, '/rest/v1/rpc/is_admin', {token: await auth.token(), body: {}}) === true;
    },
    async load() {
      const all = [];
      for (let offset = 0; ; offset += PAGE) {
        const part = await request(cfg, `/rest/v1/content_overrides?select=key,lang,value&order=key,lang&limit=${PAGE}&offset=${offset}`, {method: 'GET'});
        all.push(...part);
        if (part.length < PAGE) return byKey(all);
      }
    },
    async save(k, lang, value) {
      await request(cfg, '/rest/v1/content_overrides?on_conflict=key,lang',
        {token: await auth.token(), prefer: 'resolution=merge-duplicates,return=minimal', body: {key: k, lang, value}});
    },
    async reset(k, lang) {
      await request(cfg, at(k, lang), {method: 'DELETE', token: await auth.token(), prefer: 'return=minimal'});
    },
  };
}

export function localStore(storage) {
  const NAME = 'lia_admin_draft';
  const read = () => { try { return JSON.parse(storage.getItem(NAME)) || {}; } catch (e) { return {}; } };
  const write = m => { try { storage.setItem(NAME, JSON.stringify(m)); } catch (e) { throw fail('storage_full'); } };
  return {
    isAdmin: async () => true,
    load: async () => read(),
    async save(k, lang, value) { const m = read(); (m[k] ||= {})[lang] = value; write(m); },
    async reset(k, lang) {
      const m = read();
      delete m[k]?.[lang];
      if (m[k] && !Object.keys(m[k]).length) delete m[k];
      write(m);
    },
  };
}
