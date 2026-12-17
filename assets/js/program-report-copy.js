// Presentation only: the report model and all comparison/state values stay unchanged.
import {getLang, t, tr} from './i18n.js';

export const PERIOD_NOTE = 'Силовой прогресс считается только внутри одного варианта: то же упражнение, оборудование, число гантелей, степ, опора и помощь резинки. Сила — по расчётному максимуму (≈1ПМ, формула Бжицки, подходы до 10 повторов). Если вариант изменился, первый и последний результат показаны рядом, но процент силы не считается: меньший вес со степа — это увеличение амплитуды, а не регресс.';
const equipment = {en: 'With a barbell', de: 'Mit Langhantel'};
const localVariant = (name, ex) => name === ex ? name : name.split(', ').map((part, i) =>
  i === 0 && part === 'Со штангой' ? equipment[getLang()] || part : tr(part)).join(', ');
const localChange = txt => txt.endsWith(' по ≈1ПМ')
  ? txt.slice(0, -'по ≈1ПМ'.length) + tr('по ≈1ПМ')
  : tr(txt);

export const assistanceNote = count => t('{0} подх. с большей помощью', count);

// Translate only generated report fields. Exercise/program names and linked substitution names
// are user data and must not be passed through the language dictionary.
export function localProgramReport(model) {
  return {
    ...model,
    tiles: model.tiles.map(([label, value, detail, cls]) => [tr(label), value,
      label === 'Условия тренера' && model.excessAssist
        ? [tr(detail), assistanceNote(model.excessAssist)].filter(Boolean).join(' · ')
        : tr(detail), cls]),
    items: model.items.map(i => ({
      ...i, head: tr(i.head), first: tr(i.first), last: tr(i.last), verdict: localChange(i.verdict),
      vars: i.vars.map(v => ({...v, name: localVariant(v.name, v.ex), nTxt: tr(v.nTxt),
        first: tr(v.first), last: tr(v.last), change: localChange(v.change), note: tr(v.note)})),
    })),
  };
}
