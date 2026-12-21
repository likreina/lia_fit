import {locale,t,tr} from '../i18n.js';
import {dShort,weightPolicy} from '../core.js';

export function planWeightText(guide, wt, assist, item=null) {
  if(!guide)return '';
  const format=new Intl.NumberFormat(locale(),{maximumFractionDigits:3,useGrouping:false});
  if (Number.isFinite(guide.w)) {
    const w=format.format(guide.w);
    const perImplement=item&&weightPolicy(item).input==='implement';
    const load=assist?t('помощь {0} кг',w):perImplement?t('{0} кг за гантель',w):wt==='leg'?t('{0} кг на ногу',w):wt==='arm'?t('{0} кг на руку',w):t('{0} кг',w);
    if(guide.kind==='coach')return load;
    if(guide.kind==='progress-target')return t('Цель: {0} × {1}',load,guide.reps);
    const estimated=guide.known===false&&['estimate','conditional-estimate','older-estimate'].includes(guide.kind);
    const advice=t(estimated?'Совет (оценка): {0}':'Совет: {0}',load);
    const basis=guide.farBasis;
    return basis?advice+' · '+t('По записи от {0}: {1} кг × {2} повт.',dShort(basis.date),format.format(basis.w),basis.reps):advice;
  }
  switch(guide.kind){
    case 'step':return tr('Укажи шаг веса, чтобы получить совет.');
    case 'individual':return tr('Для каждого подхода свой вес.');
    case 'gym':return tr('Для этого зала пока нет данных о рабочем весе.');
    case 'stale':return tr('Нет недавних подходов для расчёта веса.');
    case 'conditions':return tr('Уточни условия упражнения для расчёта веса.');
    case 'target':return tr('Укажи число повторов для расчёта веса.');
    case 'bodyweight':return guide.reps?t('Без дополнительного веса · {0} повт.',guide.reps):tr('Без дополнительного веса · сравнение по повторам');
    case 'reps':return tr('Нет данных для расчёта веса');
    default:return tr('Пока нет подходов в тех же условиях.');
  }
}
