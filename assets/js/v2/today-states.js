// Состояния «Сегодня»: первый запуск и скелетон загрузки.
import {esc,plural} from '../core.js';
import {t,tr} from '../i18n.js';
import {SPORTS_PICK} from '../session.js';

const card=(qa,title,note,wide,action,primary)=>`<li><button type="button" class="${primary?'primary':''}" data-qa="${qa}"><span class="fr-t">${esc(tr(title))}</span><span class="fr-n fr-phone">${esc(note)}</span><span class="fr-n fr-desk">${esc(wide)}</span><span class="fr-a"><span class="fr-desk">${esc(tr(action))}</span><span class="fr-phone" aria-hidden="true">›</span></span></button></li>`;

// signIn — вход доступен и на этом устройстве ещё не выполнен: тогда он здесь главное действие
export function firstRunHTML(signIn=false) {
  const more=SPORTS_PICK.length-3;
  const kinds=t(plural(more,'силовые, HIIT, бег и ещё {0} вид','силовые, HIIT, бег и ещё {0} вида','силовые, HIIT, бег и ещё {0} видов'),more);
  return `<div class="ovempty firstrun">
    <img src="../assets/icons/icon.svg" alt="">
    <p class="ovpt">${esc(tr('Дневник пока пуст'))}</p>
    <p class="today-first-intro">${esc(tr('Выбери, с чего начать.'))}</p>
    ${signIn?`<button type="button" class="primary fr-signin" data-qa="sign-in">${esc(tr('Войти и открыть свой дневник'))}</button>`:''}
    <ul>
      ${card('live','Записать тренировку',kinds,kinds,'Начать',!signIn)}
      ${card('first-program','Загрузить программу тренера',tr('Excel, PDF или фото'),tr('из Excel, PDF или фото'),'Выбрать')}
      ${card('first-import','Перенести старый дневник',tr('таблица, текст или .json'),tr('таблица, текст или копия .json'),'Выбрать')}
    </ul>
    <a href="?demo"><span class="fr-phone">${esc(tr('Посмотреть пример'))}</span><span class="fr-desk">${esc(tr('Посмотреть пример заполненного дневника'))}</span> →</a>
    <div class="fr-more"><button type="button" data-qa="w">${esc(tr('Записать прошлую тренировку'))}</button><a href="#profile">${esc(tr('Задать цель на неделю'))}</a></div>
  </div>`;
}

export const todaySkeletonHTML=()=>`<div class="today-main skel" aria-busy="true" aria-label="${esc(tr('Загрузка'))}">
  <section class="panel"><i></i><i class="big"></i><i></i><i></i><i></i><i></i><i class="big"></i></section>
  <section class="panel"><i></i><i class="big"></i></section></div>`;
