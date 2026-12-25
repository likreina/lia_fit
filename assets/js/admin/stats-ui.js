// Раздел «Посещения»: таблица по дням для сайта и приложения.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// строки базы → по дню: открытия и устройства сайта и приложения (только основная или только тестовая версия)
export function byDay(rows, site) {
  const days = new Map();
  for (const r of rows.filter(x => x.site === site)) {
    const d = days.get(r.day) || {day: r.day, landing: [0, 0], app: [0, 0]};
    d[r.page] = [r.views, r.visitors];
    days.set(r.day, d);
  }
  return [...days.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

const table = list => el('table', {},
  el('thead', {}, el('tr', {}, ...['День', 'Сайт', 'Устройств', 'Приложение', 'Устройств'].map(t => el('th', {textContent: t})))),
  el('tbody', {}, ...list.map(d => el('tr', {}, ...[d.day.split('-').reverse().slice(0, 2).join('.'), ...d.landing, ...d.app].map(v => el('td', {textContent: v}))))));

export async function showStats({store, live}) {
  const msg = $('statsMsg');
  $('statsBody').replaceChildren();
  if (!live) { msg.textContent = 'База ещё не подключена.'; return; }
  msg.textContent = 'Загружаю…';
  try {
    const rows = await store.stats();
    msg.textContent = rows.length ? '' : 'Посещений пока нет.';
    for (const [site, title] of [['main', 'Основной сайт'], ['test', 'Тестовый сайт']]) {
      const list = byDay(rows, site).slice(0, 30);
      if (list.length) $('statsBody').append(el('h2', {textContent: title}), table(list));
    }
  } catch (e) { msg.textContent = 'Статистика ещё не подключена к базе или нет связи.'; }
}
