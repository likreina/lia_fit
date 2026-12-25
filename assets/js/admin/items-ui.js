// Разделы «Упражнения», «Рецепты», «Продукты»: список встроенных и своих записей, правка и добавление.
import {BASE_CATALOG, EQ} from '../catalog.js';
import {BASE_RECIPES} from '../recipes-db.js';
import {BASE_FOODS} from '../nutrition.js';
import {MUSCLES} from '../muscles.js';
import {clean} from '../content-items.js';
import {imageUrl} from '../supabase-config.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const norm = s => s.toLowerCase().replace(/ё/g, 'е').trim();
const toNum = v => { const n = Number(String(v).replace(',', '.').trim()); return String(v).trim() && Number.isFinite(n) ? n : null; };
const MEALS = [['b', 'Завтрак'], ['l', 'Обед'], ['d', 'Ужин'], ['s', 'Перекус']];
const TAGS = [['hp', 'Много белка'], ['veg', 'Без мяса и рыбы']];

let C = null, rows = [], kind = 'exercise', opened = null;

const SECTIONS = {
  exercise: {title: 'Упражнения', one: 'упражнение', hide: true,
    base: () => BASE_CATALOG.map(e => ({id: e.n, name: e.n, hidden: !!e.hidden, data: {eq: e.eq, m: e.m, a: e.a || [], uni: !!e.uni, bw: e.bw}}))},
  recipe: {title: 'Рецепты', one: 'рецепт', hide: true,
    base: () => BASE_RECIPES.map(({id, ...d}) => ({id, name: d.n, data: d}))},
  // продукты не скрываются: из них считаются калории рецептов
  food: {title: 'Продукты', one: 'продукт', hide: false,
    base: () => BASE_FOODS.map(([n, k, p, f, c]) => ({id: n, name: n, data: {k, p, f, c}}))},
};

function entries(k = kind) {
  const own = new Map(rows.filter(r => r.kind === k).map(r => [r.id, r]));
  const out = SECTIONS[k].base().map(b => {
    const o = own.get(b.id);
    own.delete(b.id);
    return o ? {...b, name: o.data.n || b.name, data: o.data, hidden: o.hidden, state: o.hidden ? 'скрыто' : 'изменено'} : {...b, state: b.hidden ? 'скрыто' : ''};
  });
  return [...[...own.values()].map(o => ({id: o.id, name: o.data.n || o.id, data: o.data, hidden: o.hidden, added: true, state: o.hidden ? 'добавлено, скрыто' : 'добавлено'})), ...out];
}

function list() {
  const q = norm($('iq').value);
  const found = entries().filter(e => norm(e.name).includes(q));
  $('itemCount').textContent = found.length > 50 ? `Найдено ${found.length}, показаны первые 50. Уточни поиск.` : `Найдено: ${found.length}`;
  $('itemList').replaceChildren(...found.slice(0, 50).map(e => {
    const b = el('button', {type: 'button', className: 'item'}, el('span', {textContent: e.name}));
    if (e.state) b.append(el('small', {textContent: e.state}));
    b.dataset.id = e.id;
    b.onclick = () => open(e);
    return el('li', {}, b);
  }));
}

// ---------- поля формы ---------- каждое поле: {node, get()}
function input(label, value = '', props = {}) {
  const i = el('input', {autocomplete: 'off', value, ...props}), l = el('label', {}, label, i);
  return {node: l, get: () => i.value.trim(), el: i};
}
const number = (label, value) => input(label, value ?? '', {inputMode: 'decimal'});
function select(label, options, value) {
  const s = el('select', {}, ...options.map(([v, t]) => el('option', {value: v, textContent: t})));
  s.value = value;
  return {node: el('label', {}, label, s), get: () => s.value};
}
function area(label, value) {
  const t = el('textarea', {rows: 5, value});
  return {node: el('label', {}, label, t), get: () => t.value.split('\n').map(x => x.trim()).filter(Boolean)};
}
function checks(label, options, on) {
  const boxes = options.map(([v, t]) => [v, el('input', {type: 'checkbox', checked: on.includes(v)}), t]);
  return {node: el('fieldset', {}, el('legend', {textContent: label}),
    el('div', {className: 'checks'}, ...boxes.map(([, box, t]) => el('label', {className: 'check'}, box, t)))),
  get: () => boxes.filter(([, box]) => box.checked).map(([v]) => v)};
}
// строки «что — сколько»: мышцы с долями, продукты с граммами
function pairs(label, {options, unit, add, value}) {
  const box = el('div'), rowsOf = [];
  const push = (name = '', amount = '') => {
    let what;
    if (options) {
      what = el('select', {ariaLabel: label}, el('option', {value: '', textContent: '—'}), ...options.map(([v, t]) => el('option', {value: v, textContent: t})));
    } else {
      what = el('input', {ariaLabel: 'Продукт', autocomplete: 'off', placeholder: 'Продукт'});
      what.setAttribute('list', 'foodNames');
    }
    what.value = name;
    const how = el('input', {inputMode: 'decimal', ariaLabel: unit, placeholder: unit, value: amount});
    const del = el('button', {type: 'button', textContent: '✕', ariaLabel: 'Убрать строку'});
    const line = el('div', {className: 'pair'}, what, how, del), pair = [what, how];
    del.onclick = () => { line.remove(); rowsOf.splice(rowsOf.indexOf(pair), 1); };
    rowsOf.push(pair);
    box.append(line);
  };
  for (const [n, a] of value) push(n, a);
  if (!value.length) push();
  const more = el('button', {type: 'button', textContent: add});
  more.onclick = () => push();
  return {node: el('fieldset', {}, el('legend', {textContent: label}), box, more),
    get: () => rowsOf.map(([w, h]) => [w.value.trim(), toNum(h.value)]).filter(([w, h]) => w || h != null)};
}

// фото рецепта: уменьшаем в браузере до 960 px и загружаем сразу, в рецепт попадает имя файла
async function shrink(file) {
  const bmp = await createImageBitmap(file), k = Math.min(1, 960 / bmp.width);
  const canvas = el('canvas', {width: Math.round(bmp.width * k), height: Math.round(bmp.height * k)});
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob(b => b && b.type === 'image/webp' ? ok(b) : no(new Error('webp')), 'image/webp', 0.82));
}
function photo(current) {
  let name = current || '', busy = false;
  const file = el('input', {type: 'file', accept: 'image/*'});
  const shown = el('img', {className: 'preview', alt: 'Фото блюда', hidden: !name});
  if (name) shown.src = imageUrl(name);
  const note = el('p', {className: 'note', role: 'status', textContent: C.live ? '' : 'Фото можно загрузить после подключения базы.'});
  file.disabled = !C.live;
  file.onchange = async () => {
    if (!file.files[0]) return;
    busy = true;
    note.textContent = 'Загружаю фото…';
    try {
      const blob = await shrink(file.files[0]), next = 'r-' + Date.now().toString(36) + '.webp';
      await C.store.uploadImage(next, blob);
      name = next;
      shown.src = URL.createObjectURL(blob);
      shown.hidden = false;
      note.textContent = 'Фото загружено. Нажми «Сохранить».';
    } catch (e) { note.textContent = e.message === 'webp' ? 'Этот браузер не умеет готовить фото. Открой админку в Chrome.' : 'Фото не загрузилось. Попробуй другое.'; }
    busy = false;
  };
  return {node: el('div', {}, el('label', {}, 'Фото', file), shown, note), get: () => name, busy: () => busy};
}

// ---------- формы разделов ---------- возвращают {nodes, read() → {data} | {error}}
const names = d => ({en: input('Название по-английски (можно пусто)', d.en || ''), de: input('Название по-немецки (можно пусто)', d.de || '')});

const FORMS = {
  exercise(d) {
    const f = {
      eq: select('Оборудование', Object.entries(EQ), d.eq || 'db'),
      m: pairs('Какие мышцы работают, доли в процентах (всего 100)', {options: MUSCLES.map(x => [x[0], x[1]]), unit: '%', add: '+ Мышца', value: Object.entries(d.m || {})}),
      a: area('Другие названия, по одному в строке', (d.a || []).join('\n')),
      uni: checks('Выполнение', [['uni', 'На каждую сторону отдельно']], d.uni ? ['uni'] : []),
      bw: number('Для упражнения со своим весом: какую часть веса тела поднимаешь, %', d.bw ? Math.round(d.bw * 100) : ''),
      ...names(d),
    };
    return {fields: f, read() {
      const m = f.m.get();
      if (!m.length || m.some(([k, v]) => !k || !(v > 0))) return {error: 'Выбери мышцы и впиши долю каждой.'};
      if (new Set(m.map(x => x[0])).size !== m.length) return {error: 'Одна мышца указана дважды.'};
      const sum = m.reduce((s, x) => s + x[1], 0);
      if (sum !== 100) return {error: `Доли мышц дают ${sum} %, а нужно 100 %.`};
      const bw = toNum(f.bw.get());
      return {data: {eq: f.eq.get(), m: Object.fromEntries(m), a: f.a.get(), uni: f.uni.get().length > 0,
        ...(f.eq.get() === 'bw' && bw > 0 ? {bw: bw / 100} : {}), en: f.en.get(), de: f.de.get()}};
    }};
  },
  recipe(d) {
    const f = {
      n: input('Название', d.n || ''),
      m: checks('Приём пищи', MEALS, [...(d.m || '')]),
      t: number('Минут на готовку', d.t ?? ''),
      tags: checks('Отметки', TAGS, d.tags || []),
      i: pairs('Продукты и граммы', {unit: 'г', add: '+ Продукт', value: d.i || []}),
      s: area('Как готовить: каждый шаг с новой строки', (d.s || []).join('\n')),
      img: photo(d.img),
      ...names(d),
    };
    return {fields: f, read() {
      const known = new Set(entries('food').map(x => x.id)), i = f.i.get(), m = f.m.get();
      if (f.img.busy()) return {error: 'Подожди, фото ещё загружается.'};
      if (!f.n.get()) return {error: 'Напиши название.'};
      if (!m.length) return {error: 'Отметь, для какого приёма пищи блюдо.'};
      if (!i.length || i.some(([p, g]) => !p || !(g > 0))) return {error: 'В каждой строке нужны продукт и граммы.'};
      const unknown = i.find(([p]) => !known.has(p));
      if (unknown) return {error: `Продукта «${unknown[0]}» нет в списке. Выбери из подсказки или сначала добавь его в разделе «Продукты».`};
      if (!f.s.get().length) return {error: 'Напиши, как готовить.'};
      return {data: {n: f.n.get(), m: m.join(''), t: toNum(f.t.get()) ?? 0, tags: f.tags.get(), i, s: f.s.get(), img: f.img.get(), en: f.en.get(), de: f.de.get()}};
    }};
  },
  food(d) {
    const f = {k: number('Ккал', d.k), p: number('Белки, г', d.p), f: number('Жиры, г', d.f), c: number('Углеводы, г', d.c), ...names(d)};
    return {fields: f, read() {
      const [k, p, fat, c] = [f.k, f.p, f.f, f.c].map(x => toNum(x.get()));
      if ([k, p, fat, c].some(v => v == null || v < 0)) return {error: 'Впиши калории, белки, жиры и углеводы на 100 г.'};
      if (k > 900 || p + fat + c > 100) return {error: 'Проверь числа: на 100 г не бывает больше 900 ккал и 100 г белков, жиров и углеводов вместе.'};
      return {data: {k, p, f: fat, c, en: f.en.get(), de: f.de.get()}};
    }};
  },
};

function open(entry) {
  opened = entry;
  const section = SECTIONS[kind], fresh = !entry;
  const form = FORMS[kind](entry?.data || {});
  const name = fresh && kind !== 'recipe' ? input('Название', '') : null;
  const msg = el('p', {className: 'msg', role: 'status'});
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
  const save = el('button', {type: 'submit', className: 'primary', textContent: 'Сохранить'});
  const hide = el('button', {type: 'button', textContent: entry?.hidden ? 'Вернуть в приложение' : 'Скрыть из приложения'});
  const reset = el('button', {type: 'button', textContent: entry?.added ? 'Удалить' : 'Вернуть как было'});
  hide.hidden = fresh || !section.hide;
  reset.hidden = !rows.some(r => r.kind === kind && r.id === entry?.id);

  const nodes = Object.entries(form.fields).map(([, f]) => f.node);
  if (kind === 'food') { const box = el('div', {className: 'nums'}, ...nodes.splice(0, 4)); nodes.unshift(el('p', {className: 'note', textContent: 'Значения на 100 г.'}), box); }
  if (kind === 'recipe') nodes.push(el('datalist', {id: 'foodNames'}, ...entries('food').map(x => el('option', {value: x.id}))));
  $('itemForm').replaceChildren(...(name ? [name.node] : []), ...nodes, el('div', {className: 'acts'}, save, hide, reset), msg);

  const run = async (action, done) => {
    save.disabled = hide.disabled = reset.disabled = true;
    try { await action(); list(); done(); } catch (e) { say(C.explain(e), true); }
    save.disabled = hide.disabled = reset.disabled = false;
  };
  // сохраняем то, что в форме; hidden — отдельным действием той же записи
  const write = (hidden, done) => {
    const read = form.read();
    if (read.error) return say(read.error, true);
    let id = entry?.id;
    if (fresh) {
      const title = name ? name.get() : read.data.n;
      if (!title) return say('Напиши название.', true);
      if (entries().some(e => norm(e.name) === norm(title))) return say('Такая запись уже есть — найди её в списке и поправь.', true);
      id = kind === 'recipe' ? 'own-' + Date.now().toString(36) : title;
    }
    const row = clean({kind, id, data: read.data, hidden});
    if (!row) return say('Проверь поля: без знаков < и > и не длиннее 200 знаков.', true);
    const bad = C.banned.find(p => norm(JSON.stringify(row.data)).includes(norm(p)));
    if (bad) return say(`Оборот «${bad}» запрещён правилами текстов. Напиши проще.`, true);
    run(async () => {
      await C.store.saveItem(row);
      rows = [...rows.filter(r => r.kind !== kind || r.id !== id), row];
    }, () => { open(entries().find(e => e.id === id)); $('itemForm').querySelector('.msg').textContent = done; });
  };
  const saved = C.live ? 'Сохранено. В приложении появится при следующем открытии.' : 'Сохранено в черновике этого браузера.';
  $('itemForm').onsubmit = e => { e.preventDefault(); write(!!entry?.hidden, saved); };
  hide.onclick = () => write(!entry.hidden, entry.hidden ? 'Вернула в приложение.' : 'Скрыла из приложения.');
  reset.onclick = () => {
    if (entry.added && !confirm(`Удалить «${entry.name}»?`)) return;
    run(async () => {
      await C.store.removeItem(kind, entry.id);
      rows = rows.filter(r => r.kind !== kind || r.id !== entry.id);
    }, () => { const e = entries().find(x => x.id === entry.id); e ? open(e) : close(); });
  };

  $('itemTitle').textContent = fresh ? `Новый ${section.one}`.replace('Новый упражнение', 'Новое упражнение') : entry.name;
  $('itemPane').hidden = false;
  $('items').classList.add('picked');
  $('itemTitle').focus();
}
function close() {
  $('itemPane').hidden = true;
  $('items').classList.remove('picked');
  [...$('itemList').querySelectorAll('button')].find(b => b.dataset.id === opened?.id)?.focus();
}

export function initItems(context) {
  C = context;
  rows = (context.rows || []).map(clean).filter(Boolean);
  $('iq').oninput = list;
  $('itemBack').onclick = close;
  $('itemAdd').onclick = () => open(null);
}

export function showItems(name) {
  kind = name;
  const section = SECTIONS[kind];
  $('itemsTitle').textContent = section.title;
  $('itemAdd').textContent = 'Добавить ' + section.one;
  $('itemAdd').disabled = !C.rows;
  $('itemsNote').textContent = !C.rows ? 'Этот раздел ещё не подключён к базе.'
    : !C.live ? 'База ещё не подключена: изменения остаются только в этом браузере.'
      : kind === 'exercise' ? 'Название нельзя поменять: по нему хранится история тренировок. Изменение долей мышц пересчитает и прошлые тренировки в «Мышцах».' : '';
  $('iq').value = '';
  close();
  list();
}
