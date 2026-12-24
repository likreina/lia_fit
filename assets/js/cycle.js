// Трекер цикла — по желанию и только на этом устройстве (localStorage, не уходит в data.json).
// Прогноз — приблизительная модель по средней длине цикла; ориентир, а не медицинский прогноз
// и не способ контрацепции.
import {tonOf, e1Rec} from './core.js';
const DAY = 864e5;
const addD = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export const FLOW = [['0', 'нет'], ['1', 'мажущие'], ['2', 'умеренные'], ['3', 'обильные']];
export const SYMPTOMS = [['cramps', 'боль внизу живота'], ['head', 'головная боль'], ['bloat', 'вздутие'], ['breast', 'чувствительность груди'],
  ['acne', 'высыпания'], ['tired', 'усталость'], ['sweet', 'тяга к сладкому'], ['sleep', 'плохой сон'], ['mood', 'раздражительность'], ['back', 'боль в пояснице']];
export const MOODS = [['4', '😀', 'отлично'], ['3', '🙂', 'хорошо'], ['2', '😐', 'так себе'], ['1', '🙁', 'плохо']];

export function phaseOf(start, len, today) {
  if (!start || !(len >= 21 && len <= 40)) return null;
  const d = Math.floor((Date.parse(today) - Date.parse(start)) / DAY);
  if (d < 0) return null;
  const day = d % len + 1, ov = len - 14;
  const phase = day <= 5 ? 'menses' : day < ov - 1 ? 'follicular' : day <= ov + 1 ? 'ovulation' : 'luteal';
  const names = {menses: 'менструация', follicular: 'фолликулярная фаза', ovulation: 'около овуляции', luteal: 'лютеиновая фаза'};
  const notes = {
    menses: 'Ориентируйся на самочувствие: можно снизить объём, если есть дискомфорт.',
    follicular: 'Многим в эти дни легче даются тяжёлые подходы — подходящее время для рекордов.',
    ovulation: 'Самочувствие обычно хорошее; следи за техникой в тяжёлых подходах.',
    luteal: 'Аппетит и вес на весах могут расти из-за воды — это нормально, смотри тренд за месяц.',
  };
  return {day, len, phase, name: names[phase], note: notes[phase], train: trainTips(day, len)};
}

// Тренировки по дням цикла: начало месячных и неделя до них — лёгкий режим без рекордов,
// фолликулярная фаза — время прогрессии. Ориентир: решает самочувствие.
export function trainTips(day, len) {
  const ov = len - 14, pms = day > len - 7;
  if (day <= 3) return {lvl: 'easy', title: 'Лёгкий режим: начало месячных',
    tips: ['Не поднимай максимальные веса: снизь рабочие на 10–20 %, без подходов до отказа и рекордов.',
      'Меньше упражнений с натуживанием и осевой нагрузкой — тяжёлый присед, становая, жим ногами с большим весом.',
      'Подойдут лёгкие тренировки, ходьба, растяжка. При сильной боли — отдых.']};
  if (day <= 5) return {lvl: 'normal', title: 'Возвращение к обычным весам',
    tips: ['Можно вернуться к рабочим весам, если самочувствие позволяет.', 'Начни с разминочных подходов и прибавляй постепенно.']};
  if (day < ov - 1) return {lvl: 'push', title: 'Время прогрессии',
    tips: ['Силы и восстановление на подъёме — хорошее время прибавлять вес и ставить рекорды.', 'Можно добавить подход или увеличить объём.']};
  if (day <= ov + 1) return {lvl: 'push', title: 'Пик силы — но береги суставы',
    tips: ['Сила обычно на пике, рекорды возможны.', 'Связки в эти дни эластичнее: хорошо разминайся, аккуратно с прыжками, рывками и глубокими приседами с большим весом.']};
  if (pms) return {lvl: 'easy', title: 'Неделя до месячных: без рекордов',
    tips: ['Не поднимай большие веса: держи привычные или снизь на 10 %, рекорды отложи.', 'Отдыхай между подходами дольше, следи за сном.',
      'Вес на весах может вырасти из-за воды — это нормально.']};
  return {lvl: 'normal', title: 'Обычные тренировки',
    tips: ['Тренируйся в привычном режиме.', 'Температура тела выше — пей больше воды, выносливость может быть ниже обычного.']};
}

// Старый формат {on, start, len} → новый со списком месячных
export function normCycle(c) {
  const x = {on: false, len: 28, plen: 5, periods: [], days: {}, ...(c || {})};
  if (!Array.isArray(x.periods)) x.periods = [];
  if (x.start && !x.periods.some(p => p.start === x.start)) x.periods.push({start: x.start});
  delete x.start;
  x.periods = x.periods.filter(p => p && /^\d{4}-\d{2}-\d{2}$/.test(p.start)).sort((a, b) => (a.start < b.start ? -1 : 1));
  if (!x.days || typeof x.days !== 'object') x.days = {};
  return x;
}

// Средняя длина цикла и месячных по истории (последние 6 циклов, без явных пропусков записи)
export function cycleStats(c) {
  const P = c.periods, lens = [];
  for (let i = 1; i < P.length; i++) { const l = diff(P[i - 1].start, P[i].start); if (l >= 18 && l <= 60) lens.push(l); }
  const pl = P.filter(p => p.end).map(p => diff(p.start, p.end) + 1).filter(l => l >= 1 && l <= 12);
  const last = lens.slice(-6), avg = last.length >= 1 ? Math.round(last.reduce((a, b) => a + b, 0) / last.length) : null;
  return {lens, avgLen: avg && last.length >= 2 ? avg : (+c.len || 28), fromHistory: last.length >= 2,
    avgPlen: pl.length ? Math.round(pl.slice(-6).reduce((a, b) => a + b, 0) / Math.min(6, pl.length)) : (+c.plen || 5),
    min: lens.length ? Math.min(...lens) : null, max: lens.length ? Math.max(...lens) : null};
}

// Прогноз на сегодня: день цикла, следующие месячные, овуляция и фертильное окно
export function predict(c, today) {
  const P = c.periods;
  if (!P.length) return null;
  const st = cycleStats(c), len = Math.min(40, Math.max(21, st.avgLen)), last = P[P.length - 1];
  const day = diff(last.start, today) + 1;
  if (day < 1) return null;
  let next = addD(last.start, len), late = 0;
  if (today > next) {
    const over = diff(next, today);
    // до 10 дней — задержка; больше — скорее всего, месячные просто не отметили: считаем дальше
    if (over <= 10) late = over; else while (next < today) next = addD(next, len);
  }
  const ovul = addD(next, -14), cur = late ? null : phaseOf(last.start, len, today);
  const inPeriod = last.end ? today <= last.end : day <= st.avgPlen;
  return {day, len, plen: st.avgPlen, last: last.start, next, inDays: diff(today, next), late, ovul, fertile: [addD(ovul, -5), addD(ovul, 1)],
    phase: inPeriod ? {...(cur || {}), phase: 'menses', name: 'менструация', note: phaseOf(last.start, len, last.start).note} : cur, fromHistory: st.fromHistory, irregular: st.max != null && st.max - st.min > 9};
}

// Отметка дня в календаре
export function dayKind(c, iso, today) {
  for (const p of c.periods) {
    const end = p.end || addD(p.start, (+c.plen || 5) - 1);
    if (iso >= p.start && iso <= end && (p.end || iso <= today || p === c.periods[c.periods.length - 1])) return 'period';
  }
  const pr = predict(c, today);
  // прошедшие дни размечаются только внутри текущего цикла; при задержке окно не показывается
  if (!pr || (iso < today && (pr.late || iso < c.periods[c.periods.length - 1].start))) return null;
  // будущие циклы: повторяем прогноз на 3 цикла вперёд
  for (let k = 0; k < 3; k++) {
    const ns = addD(pr.next, k * pr.len), ne = addD(ns, pr.plen - 1), ov = addD(ns, -14);
    if (iso >= ns && iso <= ne) return 'pred';
    if (iso === ov) return 'ovul';
    if (iso >= addD(ov, -5) && iso <= addD(ov, 1)) return 'fertile';
  }
  return null;
}

export function startPeriod(c, date) {
  const x = normCycle(c);
  const open = x.periods.find(p => !p.end && diff(p.start, date) >= 0 && diff(p.start, date) < 12);
  if (open && open.start === date) return x;
  if (open && diff(open.start, date) < 12 && diff(open.start, date) > 0) { /* уже идут — не дублируем */ return x; }
  x.periods.push({start: date});
  x.periods.sort((a, b) => (a.start < b.start ? -1 : 1));
  return x;
}
export function endPeriod(c, date) {
  const x = normCycle(c), p = [...x.periods].reverse().find(q => q.start <= date);
  if (p) p.end = date;
  return x;
}
export {addD as addDays, diff as daysBetween};

// Фаза цикла на любую прошедшую дату — по отмеченным месячным (длина цикла — до следующих месячных)
export function phaseAt(c, iso) {
  const P = c.periods;
  let k = -1;
  for (let i = 0; i < P.length; i++) if (P[i].start <= iso) k = i;
  if (k < 0) return null;
  const next = P[k + 1], len = next ? diff(P[k].start, next.start) : cycleStats(c).avgLen;
  if (!(len >= 18 && len <= 60) || diff(P[k].start, iso) >= len) return null;
  const ph = phaseOf(P[k].start, Math.min(40, Math.max(21, len)), iso);
  if (!ph) return null;
  const pl = P[k].end ? diff(P[k].start, P[k].end) + 1 : (+c.plen || 5);
  return ph.day <= pl ? 'menses' : ph.phase === 'menses' ? 'follicular' : ph.phase;
}

// Тренировки по фазам цикла и по самочувствию: сколько тренировок, средний объём (кг за тренировку)
// и сила — расчётный максимум в процентах от лучшего результата в этом упражнении.
// Только тренировки, на дату которых известна фаза (или отмечено самочувствие).
export const PHASES = [['menses', 'месячные'], ['follicular', 'фолликулярная'], ['ovulation', 'овуляция'], ['luteal', 'лютеиновая']];
export function cycleLoad(c, W, well = null) {
  const best = new Map();
  for (const w of W) for (const i of w.items || []) { const v = e1Rec(i); if (v > (best.get(i.ex) || 0)) best.set(i.ex, v); }
  const acc = () => ({n: 0, ton: 0, str: 0, sn: 0});
  const byP = Object.fromEntries(PHASES.map(([k]) => [k, acc()])), byM = Object.fromEntries(MOODS.map(([k]) => [k, acc()]));
  for (const w of W) {
    const ph = c.on ? phaseAt(c, w.date) : null, md = (well || c).days?.[w.date]?.mood;
    if (!ph && !md) continue;
    let ton = 0, s = 0, sn = 0;
    for (const i of w.items || []) {
      ton += tonOf(i);
      const v = e1Rec(i), b = best.get(i.ex);
      if (v && b) { s += v / b; sn++; }
    }
    for (const g of [ph && byP[ph], md && byM[md]].filter(Boolean)) { g.n++; g.ton += ton; if (sn) { g.str += s / sn; g.sn++; } }
  }
  const fin = g => ({n: g.n, ton: g.n ? Math.round(g.ton / g.n) : null, str: g.sn ? g.str / g.sn : null});
  return {phases: PHASES.map(([k, n]) => ({k, n: fin(byP[k]).n, name: n, ...fin(byP[k])})), moods: MOODS.map(([k, , n]) => ({k, name: n, ...fin(byM[k])}))};
}

// Самочувствие за период (для итогов недели): {k: число дней}
export function moodCount(c, from, to) {
  const out = {};
  for (const [iso, d] of Object.entries(c.days || {})) if (iso >= from && iso <= to && d.mood) out[d.mood] = (out[d.mood] || 0) + 1;
  return out;
}
