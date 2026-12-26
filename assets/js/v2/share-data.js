// Данные картинок «Поделиться»: всё берётся из записей теми же расчётами, что и на экранах.
// Заметки, здоровье и цикл сюда не попадают. Плитка без данных не создаётся.
import {E1_MAX, WTL, dLong, fmt, live, ndAmb, plural, prsOf, sr, tonOf, workSets, workoutFacts, workoutTon, wtOf} from '../core.js';
import {compKey} from '../exercises.js';
import {fmtTon} from '../muscles.js';

const DAY = 864e5;
const iso = t => new Date(t).toISOString().slice(0, 10);
const at = d => Date.parse(d + 'T00:00:00Z');
export const mondayOf = d => iso(at(d) - ((new Date(at(d)).getUTCDay() + 6) % 7) * DAY);
export const minutes = m => !m ? '' : m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}`;
export const pct = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(Math.round(v * 10) / 10))}%`;
const tile = (value, label, extra) => value ? {value: String(value), label, ...extra} : null;
const tiles = list => list.filter(Boolean);
const kg = (item, show) => show && item.w > 0 ? `${fmt(item.w)} кг${WTL[wtOf(item)] || ''}` : '';
const setLine = (w, r, show) => show && w > 0 ? `${fmt(w)} кг × ${r}` : `${r} повт.`;
const dm = d => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
const setsOf = i => sr(i).replace(/\s*×\s*/g, ' × ');

function records(W, w) {
  const seen = new Set();
  return prsOf(live(W), w).filter(p => !seen.has(p.ex) && seen.add(p.ex));
}

// Предыдущий лучший результат на том же числе повторов в том же варианте.
function previousBest(W, w, rec) {
  const key = compKey(rec, w.gym);
  let best = null;
  for (const other of live(W)) {
    if (other.id === w.id || other.date >= w.date) continue;
    for (const it of (other.items || []).flatMap(workoutFacts)) {
      if (it.wu || ndAmb(it) || it.r !== rec.r || compKey(it, other.gym) !== key || !(it.w > 0)) continue;
      if (!best || it.w > best.w) best = {w: it.w, r: it.r, date: other.date};
    }
  }
  return best;
}

export function workoutCard(W, w, {weight, gym}) {
  const recs = records(W, w);
  const best = new Set(recs.map(p => p.ex));
  const sets = (w.items || []).reduce((n, i) => n + workSets(i).length, 0);
  const ton = weight ? workoutTon(w) : 0;
  return {
    date: w.date,
    ton: ton ? fmtTon(ton) : '',
    title: 'Тренировка',
    time: minutes(w.dur),
    summary: [sets ? `${sets} ${plural(sets, 'подход', 'подхода', 'подходов')}` : '', recs.length ? `${recs.length} ${plural(recs.length, 'рекорд', 'рекорда', 'рекордов')}` : ''].filter(Boolean).join(' · '),
    moreWord: n => plural(n, 'упражнение', 'упражнения', 'упражнений'),
    tiles: tiles([
      tile(minutes(w.dur), 'время'),
      tile(sets, plural(sets, 'подход', 'подхода', 'подходов')),
      tile(recs.length, plural(recs.length, 'рекорд', 'рекорда', 'рекордов'), {accent: true}),
    ]),
    list: (w.items || []).map(i => ({name: i.ex, detail: [setsOf(i), kg(i, weight)].filter(Boolean).join(' · '), record: best.has(i.ex)})),
    records: recs.length,
    best: recs[0] ? `${recs[0].ex} ${setLine(recs[0].w, recs[0].r, weight)}` : '',
    dur: w.dur || 0,
    gym: gym && w.gym ? `Зал ${w.gym}` : '',
    gymName: gym ? w.gym || '' : '',
  };
}

export function recordCards(W, w, {weight, gym}) {
  const all = records(W, w);
  const badge = `${all.length} ${plural(all.length, 'рекорд', 'рекорда', 'рекордов')} за тренировку`;
  const foot = [dLong(w.date).replace(/\s*\d{4}(\s*г\.)?$/, ''), 'силовая', gym && w.gym ? `зал ${w.gym}` : ''].filter(Boolean).join(' · ');
  return all.map(rec => {
    const old = previousBest(W, w, rec);
    const delta = old && weight && rec.w > 0 ? (rec.w - old.w) / old.w * 100 : null;
    return {
      date: w.date, ex: rec.ex, weighted: weight && rec.w > 0, w: rec.w, r: rec.r,
      was: old ? `было ${setLine(old.w, old.r, weight)} · ${dm(old.date)}` : 'первый результат',
      delta: delta ? pct(delta) : '',
      reps: `${rec.r} ${plural(rec.r, 'повтор', 'повтора', 'повторов')}`,
      note: delta ? `${pct(delta)} к весу на ${rec.r} повт.` : old ? `было ${setLine(old.w, old.r, weight)} · ${dm(old.date)}` : 'первый результат',
      badge, foot,
    };
  });
}

export function weekCard(W, monday, today, {weight}) {
  const days = from => Array.from({length: 7}, (_, i) => {
    const date = iso(at(from) + i * DAY);
    const list = live(W).filter(w => w.date === date);
    return {date, list, ton: list.reduce((s, w) => s + workoutTon(w), 0)};
  });
  const week = days(monday), all = week.flatMap(d => d.list);
  if (!all.length) return null;
  const total = week.reduce((s, d) => s + d.ton, 0);
  const prev = days(iso(at(monday) - 7 * DAY)).reduce((s, d) => s + d.ton, 0);
  const full = iso(at(monday) + 6 * DAY) < today;
  const time = all.reduce((s, w) => s + (w.dur || 0), 0);
  const recs = all.reduce((n, w) => n + records(W, w).length, 0);
  const heavy = week.reduce((a, b) => (b.ton > a.ton ? b : a));
  const sunday = week[6].date;
  return {
    date: monday,
    range: monday.slice(5, 7) === sunday.slice(5, 7) ? `${+monday.slice(8)}–${dLong(sunday)}` : `${dLong(monday)} – ${dLong(sunday)}`,
    total: weight && total ? fmtTon(total) : '',
    delta: weight && full && prev ? pct((total - prev) / prev * 100) : '',
    postTiles: tiles([
      weight && total ? tile(all.length, plural(all.length, 'тренировка', 'тренировки', 'тренировок')) : null,
      tile(minutes(time), 'в зале'),
      tile(recs, plural(recs, 'рекорд', 'рекорда', 'рекордов')),
    ]),
    title: `${all.length} ${plural(all.length, 'тренировка', 'тренировки', 'тренировок')}`,
    bars: week.map((d, i) => ({day: ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'][i], value: d.ton && weight ? fmtTon(d.ton) : d.list.length ? String(d.list.length) : '—', size: weight ? d.ton : d.list.length, peak: d === heavy && d.ton > 0})),
    tiles: tiles([
      weight ? tile(total ? fmtTon(total) : '', 'тоннаж', {note: full && prev ? `${pct((total - prev) / prev * 100)} к прошлой неделе` : ''}) : null,
      tile(minutes(time), 'в зале'),
      tile(recs, plural(recs, 'рекорд', 'рекорда', 'рекордов')),
      weight && heavy.ton ? tile(fmtTon(heavy.ton), 'самая тяжёлая', {note: new Intl.DateTimeFormat('ru', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'}).format(at(heavy.date))}) : null,
    ]),
  };
}

// model — reportModel завершённой программы: те же плитки и тот же рост, что в отчёте.
export function programCard(p, model, range, {weight}) {
  const by = label => model.tiles.find(t => t[0] === label);
  const strength = by('Изменение силы');
  const growth = model.items.filter(i => i.pct > 0 && i.progress?.series?.[0]).sort((a, b) => b.pct - a.pct).slice(0, 3);
  return {
    date: range.to || p.start, name: p.name,
    short: [`${p.weeks} ${plural(p.weeks, 'неделя', 'недели', 'недель')}`, p.coach ? `тренер ${p.coach}` : ''].filter(Boolean).join(' · '),
    sub: [`${p.weeks} ${plural(p.weeks, 'неделя', 'недели', 'недель')}`, range.from ? `${dLong(range.from)} — ${dLong(range.to)}` : '', p.coach ? `тренер ${p.coach}` : ''].filter(Boolean).join(' · '),
    strength: strength && strength[1] !== '—' ? {value: strength[1], note: strength[2]} : null,
    tiles: tiles(['Тренировки', 'Рабочие подходы', 'Повторения'].map(label => {
      const t = by(label);
      return t && t[1] !== '—' ? tile(t[1], label.toLocaleLowerCase('ru')) : null;
    })),
    growth: growth.map(i => {
      const s = i.progress.series[0];
      return {name: i.name, pct: i.pctTxt, value: weight ? `${fmt(s.first)} → ${fmt(s.last)} кг · ${i.pctTxt}` : i.pctTxt};
    }),
  };
}

// Рост упражнения: вес на одинаковом числе повторов в одном варианте, только эти точки.
export function growthCard(W, ex, {from = '', to = '9999', label = 'за всё время', program = ''} = {}, {weight}) {
  const series = new Map();
  for (const w of live(W)) {
    if (w.date < from || w.date > to) continue;
    for (const it of (w.items || []).filter(i => i.ex === ex).flatMap(workoutFacts)) {
      if (it.wu || ndAmb(it) || !(it.w > 0) || !(it.r > 0)) continue;
      const key = compKey(it, w.gym) + '|' + it.r;
      if (!series.has(key)) series.set(key, {reps: it.r, days: new Map(), variant: it.v || ''});
      const days = series.get(key).days;
      days.set(w.date, Math.max(days.get(w.date) || 0, it.w));
    }
  }
  const usable = [...series.values()].filter(s => s.days.size > 1);
  if (!usable.length || !weight) return null;
  // Сначала ряд с наибольшим числом тренировок; при равенстве — с меньшим числом повторов в пределах оценки силы.
  const pick = usable.sort((a, b) => b.days.size - a.days.size || Math.abs(a.reps - E1_MAX) - Math.abs(b.reps - E1_MAX))[0];
  const points = [...pick.days].sort((a, b) => a[0].localeCompare(b[0])).map(([date, value]) => ({date, value}));
  const first = points[0].value, last = points.at(-1).value;
  if (!(last > first)) return null;
  return {
    date: points.at(-1).date, name: ex, program,
    sub: [pick.variant, `рабочий вес на ${pick.reps} ${plural(pick.reps, 'повтор', 'повтора', 'повторов')}`].filter(Boolean).join(' · '),
    kicker: `РОСТ ${label.toLocaleUpperCase('ru')}`,
    short: [pick.variant, `${pick.reps} ${plural(pick.reps, 'повтор', 'повтора', 'повторов')}`].filter(Boolean).join(' · '),
    gain: `${pct((last - first) / first * 100)} рабочего веса`,
    lastValue: fmt(last),
    first: fmt(first), last: `${fmt(last)} кг`, delta: `${pct((last - first) / first * 100)} ${label}`,
    points: points.length > 6 ? [points[0], ...points.slice(-5)] : points,
  };
}

export function yearCard(W, today) {
  const year = today.slice(0, 4);
  const list = live(W).filter(w => w.date.slice(0, 4) === year && w.date <= today);
  if (!list.length) return null;
  const weeks = new Map();
  for (const w of list) weeks.set(mondayOf(w.date), (weeks.get(mondayOf(w.date)) || 0) + 1);
  const passed = (at(mondayOf(today)) - at(mondayOf(list.map(w => w.date).sort()[0]))) / (7 * DAY) + 1;
  return {
    date: today, year, count: list.length, unit: plural(list.length, 'тренировка', 'тренировки', 'тренировок'),
    days: new Set(list.map(w => w.date)),
    tiles: tiles([tile(fmt(Math.round(list.length / passed * 10) / 10), 'в среднем в неделю'), tile(Math.max(...weeks.values()), 'лучшая неделя')]),
  };
}

export function beforeAfterCard({measures, from, to, strength, workouts}, {weight}) {
  const list = measures.filter(m => m.date >= from && m.date <= to).sort((a, b) => a.date.localeCompare(b.date));
  const change = (key, label, unit) => {
    const own = list.filter(m => m[key] != null);
    if (own.length < 2 || own[0].date === own.at(-1).date) return null;
    const v = Math.round((own.at(-1)[key] - own[0][key]) * 10) / 10;
    return {value: `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v))} ${unit}`, label, from: own[0].date, to: own.at(-1).date};
  };
  const rows = tiles([weight ? change('w', 'вес', 'кг') : null, change('waist', 'талия', 'см'), change('hips', 'бёдра', 'см')]);
  if (strength != null) rows.push({value: pct(strength), label: 'сила', good: strength > 0});
  if (!rows.length) return null;
  const dated = rows.filter(r => r.from);
  const first = dated.map(r => r.from).sort()[0] || from, last = dated.map(r => r.to).sort().at(-1) || to;
  const done = workouts ? `${workouts} ${plural(workouts, 'тренировка', 'тренировки', 'тренировок')}` : '';
  return {date: last, from: first, to: last, range: `${dm(first)} → ${dm(last)}`, tiles: rows.slice(0, 3),
    short: done ? `${done} за это время` : '',
    footer: [done, weight ? '' : 'вес не показан — его можно включить перед отправкой'].filter(Boolean).join(' · ')};
}

export function workoutText(W, w, {weight, gym}) {
  const card = workoutCard(W, w, {weight, gym});
  const recs = records(W, w), best = new Set(recs.map(p => p.ex));
  const sets = (w.items || []).reduce((n, i) => n + workSets(i).length, 0);
  return [
    `STREBIVO · Тренировка ${dLong(w.date)}`,
    ['Силовая', gym && w.gym ? `зал ${w.gym}` : '', minutes(w.dur)].filter(Boolean).join(' · '),
    [card.ton ? `Тоннаж ${card.ton}` : '', sets ? `${sets} ${plural(sets, 'подход', 'подхода', 'подходов')}` : '', recs.length ? `${recs.length} ${plural(recs.length, 'рекорд', 'рекорда', 'рекордов')}` : ''].filter(Boolean).join(' · '),
    '',
    ...(w.items || []).map((i, n) => `${n + 1}. ${i.ex} — ${[setsOf(i), kg(i, weight)].filter(Boolean).join(' · ')}${best.has(i.ex) ? ' 🏆' : ''}`),
    ...(recs.length ? ['', `🏆 Рекорды: ${recs.map(p => `${p.ex.toLocaleLowerCase('ru')} ${setLine(p.w, p.r, weight)}`).join(', ')}`] : []),
  ].join('\n');
}

// Отчёт тренеру текстом — для мессенджера
export function coachText(c) {
  return [
    'STREBIVO · Отчёт тренеру',
    `${dLong(c.date)} · ${c.day}`,
    `Программа: ${c.program}`,
    c.summary,
    '',
    ...c.rows.map(r => `${r.mark} ${r.name}${r.note ? ` (${r.note})` : ''} — план ${r.plan} · ${r.done ? `факт ${r.fact}` : r.fact}`),
    ...(c.extra.length ? ['', `Сверх плана: ${c.extra.join(', ')}`] : []),
  ].join('\n');
}

export const hasTonnage = w => (w.items || []).some(i => tonOf(i) > 0);
