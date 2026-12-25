// Экран «Не удалось открыть дневник»: если модули приложения не загрузились или упали до первой сборки.
// Обычный (не модульный) скрипт без зависимостей: он должен работать, когда приложение не работает.
(() => {
  const root = document.documentElement;
  let shown = false;
  const script = document.currentScript;
  const PARTS = {'': 'workouts', _body: 'body', _mus: 'muscles', _mc: 'machines', _nut: 'nutrition'};
  // Те же приставки, что в profiles.js: основной дневник, тестовый и свои профили.
  function prefix() {
    if (root.dataset.channel === 'test') return root.dataset.testStorage === 'isolated' ? 'tb:' : 't:';
    const id = localStorage.getItem('lia_profile');
    return !id || id === 'main' ? '' : id === 'test' ? 't:' : id + ':';
  }
  function fromLocal(pre) {
    const out = {};
    for (const [suffix, key] of Object.entries(PARTS)) {
      const raw = localStorage.getItem(pre + 'lia_fit_v1' + suffix);
      if (raw == null) continue;
      try { const value = JSON.parse(raw); if (key === 'nutrition') Object.assign(out, value); else out[key] = value; } catch { out[key + 'Raw'] = raw; }
    }
    return out;
  }
  // Большой дневник лежит в IndexedDB. Базу не создаём и не меняем.
  function fromLarge(name) {
    return new Promise(resolve => {
      const open = indexedDB.open('strebivo-diary');
      open.onupgradeneeded = () => open.transaction.abort();
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        try {
          const req = db.transaction('snapshots').objectStore('snapshots').get(name);
          req.onsuccess = () => { db.close(); resolve(req.result || null); };
          req.onerror = () => { db.close(); resolve(null); };
        } catch { db.close(); resolve(null); }
      };
    });
  }
  async function download() {
    const pre = prefix(), large = localStorage.getItem(pre + 'lia_large');
    const data = (large && await fromLarge(large)) || fromLocal(pre);
    // Несинхронизированные правки кладём рядом, чтобы они не потерялись.
    try { const pending = JSON.parse(localStorage.getItem(pre + 'lia_pend') || '[]'); if (pending.length) data.pending = pending; } catch { /* очередь не читается */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'}));
    a.download = 'strebivo-copy-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a);
    a.click();
    a.remove();
  }
  const el = (tag, text, cls) => { const node = document.createElement(tag); node.textContent = text; if (cls) node.className = cls; return node; };
  function show() {
    if (shown || root.dataset.booted) return;
    shown = true;
    document.getElementById('splash')?.remove();
    root.classList.remove('boot', 'i18n-wait');
    const style = el('style', '#bootfail{position:fixed;inset:0;z-index:200;overflow:auto;display:grid;align-content:center;justify-items:center;gap:12px;padding:24px;text-align:center;color-scheme:light dark;background:light-dark(#f5f5f5,#101010);color:light-dark(#111111,#f5f0f3);font:400 15px/1.45 Inter,system-ui,sans-serif}'
      + '#bootfail h1{margin:0;font-size:26px;font-weight:700;line-height:1.25}#bootfail .mark{font-size:88px;line-height:1;font-weight:800;color:light-dark(#e2e2e2,#333333)}#bootfail header{position:absolute;inset:20px auto auto 28px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px}#bootfail header img{width:28px;height:28px}#bootfail p{margin:0;max-width:360px}#bootfail div{width:100%;max-width:360px;box-sizing:border-box;padding:12px 16px;border-radius:10px;background:light-dark(#ffffff,#191919);text-align:left}'
      + '#bootfail button{width:100%;max-width:360px;min-height:48px;border-radius:8px;border:1px solid currentColor;background:transparent;color:inherit;font:600 15px Inter,system-ui,sans-serif}#bootfail button.go{border-color:#d62d20;background:#d62d20;color:#ffffff}'
      + '#bootfail nav{display:grid;gap:12px;width:100%;max-width:360px}@media(min-width:600px){#bootfail nav{display:flex;justify-content:center;max-width:432px}#bootfail nav button{width:auto;padding:0 18px}#bootfail p,#bootfail div{max-width:432px}}');
    const box = el('main', ''); box.id = 'bootfail'; box.setAttribute('role', 'alert');
    const tip = el('div', '');
    tip.append(el('b', 'Если обновление не помогло'), el('p', 'Открой дневник в другом браузере.'));
    const reload = el('button', 'Обновить страницу', 'go'), copy = el('button', 'Скачать копию данных');
    reload.type = copy.type = 'button';
    reload.onclick = () => location.reload();
    copy.onclick = download;
    const head = el('header', 'STREBIVO'), logo = el('img', ''), mark = el('span', '!', 'mark'), acts = el('nav', '');
    logo.src = new URL('../icons/icon.svg', script.src).href; logo.alt = '';
    head.prepend(logo);
    mark.setAttribute('aria-hidden', 'true');
    acts.append(reload, copy);
    box.append(el('h1', 'Не удалось открыть дневник'), el('p', 'Приложение загрузилось не полностью. Записи на месте: они хранятся на этом устройстве.'), tip, acts);
    box.prepend(head, mark);
    document.head.append(style);
    document.body.append(box);
  }
  // Ошибка загрузки модуля приходит на сам тег script, ошибка выполнения — на window.
  addEventListener('error', event => {
    const src = event.target?.tagName === 'SCRIPT' ? event.target.src : event.filename;
    if (src && src.includes('/assets/js/')) setTimeout(show, 0);
  }, true);
})();
