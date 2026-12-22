// Карточка на «Сегодня»: предложить переписать старые записи под одно название (smith-merge.js).
import {esc,sr,wTxt} from '../core.js';
import {smithMerge} from '../smith-merge.js';
import {t,tr} from '../i18n.js';

export function smithCard(W,profile){
  const m=smithMerge(W,profile);
  if(!m.needed)return '';
  return `<section class="panel today-clarify today-smith" aria-labelledby="smithTitle"><h3 id="smithTitle">${esc(tr('Одно упражнение — два названия'))}</h3>
    <p class="note">${esc(tr('«Присед в Смите глубокий» — это «Присед в Смите» с полной амплитудой. Перепиши записи, чтобы история и советы стали общими.'))}</p>
    <button type="button" class="sm" data-qa="smith-merge" aria-haspopup="dialog">${esc(t('Проверить и переписать: {0}',m.n))}</button></section>`;
}

export function openSmithMerge(C){
  const m=smithMerge(C.W(),C.PR());
  if(!m.needed)return;
  C.openFix({
    title:t('Записать как «Присед в Смите», полная амплитуда: {0}',m.n),ok:tr('Переписать'),
    effect:tr('Подходы и веса не изменятся. Названия в программе тоже обновятся. Сразу после изменения его можно отменить.'),
    rows:m.rows.map(r=>({date:r.date,gym:r.gym,sets:sr(r.item),weight:wTxt(r.item)||'—'})),
  },()=>{
    if(!C.changeBatch(m.ops,true)){C.flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return false}
    C.flash(t('Уточнено записей: {0}',m.n),{label:tr('Вернуть'),fn:()=>{
      if(!C.changeBatch(m.undo,true)){C.flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return}
      C.flash(tr('Уточнение отменено'))}});
    return true;
  });
}
