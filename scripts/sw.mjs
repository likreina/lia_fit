// Текст сервис-воркера для сборки (scripts/build.js) — отдельно, чтобы правила обновления проверялись тестом.
// Правила:
// • кэш оболочки называется lia-<версия>; при активации удаляются только старые кэши STREBIVO (lia-*),
//   чужие кэши того же адреса не трогаются;
// • новая версия не включается сама: страница присылает 'skip', когда это безопасно (нет идущей тренировки);
// • запросы на другие домены (GitHub API) не перехватываются — данные всегда идут в сеть.
// • тестовая версия (/test/) — свой префикс кэша (liat-), а стабильная не трогает запросы к test/.
export const CACHE_PREFIX = 'lia-';
export const TEST_PREFIX = 'liat-';

export function swSource(v, files, {test = false, ocrVersion = '', ocrAssets = []} = {}) {
  const pre = test ? TEST_PREFIX : CACHE_PREFIX;
  return `// Сгенерировано scripts/build.js — версия ${v}${test ? ' (тестовая)' : ''}
const C = '${pre}${v}', FILES = ${JSON.stringify(files)};
const OCR_PREFIX = 'strebivo-ocr:' + self.registration.scope + ':';
const OCR_CACHE = OCR_PREFIX + ${JSON.stringify(ocrVersion)};
const OCR_DIR = new URL('assets/vendor/ocr/', self.registration.scope);
const OCR_FILES = new Set(${JSON.stringify(ocrAssets)});
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
// страница решает, когда включить новую версию: не посреди тренировки
self.addEventListener('message', e => {
  if (e.data === 'skip') { self.skipWaiting(); return; }
  // Q16: report only exclusivity, not URLs, IDs or profile names. Include older
  // and uncontrolled tabs on this origin. A positive census is a point-in-time
  // observation, not permission to erase or a replacement for a startup fence.
  const type = e.data?.type, v2 = type === 'device-census-v2';
  if ((!v2 && type !== 'device-census-v1') || !e.ports[0]) return;
  const sourceId = e.source?.type === 'window' ? e.source.id : null;
  const reply = exclusive => e.ports[0].postMessage(v2
    ? {type, build: ${JSON.stringify(v)}, nonce: e.data.nonce, exclusive}
    : {type, exclusive});
  if (!sourceId || (v2 && (${JSON.stringify(test)} || e.data.build !== ${JSON.stringify(v)}
    || typeof e.data.nonce !== 'string' || !/^[a-f0-9-]{36}$/.test(e.data.nonce)
    || !e.source.url?.startsWith(new URL('app/', self.registration.scope).href)))) { reply(false); return; }
  e.waitUntil(self.clients.matchAll({includeUncontrolled: true, type: 'window'})
    .then(clients => reply(clients.length === 1 && clients[0].id === sourceId),
          () => reply(false)));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('${pre}') && k !== C) || (k.startsWith(OCR_PREFIX) && k !== OCR_CACHE)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  ${test ? '' : "if (u.href.startsWith(self.registration.scope + 'test/')) return; // тестовая версия — у неё свой сервис-воркер"}
  // Стенд доступен только в превью. Обходим и кэш навигации, и кэш версионных ресурсов.
  const ui = new URL('ui/', self.registration.scope).pathname;
  if (u.pathname === ui.slice(0, -1) || u.pathname.startsWith(ui)) return;
  if (u.pathname.startsWith(OCR_DIR.pathname) && OCR_FILES.has(u.pathname.slice(OCR_DIR.pathname.length))) {
    // No automatic OCR cache. Use only the explicit package of this scope and OCR revision.
    e.respondWith(caches.has(OCR_CACHE)
      .then(found => found ? caches.open(OCR_CACHE).then(c => c.match(e.request)) : undefined)
      .then(r => r || fetch(e.request, {cache: 'no-cache'})));
    return;
  }
  if (e.request.mode === 'navigate') {
    // страницы — сначала сеть (свежая версия), без сети — из кэша
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match(u.pathname.includes('/app/') ? 'app/' : './'))));
    return;
  }
  // файлы с версией в адресе не меняются — сначала кэш; загруженные по требованию тоже кладём в кэш
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    if (res.ok && u.searchParams.get('v') === '${v}') { const cp = res.clone(); caches.open(C).then(c => c.put(e.request, cp)); }
    return res;
  })));
});
`;
}
