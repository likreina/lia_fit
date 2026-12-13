// Текст сервис-воркера для сборки (scripts/build.js) — отдельно, чтобы правила обновления проверялись тестом.
// Правила:
// • кэш оболочки называется lia-<версия>; при активации удаляются только старые кэши STREBIVO (lia-*),
//   чужие кэши того же адреса не трогаются;
// • новая версия не включается сама: страница присылает 'skip', когда это безопасно (нет идущей тренировки);
// • запросы на другие домены (GitHub API) не перехватываются — данные всегда идут в сеть.
// • тестовая версия (/test/) — свой префикс кэша (liat-), а стабильная не трогает запросы к test/.
export const CACHE_PREFIX = 'lia-';
export const TEST_PREFIX = 'liat-';

export function swSource(v, files, {test = false} = {}) {
  const pre = test ? TEST_PREFIX : CACHE_PREFIX;
  return `// Сгенерировано scripts/build.js — версия ${v}${test ? ' (тестовая)' : ''}
const C = '${pre}${v}', FILES = ${JSON.stringify(files)};
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); });
// страница решает, когда включить новую версию: не посреди тренировки
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('${pre}') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  ${test ? '' : "if (u.href.startsWith(self.registration.scope + 'test/')) return; // тестовая версия — у неё свой сервис-воркер"}
  // Стенд доступен только в превью. Обходим и кэш навигации, и кэш версионных ресурсов.
  const ui = new URL('ui/', self.registration.scope).pathname;
  if (u.pathname === ui.slice(0, -1) || u.pathname.startsWith(ui)) return;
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
