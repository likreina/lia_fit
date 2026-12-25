// Записи из админки: упражнения, рецепты и продукты поверх встроенных справочников.
// Сохранённая копия читается при загрузке справочника, свежая приходит в фоне (content-overrides.js),
// поэтому изменения видны со следующего открытия. Без базы и сети справочники остаются как в коде.
export const KINDS = ['exercise', 'recipe', 'food'];
const KEY = 'lia_items';
const EQUIPMENT = ['bb', 'db', 'sm', 'mc', 'pl', 'cb', 'bw', 'kb', 'rb'];

export const IMAGE = /^[a-z0-9-]{1,60}\.webp$/;
const str = (v, max = 200) => typeof v === 'string' && v.trim() && v.length <= max && !/[<>]/.test(v) ? v.trim() : '';
const num = (v, max) => Number.isFinite(v) && v >= 0 && v <= max ? v : null;
const list = (v, f) => (Array.isArray(v) ? v.slice(0, 40).map(f).filter(Boolean) : []);

// Проверенная копия строки базы или null. Всё лишнее и разметка отбрасываются.
export function clean(row) {
  const {kind, data: d = {}} = row || {}, id = str(row?.id);
  if (!id || !KINDS.includes(kind)) return null;
  const out = {kind, id, hidden: row.hidden === true, data: {}};
  for (const l of ['en', 'de']) if (str(d[l])) out.data[l] = str(d[l]);
  if (kind === 'exercise') {
    const m = Object.fromEntries(Object.entries(d.m || {}).filter(([k, v]) => /^[a-z]+$/.test(k) && num(v, 100) > 0));
    if (!EQUIPMENT.includes(d.eq) || !Object.keys(m).length) return null;
    Object.assign(out.data, {eq: d.eq, m, a: list(d.a, x => str(x)), uni: d.uni === true});
    if (num(d.bw, 1) > 0) out.data.bw = d.bw;
  } else if (kind === 'recipe') {
    const i = list(d.i, x => str(x?.[0]) && num(x[1], 5000) > 0 ? [str(x[0]), x[1]] : null), s = list(d.s, x => str(x, 500));
    if (!str(d.n) || !/^[blds]{1,4}$/.test(d.m) || !i.length) return null;
    Object.assign(out.data, {n: str(d.n), m: d.m, t: num(d.t, 1440) ?? 0, tags: list(d.tags, x => (x === 'hp' || x === 'veg') && x), i, s});
    // своё фото — только имя файла в хранилище, не произвольный адрес
    if (IMAGE.test(d.img)) out.data.img = d.img;
  } else {
    const v = ['k', 'p', 'f', 'c'].map(k => num(d[k], k === 'k' ? 900 : 100));
    if (v.includes(null)) return null;
    Object.assign(out.data, {k: v[0], p: v[1], f: v[2], c: v[3]});
  }
  return out;
}

export const group = rows => (Array.isArray(rows) ? rows : []).map(clean).filter(Boolean);

export function saved(kind, storage = globalThis.localStorage) {
  try { return group(JSON.parse(storage.getItem(KEY))).filter(r => r.kind === kind); } catch (e) { return []; }
}

export async function refreshItems({url, key}, {fetch: f = globalThis.fetch, storage = globalThis.localStorage} = {}) {
  try {
    const r = await f(url + '/rest/v1/content_items?select=kind,id,data,hidden&order=kind,id&limit=1000', {headers: {apikey: key}, cache: 'no-store'});
    if (r.ok) storage.setItem(KEY, JSON.stringify(group(await r.json())));
  } catch (e) { /* нет сети или хранилища — остаётся прежняя копия */ }
}

// Переводы названий: русское название → название на языке lang
export function itemNames(lang, storage = globalThis.localStorage) {
  return Object.fromEntries(KINDS.flatMap(k => saved(k, storage))
    .filter(r => r.data[lang]).map(r => [r.kind === 'recipe' ? r.data.n : r.id, r.data[lang]]));
}

// ---------- наложение на справочники ----------
export function mergeExercises(catalog, rows) {
  const by = new Map(catalog.map(e => [e.n, e]));
  for (const {id, data, hidden} of rows) {
    const {en, de, ...d} = data, e = by.get(id);
    // название — ключ записей дневника, поэтому не меняется
    if (e) Object.assign(e, d, hidden ? {hidden: true} : {});
    else catalog.push({n: id, ...d, ...(hidden ? {hidden: true} : {})});
  }
}
export function mergeRecipes(recipes, rows) {
  for (const {id, data, hidden} of rows) {
    const {en, de, ...d} = data, at = recipes.findIndex(r => r.id === id);
    if (hidden) { if (at >= 0) recipes.splice(at, 1); } else if (at >= 0) recipes[at] = {id, ...d}; else recipes.push({id, ...d});
  }
}
export function mergeFoods(foods, rows) {
  for (const {id, data: d} of rows) {
    const row = [id, d.k, d.p, d.f, d.c], at = foods.findIndex(f => f[0] === id);
    if (at >= 0) foods[at] = row; else foods.push(row);
  }
}
