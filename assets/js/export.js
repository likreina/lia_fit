import {condText} from './exercises.js';
// Выгрузка дневника в Excel (.xlsx) с оформлением: листы журнала, тренировок, недель, упражнений,
// мышц, тела и питания. Файл открывается в Excel, Numbers и Google Таблицах (Файл → Импорт).
// ExcelJS передаётся снаружи: в браузере — из assets/vendor (загружается по требованию), в тестах — из node_modules.
import {tonOf, workoutTon, groups, exportedWeightLabel, externalWeight, strengthWeightType, e1Rec, e1s, repProgress, prsOf, MEAS_EXTRA, live, workoutFacts, workSets, fmt, isHold, secT} from './core.js';
import {MUSCLES, profileOf, muscleTonnage, muscleSets, bodyWeightAt, weekStart} from './muscles.js';
import {dayTotals, waterNorm} from './nutrition.js';
import {programResults, planFact, reportModel} from './program.js';
import {tr} from './i18n.js';
import {localProgramReport, reportMetricText} from './program-report-copy.js';

// ≈1ПМ записи — по лучшему рабочему подходу: пирамида в sets[] не сводится к весу записи (A1-D02)
// рабочие подходы записи: разминка (wu, k:'w') не считается (A1-D04)
const bestE1 = it => { const v = workoutFacts(it).filter(f => !f.wu).map(e1Rec).filter(x => x != null); return v.length ? Math.max(...v) : null; };
// Подходы тренировки текстом: одинаковые — «3×10 · 50 кг», пирамида — «60×8, 70×6, 80×4 кг», гравитрон — «помощь 25 кг»
const setsText = (F, ex) => {
  F = F.flatMap(f => Array(Math.max(1, Math.floor(+f.s) || 1)).fill(f));   // запись «3×10» без sets[] — три подхода
  const rep = r => (isHold(ex) ? secT(r) : r), asW = F.some(f => f.asW), w = f => (asW ? f.aw : f.w);
  const kg = F.some(f => w(f) > 0) ? (asW ? ' · помощь ' : ' · ') : '';
  if (F.every(f => w(f) === w(F[0]) && f.r === F[0].r)) return `${F.length}×${rep(F[0].r)}${kg && w(F[0]) > 0 ? kg + fmt(w(F[0])) + ' кг' : ''}`;
  return (asW ? 'помощь ' : '') + F.map(f => (w(f) > 0 ? `${fmt(w(f))}×` : '') + rep(f.r)).join(', ') + (kg ? ' кг' : '');
};
const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const C = {head: 'FF0E100E', headText: 'FFF1F4EE', acc: 'FFC6FF3D', band: 'FFF4F7EF', rec: 'FFE9FBC8', line: 'FFE2E6DD', mute: 'FF5B6357'};
const D = iso => new Date(iso + 'T00:00:00Z');
const r1 = v => v == null ? null : Math.round(v * 10) / 10;

function sheet(wb, name, cols, opts = {}) {
  const ws = wb.addWorksheet(name, {views: [{state: 'frozen', ySplit: 1}], properties: {defaultRowHeight: 20}});
  ws.columns = cols.map(([header, key, width, numFmt]) => ({header, key, width, style: numFmt ? {numFmt} : {}}));
  const h = ws.getRow(1);
  h.height = 28;
  h.eachCell(c => {
    c.font = {bold: true, color: {argb: C.headText}, name: 'Calibri', size: 11};
    c.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: C.head}};
    c.alignment = {vertical: 'middle', horizontal: 'left', wrapText: true};
    c.border = {bottom: {style: 'medium', color: {argb: C.acc}}};
  });
  if (opts.filter !== false) ws.autoFilter = {from: {row: 1, column: 1}, to: {row: 1, column: cols.length}};
  return ws;
}
function finish(ws, numericKeys = []) {
  ws.eachRow((row, n) => {
    if (n === 1) return;
    row.eachCell(c => {
      c.alignment = {vertical: 'middle', ...(c.alignment || {})};
      c.border = {bottom: {style: 'thin', color: {argb: C.line}}};
    });
  });
  for (const k of numericKeys) ws.getColumn(k).alignment = {horizontal: 'right', vertical: 'middle'};
}

// data: {W, B, FD, WA, M, MC, PR, today}
export function buildWorkbook(ExcelJS, data) {
  const {W, B = [], FD = [], WA = {}, M = {}, MC = [], PR = {}, today} = data;
  const MM = Object.fromEntries(MC.map(m => [m.id, m]));
  const MN = Object.fromEntries(MUSCLES.map(([k, n, g]) => [k, {n, g}]));
  const wb = new ExcelJS.Workbook();
  wb.creator = 'STREBIVO';
  wb.created = new Date();
  const sorted = [...W].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // рекорды каждой тренировки считаются один раз на книгу: журнал, «Тренировки» и «Недели» берут их отсюда (A1-P2)
  const prsBy = new Map(sorted.map(w => [w, prsOf(W, w)])), prSet = new Set();
  for (const w of sorted) for (const p of prsBy.get(w)) prSet.add(w.id + '|' + p.ex);

  // 1. Журнал — строка на каждое упражнение
  const j = sheet(wb, 'Журнал', [['Дата', 'date', 12, 'dd.mm.yyyy'], ['День', 'dow', 6], ['Зал', 'gym', 10], ['Упражнение', 'ex', 38],
    ['Подходы', 's', 9], ['Повторы', 'r', 9], ['Вес, кг', 'w', 9, '0.##'], ['Вес считается', 'wt', 13], ['Тоннаж, кг', 't', 11, '#,##0'],
    ['≈1ПМ, кг', 'e', 10, '0.0'], ['Рекорд', 'pr', 8], ['Главная мышца', 'mus', 20], ['Заметка', 'n', 30], ['Тренировка', 'wk', 11], ['Тип подхода', 'kind', 12]]);
  // номер тренировки за день: по нему загрузка файла не склеивает две тренировки одного дня и зала
  const nth = new Map(), perDay = new Map();
  for (const w of sorted) { const n = (perDay.get(w.date) || 0) + 1; perDay.set(w.date, n); nth.set(w, n); }
  let band = false, prev = null;
  for (const w of [...sorted].reverse()) {
    if (w.date !== prev) { band = !band; prev = w.date; }
    for (const it of w.items || []) {
      const p = profileOf(it.ex, M), top = p ? Object.entries(p.m).sort((a, b) => b[1] - a[1])[0] : null;
      const isPr = !it.wu && prSet.has(w.id + '|' + it.ex);   // разминка рекордом не бывает (A1-D07)
      // Реестр A20: запись с отдельными подходами (sets) выгружается строкой на подход, у каждой строки — тип подхода,
      // чтобы разминка и дроп-сет после повторной загрузки остались собой, а подходы не пропали.
      const rows = Array.isArray(it.sets) && it.sets.length ? workoutFacts(it).map(f => ({...f, dr: !!(it.dr || f.k === 'd')})) : [it];
      let marked = false;
      for (const x of rows) {
        const pr = isPr && !x.wu && !marked;
        if (pr) marked = true;
        const row = j.addRow({date: D(w.date), dow: DOW[D(w.date).getUTCDay()], gym: w.gym || '', wk: nth.get(w), ex: it.ex, s: x.s, r: x.r, w: x.w ?? null,
          wt: exportedWeightLabel(it), t: Math.round(tonOf(x)) || null, e: r1(bestE1(x)), kind: x.wu ? 'Разминка' : x.dr ? 'Дроп-сет' : 'Рабочий',
          pr: pr ? '🏆' : '', mus: top ? `${MN[top[0]].n} ${top[1]}%` : '', n: [it.v, it.l, it.n].filter(Boolean).join(' · ')});
        if (band) row.eachCell({includeEmpty: true}, c => { c.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: C.band}}; });
        if (pr) row.getCell('pr').fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: C.rec}};
      }
    }
  }
  finish(j, ['s', 'r', 'w', 't', 'e']);

  // 2. Тренировки — строка на тренировку
  const tw = sheet(wb, 'Тренировки', [['Дата', 'date', 12, 'dd.mm.yyyy'], ['День', 'dow', 6], ['Зал', 'gym', 10], ['Упражнений', 'n', 12],
    ['Подходов', 's', 10], ['Тоннаж, кг', 't', 12, '#,##0'], ['Рекордов', 'pr', 10], ['Упражнения', 'list', 70]]);
  for (const w of [...sorted].reverse()) {
    const t = workoutTon(w);
    tw.addRow({date: D(w.date), dow: DOW[D(w.date).getUTCDay()], gym: w.gym || '', n: (w.items || []).length,
      s: (w.items || []).reduce((s, i) => s + workSets(i).length, 0), t: Math.round(t) || null, pr: prsBy.get(w).length,
      list: (w.items || []).map(i => i.ex).join(', ')});
  }
  finish(tw, ['n', 's', 't', 'pr']);

  // 3. Недели — с полосками тоннажа
  const wk = sheet(wb, 'Недели', [['Неделя с', 'wk', 12, 'dd.mm.yyyy'], ['Тренировок', 'n', 12], ['Тоннаж, кг', 't', 13, '#,##0'],
    ['К прошлой неделе', 'd', 16, '+0%;-0%;0%'], ['Рекордов', 'pr', 10], ['Залы', 'gyms', 20]]);
  const weeks = {};
  for (const w of live(sorted)) { const k = weekStart(w.date); (weeks[k] ||= []).push(w); }   // архив не входит в статистику (A1-D05)
  const keys = Object.keys(weeks).sort();
  let prevT = null;
  const wRows = keys.map(k => {
    const L = weeks[k], t = Math.round(L.reduce((a, w) => a + workoutTon(w), 0)) || null;
    const r = {wk: D(k), n: L.length, t, d: prevT && t ? t / prevT - 1 : null, pr: L.reduce((s, w) => s + prsBy.get(w).length, 0), gyms: [...new Set(L.map(w => w.gym))].join(', ')};
    prevT = t;
    return r;
  });
  for (const r of wRows.reverse()) wk.addRow(r);
  if (wRows.length) wk.addConditionalFormatting({ref: `C2:C${wRows.length + 1}`, rules: [{type: 'dataBar', cfvo: [{type: 'min'}, {type: 'max'}], color: {argb: 'FF8CC63F'}}]});
  wk.getColumn('d').eachCell((c, n) => { if (n > 1 && typeof c.value === 'number') c.font = {color: {argb: c.value >= 0 ? 'FF166534' : 'FFB42318'}, bold: true}; });
  finish(wk, ['n', 't', 'd', 'pr']);

  // 4. Упражнения — прогресс
  const ex = sheet(wb, 'Упражнения', [['Упражнение', 'ex', 38], ['Тренировок', 'n', 11], ['Первая', 'a', 12, 'dd.mm.yyyy'], ['Последняя', 'b', 12, 'dd.mm.yyyy'],
    ['Лучший внешний вес, кг', 'bw', 20, '0.##'], ['Лучшая сила ≈1ПМ', 'be', 16, '0.0'], ['Рост силы', 'chg', 11, '+0%;-0%;0%'], ['Последний раз', 'last', 26], ['Залы', 'gyms', 16], ['Лучший вес на сторону, кг', 'bs', 23, '0.##']]);
  // A1-D10: «Тренировок» — число разных тренировок (пирамида записями не умножает счёт); вес — внешний (2 гантели × вес);
  // A1-D05: архивные тренировки в эту статистику не входят.
  // A1-D09 (решение владелицы 17.12.2026): разные вариации (штанга и гантели, тренажёр в другом зале, гравитрон и резинка)
  // — отдельные строки; все колонки строки из одного ряда сопоставимости (core.js: groups().series).
  // A1-D11: «Последний раз» — все рабочие подходы последней тренировки ряда, без разминки.
  for (const g of groups(W)) {
    const rows = g.rows.filter(r => !r.arch);
    if (!rows.length) continue;
    const amb = new Map();
    for (const r of rows) if (r.amb) (amb.get(r.ck) || amb.set(r.ck, []).get(r.ck)).push(r);
    const parts = [...g.series.map(x => ({facts: x.rows})), ...[...amb.values()].map(L => ({facts: L.flatMap(workoutFacts).filter(f => !f.wu), amb: true}))]
      .filter(x => x.facts.length).sort((a, b) => (a.facts.at(-1).date < b.facts.at(-1).date ? 1 : -1));
    for (const x of parts) {
      const F = x.facts, lf = F[F.length - 1], lastSets = F.filter(f => f.wid === lf.wid);
      const wr = x.amb ? [] : F.filter(f => f.w > 0 && !f.asW), e = x.amb ? [] : wr.map(f => e1s(f.w, f.r)).filter(v => v != null);
      const rp = x.amb || (F.some(f => f.asW) && new Set(F.map(f => f.aw)).size > 1) ? null : repProgress(F);
      const nm = t => String(t || '').toLowerCase().replace(/ё/g, 'е'), ct = condText(lf);
      const label = parts.length > 1 ? [ct && !nm(g.ex).includes(nm(ct)) ? ct : !ct && lf.ex !== g.ex ? lf.ex : '', lf.ck.includes('|g:') ? lf.gym : '', x.amb ? 'число гантелей не указано' : ''].filter(Boolean).join(', ') : '';
      const perSide=wr.filter(f=>strengthWeightType(f)!=='total').map(f=>f.w);
      const row = ex.addRow({ex: label ? `${g.ex} · ${label}` : g.ex, n: new Set(F.map(f => f.wid)).size, a: D(F[0].date), b: D(lf.date),
        bw: wr.length ? Math.max(...wr.map(f => externalWeight({...f,w:f.w1??f.w})||0)) : null, bs:perSide.length?Math.max(...perSide):null, be: e.length ? r1(Math.max(...e)) : null, chg: rp ? rp.pct : null,
        last: setsText(lastSets, lf.ex) + (x.amb ? ' — уточнить число гантелей' : ''), gyms: [...new Set(F.map(f => f.gym).filter(Boolean))].join(', ')});
      if (rp) row.getCell('chg').font = {color: {argb: rp.pct >= 0 ? 'FF166534' : 'FFB42318'}, bold: true};
    }
  }
  finish(ex, ['n', 'bw', 'bs', 'be', 'chg']);

  // 5. Мышцы
  const from28 = (() => { const d = D(today); d.setUTCDate(d.getUTCDate() - 27); return d.toISOString().slice(0, 10); })();
  const m28 = muscleTonnage(live(W), B, M, from28, today, MM), mAll = muscleTonnage(live(W), B, M, '', '', MM);
  // A1-D06: основная мера — рабочие подходы на мышцу (основной 1, вспомогательной 0,5); килограммы — вторая цифра
  const s28 = muscleSets(live(W), M, from28, today), sAll = muscleSets(live(W), M);
  const mu = sheet(wb, 'Мышцы', [['Мышца', 'm', 24], ['Группа', 'g', 12], ['Подходов за 4 недели', 's28', 18, '0.0'], ['Подходов за всё время', 'sall', 19, '0.0'],
    ['Тоннаж за 4 недели, кг', 't28', 20, '#,##0'], ['Доля', 'p28', 9, '0%'],
    ['Тоннаж за всё время, кг', 'tall', 22, '#,##0'], ['Доля за всё время', 'pall', 17, '0%']]);
  for (const [k, n, g] of [...MUSCLES].sort((a, b) => (sAll.per[b[0]] || 0) - (sAll.per[a[0]] || 0) || (mAll.per[b[0]] || 0) - (mAll.per[a[0]] || 0)))
    mu.addRow({m: n, g, s28: r1(s28.per[k] || 0), sall: r1(sAll.per[k] || 0), t28: Math.round(m28.per[k] || 0), p28: m28.total ? (m28.per[k] || 0) / m28.total : 0, tall: Math.round(mAll.per[k] || 0), pall: mAll.total ? (mAll.per[k] || 0) / mAll.total : 0});
  // Без разметки мышцы не назначаются, подходы и тоннаж показываются отдельно; «Итого»: рабочих подходов и тоннаж журнала
  // за тот же период (подходы по мышцам в сумме больше: один подход засчитывается нескольким мышцам)
  mu.addRow({m: 'Без разметки мышц', g: '—', s28: s28.unalloc, sall: sAll.unalloc, t28: Math.round(m28.unalloc), p28: null, tall: Math.round(mAll.unalloc), pall: null});
  mu.addRow({m: 'Итого по журналу', g: '', s28: s28.total, sall: sAll.total, t28: Math.round(m28.journal), p28: null, tall: Math.round(mAll.journal), pall: null});
  mu.addConditionalFormatting({ref: `C2:C${MUSCLES.length + 1}`, rules: [{type: 'dataBar', cfvo: [{type: 'min'}, {type: 'max'}], color: {argb: 'FF8CC63F'}}]});
  finish(mu, ['s28', 'sall', 't28', 'p28', 'tall', 'pall']);

  // 6. Тело
  const XM = MEAS_EXTRA.filter(([k]) => B.some(m => m[k] != null));
  const bo = sheet(wb, 'Тело', [['Дата', 'date', 12, 'dd.mm.yyyy'], ['Вес, кг', 'w', 10, '0.0'], ['Талия, см', 'waist', 11, '0.0'], ['Бёдра, см', 'hips', 11, '0.0'],
    ['Бедро, см', 'thigh', 11, '0.0'], ...XM.map(([k, t]) => [t + ', см', k, 11, '0.0']), ['Заметка', 'n', 30]]);
  for (const m of [...B].sort((a, b) => (a.date < b.date ? 1 : -1))) bo.addRow({date: D(m.date), w: m.w, waist: m.waist, hips: m.hips, thigh: m.thigh, ...Object.fromEntries(XM.map(([k]) => [k, m[k] ?? null])), n: m.n || ''});
  finish(bo, ['w', 'waist', 'hips', 'thigh', ...XM.map(x => x[0])]);

  // 7. Питание — по дням
  const days = [...new Set([...FD.map(e => e.date), ...Object.keys(WA)])].sort().reverse();
  const nu = sheet(wb, 'Питание', [['Дата', 'date', 12, 'dd.mm.yyyy'], ['Ккал', 'k', 9, '#,##0'], ['Белки, г', 'p', 10, '0'], ['Жиры, г', 'f', 10, '0'],
    ['Углеводы, г', 'c', 12, '0'], ['Вода, мл', 'wa', 10, '#,##0'], ['Норма воды, мл', 'wn', 15, '#,##0'], ['Записей', 'n', 9]]);
  const lastBW = d => bodyWeightAt(B, d) || (PR.w ? +PR.w : null);
  for (const d of days) {
    const t = dayTotals(FD, d);
    nu.addRow({date: D(d), k: Math.round(t.kcal) || null, p: Math.round(t.p) || null, f: Math.round(t.f) || null, c: Math.round(t.c) || null,
      wa: WA[d] || null, wn: waterNorm(lastBW(d), W.some(w => w.date === d)), n: t.n});
  }
  finish(nu, ['k', 'p', 'f', 'c', 'wa', 'wn', 'n']);

  addProgramResults(wb, PR.programs || [], W, PR.bands || []);
  return wb;
}

export function buildProgramWorkbook(ExcelJS, p, W, bands = []) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'STREBIVO';
  addProgramResults(wb, [p], W, bands);
  return wb;
}

function addProgramResults(wb, programs, W, bands) {
  const progsX = programs.filter(p => (p.done || []).some(x => !x.skip && x.wid));
  if (progsX.length) {
    const ps = sheet(wb, 'Итоги программ', [[tr('Программа'), 'p', 26], [tr('Упражнение'), 'ex', 30], [tr('Вариант'), 'v', 34], [tr('Тренировок'), 'n', 11],
      [tr('Первый результат'), 'a', 16], [tr('Последний результат'), 'z', 18], [tr('Итог'), 't', 48], [tr('Тоннаж'), 'ton', 14]]);
    for (const p of progsX) {
      const M = localProgramReport(reportModel(programResults(p, W, {bands: bands}), planFact(p, W)));
      ps.addRow({p: p.name, ex: tr('Сводка'), t: M.tiles.map(([l, v, sm]) => `${l}: ${v}${sm ? ` (${sm})` : ''}`).join(' · ')}).font = {bold: true};
      for (const i of M.items) {
        const addResult=(row,fields,single)=>{
          const out=ps.addRow({...fields,a:row.first,z:row.last});
          const cell=out.getCell(single?'a':'z');
          if(row.latestWork.length===1&&row.latestWork[0]!==cell.value)cell.note=row.latestWork[0];
          return out;
        };
        addResult(i,{p:p.name,ex:i.name,v:i.head,t:reportMetricText(i)||i.verdict,ton:i.tonPct},i.single).font={bold:true};
        if (i.history) for (const v of i.vars) addResult(v,{p:p.name,ex:i.name,v:v.sub ? `${v.name} (${tr('замена')}: ${v.ex})` : [v.name,v.note].filter(Boolean).join(' · '),n:v.n,t:reportMetricText(v)||v.change,ton:v.tonPct},v.n===1);
      }
      for (const x of M.subs) ps.addRow({p: p.name, ex: x.orig, v: `${tr('Замена')}: ${x.sub}`, n: x.n, t: x.back ? tr('возврат к исходному упражнению') : ''});
    }
    for(const key of ['a','z'])ps.getColumn(key).eachCell((cell,num)=>{
      if(num>1&&typeof cell.value==='string'&&cell.value.includes('\n')){
        cell.alignment={...cell.alignment,wrapText:true};
        const row=ps.getRow(num);
        row.height=Math.max(row.height||20,16*cell.value.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/(key==='a'?16:18))),0));
      }
    });
    finish(ps, ['n']);
  }
}

// Загрузка ExcelJS в браузере — только при выгрузке (≈ 850 КБ)
export function loadExcelJS() {
  if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/exceljs.min.js' + new URL(import.meta.url).search, import.meta.url).href;
    s.onload = () => window.ExcelJS ? res(window.ExcelJS) : rej(new Error('ExcelJS не загрузился'));
    s.onerror = () => rej(new Error('ExcelJS не загрузился'));
    document.head.appendChild(s);
  });
}
