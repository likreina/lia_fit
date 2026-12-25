// «Прогресс» для нескольких видов спорта: общие показатели за 4 недели и карточка каждого вида
// (дистанция, лучший темп, раунды, рекорды, цель). Кто занимается только в зале — блока нет.
import {esc, fmt, dLong} from './core.js';
import {sportOf, sessionsOf, overall, sportStats, sportRecords, parseGoal, goalProgress, mySports, mmss, METRICS, fmtDist} from './session.js';
import {ACTS,actKcal} from './activity-ui.js';
import {sportMetricGoalProgress} from './sport-goals.js';
import {comparableSportRecords} from './sport-records.js';
import {t, tr} from './i18n.js';
import {overviewMetrics} from './v2/progress-overview.js';
import {runningSummaryHTML} from './v2/sport-running-summary.js';
import {swimmingSummaryHTML} from './v2/sport-swimming-summary.js';
import {holdingSummaryHTML} from './v2/sport-holding-summary.js';

const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// 0 и «нет данных» различаем: если длительность не записана, показываем «—», а не «0 мин»
const hm = sec => { if (!(sec > 0)) return '—'; const m = Math.round(sec / 60); return m >= 60 ? t('{0} ч {1} мин', Math.floor(m / 60), m % 60) : t('{0} мин', m); };
const dl = (k, v) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`;

const STYLE={free:'Вольный стиль',breast:'Брасс',back:'На спине',fly:'Баттерфляй',im:'Комплекс'};
function comparableHTML(record,id) {
  const sportMode=ACTS.find(a=>a.k===record.kind)?.n;
  const pieces=[sportMode,record.label,record.mode==='fixed'?null:record.mode,
    record.style?STYLE[record.style]||record.style:null,
    record.pool?t('Бассейн: {0} м',fmt(record.pool)):null,
    record.m?fmtDist(record.m,id):null,
    record.work?t('Нагрузка: {0}',mmss(record.work)):null,
    record.rest!=null?t('Отдых: {0}',mmss(record.rest)):null,
    record.rounds?t('Раундов: {0}',record.rounds):null].filter(Boolean);
  const amount=record.metric==='rounds'?t('Раундов: {0}',record.value)
    +(record.extra>0?' · '+t('Доп. повторы: {0}',record.extra):''):mmss(record.value);
  return `<li><span>${esc(tr(pieces.join(' · ')))}</span>: <b>${esc(amount)}</b> · ${esc(dLong(record.date))}</li>`;
}

// Текущая неделя ещё идёт: вместо процента — сколько было на прошлой.
const weekNote=(days,{n,ton})=>{
  const m=n%10,h=n%100,word=m===1&&h!==11?'тренировка':m>=2&&m<=4&&(h<12||h>14)?'тренировки':'тренировок';
  return t('Активных дней: {0} · прошлая неделя: {1}',days,tr(n+' '+word)+(ton>0?', '+(ton>=1000?t('{0} т',fmt(Math.round(ton/100)/10)):t('{0} кг',fmt(Math.round(ton)))):''));
};

export function sportProgressHTML(W, P, today, kg, f = 'all', period = null, training = null) {
  const acts = P.acts || [];
  // f — спортивный контекст из шапки: 'all', 'strength' или вид спорта. Показываем только его.
  const S0 = sessionsOf(W, acts), S = f === 'all' ? S0 : S0.filter(s => s.sport === f);
  const {from, to} = period ?? {from: addDays(today, -27), to: today};
  const empty = period ? 'За выбранный период тренировок нет.' : 'За 4 недели тренировок нет.';
  const kcalOf = s => s.legacy === 'workout' ? s.kcal : actKcal(acts.find(a => a.id === s.id) || {}, kg);
  // For a single configured and recorded sport the Overview has no selector; its 'all' view is already specific.
  const sportView = id => period && (f === id || (f === 'all' && mySports(P).every(s => s.id === id) && S0.every(s => s.sport === id)));
  const o = overall(S, from, to, kcalOf);
  const holdingSport = ['yoga','pilates'].find(sportView);
  // A hold-only activity supplies a holding total, not a recorded workout duration.
  const holdingRecordedSec = holdingSport ? sportStats(S.filter(s => s.dur > 0), holdingSport, from, to).sec : 0;
  const holdingTimeFact = sec => sec > 0 ? (sec % 60 === 0 ? hm(sec) : mmss(sec)) : null;
  const overviewTime = holdingSport ? holdingTimeFact(holdingRecordedSec) : o.sec > 0 ? hm(o.sec) : null;
  const ids = [...new Set([...mySports(P).map(s => s.id), ...S.map(s => s.sport)])].filter(id => id !== 'strength' && (f === 'all' || id === f));
  const card = id => {
    const sp = sportOf(id), st = sportStats(S, id, from, to), rec = sportRecords(S, id), my = mySports(P).find(s => s.id === id);
    // строки карточки — по показателям вида спорта из реестра (sp.metrics), без проверок id на экране
    const g = parseGoal(my?.goal), gp = goalProgress(S, id, g), D = m => tr(fmtDist(m, id)), has = k => (sp.metrics || ['n', 'time']).includes(k);
    const val = {n: st.n ? String(st.n) : '', time: st.sec ? esc(hm(st.sec)) : '', dist: st.m ? esc(D(st.m)) : '',
      pace: st.bestPace ? esc((sp.du === 'm' ? t('{0} на 100 м',mmss(st.bestPace)) : t('{0} мин/км', mmss(st.bestPace)))) : '', rounds: st.rounds ? String(st.rounds) : '', hold: st.hold ? esc(mmss(st.hold)) : '', maxHold:st.maxHold?esc(mmss(st.maxHold)):'',
      speed:st.bestSpeed?esc(t('{0} км/ч',fmt(Math.round(st.bestSpeed*10)/10))):''};
    const label = k => k === 'pace' && sp.du === 'm' ? 'Лучший темп на 100 м' : METRICS[k];
    const rows = Object.keys(METRICS).filter(k => has(k) && (val[k] || k === 'n')).map(k => dl(label(k), val[k] || '0')).join('');
    const recs=has('dist')&&rec.dist?`<li>Самая длинная: <b>${esc(D(rec.dist.m))}</b> · ${esc(dLong(rec.dist.date))}</li>`:'';
    const comparable=comparableSportRecords(S,id).slice(0,8);
    const comparisons=comparable.length?`<details class="sp-comparable"><summary>${esc(tr('Рекорды в сопоставимых условиях'))}</summary><ul class="sprec">${comparable.map(r=>comparableHTML(r,id)).join('')}</ul></details>`:'';
    const goal = my?.goal ? `<p class="spgoal"><span class="trl">Цель</span> ${esc(my.goal)}${gp ? gp.done ? ' — <b class="up">выполнена</b>'
      : [g.s && gp.fact ? ` — факт: <b>${esc(mmss(gp.fact))}</b> на ${esc(D(g.m))}` : '', g.s && gp.est ? ` — оценка по темпу: ≈ ${esc(mmss(gp.est))} <small>(не засчитывается)</small>` : '',
        !g.s && gp.longestOne ? ` — без остановки пока ${esc(D(gp.longestOne))}` : ''].join('') : ''}</p>` : '';
    const metric=sportMetricGoalProgress(S,id,my?.metricGoal);
    const metricGoal=metric?`<p class="spgoal"><span class="trl">${esc(tr(my.metricGoal.type==='hold'?'Цель по удержанию':'Цель по раундам'))}</span> ·
      ${my.metricGoal.type==='hold'?`<span translate="no">${esc(my.metricGoal.movement)}</span> · ${esc(t('{0} с',metric.target))}`:
        esc(t('Раундов: {0}',metric.target)+' · '+mmss(my.metricGoal.work)+' / '+mmss(my.metricGoal.rest))}
      ${metric.done?`<b class="up">${esc(tr('выполнена'))}</b>`:
        metric.value===null?'':`<span>${esc(t('Факт: {0}',my.metricGoal.type==='hold'?t('{0} с',metric.value):metric.value))}</span>`}
    </p>`:'';
    const distanceRenderer = (id === 'run' || id === 'swim') && sportView(id) ? (id === 'run' ? runningSummaryHTML : swimmingSummaryHTML) : null;
    const archiveSummary = distanceRenderer ? distanceRenderer(st, st.sec > 0 ? hm(st.sec) : null) :
      id === holdingSport && st.n ? holdingSummaryHTML(id, st.n, overviewTime, holdingTimeFact(st.hold)) : null;
    const longestHold = archiveSummary && id === holdingSport && val.maxHold ?
      `<dl class="trk sp-hold-record">${dl(tr(METRICS.maxHold), val.maxHold)}</dl>` : '';
    return `<section class="panel spcard" aria-labelledby="sp_${id}"><h3 id="sp_${id}">${esc(sp.n)}</h3>
      ${st.n ? (archiveSummary ?? `<dl class="trk">${rows}</dl>`) : `<p class="note">${esc(tr(empty))}</p>`}
      ${longestHold}${recs ? `<p class="ovl">${esc(tr(period ? 'Рекорды за всё время' : 'Рекорды'))}</p><ul class="sprec">${recs}</ul>` : ''}${comparisons}${goal}${metricGoal}</section>`;
  };
  const by = Object.entries(o.by).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...by.map(x => x[1]));
  // пустые карточки не показываем: вид без записей за 4 недели и без цели — только в списке «Активность»
  const shown = ids.filter(id => sportStats(S, id, from, to).n || mySports(P).find(x => x.id === id)?.goal || mySports(P).find(x => x.id === id)?.metricGoal || f === id);
  const title = period ? 'Итоги периода' : f === 'all' ? 'Все тренировки за 4 недели' : `${sportOf(f).n}: 4 недели`;
  // выбран один вид спорта — его карточка и есть сводка, общий блок не дублируем
  if (!period && f !== 'all' && f !== 'strength') return shown.length ? `<div class="spgrid">${shown.map(card).join('')}</div>` : '<p class="note">За 4 недели тренировок этого вида нет.</p>';
  const additional = [o.kcal ? dl('Расход', `${fmt(o.kcal)}<small> ккал</small>`) : '',
    o.hr ? dl('Пульс в среднем', String(o.hr)) : '', o.load ? dl('Нагрузка', String(o.load)) : ''].join('');
  return `<section class="panel spall${training ? ' trep' : ''}" aria-labelledby="spall_h"><h3 id="spall_h">${esc(title)}</h3>
    ${period ? `<p class="pvo-metrics-range" data-from="${esc(from)}" data-to="${esc(to)}">${esc(dLong(from))} — ${esc(dLong(to))}</p>` : ''}
    ${period
    ? `${overviewMetrics(o,overviewTime,training)}${training ? `<p class="note pvo-active-days">${esc(training.prevWeek?weekNote(o.days,training.prevWeek):t('Активных дней: {0}',o.days)).replace(' · ','<br>')}</p>${training.previousCaption?`<p class="note pvo-compare-range">${esc(training.previousCaption)}</p>`:''}${training.tonnageNote}` : ''}${additional ? `<dl class="trk pvo-extra-metrics">${additional}</dl>` : ''}`
    : `<dl class="trk">${dl('Тренировок', String(o.n))}${dl('Активное время', o.sec > 0 ? esc(hm(o.sec)) : '<span title="Длительность не записана">—</span>')}${additional}</dl>`}
    ${f === 'all' && by.length > 1 ? `<p class="ovl">Активность по видам спорта</p><ul class="spbars">${by.map(([k, n]) => `<li><span>${esc(sportOf(k).n)}</span><i style="--w:${(n / mx * 100).toFixed(1)}%" aria-hidden="true"></i><b>${n}</b></li>`).join('')}</ul>` : !o.n ? `<p class="note">${esc(tr(empty))}</p>` : ''}
    ${o.load ? '<p class="note">Нагрузка — длительность в минутах × оценка усилия от 1 до 10. Учитываем только тренировки с оценкой.</p>' : ''}</section>`
    + (shown.length ? `<div class="spgrid">${shown.map(card).join('')}</div>` : '');
}
