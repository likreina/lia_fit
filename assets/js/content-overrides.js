// Правки текстов из админки на сайте и в приложении. Берём сохранённую копию сразу, а свежую
// загружаем в фоне — запуск не ждёт сеть, новый текст виден со следующего открытия.
// Без базы и без сети всё работает на текстах из словарей.
import {SUPABASE} from './supabase-config.js';
import {refreshItems} from './content-items.js';
import {hit} from './hit.js';

const KEY = 'lia_content';

// ответ базы [{key, lang, value}] → {lang: {key: value}}; лишнее и разметку отбрасываем
export function group(list) {
  const out = {};
  for (const r of Array.isArray(list) ? list : []) {
    if (typeof r?.key === 'string' && typeof r.value === 'string' && /^(ru|en|de)$/.test(r.lang) && !/[<>]/.test(r.value)) {
      (out[r.lang] ||= {})[r.key] = r.value;
    }
  }
  // правка, совпавшая с другой исправляемой строкой, гоняла бы перевод по кругу — пропускаем
  for (const map of Object.values(out)) for (const [k, v] of Object.entries(map)) if (k !== v && v in map) delete map[k];
  return out;
}

export async function refresh({url, key} = SUPABASE, {fetch: f = globalThis.fetch, storage = globalThis.localStorage} = {}) {
  // на локальном сервере и в тестах в сеть не ходим (в мобильном приложении адрес тоже localhost, но не http:)
  const at = globalThis.location;
  if (!url || !key || (at?.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(at.hostname))) return;
  await hit({url, key}, {fetch: f, storage});
  await refreshItems({url, key}, {fetch: f, storage});
  try {
    const r = await f(url + '/rest/v1/content_overrides?select=key,lang,value&order=key,lang&limit=1000', {headers: {apikey: key}, cache: 'no-store'});
    if (r.ok) storage.setItem(KEY, JSON.stringify(group(await r.json())));
  } catch (e) { /* нет сети или хранилища — остаётся прежняя копия */ }
}

export function cached(lang, storage = globalThis.localStorage) {
  try {
    const map = JSON.parse(storage.getItem(KEY))?.[lang];
    return map && Object.keys(map).length ? map : null;
  } catch (e) { return null; }
}
