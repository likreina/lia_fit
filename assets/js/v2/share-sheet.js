// «Попап · Поделиться»: картинки и текст по записям дневника. Открывается кнопками [data-sharing].
import {dLong, live} from '../core.js';
import {digest} from '../summary.js';
import {listPhotos} from '../photos.js';
import {beforeAfterCard, coachText, growthCard, mondayOf, programCard, recordCards, weekCard, workoutCard, workoutText, yearCard} from './share-data.js';
import {canvasPng, renderShare} from './share-render.js';

const FORMATS = [['story', 'История'], ['post', 'Пост'], ['sticker', 'Стикер'], ['text', 'Текст']];
const before = iso => new Date(Date.parse(iso + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);

async function photoPair(from, to) {
  try {
    const list = (await listPhotos()).filter(p => p.pose === 'front' && p.date >= from && p.date <= to);
    if (list.length < 2 || list[0].date === list.at(-1).date) return null;
    return await Promise.all([list[0], list.at(-1)].map(p => createImageBitmap(p.blob)));
  } catch { return null; }
}

// Повод: images(format, options) → [{kind, card, file}]; пустой список — повода в окне нет.
function occasionsFor(C, d) {
  const W = C.W();
  const one = (kind, card, file) => card ? [{kind, card, file: `STREBIVO ${file} ${card.date}`}] : [];
  const week = monday => ({id: 'week', label: 'Неделя', hint: 'итоги недели', images: (f, o) => one('week', weekCard(W, monday, C.today(), o), 'неделя')});
  if (d.sharing === 'workout') {
    const w = live(W).find(x => x.id === d.id);
    if (!w) return null;
    // тренировка по программе: отчёт тренеру идёт первым
    const coach = options => C.coach?.(w.id, options);
    return {title: 'Поделиться тренировкой', gym: !!w.gym, workout: w, coach: coach() ? coach : null, list: [
      ...(coach() ? [{id: 'coach', label: 'Тренеру', hint: 'отчёт тренеру', images: (f, o) => one('coach', coach(o), 'отчёт тренеру')}] : []),
      {id: 'workout', label: 'Тренировка', hint: 'итог тренировки', images: (f, o) => one(f === 'sticker' ? 'sticker' : 'workout', workoutCard(W, w, o), 'тренировка')},
      {id: 'record', label: 'Рекорд', hint: 'рекорд', images: (f, o) => {
        const cards = recordCards(W, w, o);
        if (f === 'post') return cards.length ? [{kind: 'records', card: cards.slice(0, 3), file: `STREBIVO рекорд ${w.date}`}] : [];
        return cards.map((card, i) => ({kind: 'record', card, file: `STREBIVO рекорд ${w.date}${i ? ` ${i + 1}` : ''}`}));
      }},
      week(before(mondayOf(C.today()))),
    ]};
  }
  if (d.sharing === 'week') return {title: 'Поделиться итогами недели', list: [week(d.week)]};
  if (d.sharing === 'program') {
    const data = C.program(d.id);
    return data && {title: 'Поделиться итогами программы', list: [{id: 'program', images: (f, o) => one('program', programCard(data.p, data.model, data.range, o), 'программа')}]};
  }
  if (d.sharing === 'growth') {
    const range = C.growthRange();
    return {title: 'Поделиться ростом', list: [{id: 'growth', images: (f, o) => one('growth', growthCard(W, d.ex, range, o), 'рост')}]};
  }
  if (d.sharing === 'year') return {title: 'Поделиться регулярностью', list: [{id: 'year', images: () => one('year', yearCard(W, C.today()), 'регулярность')}]};
  if (d.sharing === 'ba') {
    const strength = digest(W, C.B(), C.M(), C.MC(), d.from, d.to);
    let photos = null;
    return {title: 'Поделиться «До и после»', weight: false,
      ready: photoPair(d.from, d.to).then(x => { photos = x; }),
      list: [{id: 'ba', images: (f, o) => {
        const card = beforeAfterCard({measures: C.B(), from: d.from, to: d.to, strength: strength.avgPct, workouts: strength.workouts}, o);
        return one('ba', card && {...card, photos}, 'до и после');
      }}]};
  }
  return null;
}

export function initShare(C) {
  const sheet = document.createElement('dialog');
  sheet.id = 'shareSheet';
  sheet.className = 'ds';
  sheet.setAttribute('aria-labelledby', 'shareTitle');
  sheet.innerHTML = `<div class="share-content">
    <span class="share-grab" aria-hidden="true"></span>
    <div class="share-heading"><h2 id="shareTitle" tabindex="-1"></h2><button type="button" class="share-close ghost" aria-label="Закрыть">×</button></div>
    <div class="share-formats" role="group" aria-label="Формат" data-exclusive></div>
    <div class="share-preview">
      <div class="share-strip" tabindex="0" aria-label="Предпросмотр"></div>
      <pre class="share-text" hidden></pre>
      <div class="share-dots" aria-hidden="true"></div>
      <p class="share-hint note"></p>
    </div>
    <div class="share-options">
      <div class="share-reasons" role="group" aria-label="Повод" data-exclusive></div>
      <label class="share-switch" data-option="weight"><span>Показывать вес</span><input type="checkbox" role="switch"></label>
      <label class="share-switch" data-option="gym"><span>Показывать зал</span><input type="checkbox" role="switch"></label>
      <p class="share-empty note" role="status" hidden></p>
    </div>
    <div class="share-actions"><button type="button" class="primary" data-act="share">Поделиться</button><button type="button" class="ghost" data-act="save"></button></div>
  </div>`;
  document.body.append(sheet);
  const $ = s => sheet.querySelector(s);
  const strip = $('.share-strip'), dots = $('.share-dots'), text = $('.share-text');
  const weight = $('[data-option=weight] input'), gym = $('[data-option=gym] input');
  const phone = matchMedia('(max-width: 767px)');
  let ctx = null, format = 'story', slides = [], index = 0, run = 0, opener = null, picked = null;

  const clear = () => { for (const s of slides) if (s.url) URL.revokeObjectURL(s.url); slides = []; };
  function close() {
    if (!sheet.open) return;
    run++;
    sheet.close();
    clear();
    strip.replaceChildren();
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll: true});
  }
  const chip = (reason, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.reason = reason;
    b.textContent = label;
    return b;
  };
  function mark() {
    const current = slides[index] || {reason: picked};
    [...dots.children].forEach((dot, i) => dot.classList.toggle('on', i === index));
    for (const b of $('.share-reasons').children) b.setAttribute('aria-pressed', String(b.dataset.reason === current?.reason));
  }
  async function draw() {
    const token = ++run, options = {weight: weight.checked, gym: gym.checked};
    for (const b of $('.share-formats').children) b.setAttribute('aria-pressed', String(b.dataset.format === format));
    const isText = format === 'text';
    // один слайд (например, «Стикер») не меняет выбор повода
    const keep = (slides.length > 1 ? slides[index]?.reason : null) || picked;
    picked = keep;
    clear();
    strip.replaceChildren();
    text.hidden = !isText;
    strip.hidden = dots.hidden = isText;
    $('.share-reasons').hidden = isText && !ctx.coach;
    $('.share-hint').hidden = isText;
    $('[data-act=save]').textContent = isText ? 'Скачать файл' : phone.matches ? 'Сохранить в Фото' : 'Скачать PNG';
    if (isText) {
      const toCoach = ctx.coach && (picked || 'coach') === 'coach';
      picked = toCoach ? 'coach' : 'workout';
      text.textContent = toCoach ? coachText(ctx.coach(options)) : workoutText(C.W(), ctx.workout, options);
      $('.share-reasons').replaceChildren(...(ctx.coach ? [chip('coach', 'Тренеру'), chip('workout', 'Тренировка')] : []));
      mark();
      $('.share-empty').hidden = true;
      for (const b of $('.share-actions').children) b.disabled = false;
      return;
    }
    const list = ctx.list.filter(o => format !== 'sticker' || o.id === 'workout');
    const made = list.flatMap(o => o.images(format, options).map(x => ({...x, reason: o.id, label: o.label, hint: o.hint})));
    const empty = $('.share-empty');
    empty.hidden = !!made.length;
    empty.textContent = made.length ? '' : options.weight ? 'Для этой картинки пока не хватает записей.' : 'Без веса показать нечего — включи «Показывать вес».';
    for (const b of $('.share-actions').children) b.disabled = true;
    const reasons = [...new Map(made.map(x => [x.reason, x])).values()];
    $('.share-reasons').replaceChildren(...(reasons.length > 1 ? reasons.map(x => chip(x.reason, x.label)) : []));
    $('.share-hint').textContent = reasons.length > 1 ? `Листай: ${reasons.map(x => x.hint).join(' · ')}` : '';
    for (const item of made) {
      const canvas = await renderShare(item.kind, item.card, format);
      const blob = await canvasPng(canvas);
      if (token !== run) return;
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.src = url;
      img.alt = `${item.file.replace('STREBIVO ', '')}`;
      img.dataset.kind = item.kind;
      const slide = document.createElement('div');
      slide.className = 'share-slide';
      slide.append(img);
      strip.append(slide);
      slides.push({...item, url, blob});
    }
    if (token !== run) return;
    dots.replaceChildren(...(slides.length > 1 ? slides.map(() => document.createElement('i')) : []));
    index = Math.max(0, slides.findIndex(s => s.reason === keep));
    strip.scrollLeft = index * strip.clientWidth;
    for (const b of $('.share-actions').children) b.disabled = !slides.length;
    mark();
  }
  async function open(data, from) {
    const found = occasionsFor(C, data);
    if (!found) return;
    ctx = found;
    opener = from;
    format = 'story';
    index = 0;
    slides = [];
    picked = null;
    weight.checked = ctx.weight !== false;
    gym.checked = true;
    $('#shareTitle').textContent = ctx.title;
    $('[data-option=gym]').hidden = !ctx.gym;
    $('.share-formats').replaceChildren(...FORMATS.filter(([id]) => ctx.workout || id === 'story' || id === 'post').map(([id, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.format = id;
      b.textContent = label;
      return b;
    }));
    sheet.showModal();
    $('#shareTitle').focus({preventScroll: true});
    const token = ++run;
    await ctx.ready;
    if (token === run) await draw();
  }

  const fileNow = () => {
    if (format === 'text') return new File([text.textContent], `STREBIVO тренировка ${ctx.workout.date}.txt`, {type: 'text/plain'});
    const s = slides[index];
    return s && new File([s.blob], `${s.file}.png`, {type: 'image/png'});
  };
  const download = file => {
    const url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const aborted = e => e?.name === 'AbortError';
  async function send(save) {
    const file = fileNow();
    if (!file) return;
    const files = [file], canFiles = !!navigator.canShare?.({files});
    // Из браузера в «Фото» можно попасть только через системное меню телефона («Сохранить изображение»).
    if (save) {
      if (format !== 'text' && canFiles && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({files}); return; } catch (e) { if (aborted(e)) return; }
      }
      download(file);
      return;
    }
    const toCoach = picked === 'coach';
    const title = format === 'text' ? `${toCoach ? 'Отчёт тренеру' : 'Тренировка'} ${dLong(ctx.workout.date)}` : file.name.replace(/\.png$/, '');
    if (format === 'text') {
      if (navigator.share) {
        try { await navigator.share({title, text: text.textContent}); return; } catch (e) { if (aborted(e)) return; }
      }
      try { await navigator.clipboard.writeText(text.textContent); close(); C.flash(toCoach ? 'Отчёт тренеру скопирован — вставь его в сообщение' : 'Текст тренировки скопирован — вставь его в сообщение'); } catch { download(file); }
      return;
    }
    if (canFiles) {
      try { await navigator.share({files, title}); return; } catch (e) { if (aborted(e)) return; }
    }
    download(file);
  }

  sheet.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === sheet || b?.classList.contains('share-close')) return close();
    if (!b) return;
    if (b.dataset.format) { format = b.dataset.format; void draw(); }
    else if (b.dataset.reason) {
      picked = b.dataset.reason;
      if (format === 'text') return void draw();
      index = slides.findIndex(s => s.reason === b.dataset.reason);
      strip.scrollLeft = index * strip.clientWidth;
      mark();
    } else if (b.dataset.act) void send(b.dataset.act === 'save');
  });
  sheet.addEventListener('cancel', e => { e.preventDefault(); close(); });
  weight.addEventListener('change', () => void draw());
  gym.addEventListener('change', () => void draw());
  strip.addEventListener('scroll', () => {
    if (!strip.clientWidth) return;
    const next = Math.round(strip.scrollLeft / strip.clientWidth);
    if (next !== index && slides[next]) { index = next; picked = slides[next].reason; mark(); }
  }, {passive: true});
  addEventListener('hashchange', close);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-sharing]');
    if (!b) return;
    e.preventDefault();
    void open(b.dataset, b);
  });
  return {open: data => open(data, document.activeElement)};
}
