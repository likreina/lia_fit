import {mountControls, renderMetric, localizeDecimal} from './components.js';

// Подписи только для автономного стенда. Не загружаем приложение и его хранилища.
const labels = {
  title: ['Компоненты', 'Components', 'Komponenten'],
  demo: ['Пример формы. Данные не сохраняются.', 'Sample form. No data is saved.', 'Beispielformular. Es werden keine Daten gespeichert.'],
  theme: ['Тёмная тема', 'Dark mode', 'Dunkles Design'],
  set: ['Подход', 'Set', 'Satz'],
  work: ['Рабочий', 'Working set', 'Arbeitssatz'],
  warm: ['Разминка', 'Warm-up', 'Aufwärmen'],
  previous: ['В прошлый раз · 40 кг × 8', 'Last time · 40 kg × 8', 'Letztes Mal · 40 kg × 8'],
  kg: ['кг', 'kg', 'kg'],
  shortReps: ['Повт.', 'Reps', 'Wdh.'],
  weight: ['Вес, кг', 'Weight, kg', 'Gewicht, kg'],
  reps: ['Повторы', 'Reps', 'Wiederholungen'],
  lessWeight: ['Уменьшить вес', 'Decrease weight', 'Gewicht verringern'],
  moreWeight: ['Увеличить вес', 'Increase weight', 'Gewicht erhöhen'],
  lessReps: ['Меньше повторов', 'Fewer reps', 'Weniger Wiederholungen'],
  moreReps: ['Больше повторов', 'More reps', 'Mehr Wiederholungen'],
  check: ['Проверить ввод', 'Check input', 'Eingabe prüfen'],
  reset: ['Очистить поля', 'Clear fields', 'Felder leeren'],
  save: ['Сохранить', 'Save', 'Speichern'],
  messages: ['Примеры уведомлений', 'Sample messages', 'Beispielmeldungen'],
  success: ['✓ Сохранено на устройстве', '✓ Saved on device', '✓ Auf dem Gerät gespeichert'],
  warning: ['Внимание. Разное оборудование', 'Warning. Different equipment', 'Achtung. Unterschiedliche Geräte'],
  error: ['Ошибка сохранения. Повтори попытку', 'Save failed. Try again', 'Speichern fehlgeschlagen. Versuche es erneut'],
  tip: ['Совет. Введи свои значения вместо серых подсказок.', 'Tip. Enter your own values over the grey hints.', 'Tipp. Ersetze die grauen Hinweise durch eigene Werte.'],
  week: ['Тренировки за неделю', 'Workouts this week', 'Trainingseinheiten pro Woche'],
  normal: ['С целью', 'With goal', 'Mit Ziel'],
  zero: ['Ноль', 'Zero', 'Null'],
  none: ['Нет данных', 'No data', 'Keine Daten'],
  more: ['Действия', 'Actions', 'Aktionen'],
  few: ['Мало данных', 'Limited data', 'Wenig Daten'],
  noRecords: ['За эту неделю ещё нет записей в дневнике.', 'There are no diary entries for this week yet.', 'Für diese Woche gibt es noch keine Einträge.'],
  incomplete: ['Дневник загружен только за часть недели. Дождись синхронизации остальных дней.', 'Only part of the week has loaded. Wait for the remaining days to sync.', 'Die Woche ist nur teilweise geladen. Warte auf die Synchronisierung der übrigen Tage.'],
  noGoal: ['Без цели', 'No goal', 'Ohne Ziel'],
  goal: ['Задать цель', 'Set a goal', 'Ziel festlegen'],
  history: ['Прошлая тренировка', 'Last workout', 'Letztes Training'],
  choose: ['Выбери подход', 'Choose a set', 'Satz auswählen'],
  help: ['Как заполнять', 'How to enter values', 'Eingabehilfe'],
  close: ['Закрыть', 'Close', 'Schließen'],
  question: ['Очистить введённые значения?', 'Clear your input?', 'Eingaben löschen?'],
  cancel: ['Отмена', 'Cancel', 'Abbrechen'],
  valid: ['✓ Поля заполнены верно', '✓ Valid input', '✓ Eingabe gültig'],
  invalid: ['Введи вес от 0 и целое число повторов от 1.', 'Enter a non-negative weight and at least one whole rep.', 'Gewicht ab 0 und mindestens eine ganze Wiederholung eingeben.']
};
const $ = selector => document.querySelector(selector);
const html = document.documentElement;
const params = new URLSearchParams(location.search);
let index;
const t = key => labels[key][index];
mountControls(document.body);

function metric() {
  const state = $('#states [aria-pressed=true]').dataset.label;
  const setGoal = document.createElement('button');
  setGoal.className = 'link';
  setGoal.textContent = t('goal');
  setGoal.onclick = () => $('[data-label=normal]').click();
  renderMetric($('#metric'), {
    value: {normal: 3, zero: 0, noGoal: 3}[state],
    goal: state === 'noGoal' ? null : 4, missing: t(state === 'few' ? 'incomplete' : 'noRecords'), setGoal
  });
}
function updatePoint() {
  const set = $('.mark[aria-pressed=true]').textContent;
  const kg = t('kg');
  $('#point').textContent = set === '1' ? '35 ' + kg + ' × 10' : '40 ' + kg + ' × 8';
}
function theme(dark) {
  html.dataset.theme = dark ? 'dark' : 'light';
  $('#theme').setAttribute('aria-checked', String(dark));
}
function translate(lang) {
  index = ['ru','en','de'].indexOf(lang);
  if (index < 0) index = 0;
  html.lang = ['ru','en','de'][index];
  localizeDecimal($('#weight'));
  document.querySelectorAll('button[lang]').forEach(el => el.setAttribute('aria-pressed', String(el.lang === html.lang)));
  document.querySelectorAll('[data-label]').forEach(el => el.textContent = t(el.dataset.label));
  document.querySelectorAll('[data-name]').forEach(el => el.setAttribute('aria-label', t(el.dataset.name)));
  metric();
  updatePoint();
}
function clearResult() {
  $('#result').hidden = true;
  document.querySelectorAll('input').forEach(input => input.removeAttribute('aria-invalid'));
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.lang) translate(button.lang);
  if (button.id === 'theme') theme(button.getAttribute('aria-checked') === 'true');
  if (button.closest('#states')) metric();
  if (button.matches('.mark')) updatePoint();
});
$('#sample').onsubmit = e => e.preventDefault();
$('#sample').oninput = clearResult;
$('#check').onclick = () => {
  const weight = $('#weight').value;
  const reps = $('#reps').value;
  const validWeight = /^\d+([.,]\d+)?$/.test(weight) && Number.isFinite(Number(weight.replace(',', '.')));
  const validReps = /^\d+$/.test(reps) && Number.isSafeInteger(+reps) && +reps > 0;
  $('#weight').setAttribute('aria-invalid', String(!validWeight));
  $('#reps').setAttribute('aria-invalid', String(!validReps));
  const valid = validWeight && validReps;
  $('#result').hidden = false;
  $('#result').className = valid ? 'notice ok' : 'notice error';
  $('#result').dataset.label = valid ? 'valid' : 'invalid';
  $('#result').textContent = t($('#result').dataset.label);
};
$('#confirm').onclose = () => {
  if ($('#confirm').returnValue === 'reset') {
    $('#sample').reset();
    clearResult();
  }
  $('#confirm').returnValue = '';
};
translate(params.get('lang'));
theme(params.get('theme') === 'dark');
