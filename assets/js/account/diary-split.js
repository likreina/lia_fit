// Дневник в аккаунте (смешанный вариант): что лежит открыто, а что шифруется.
// Открыто (только для владельца по правилам базы) — всё содержимое data.json, кроме сейфа
// profile.vault. Сейф уходит отдельно, в колонку secret, зашифрованный ключом дневника.
import {fail} from './request.js';

const copy = x => JSON.parse(JSON.stringify(x));

/** Дневник → {data, secret} для таблицы diaries. */
export function toRow(diary) {
  if (!diary || typeof diary !== 'object' || !Array.isArray(diary.workouts)) throw fail('bad_data');
  const data = copy({v: 2, workouts: diary.workouts, body: diary.body || [], muscles: diary.muscles || {}, machines: diary.machines || [],
    profile: diary.profile || {}, food: diary.food || [], water: diary.water || {}});
  const secret = data.profile.vault ?? null;
  delete data.profile.vault;
  return {data, secret};
}

/** Запись из базы → дневник в том же виде, что отдаёт github.js. */
export function fromRow(row) {
  if (!row?.data || !Array.isArray(row.data.workouts)) throw fail('bad_data');
  const {workouts, body = null, muscles = null, machines = null, profile = null, food = null, water = null} = copy(row.data);
  return {workouts, body, muscles, machines, profile: row.secret ? {...profile, vault: copy(row.secret)} : profile, food, water};
}

// jsonb не хранит порядок ключей: сравнение прочитанного с отправленным — по содержимому
const canonical = x => Array.isArray(x) ? x.map(canonical)
  : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canonical(x[k])])) : x;
export const sameContent = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
