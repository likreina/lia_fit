// Presentation only: the report model and all comparison/state values stay unchanged.
import {getLang, t, tr} from './i18n.js';

export const PERIOD_NOTE = 'Силовой прогресс считается только внутри одного варианта: то же упражнение, оборудование, число гантелей, степ, опора и помощь резинки. Сила — по расчётному максимуму (≈1ПМ, формула Бжицки, подходы до 10 повторов). Если вариант изменился, первый и последний результат показаны рядом, но процент силы не считается: меньший вес со степа — это увеличение амплитуды, а не регресс.';
const equipment = {en: 'With a barbell', de: 'Mit Langhantel'};
const localVariant = (name, ex) => name === ex ? name : name.split(', ').map((part, i) =>
  i === 0 && part === 'Со штангой' ? equipment[getLang()] || part : tr(part)).join(', ');
const localGroup = group => {
  if (!group) return '';
  const date = d => new Intl.DateTimeFormat(getLang(), {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
  return [...group.labels.map(tr), group.from === group.to ? date(group.from) : date(group.from)+' – '+date(group.to)].join(' · ');
};
const localChange = (txt, comparison) => comparison ? t('Вес в подходе: {0} · {1} → {2} повт.', ...comparison) : txt.endsWith(' по ≈1ПМ')
  ? txt.slice(0, -'по ≈1ПМ'.length) + tr('по ≈1ПМ')
  : txt.split('. ').map(tr).join('. ');

export const assistanceNote = count => t('{0} подх. с большей помощью', count);

// Translate only generated report fields. Exercise/program names and linked substitution names
// are user data and must not be passed through the language dictionary.
const localPct=value=>getLang()==='en'?value.replace(',','.'):value;
const localPair=pair=>{
  const date=d=>new Intl.DateTimeFormat(getLang(),{day:'2-digit',month:'2-digit',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
  const kg=n=>Intl.NumberFormat(getLang(),{maximumFractionDigits:1}).format(n);
  return {...pair,label:pair.id==='max'?tr('≈1ПМ'):t('Вес на {0} повт.',pair.reps), value:localPct(pair.value),
    weights:t(pair.unit==='arm'?'{0} → {1} кг на руку':pair.unit==='leg'?'{0} → {1} кг на ногу':'{0} → {1} кг',kg(pair.first),kg(pair.last)), dates:date(pair.from)+' → '+date(pair.to)};
};
const localProgress=p=>p?{series:p.series.map(localPair),maximum:p.maximum?localPair(p.maximum):null,ton:p.ton?localPct(p.ton):null}:null;
const localMetrics = metrics => (metrics || []).map(x=>({...x,label:tr(x.label),value:getLang()==='ru'||getLang()==='de'?x.value:x.value.replace(',','.')}));
export const reportMetricText = row => row.progress
  ? [...row.progress.series,...(row.progress.maximum?[row.progress.maximum]:[])]
    .map(x=>x.label+': '+x.weights+' ('+x.value+', '+x.dates+')')
    .concat(row.progress.ton?[t('Тоннаж: {0}',row.progress.ton)]:[]).join(' · ')
  : row.metrics?.length ? row.metrics.map(x=>x.label+': '+x.value).join(' · ') : '';

const localResults = (row,single) => {
  const latestWork=(row.latestWork||[]).map(tr), text=row.latestBrief?tr(row.latestBrief):latestWork.join('\n');
  return {first:single?text||'—':tr(row.first),last:single?'':text,latestWork};
};
export function localProgramReport(model) {
  return {
    ...model,
    tiles: model.tiles.map(([label, value, detail, cls]) => [tr(label), value,
      label === 'По условиям тренера' && model.excessAssist
        ? [tr(detail), assistanceNote(model.excessAssist)].filter(Boolean).join(' · ')
        : tr(detail), cls]),
    items: model.items.map(i => ({
      ...i, progress:localProgress(i.progress), metrics:localMetrics(i.metrics), head: tr(i.head), ...localResults(i,i.single), verdict: localChange(i.verdict, i.comparison),
      vars: i.vars.map(v => ({...v, progress:localProgress(v.progress), metrics:localMetrics(v.metrics), name: localVariant(v.name, v.ex), nTxt: tr(v.nTxt),
        ...localResults(v,v.n===1), change: localChange(v.change, v.comparison), note: localGroup(v.group) || tr(v.note)})),
    })),
  };
}
