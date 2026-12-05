// Поиск зала по стране и городу: город ищется в OpenStreetMap (Nominatim),
// залы в нём — через Overpass (leisure=fitness_centre и спортцентры с фитнесом).
// Страны — те, где говорят на языках интерфейса. Результаты кэшируются на устройстве.
import {esc} from './core.js';

export const COUNTRIES = [
  ['ru', 'Россия'], ['by', 'Беларусь'], ['kz', 'Казахстан'], ['kg', 'Кыргызстан'], ['am', 'Армения'], ['az', 'Азербайджан'],
  ['tr', 'Турция'], ['ae', 'ОАЭ'], ['sa', 'Саудовская Аравия'], ['eg', 'Египет'], ['cn', 'Китай'],
  ['de', 'Германия'], ['at', 'Австрия'], ['ch', 'Швейцария'], ['fr', 'Франция'], ['be', 'Бельгия'],
  ['es', 'Испания'], ['mx', 'Мексика'], ['ar', 'Аргентина'], ['us', 'США'], ['gb', 'Великобритания'], ['ca', 'Канада'],
  ['au', 'Австралия'], ['ge', 'Грузия'], ['uz', 'Узбекистан'], ['rs', 'Сербия'], ['cy', 'Кипр'], ['th', 'Таиланд'], ['id', 'Индонезия'],
];
const NOM = 'https://nominatim.openstreetmap.org/search', OVP = 'https://overpass-api.de/api/interpreter';
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* нет места */ } }};
const cache = () => { try { return JSON.parse(ls.get('lia_gymcache') || '{}'); } catch (e) { return {}; } };

export async function findGyms(cc, city) {
  const key = cc + '|' + city.trim().toLowerCase(), c = cache();
  if (c[key] && Date.now() - c[key].t < 30 * 864e5) return c[key].v;
  const q = new URLSearchParams({format: 'json', limit: '1', countrycodes: cc, city: city.trim(), 'accept-language': 'ru'});
  const r = await fetch(`${NOM}?${q}`, {headers: {Accept: 'application/json'}});
  if (!r.ok) throw new Error('nominatim ' + r.status);
  const [place] = await r.json();
  if (!place) return {city: null, gyms: []};
  const [s, n, w, e] = place.boundingbox.map(Number), bb = `${s},${w},${n},${e}`;
  const body = `[out:json][timeout:25];(nwr["leisure"="fitness_centre"](${bb});nwr["leisure"="sports_centre"]["sport"~"fitness|crossfit|weightlifting|bodybuilding"](${bb}););out tags center 300;`;
  const o = await fetch(OVP, {method: 'POST', body: 'data=' + encodeURIComponent(body), headers: {'Content-Type': 'application/x-www-form-urlencoded'}});
  if (!o.ok) throw new Error('overpass ' + o.status);
  const seen = new Set(), gyms = [];
  for (const el of (await o.json()).elements || []) {
    const t = el.tags || {}, name = (t['name:ru'] || t.name || t.brand || '').trim();
    if (!name) continue;
    const addr = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ');
    const k = (name + addr).toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k); gyms.push({name, addr});
  }
  gyms.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const v = {city: place.display_name.split(',')[0], gyms};
  c[key] = {t: Date.now(), v}; ls.set('lia_gymcache', JSON.stringify(c));
  return v;
}

// Панель поиска: el — контейнер, onPick(name) — выбранный зал
export function gymFinderHTML(P) {
  const cc = P.country || 'ru';
  return `<details class="gfind"><summary>🔍 Найти зал в своём городе</summary>
    <div class="gfrow"><label class="f">Страна<select id="gf_cc">${COUNTRIES.map(([k, n]) => `<option value="${k}"${k === cc ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <label class="f">Город<input id="gf_city" value="${esc(P.city || '')}" placeholder="Например, Москва" autocomplete="address-level2"></label>
    <button type="button" class="ghost" id="gf_go">Найти</button></div>
    <p class="note" id="gf_msg" role="status"></p><div class="gfres" id="gf_res"></div>
    <p class="note">Данные © участники OpenStreetMap. Нет твоего зала — впиши название вручную.</p></details>`;
}
