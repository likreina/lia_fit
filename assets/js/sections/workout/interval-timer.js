// Таймер интервалов HIIT: раунды «работа — отдых». Положение считается по часам, поэтому
// свёрнутое приложение и перезагрузка не сбивают отсчёт. Дневник не меняется до «Добавить».
import {mmss} from '../../session.js';
import {t,tr} from '../../i18n.js';

export const INTERVAL_DEFAULTS = {work: 30, rest: 30, n: 20};
const LIMITS = {work: [5, 3600], rest: [0, 3600], n: [1, 99]};
export const intervalValue = (key, raw, fallback = INTERVAL_DEFAULTS[key]) => {
  const v = Math.round(Number(raw));
  return raw !== '' && raw != null && Number.isFinite(v) && v >= LIMITS[key][0] && v <= LIMITS[key][1] ? v : fallback;
};

// Где мы на отсчёте: отдыха после последнего раунда нет.
export function intervalAt({work, rest, n}, seconds) {
  const step = work + rest, total = n * step - rest, at = Math.max(0, seconds);
  if (at >= total) return {phase: 'done', round: n, left: 0, span: 0, total};
  const round = Math.floor(at / step) + 1, inside = at - (round - 1) * step;
  return inside < work
    ? {phase: 'work', round, left: work - inside, span: work, total}
    : {phase: 'rest', round, left: step - inside, span: rest, total};
}
export const activeMs = (live, now) => Math.max(0, (live.iv.paused || now) - live.t0 - live.iv.off);
export const intervalPosition = (live, now) => activeMs(live, now) / 1000 + live.iv.skip;

export function bindIntervalTimer({query: $, load, store, openOv, closeOv, finish}) {
  const box = $('#ivt');
  let tick = null, mark = '', audio = null;
  const seconds = v => t('{0} с', v), clock = v => mmss(v).padStart(5, '0');
  for (const unit of box.querySelectorAll('[data-iv-sec]')) unit.textContent = seconds('').trim();
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      g.gain.value = .15; o.frequency.value = 880; o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + .15);
    } catch (e) { /* без звука */ }
    try { navigator.vibrate?.(150); } catch (e) { /* без вибрации */ }
  }
  function row(state, label, note, number) {
    const li = document.createElement('li'), dot = document.createElement('span'), text = document.createElement('span'), b = document.createElement('b'), small = document.createElement('small');
    li.dataset.state = state; dot.className = 'ivdot'; dot.setAttribute('aria-hidden', 'true'); dot.textContent = state === 'done' ? '✓' : String(number);
    b.textContent = label; small.textContent = note; text.append(b, small); li.append(dot, text);
    return li;
  }
  function rounds(cfg, at) {
    const plan = `${tr('работа')} ${seconds(cfg.work)} · ${tr('отдых')} ${seconds(cfg.rest)}`;
    const span = (from, to) => t('Раунд {0}', from === to ? from : from + '–' + to);
    const done = at.phase === 'done' ? cfg.n : at.round - 1, list = [];
    if (done) list.push(row('done', span(1, done), plan, 1));
    if (at.phase !== 'done') {
      list.push(row('now', span(at.round, at.round), `${tr(at.phase === 'work' ? 'работа' : 'отдых')} ${seconds(at.phase === 'work' ? cfg.work : cfg.rest)} — ${tr('идёт')}`, at.round));
      if (at.round < cfg.n) list.push(row('next', span(at.round + 1, cfg.n), plan, at.round + 1));
    }
    $('#iv_rounds').replaceChildren(...list);
    $('#iv_count').textContent = t('{0} из {1}', at.round, cfg.n);
  }
  function paint() {
    const live = load();
    if (!live?.iv || !box.classList.contains('on')) { clearInterval(tick); tick = null; return; }
    const cfg = live.iv, at = intervalAt(cfg, intervalPosition(live, Date.now())), left = Math.ceil(at.left);
    $('#iv_phase').textContent = at.phase === 'done' ? tr('Интервалы пройдены') :
      `${tr(at.phase === 'work' ? 'Работа' : 'Отдых')} · ${t('раунд {0} из {1}', at.round, cfg.n)}`;
    const passed = clock(activeMs(live, Date.now()) / 1000);
    $('#iv_total').textContent = `${tr('идёт')} ${passed}`;
    $('#iv_all').textContent = t('всего {0}', passed);
    $('#iv_left').textContent = clock(left);
    $('#iv_bar').style.width = at.span ? (100 * (1 - at.left / at.span)).toFixed(1) + '%' : '100%';
    $('#iv_next').textContent = at.phase === 'done' || (at.phase === 'work' && at.round === cfg.n) ? '' :
      t('Дальше: {0}', at.phase === 'work' && cfg.rest ? `${tr('отдых')} ${seconds(cfg.rest)}` : `${tr('работа')} ${seconds(cfg.work)}`);
    $('#iv_pause').textContent = tr(cfg.paused ? 'Продолжить' : 'Пауза');
    $('#iv_pause').disabled = $('#iv_skip').disabled = at.phase === 'done';
    const next = `${at.phase}:${at.round}:${cfg.work}:${cfg.rest}:${cfg.n}`;
    if (next !== mark) { mark = next; rounds(cfg, at); }
    // сигнал за 3 секунды до смены — по одному на каждую секунду
    const warn = !cfg.paused && at.phase !== 'done' && left <= 3 ? `${at.phase}:${at.round}:${left}` : '';
    if (warn && box.dataset.warn !== warn) beep();
    box.dataset.warn = warn;
  }
  function change(apply) {
    const live = load();
    if (!live?.iv) return;
    apply(live, Date.now()); store(live); mark = ''; paint();
  }
  $('#iv_pause').addEventListener('click', () => change((live, now) => {
    if (live.iv.paused) { live.iv.off += now - live.iv.paused; live.iv.paused = 0; } else live.iv.paused = now;
  }));
  $('#iv_skip').addEventListener('click', () => change((live, now) => {
    const at = intervalAt(live.iv, intervalPosition(live, now));
    live.iv.skip += at.left;
  }));
  $('#iv_add').addEventListener('click', () => change(live => {
    live.iv.n = intervalValue('n', live.iv.n + 1, live.iv.n); $('#iv_n').value = live.iv.n;
  }));
  for (const [id, key] of [['#iv_work', 'work'], ['#iv_rest', 'rest'], ['#iv_n', 'n']])
    $(id).addEventListener('change', e => change(live => {
      live.iv[key] = intervalValue(key, e.target.value, live.iv[key]); e.target.value = live.iv[key];
    }));
  $('#iv_end').addEventListener('click', () => {
    const live = load();
    if (!live?.iv) return;
    const at = intervalAt(live.iv, intervalPosition(live, Date.now()));
    const n = at.phase === 'done' || at.phase === 'rest' ? at.round : at.round - 1;
    closeOv(box);
    finish({n, work: live.iv.work, rest: live.iv.rest, sec: Math.max(1, Math.round(activeMs(live, Date.now()) / 1000))});
  });
  return function show() {
    const live = load();
    if (!live?.iv) return;
    for (const [id, key] of [['#iv_work', 'work'], ['#iv_rest', 'rest'], ['#iv_n', 'n']]) $(id).value = live.iv[key];
    mark = ''; openOv(box); paint();
    clearInterval(tick); tick = setInterval(paint, 250);
    $('#ivt_h').focus({preventScroll: true});
  };
}
