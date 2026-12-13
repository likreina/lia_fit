// Самочувствие — отдельная сущность (аудит 1А.2, раздел 14.2), не часть цикла.
// Хранится по дням: настроение (mood), сон, энергия, болезненность мышц, стресс.
// Только на устройстве и в зашифрованной копии (vault), как и цикл. Цикл при необходимости читает эти данные.
export const WELL_KEY = 'lia_well';
// шкалы: 1 — плохо, 2 — средне, 3 — хорошо (для болезненности: 1 — сильная, 3 — нет)
export const SCALES = [
  ['sleep', 'Сон', ['плохо', 'средне', 'хорошо']],
  ['energy', 'Энергия', ['мало', 'средне', 'много']],
  ['sore', 'Мышцы', ['сильно болят', 'немного', 'не болят']],
  ['stress', 'Стресс', ['высокий', 'средний', 'низкий']],
];
const OK = new Set(['1', '2', '3']);
const MOOD_VALUES = new Set([...OK, '4']);
export function normWell(x) {
  const days = {};
  for (const [iso, d] of Object.entries(x?.days || {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !d || typeof d !== 'object') continue;
    const o = {};
    if (MOOD_VALUES.has(String(d.mood))) o.mood = String(d.mood);
    for (const [k] of SCALES) if (OK.has(String(d[k]))) o[k] = String(d[k]);
    if (typeof d.note === 'string' && d.note.trim()) o.note = d.note.slice(0, 300);
    if (Object.keys(o).length) days[iso] = o;
  }
  return {v: 1, days};
}
// Перенос: отметки самочувствия из старого формата (lia_cycle.days[*].mood) — один раз, без потерь.
// Уже записанное в новом хранилище важнее. Цикл не трогаем: старая копия остаётся до следующей правки.
export function migrateWell(cycle, well) {
  const w = normWell(well), days = {...w.days};
  for (const [iso, d] of Object.entries(cycle?.days || {})) if (d && MOOD_VALUES.has(String(d.mood)) && !days[iso]?.mood) days[iso] = {...(days[iso] || {}), mood: String(d.mood)};
  return {v: 1, days, migrated: true};
}
export function moodCount(well, from, to) {
  const out = {};
  for (const [iso, d] of Object.entries(well?.days || {})) if (iso >= from && iso <= to && d.mood) out[d.mood] = (out[d.mood] || 0) + 1;
  return out;
}
