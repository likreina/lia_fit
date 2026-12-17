import {locale,t,tr} from '../i18n.js';

export function planWeightText(guide, wt, assist) {
  if(!guide)return '';
  const format=new Intl.NumberFormat(locale(),{maximumFractionDigits:3,useGrouping:false});
  if (Number.isFinite(guide.w)) {
    const w=format.format(guide.w);
    const load=assist?t('помощь {0} кг',w):wt==='leg'?t('{0} кг на ногу',w):wt==='arm'?t('{0} кг на руку',w):t('{0} кг',w);
    return guide.kind==='coach'?load:t('Совет: {0}',load);
  }
  switch(guide.kind){
    case 'step':return tr('Для повышения укажи доступный шаг веса.');
    case 'individual':return tr('Вес подбирается для каждого подхода.');
    case 'gym':return tr('Для этого зала нет подтверждённого веса.');
    case 'stale':return tr('Нет свежих результатов для совета по весу.');
    case 'conditions':return tr('Для совета по весу нужно уточнить условия.');
    case 'target':return tr('Укажи повторы, чтобы получить совет по весу.');
    case 'reps':return tr('Нет данных для расчёта веса');
    default:return tr('Нет сопоставимых данных для совета по весу.');
  }
}
