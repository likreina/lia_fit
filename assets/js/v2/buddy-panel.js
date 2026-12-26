// Окно «Бадди»: анкета поиска, подходящие люди и заявки «Предложить тренировку».
// Всё чужое вставляется только как текст и не переводится.
import {SPORTS, SPORTS_PICK, EXP} from '../session.js';
import {explain} from '../admin/login.js';
import {cleanCard, match} from '../account/buddy.js';

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const STATUS = {sent: 'Ждёт ответа', accepted: 'Вы бадди', declined: 'Отклонено', withdrawn: 'Отозвано', ended: 'Завершено'};

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}
const own = (tag, className, text) => { const n = el(tag, {className, textContent: text}); n.setAttribute('translate', 'no'); return n; };

export function createBuddyPanel({query: $, tr, openOv, buddy, community}) {
  let busy = false, loaded = false, nick = '', saved = null, requests = [];
  // начатые и не отправленные предложения: переживают смену вкладки
  const drafts = new Map();
  // сообщение стоит рядом с кнопкой, которую нажали: у «Сохранить анкету», иначе — вверху окна
  const say = (text, at) => {
    $('#bdmsg').textContent = $('#bdsavemsg').textContent = '';
    const host = at ?? (!$('#bd-card').hidden && !$('#bdsave').hidden ? $('#bdsavemsg') : $('#bdmsg'));
    if (text) { host.textContent = tr(text); host.scrollIntoView({block: 'nearest'}); }
  };
  const sportName = id => tr(SPORTS.find(s => s.id === id)?.n ?? id);
  const hours = (from, to) => `${from}:00–${to}:00`;
  const daysText = days => days.map(d => tr(DAYS[d - 1])).join(', ');

  async function run(fn, at) {
    if (busy) return;
    busy = true; say('');
    if (at) at.textContent = '';
    try { await fn(); } catch (e) {
      say(e.code === 'short_card' ? 'Укажи город и хотя бы один вид спорта.' : e.code === 'already_asked' ? 'Заявка между вами уже есть, смотри «Заявки».' : explain(e, true), at);
    } finally { busy = false; }
  }

  const chips = (host, list, on) => host.replaceChildren(...list.map(([value, label]) => el('button', {type: 'button', className: 'chip', textContent: tr(label), value,
    onclick: e => { e.target.setAttribute('aria-pressed', String(e.target.getAttribute('aria-pressed') !== 'true')); changed(); }})));
  const press = (host, values) => { for (const b of host.children) b.setAttribute('aria-pressed', String(values.includes(b.value))); };
  const pressed = host => [...host.children].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.value);

  const read = () => cleanCard({
    status: $('#bdstatus').value, city: $('#bdcity').value, district: $('#bddistrict').value, goal: $('#bdgoal').value,
    exp: $('#bdexp').value, sports: pressed($('#bdsports')), days: pressed($('#bddays')), time_from: $('#bdfrom').value, time_to: $('#bdto').value,
    regular: $('#bdregular').value === 'yes', tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  // «Выйти без сохранения?» спрашивается только при изменённой анкете
  let initial = '';
  const changed = () => { $('#bdv').dataset.unsaved = drafts.size || (loaded && JSON.stringify(read()) !== initial) ? '1' : ''; };
  function fill(card) {
    const c = card ?? cleanCard({});
    $('#bdstatus').value = c.status; $('#bdcity').value = c.city; $('#bddistrict').value = c.district; $('#bdgoal').value = c.goal; $('#bdexp').value = c.exp;
    $('#bdfrom').value = String(c.time_from); $('#bdto').value = String(c.time_to); $('#bdregular').value = c.regular ? 'yes' : 'no';
    press($('#bdsports'), c.sports); press($('#bddays'), c.days.map(String));
    initial = JSON.stringify(read()); changed();
  }

  function person({card, sports, days, from, to}) {
    const reason = `${tr('Совпадает')}: ${sports.map(sportName).join(', ')}${days.length ? ` · ${daysText(days)} ${hours(from, to)}` : ''}`;
    const sent = requests.find(r => r.other === card.id);
    const sport = el('select', {}, ...sports.map(id => el('option', {value: id, textContent: sportName(id)})));
    const when = el('input', {maxLength: 100, value: days.length ? `${daysText(days)} ${hours(from, to)}` : ''});
    const hello = el('textarea', {maxLength: 200, rows: 2});
    const start = [sport.value, when.value, ''], draft = drafts.get(card.id), error = el('p', {className: 'note flag bderr', role: 'alert'});
    if (draft) [sport.value, when.value, hello.value] = draft;
    const keep = () => {
      const now = [sport.value, when.value, hello.value];
      if (now.every((v, n) => v === start[n])) drafts.delete(card.id); else drafts.set(card.id, now);
      changed();
    };
    for (const field of [sport, when, hello]) field.addEventListener('input', keep);
    const form = el('div', {className: 'bdoffer', hidden: !draft},
      el('label', {className: 'f'}, tr('Вид спорта'), sport), el('label', {className: 'f'}, tr('Когда'), when), el('label', {className: 'f'}, tr('Приветствие'), hello), error,
      el('button', {type: 'button', className: 'primary', textContent: tr('Отправить'), onclick: () => run(async () => {
        await buddy.offer(card, nick, {sport: sport.value, when: when.value, hello: hello.value});
        drafts.delete(card.id); changed();
        await showPeople();
      }, error)}));
    const offer = el('button', {type: 'button', className: 'ghost', hidden: !!draft, textContent: tr('Предложить тренировку'), onclick: () => { form.hidden = false; offer.hidden = true; }});
    return el('article', {className: 'bdcard'},
      own('b', 'bdname', card.nick),
      own('small', 'note', [card.city, card.district, tr(EXP.find(x => x[0] === card.exp)?.[1] ?? '')].filter(Boolean).join(' · ')),
      el('p', {className: 'bdline', textContent: reason}),
      card.goal ? own('p', 'bdline note', card.goal) : null,
      sent ? el('p', {className: 'bdline note', textContent: tr(STATUS[sent.status] ?? '')}) : offer,
      sent ? null : form);
  }
  async function showPeople() {
    await load();
    requests = await buddy.requests();
    const list = saved ? match(saved, await buddy.others()) : [];
    for (const key of drafts.keys()) if (!list.some(x => x.card.id === key) || requests.some(r => r.other === key)) drafts.delete(key);
    changed();
    $('#bdpeople').replaceChildren(...list.map(person));
    $('#bdnocard').hidden = !!saved;
    $('#bdnobody').hidden = !saved || list.length > 0;
  }

  function request(r) {
    const act = (label, status, ask) => el('button', {type: 'button', className: 'ghost', textContent: tr(label), onclick: () => {
      if (!ask || confirm(tr(ask))) run(async () => { await buddy.answer(r.id, status); await showRequests(); });
    }});
    const actions = r.status === 'sent' ? (r.out ? [act('Отозвать', 'withdrawn')] : [act('Принять', 'accepted'), act('Отклонить', 'declined')])
      : r.status === 'accepted' ? [act('Завершить знакомство', 'ended', 'Завершить знакомство? Твои тренировки останутся.')] : [];
    return el('article', {className: 'bdcard'},
      own('b', 'bdname', r.nick),
      el('small', {className: 'note', textContent: [tr(r.out ? 'Исходящая' : 'Входящая'), sportName(r.sport), tr(STATUS[r.status] ?? '')].join(' · ')}),
      r.when ? own('p', 'bdline', r.when) : null,
      r.hello ? own('p', 'bdline', r.hello) : null,
      actions.length ? el('div', {className: 'acts'}, ...actions) : null);
  }
  async function showRequests() {
    requests = await buddy.requests();
    $('#bdlist').replaceChildren(...requests.map(request));
    $('#bdnone').hidden = requests.length > 0;
  }

  // пока анкета не прочитана, сохранять нечего: пустая форма затёрла бы настоящую
  async function load() {
    if (loaded) return;
    const profile = await community.load();
    nick = profile?.nick ?? '';
    saved = await buddy.load();
    loaded = true;
    // пустая анкета начинается с города, спорта и опыта из профиля
    fill(saved);
    if (!saved && profile) { $('#bdcity').value = profile.city; press($('#bdsports'), profile.sports); $('#bdexp').value = profile.exp; initial = JSON.stringify(read()); }
    $('#bdnoprofile').hidden = !!nick; $('#bdsave').hidden = !nick;
  }

  function tab(name) {
    for (const b of document.querySelectorAll('[data-bdtab]')) b.setAttribute('aria-pressed', String(b.dataset.bdtab === name));
    for (const part of ['card', 'people', 'requests']) $(`#bd-${part}`).hidden = part !== name;
    say('');
    if (name === 'card') run(load);
    if (name === 'people') run(showPeople);
    if (name === 'requests') run(showRequests);
  }

  async function open() {
    chips($('#bdsports'), SPORTS_PICK.map(s => [s.id, s.n]));
    chips($('#bddays'), DAYS.map((d, i) => [String(i + 1), d]));
    $('#bdexp').replaceChildren(el('option', {value: '', textContent: tr('Не указано')}), ...EXP.map(([value, label]) => el('option', {value, textContent: tr(label)})));
    for (const [id, min] of [['#bdfrom', 0], ['#bdto', 1]]) $(id).replaceChildren(...Array.from({length: 24}, (_, i) => el('option', {value: String(i + min), textContent: `${i + min}:00`})));
    loaded = false; saved = null; nick = ''; drafts.clear(); fill(null);
    for (const id of ['#bdpeople', '#bdlist']) $(id).replaceChildren();
    for (const id of ['#bdsave', '#bdnoprofile', '#bdnocard', '#bdnobody', '#bdnone']) $(id).hidden = true;
    openOv($('#bdv'));
    tab('card');
  }

  function bind(button) {
    button.onclick = open;
    for (const b of document.querySelectorAll('[data-bdtab]')) b.onclick = () => tab(b.dataset.bdtab);
    $('#bdform').addEventListener('input', changed);
    $('#bdform').addEventListener('submit', e => e.preventDefault());
    $('#bdsave').onclick = () => run(async () => {
      saved = await buddy.save(read(), nick);
      fill(saved);
      say('Анкета сохранена.');
    });
  }
  return {bind};
}
