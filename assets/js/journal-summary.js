// Read-only Journal period summary and print presentation. The caller owns filters and diary state.
import {dLong,dShort,esc,fmt,repT} from './core.js';
import {fmtTon} from './muscles.js';
import {tr} from './i18n.js';
import {printReport} from './report.js';

const pctS=p=>`${p>=0?'+':'−'}${Math.round(Math.abs(p)*100)} %`;
const strengthNote='Расчётный максимум (≈1ПМ, формула Бжицки) используем для 1–10 повторов, например 4 × 60 кг и 8 × 50 кг. Для 11 и более повторов сравниваем рабочий вес при одинаковом числе повторов. Было — лучший подход первых тренировок периода, стало — последних.';
export function sumHTML(d){const per=`${dShort(d.from)} — ${dShort(d.to)}`,setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  if(!d.workouts)return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></div><p class="note">За эти даты тренировок нет.</p></section>`;
  return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div>
    <span class="acts"><button type="button" class="ghost sm" data-jsumpdf>⬇ PDF</button><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></span></div>
    <dl class="jresk"><div><dt>Тренировок</dt><dd>${d.workouts}</dd></div><div><dt>Тоннаж</dt><dd>${esc(d.tonnage?fmtTon(d.tonnage):'—')}</dd></div>
      <div><dt>Сила в среднем</dt><dd class="${d.avgPct>0?'up':d.avgPct<0?'down':''}">${d.avgPct!=null?pctS(d.avgPct):'—'}${d.avgN?`<small> ${d.avgN} из ${d.avgOf} упр.</small>`:''}</dd></div>
      ${d.weight?`<div><dt>Вес</dt><dd>${esc(fmt(d.weight.from))} → ${esc(fmt(d.weight.to))}<small> кг</small></dd></div>`:''}</dl>
    ${d.all.length?`<details class="jresd" open><summary>Рост по упражнениям (${d.all.length})</summary><ul class="jresl">${d.all.map(x=>`<li><span>${esc(x.ex)}<small class="pgsub">${esc(setT(x.first))} → ${esc(setT(x.last))}</small></span><b class="${x.pct>0?'up':x.pct<0?'down':''}">${pctS(x.pct)}</b></li>`).join('')}</ul><p class="note">${esc(strengthNote)}</p></details>`:'<p class="note">Чтобы увидеть рост, упражнение должно встретиться в периоде хотя бы дважды.</p>'}
  </section>`}
export function sumPDF(d,day){const setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  printReport({title:'Сводка за период',sub:`${dLong(d.from)} — ${dLong(d.to)}`,lang:document.documentElement.lang||'ru',dateTxt:dLong(day),
    kpis:[['Тренировок',String(d.workouts),''],['Тоннаж',d.tonnage?fmtTon(d.tonnage):'—',''],['Сила в среднем',d.avgPct!=null?pctS(d.avgPct):'—',d.avgN?`по ≈1ПМ, ${d.avgN} из ${d.avgOf} сопоставимы`:'по ≈1ПМ',d.avgPct>0?'up':d.avgPct<0?'down':''],...(d.weight?[['Вес',`${fmt(d.weight.from)} → ${fmt(d.weight.to)} кг`,'']]:[])],
    tables:d.all.length?[{h:'По упражнениям',cols:[['Упражнение'],['Было','n'],['Стало','n'],['Сила','n']],rows:d.all.map(x=>[esc(x.ex),esc(setT(x.first)),esc(setT(x.last)),`<span class="${x.pct>=0?'up':'down'}">${pctS(x.pct)}</span>`])}]:[],
    notes:esc(tr(strengthNote))})}
