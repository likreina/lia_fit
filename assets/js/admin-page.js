import {createAuth} from './account/auth.js';
import {catalog, lines, search, problem, show, LANG_CODES} from './admin/overrides.js';
import {supabaseStore, localStore} from './admin/store.js';
import {SUPABASE, TURNSTILE_SITEKEY} from './supabase-config.js';
import {explain as explainLogin, captchaGate} from './admin/login.js';
import {initItems, showItems} from './admin/items-ui.js';
import {showStats} from './admin/stats-ui.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const NAMES = {ru: 'Русский', en: 'English', de: 'Deutsch'};

const live = !!(SUPABASE.url && SUPABASE.key);
const auth = live ? createAuth({...SUPABASE, storage: localStorage}) : null;
const store = live ? supabaseStore({...SUPABASE, auth}) : localStore(localStorage);
let rows = [], edits = {}, banned = [], current = null, opener = null;

const text = async path => {
  const r = await fetch(path, {cache: 'no-store'});
  if (!r.ok) throw new Error(path);
  return r.text();
};
const explain = e => explainLogin(e, !!current);

// Проверка от ботов: виджет появляется, только когда задан ключ; ответ одноразовый
let captchaToken = '', captchaState = TURNSTILE_SITEKEY ? 'wait' : 'off', widget = null;
const captchaFailed = () => {
  captchaState = 'failed'; captchaToken = '';
  $('loginMsg').textContent = 'Проверка от ботов не загрузилась. Можно попробовать войти без неё.';
};
let captchaLoaded = false;
// только на экране входа: вошедшему проверка не нужна, а виджет в скрытом блоке сыплет ошибки в консоль
function loadCaptcha() {
  if (!TURNSTILE_SITEKEY || captchaLoaded) return;
  captchaLoaded = true;
  const script = el('script', {src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'});
  script.onload = () => {
    try {
      widget = window.turnstile.render('#captcha', {sitekey: TURNSTILE_SITEKEY,
        callback: t => { captchaToken = t; captchaState = 'ready'; $('loginMsg').textContent = ''; },
        'expired-callback': () => { captchaToken = ''; captchaState = 'wait'; },
        // адрес не в списке разрешённых у ключа, сбой Cloudflare и т. п.: вход решает сервер
        'error-callback': () => { captchaFailed(); return true; }});
    } catch (e) { captchaFailed(); }
  };
  script.onerror = captchaFailed;
  document.head.append(script);
}

function screen(name) {
  for (const id of ['login', 'editor']) $(id).hidden = id !== name;
  $('out').hidden = !(live && name === 'editor');
  $('tabs').hidden = name !== 'editor';
  if (name !== 'editor') $('items').hidden = $('stats').hidden = true;
  if (live && name === 'login') loadCaptcha();
}

function list() {
  const found = search(rows, $('q').value, edits, {onlyEdited: $('onlyEdited').checked});
  $('count').textContent = found.total > found.rows.length ? `Найдено ${found.total}, показаны первые ${found.rows.length}. Уточни поиск.` : `Найдено: ${found.total}`;
  $('list').replaceChildren(...found.rows.map(row => {
    const b = el('button', {type: 'button', className: 'item'}, el('span', {textContent: show(edits[row.key]?.ru ?? row.ru)}));
    if (edits[row.key]) b.append(el('small', {textContent: 'изменено: ' + Object.keys(edits[row.key]).map(l => NAMES[l]).join(', ')}));
    b.onclick = () => { opener = row.key; open(row); };
    b.dataset.key = row.key;
    return el('li', {}, b);
  }));
}

function field(row, lang) {
  const original = show(row[lang]);
  const input = el('textarea', {id: 'f-' + lang, rows: 3, value: show(edits[row.key]?.[lang] ?? row[lang]), lang});
  const msg = el('p', {className: 'msg', role: 'status'});
  const save = el('button', {type: 'button', className: 'primary', textContent: 'Сохранить'});
  const reset = el('button', {type: 'button', textContent: 'Вернуть как было', hidden: edits[row.key]?.[lang] == null});
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); input.setAttribute('aria-invalid', String(!!bad)); };
  const run = async (action, done) => {
    save.disabled = reset.disabled = true;
    try { await action(); say(done); list(); } catch (e) { say(explain(e), true); }
    save.disabled = reset.disabled = false;
  };
  save.onclick = () => {
    const bad = problem(row, lang, input.value, banned);
    if (bad) return say(bad, true);
    const value = input.value.trim();
    run(async () => {
      // слова внутри составных строк хранятся с «~», как в словарях
      await store.save(row.key, lang, value);
      (edits[row.key] ||= {})[lang] = value;
      reset.hidden = false;
    }, live ? 'Сохранено.' : 'Сохранено в черновике этого браузера.');
  };
  reset.onclick = () => run(async () => {
    await store.reset(row.key, lang);
    delete edits[row.key]?.[lang];
    if (edits[row.key] && !Object.keys(edits[row.key]).length) delete edits[row.key];
    input.value = original;
    reset.hidden = true;
  }, 'Вернула исходный текст.');
  return el('section', {className: 'lang'}, el('label', {htmlFor: input.id, textContent: NAMES[lang]}), input,
    el('p', {className: 'orig', textContent: 'Исходный: ' + original}), el('div', {className: 'acts'}, save, reset), msg);
}

function open(row) {
  current = row;
  $('fields').replaceChildren(...LANG_CODES.map(l => field(row, l)));
  $('editor').classList.add('picked');
  $('pane').hidden = false;
  $('paneTitle').focus();
}
function close() {
  $('pane').hidden = true;
  $('editor').classList.remove('picked');
  [...$('list').querySelectorAll('button')].find(b => b.dataset.key === opener)?.focus();
}

async function start() {
  if (!(await store.isAdmin())) { await auth.signOut(); throw Object.assign(new Error('forbidden'), {status: 403}); }
  const [ru, en, de, phrases] = await Promise.all(['../assets/i18n/ru.txt', '../assets/i18n/en.txt', '../assets/i18n/de.txt'].map(p => text(p).then(lines))
    .concat(text('banned-phrases.txt').catch(() => text('../scripts/banned-phrases.txt')).then(lines).catch(() => [])));
  rows = catalog(ru, en, de);
  banned = phrases.map(s => s.trim()).filter(Boolean);
  edits = await store.load();
  initItems({store, explain: e => explainLogin(e, true), live, banned, rows: await store.loadItems().catch(() => null)});
  screen('editor');
  list();
}
// разделы: тексты — свой экран, остальные три рисует items-ui.js
function section(name) {
  for (const b of $('tabs').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tab === name));
  $('editor').hidden = name !== 'text';
  $('items').hidden = name === 'text' || name === 'stats';
  $('stats').hidden = name !== 'stats';
  if (name === 'stats') showStats({store, live});
  else if (name !== 'text') showItems(name);
}

for (const b of $('tabs').querySelectorAll('button')) b.onclick = () => section(b.dataset.tab);
$('q').oninput = list;
$('onlyEdited').onchange = list;
$('back').onclick = close;
$('draftNote').hidden = live;
$('out').onclick = async () => { await auth.signOut(); location.reload(); };
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const b = $('enter');
  b.disabled = true;
  $('loginMsg').textContent = '';
  const gate = captchaGate(captchaState, captchaToken);
  if (!gate.send) {
    $('loginMsg').textContent = gate.message;
    b.disabled = false;
    return;
  }
  try {
    await auth.signInPassword($('email').value, $('password').value, gate.token);
    await start();
  } catch (err) {
    $('loginMsg').textContent = explain(err);
    if (widget != null && captchaState !== 'failed') { captchaToken = ''; captchaState = 'wait'; window.turnstile.reset(widget); }
  }
  b.disabled = false;
};

if (live && !auth.user()) screen('login');
else start().catch(e => { screen(live ? 'login' : 'editor'); $(live ? 'loginMsg' : 'count').textContent = explain(e); });
