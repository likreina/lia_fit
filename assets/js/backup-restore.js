// F2 · Замена дневника резервной копией: разбор и проверка файла, предпросмотр.
// Запись — атомарной транзакцией (restore-tx.js); здесь ничего не пишется.
import {backupWorkouts} from './backup-ids.js';
import {backupOk} from './backup-validate.js';

const LOCAL = ['cycle', 'well', 'supps', 'health'];

/** Разбирает и проверяет файл копии целиком. Бросает ошибку, если это не копия или её нельзя безопасно прочитать. */
export function readBackup(raw, existing = []) {
  if (!backupOk(raw)) throw new Error('Not a backup');
  const d = Array.isArray(raw) ? raw : raw.workouts;
  const obj = Array.isArray(raw) ? {} : raw;
  const op = {t: 'all', list: backupWorkouts(d, existing),
    body: Array.isArray(obj.body) ? obj.body : null,
    muscles: obj.muscles && typeof obj.muscles === 'object' ? obj.muscles : null,
    machines: Array.isArray(obj.machines) ? obj.machines : null,
    profile: obj.profile, food: Array.isArray(obj.food) ? obj.food : undefined, water: obj.water};
  const lc = obj.local && typeof obj.local === 'object' ? obj.local : {};
  const local = Object.fromEntries(LOCAL.filter(k => lc[k]).map(k => [k, lc[k]]));
  return {op, local};
}

/**
 * Предпросмотр: что сейчас и что будет после замены. Строки — разделы дневника; отдельно — неотправленные правки,
 * облако и отмена. t — перевод с подстановками.
 */
export function restorePreview({state, parsed, unsynced, connected}, t) {
  const {op, local} = parsed;
  const n = x => Array.isArray(x) ? x.length : x && typeof x === 'object' ? Object.keys(x).length : 0;
  const rows = [
    [t('Тренировки'), n(state.workouts), n(op.list)],
    op.body ? [t('Замеры тела'), n(state.body), n(op.body)] : null,
    op.food ? [t('Записи питания'), n(state.food), n(op.food)] : null,
    op.profile ? [t('Программы'), n(state.profile?.programs), n(op.profile.programs)] : null,
  ].filter(Boolean);
  const notes = [];
  if (unsynced) notes.push(t('Изменений, ещё не отправленных в облако: {0}. Они войдут в точку отмены.', unsynced));
  if (Object.keys(local).length) notes.push(t('На устройстве заменятся разделы: {0}.', Object.keys(local).length));
  if (connected) notes.push(t('Дневник в облаке заменится при синхронизации; если его успеют изменить на другом устройстве, замена не отправится без твоего решения.'));
  notes.push(t('Вернуть прежний дневник можно в течение суток, правки после замены сохранятся.'));
  return {title: t('Заменить дневник копией?'), effect: notes.join(' '), rows};
}
