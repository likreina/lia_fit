import {getLang,tr} from '../i18n.js';

const copies = {
  en: {title:'Log workout',busy:'Saving…'},
  de: {title:'Training nachtragen',busy:'Wird gespeichert…'},
};
const copy = () => copies[getLang()] || {title:'Запись тренировки',busy:'Сохраняю…'};
export const workoutFormTitle = () => copy().title;
export const isFormSaving = form => form?.getAttribute('aria-busy') === 'true';

// Сохранение здесь означает запись в локальный журнал, а не завершение фонового sync.
export async function saveFromHeader(event, commit) {
  event.preventDefault();
  const form = event.currentTarget;
  if(isFormSaving(form)) return;
  const button = event.submitter || document.querySelector(`button[form="${form.id}"][type=submit]`) ||
    form.querySelector('button[type=submit]');
  if(!button || button.disabled) return;
  const error = form.querySelector('[role=alert]');
  if(error) error.textContent = '';
  form.setAttribute('aria-busy','true');
  // aria-disabled сохраняет фокус при ошибке. Повторное отправление отсекает isFormSaving().
  button.setAttribute('aria-disabled','true');
  button.textContent = copy().busy;
  try {
    // Отдаём кадр браузеру, прежде чем выполнять синхронную запись на устройстве.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return await commit();
  } finally {
    form.removeAttribute('aria-busy');
    button.removeAttribute('aria-disabled');
    button.textContent = tr('Сохранить');
    if(error?.textContent && !form.querySelector(':focus[aria-invalid], [aria-invalid] :focus'))
      error.scrollIntoView({block:'nearest'});
  }
}
