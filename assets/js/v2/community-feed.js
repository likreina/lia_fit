// Окно «Сообщество»: лента подписок, новая публикация и поиск людей.
// Всё чужое (имена, тексты) вставляется только как текст и не переводится.
import {fmt, dLong} from '../core.js';
import {exName} from '../exname.js';
import {getLang} from '../i18n.js';
import {SPORTS, EXP} from '../session.js';
import {explain} from '../admin/login.js';
import {snapshot} from '../account/feed.js';

const AUDIENCE = {me: 'Только я', followers: 'Подписчики', all: 'Все участники'};

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}
const own = (tag, className, text) => { const n = el(tag, {className, textContent: text}); n.setAttribute('translate', 'no'); return n; };

export function createCommunityFeed({query: $, tr, openOv, closeOv, feed, community, getWorkouts}) {
  let busy = false, mine = null, followed = new Set();
  // у открытой публикации ошибка стоит над кнопкой «Опубликовать», иначе — вверху окна
  const say = text => {
    $('#sfmsg').textContent = $('#sfposterr').textContent = '';
    if (text) $($('#sfcompose').hidden || $('#sffeed').hidden ? '#sfmsg' : '#sfposterr').textContent = tr(text);
  };
  const workouts = () => (getWorkouts() || []).filter(w => w.items?.some(i => i.ex)).slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 10);
  const title = ex => exName(ex, getLang()) || ex;
  const setLine = i => `${title(i.ex)}${i.s && i.r ? ` — ${i.s}×${i.r}` : ''}${i.w ? ` · ${fmt(i.w)} ${tr('кг')}` : ''}`;
  const avatar = p => p?.photo ? el('img', {className: 'cpava', src: p.photo, alt: ''}) : null;

  async function run(fn) {
    if (busy) return;
    busy = true; say(''); $('#sfpost').disabled = true;
    try { await fn(); } catch (e) { say(e.code === 'empty_post' ? 'Напиши что-нибудь или добавь тренировку.' : explain(e, true)); }
    finally { busy = false; $('#sfpost').disabled = false; }
  }

  function card(post) {
    const name = post.author?.nick ?? (post.own ? tr('Ты') : '—');
    const node = el('article', {className: 'sfcard'},
      el('div', {className: 'sfhead'}, avatar(post.author), el('div', {}, own('b', 'sfname', name),
        el('small', {className: 'note', textContent: [dLong(post.date), post.own ? tr(AUDIENCE[post.audience] ?? '') : ''].filter(Boolean).join(' · ')}))),
      post.body ? own('p', 'cptext', post.body) : null,
      post.items.length ? el('ul', {className: 'sfsets'}, ...post.items.map(i => own('li', '', setLine(i)))) : null);
    if (post.own) node.append(el('button', {type: 'button', className: 'quiet', textContent: tr('Удалить'), onclick: () => {
      if (confirm(tr('Удалить публикацию? Тренировка в дневнике останется.'))) run(async () => { await feed.remove(post.id); await showFeed(); });
    }}));
    return node;
  }
  async function showFeed() {
    const posts = await feed.list();
    $('#sflist').replaceChildren(...posts.map(card));
    $('#sfempty').hidden = posts.length > 0;
  }

  function person(p) {
    const meta = [p.city, ...p.sports.map(id => tr(SPORTS.find(s => s.id === id)?.n ?? '')), tr(EXP.find(x => x[0] === p.exp)?.[1] ?? '')].filter(Boolean).join(' · ');
    const button = el('button', {type: 'button', className: 'ghost'});
    const paint = () => { button.textContent = tr(followed.has(p.id) ? 'Отписаться' : 'Подписаться'); button.setAttribute('aria-pressed', String(followed.has(p.id))); };
    paint();
    button.onclick = () => run(async () => {
      if (followed.has(p.id)) { await feed.unfollow(p.id); followed.delete(p.id); }
      else { await feed.follow(p.id); followed.add(p.id); }
      paint();
    });
    return el('article', {className: 'sfcard'},
      el('div', {className: 'sfhead'}, avatar(p), el('div', {}, own('b', 'sfname', p.nick), own('small', 'note', meta))),
      p.about ? own('p', 'cptext', p.about) : null,
      p.goals ? own('p', 'cptext note', p.goals) : null,
      button);
  }
  async function showPeople() {
    followed = new Set(await feed.following());
    const list = await feed.search($('#sfq').value);
    $('#sfpeople').replaceChildren(...list.map(person));
    $('#sfnobody').hidden = list.length > 0;
  }

  function tab(name) {
    for (const b of document.querySelectorAll('[data-sftab]')) b.setAttribute('aria-pressed', String(b.dataset.sftab === name));
    $('#sffeed').hidden = name !== 'feed'; $('#sffind').hidden = name !== 'people';
    say('');
    run(name === 'feed' ? showFeed : showPeople);
  }

  function pickWorkout() {
    const value = $('#sfworkout').value, w = value === '' ? undefined : workouts()[+value];
    $('#sfitems').replaceChildren(...(w?.items || []).filter(i => i.ex).map((i, n) => el('label', {className: 'fdonly'},
      el('input', {type: 'checkbox', checked: true, value: String(n)}), own('span', '', title(i.ex)))));
    $('#sfweightsrow').hidden = !w;
  }
  function chosen() {
    const w = workouts()[+$('#sfworkout').value];
    if (!w || $('#sfworkout').value === '') return [];
    const items = w.items.filter(i => i.ex), picked = [...document.querySelectorAll('#sfitems input:checked')].map(c => items[+c.value]);
    return snapshot(picked, {weights: $('#sfweights').checked});
  }
  function compose(show) {
    $('#sfcompose').hidden = !show; $('#sfnew').hidden = show;
    if (!show) return;
    $('#sfbody').value = ''; $('#sfaudience').value = 'me'; $('#sfweights').checked = false;
    $('#sfworkout').replaceChildren(el('option', {value: '', textContent: tr('Без тренировки')}),
      ...workouts().map((w, n) => el('option', {value: String(n), textContent: dLong(w.date)})));
    pickWorkout();
    $('#sfhidden').hidden = !!mine?.visible;
    $('#sfbody').focus();
  }

  async function open() {
    compose(false); $('#sfnew').hidden = true; openOv($('#sfv')); $('#sflist').replaceChildren(); $('#sfpeople').replaceChildren(); $('#sfempty').hidden = true; $('#sfq').value = '';
    await run(async () => { mine = await community.load(); });
    $('#sfnoprofile').hidden = !!mine; $('#sfnew').hidden = !mine;
    tab('feed');
  }

  function bind(button) {
    button.onclick = open;
    for (const b of document.querySelectorAll('[data-sftab]')) b.onclick = () => tab(b.dataset.sftab);
    $('#sfnew').onclick = () => compose(true);
    $('#sfcancel').onclick = () => compose(false);
    $('#sfworkout').onchange = pickWorkout;
    $('#sfpost').onclick = () => run(async () => {
      await feed.publish({body: $('#sfbody').value, items: chosen(), audience: $('#sfaudience').value});
      compose(false);
      await showFeed();
    });
    let timer;
    $('#sfq').oninput = () => { clearTimeout(timer); timer = setTimeout(() => run(showPeople), 300); };
    $('#sfform').addEventListener('submit', e => e.preventDefault());
  }
  return {bind};
}
