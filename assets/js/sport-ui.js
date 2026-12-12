// «Прогресс» для нескольких видов спорта: общие показатели за 4 недели и карточка каждого вида
// (дистанция, лучший темп, раунды, рекорды, цель). Кто занимается только в зале — блока нет.
import {esc, fmt, dLong} from './core.js';
import {sportOf, sessionsOf, overall, sportStats, sportRecords, parseGoal, goalProgress, mySports, onlyGym, mmss} from './session.js';
import {actKcal} from './activity-ui.js';

const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const km = m => `${fmt(Math.round(m / 10) / 100)} км`;
// 0 и «нет данных» различаем: если длительность не записана, показываем «—», а не «0 мин»
const hm = sec => { if (!(sec > 0)) return '—'; const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`; };
const dl = (k, v) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`;

export function sportProgressHTML(W, P, today, kg, f = 'all') {
  const acts = P.acts || [];
  // f — спортивный контекст из шапки: 'all', 'strength' или вид спорта. Показываем только его.
  const S0 = sessionsOf(W, acts), S = f === 'all' ? S0 : S0.filter(s => s.sport === f), from = addDays(today, -27);
  const kcalOf = s => s.legacy === 'workout' ? s.kcal : actKcal(acts.find(a => a.id === s.id) || {}, kg);
  const o = overall(S, from, today, kcalOf);
  const ids = [...new Set([...mySports(P).map(s => s.id), ...S.map(s => s.sport)])].filter(id => id !== 'strength' && (f === 'all' || id === f));
  const card = id => {
    const sp = sportOf(id), st = sportStats(S, id, from, today), rec = sportRecords(S, id), my = mySports(P).find(s => s.id === id);
    const swim = id === 'swim', g = parseGoal(my?.goal), gp = goalProgress(S, id, g), D = m => swim ? `${fmt(m)} м` : km(m);
    const rows = [dl('Тренировок', String(st.n)), st.sec ? dl('Время', esc(hm(st.sec))) : '',
      st.m ? dl('Дистанция', esc(swim ? `${fmt(st.m)} м` : km(st.m))) : '',
      st.bestPace ? dl(swim ? 'Лучший темп на 100 м' : 'Лучший темп', esc(mmss(st.bestPace) + (swim ? '' : ' мин/км'))) : '',
      st.rounds ? dl('Раундов', String(st.rounds)) : '', st.hold ? dl('В удержаниях', esc(mmss(st.hold))) : ''].join('');
    const recs = [rec.dist ? `<li>Самая длинная: <b>${esc(swim ? `${fmt(rec.dist.m)} м` : km(rec.dist.m))}</b> · ${esc(dLong(rec.dist.date))}</li>` : '',
      rec.pace ? `<li>Лучший темп: <b>${esc(mmss(rec.pace.v))}${swim ? ' на 100 м' : ' мин/км'}</b> · ${esc(dLong(rec.pace.date))}</li>` : '',
      rec.rounds ? `<li>Больше всего раундов: <b>${rec.rounds.n}</b> · ${esc(dLong(rec.rounds.date))}</li>` : ''].join('');
    const goal = my?.goal ? `<p class="spgoal"><span class="trl">Цель</span> ${esc(my.goal)}${gp ? gp.done ? ' — <b class="up">выполнена</b>'
      : [g.s && gp.fact ? ` — факт: <b>${esc(mmss(gp.fact))}</b> на ${esc(D(g.m))}` : '', g.s && gp.est ? ` — оценка по темпу: ≈ ${esc(mmss(gp.est))} <small>(не засчитывается)</small>` : '',
        !g.s && gp.longestOne ? ` — без остановки пока ${esc(D(gp.longestOne))}` : ''].join('') : ''}</p>` : '';
    return `<section class="panel spcard" aria-labelledby="sp_${id}"><h3 id="sp_${id}">${esc(sp.n)}</h3>
      ${st.n ? `<dl class="trk">${rows}</dl>` : '<p class="note">За 4 недели записей нет.</p>'}
      ${recs ? `<p class="ovl">Рекорды</p><ul class="sprec">${recs}</ul>` : ''}${goal}</section>`;
  };
  const by = Object.entries(o.by).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...by.map(x => x[1]));
  // пустые карточки не показываем: вид без записей за 4 недели и без цели — только в списке «Активность»
  const shown = ids.filter(id => sportStats(S, id, from, today).n || mySports(P).find(x => x.id === id)?.goal || f === id);
  const title = f === 'all' ? 'Все тренировки за 4 недели' : `${sportOf(f).n}: 4 недели`;
  // выбран один вид спорта — его карточка и есть сводка, общий блок не дублируем
  if (f !== 'all' && f !== 'strength') return shown.length ? `<div class="spgrid">${shown.map(card).join('')}</div>` : '<p class="note">За 4 недели тренировок этого вида нет.</p>';
  return `<section class="panel spall" aria-labelledby="spall_h"><h3 id="spall_h">${esc(title)}</h3>
    <dl class="trk">${dl('Тренировок', String(o.n))}${dl('Активное время', o.sec > 0 ? esc(hm(o.sec)) : '<span title="Длительность не записана">—</span>')}${o.kcal ? dl('Расход', `${fmt(o.kcal)}<small> ккал</small>`) : ''}${o.hr ? dl('Пульс в среднем', String(o.hr)) : ''}${o.load ? dl('Нагрузка', String(o.load)) : ''}</dl>
    ${f === 'all' && by.length > 1 ? `<p class="ovl">Активность по видам спорта</p><ul class="spbars">${by.map(([k, n]) => `<li><span>${esc(sportOf(k).n)}</span><i style="--w:${(n / mx * 100).toFixed(1)}%" aria-hidden="true"></i><b>${n}</b></li>`).join('')}</ul>` : !o.n ? '<p class="note">За 4 недели тренировок нет.</p>' : ''}
    ${o.load ? '<p class="note">Нагрузка — минуты × RPE (насколько тяжело по шкале 1–10). Считается по тренировкам, где RPE отмечен.</p>' : ''}</section>`
    + (shown.length ? `<div class="spgrid">${shown.map(card).join('')}</div>` : '');
}
