// Что анкета записывает в дневник — общее для сайта и приложения iPhone
import {changesForSport} from './sport-settings.js';
import {mySports} from './session.js';

/** initial — профиль на момент открытия анкеты; answers — ответы по видам спорта (Map id → поля) */
export function profileOps({initial = {}, saved, today, sex, by, h, goal, act, exp, mode, wgoal, sports = [], answers = new Map(), foodOnly = false}) {
  const p = {goal: goal || 'keep', act: +act, exp: exp || '', mode: mode || 'self', wgoal: +wgoal || 3, onb: saved || today};
  const prev = mySports(initial).map(x => x.id), changes = [];
  for (const [id, patch] of answers) changes.push(...changesForSport(initial, id, patch));
  if (sports.includes('strength')) changes.push(...changesForSport(initial, 'strength', {exp: p.exp, freq: p.wgoal, coach: p.mode === 'program'}));
  if (sex) p.sex = sex;
  if (by) p.by = by;
  if (h) p.h = h;
  if (foodOnly) for (const k of ['exp', 'mode', 'wgoal']) delete p[k];
  const ops = [...(foodOnly ? [] : [{t: 'sport-settings', add: sports.filter(id => !prev.includes(id)), remove: prev.filter(id => !sports.includes(id)), changes}]), {t: 'prof', p}];
  return {p, ops};
}
