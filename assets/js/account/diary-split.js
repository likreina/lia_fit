// Дневник в аккаунте (смешанный вариант): что лежит открыто, а что шифруется.
// Открыто (только для владельца по правилам базы) — всё содержимое data.json, кроме сейфа
// profile.vault. Сейф из data.json зашифрован ключом GitHub (vault.js), поэтому при переносе
// он расшифровывается на устройстве и шифруется заново ключом дневника (diary-keys.js).
import {fail} from './request.js';
import {newDataKey, newRecoveryCode, wrapDataKey, sealSecret} from './diary-keys.js';

const copy = x => JSON.parse(JSON.stringify(x));

/** data.json → открытая часть для таблицы diaries.data (без сейфа). */
export function openPart(diary) {
  if (!diary || typeof diary !== 'object' || !Array.isArray(diary.workouts)) throw fail('bad_data');
  const data = copy(diary);
  if (data.profile && typeof data.profile === 'object') delete data.profile.vault;
  return data;
}

/**
 * Перенос дневника из data.json в аккаунт. Ничего не отправляет и ничего не меняет на месте:
 * возвращает запись для базы, ключ дневника (оставить на устройстве) и код восстановления
 * (показать владельцу один раз). unseal — vault.unseal, привязанный к ключу GitHub.
 */
export async function prepareMove(diary, {unseal, now = Date.now, code = newRecoveryCode(), iterations} = {}) {
  const data = openPart(diary);
  const old = diary.profile?.vault;
  let values = {};
  if (old && old.c) {
    if (typeof unseal !== 'function') throw fail('vault_locked');
    try { values = await unseal(old); } catch (e) { throw fail('vault_locked'); }
  }
  const key = newDataKey();
  const secret = Object.keys(values).length ? await sealSecret(key, values, old?.ts || now()) : null;
  return {row: {data, secret, key_wrap: await wrapDataKey(key, code, {iterations})}, key, code};
}

/** Запись из базы → дневник в прежнем виде (без сейфа; личные данные открываются ключом отдельно). */
export function fromRow(row) {
  if (!row?.data || !Array.isArray(row.data.workouts)) throw fail('bad_data');
  return copy(row.data);
}
