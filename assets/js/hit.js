// Счётчик посещений без cookie и личных данных: базе уходит только «открыли сайт» или «приложение»
// и отметка «сегодня впервые с этого устройства». Отметка с датой хранится в самом браузере.
export async function hit({url, key}, {fetch: f = globalThis.fetch, storage = globalThis.localStorage, now = new Date(), loc = globalThis.location,
  nav = globalThis.navigator, channel = globalThis.document?.documentElement?.dataset?.channel} = {}) {
  // просьбу браузера не считать соблюдаем
  if (!loc || nav?.globalPrivacyControl || nav?.doNotTrack === '1' || nav?.webdriver) return;
  const page = loc.pathname.includes('/app/') ? 'app' : 'landing', site = channel === 'test' ? 'test' : 'main';
  const mark = `lia_hit_${site}_${page}`, day = now.toISOString().slice(0, 10);
  try {
    const first = storage.getItem(mark) !== day;
    const r = await f(url + '/rest/v1/rpc/hit', {method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json'}, body: JSON.stringify({site, page, first})});
    if (r.ok) storage.setItem(mark, day);
  } catch (e) { /* без сети посещение не считаем */ }
}
