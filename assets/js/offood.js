// Продукты производителей — из открытой базы Open Food Facts (CC-BY-SA, данные заполняют сами пользователи).
// Поиск по названию или бренду — через поисковый сервис OFF (search.openfoodfacts.org; старый /cgi/search.pl
// теперь открыт только с аккаунтом), по штрихкоду — через API товара.
// Ответы кэшируются на устройстве на 30 дней. Значения на 100 г — их стоит сверить с упаковкой.
const API = 'https://world.openfoodfacts.org', SEARCH = 'https://search.openfoodfacts.org/search';
const FIELDS = 'code,product_name,product_name_ru,brands,nutriments';
const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* нет места */ } }};
const cache = () => { try { return JSON.parse(ls.get('lia_offcache') || '{}'); } catch (e) { return {}; } };
const remember = (k, v) => { const c = cache(), keys = Object.keys(c); if (keys.length > 200) for (const x of keys.slice(0, 50)) delete c[x]; c[k] = {t: Date.now(), v}; ls.set('lia_offcache', JSON.stringify(c)); };
const r1 = v => (v == null || v === '' || isNaN(+v) ? null : Math.round(+v * 10) / 10);

// продукт OFF → [название, ккал, Б, Ж, У, моё?, бренд, штрихкод]
export function toFood(p) {
  const n = p.nutriments || {}, name = (p.product_name_ru || p.product_name || '').trim();
  let k = r1(n['energy-kcal_100g']);
  if (k == null && n.energy_100g != null) k = Math.round(+n.energy_100g / 4.184);
  if (!name || k == null) return null;
  // brands: строка «A, B» (API товара) или массив «xx:A» (поиск)
  const brand = (Array.isArray(p.brands) ? p.brands[0] || '' : (p.brands || '').split(',')[0]).replace(/^[a-z]{2}:/, '').trim();
  return [brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name, k, r1(n.proteins_100g), r1(n.fat_100g), r1(n.carbohydrates_100g), // нет в базе OFF — null, а не 0
     false, brand, p.code || ''];
}

export const isBarcode = q => /^\d{8,14}$/.test(q.replace(/\s/g, ''));

export async function searchOFF(q, signal) {
  q = q.trim();
  const key = q.toLowerCase(), c = cache()[key];
  if (c && Date.now() - c.t < 30 * 864e5) return c.v;
  let list = [];
  if (isBarcode(q)) {
    const r = await fetch(`${API}/api/v2/product/${q.replace(/\s/g, '')}.json?fields=${FIELDS}`, {signal});
    if (r.ok) { const j = await r.json(); const f = j.product && toFood(j.product); if (f) list = [f]; }
    else if (r.status !== 404) throw new Error('off ' + r.status);
  } else {
    const u = new URLSearchParams({q, langs: 'ru', page_size: '24', fields: FIELDS});
    const r = await fetch(`${SEARCH}?${u}`, {signal});
    if (!r.ok) throw new Error('off ' + r.status);
    const seen = new Set();
    for (const p of (await r.json()).hits || []) { const f = toFood(p); if (f && !seen.has(f[0].toLowerCase())) { seen.add(f[0].toLowerCase()); list.push(f); } }
    list = list.slice(0, 12);
  }
  remember(key, list);
  return list;
}

// Сканер штрихкода камерой — там, где браузер умеет (BarcodeDetector: Chrome на Android, Safari 17+ частично)
export const canScan = () => typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
export async function scanBarcode(video) {
  const det = new window.BarcodeDetector({formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e']});
  const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}});
  video.srcObject = stream; await video.play();
  try {
    for (let i = 0; i < 300; i++) { // ~30 секунд
      const [b] = await det.detect(video).catch(() => []);
      if (b?.rawValue) return b.rawValue;
      await new Promise(r => setTimeout(r, 100));
      if (!video.isConnected || video.closest('[hidden]')) return null;
    }
    return null;
  } finally { for (const t of stream.getTracks()) t.stop(); video.srcObject = null; }
}
