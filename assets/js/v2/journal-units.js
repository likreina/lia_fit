// Форматируем только значения, которые создал журнал. Имена и заметки сюда не передаются.
import {fmt, secT} from '../core.js';
import {getLang} from '../i18n.js';
import {fmtDist, fmtDur, mmss} from '../session.js';

const UNIT = {
  ru: {h:'ч',min:'мин',km:'км',m:'м',pool:'бассейн',pace:'темп',swimPace:'на 100 м',runPace:'мин/км'},
  en: {h:'h',min:'min',km:'km',m:'m',pool:'pool',pace:'pace',swimPace:'per 100 m',runPace:'min/km'},
  de: {h:'Std.',min:'Min.',km:'km',m:'m',pool:'Becken',pace:'Tempo',swimPace:'pro 100 m',runPace:'Min./km'},
};
const units = () => UNIT[getLang()] || UNIT.ru;

export function journalDuration(seconds, sport) {
  // Сохраняем округление силовых и формат времени циклических видов из session.js.
  const display = fmtDur(seconds, sport), u = units();
  if (sport !== 'strength' || u === UNIT.ru) return display;
  return display.replace(/^(\d+) ч(?: (\d+) мин)?$/, (_, h, min) => min ? `${h} ${u.h} ${min} ${u.min}` : `${h} ${u.h}`)
    .replace(/^(\d+) мин$/, (_, min) => `${min} ${u.min}`);
}

export function journalHoldDuration(seconds) {
  const display = secT(seconds), u = units();
  // Unlike totals, set holds retain seconds; replace unit tokens without
  // letting the translation template trim a separating space.
  return u === UNIT.ru ? display : display.replace(' мин', ' ' + u.min).replace(/ с$/, ' s');
}

export function journalDistance(metres, sport) {
  const u = units();
  return fmtDist(metres, sport).replace(/ (км|м)$/, (_, unit) => ' ' + (unit === 'м' ? u.m : u.km));
}

export const journalKilometres = km => `${fmt(km)} ${units().km}`;

export function journalDistanceNote(metres, sport, pool, pace) {
  const u = units(), distance = journalDistance(metres, sport);
  return distance + (pool ? ` (${u.pool} ${pool} ${u.m})` : '') +
    (pace ? ` · ${u.pace} ${mmss(pace)} ${sport === 'swim' ? u.swimPace : u.runPace}` : '');
}
