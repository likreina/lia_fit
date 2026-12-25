// Дневник в аккаунте вместо data.json: те же getRemote/putRemote, что у github.js, поэтому очередь,
// конфликты и замена копией в diary-persistence.js работают без изменений. «Ключ» здесь — ключ дневника:
// им vault.js запирает личные поля, сервер его не видит.
import {fail} from './request.js';
import {toRow, fromRow, sameContent} from './diary-split.js';
import {newDataKey, newRecoveryCode, wrapDataKey, unwrapDataKey, encodeKey, decodeKey} from './diary-keys.js';

export const ON = 'lia_acc';   // чей аккаунт хранит дневник этого устройства (id пользователя)
export const DK = 'lia_dk';    // ключ дневника

// Нет сеанса — для diary-persistence это «войди снова», а не обрыв сети.
const guard = p => p.catch(e => { if (e.code === 'signed_out' || e.refreshLost) e.status = 401; throw e; });

export function createDiaryAccount({auth, cloud, storage, iterations}) {
  const on = () => !!storage.getItem(ON);
  // дневник этого устройства никогда не уходит в другую учётную запись
  const own = () => { if (auth.user()?.id !== storage.getItem(ON)) throw Object.assign(fail('signed_out'), {status: 401}); };
  const keepOn = key => { storage.setItem(DK, key); storage.setItem(ON, auth.user().id); };

  async function getRemote(key, knownSha) {
    own();
    if (knownSha) {
      const ver = await guard(cloud.version());
      if (ver != null && String(ver) === knownSha) return {unchanged: true, sha: knownSha};
    }
    const row = await guard(cloud.load());
    if (!row) return {data: null, sha: null};
    return {data: fromRow(row), sha: String(row.ver)};
  }
  async function putRemote(key, state, sha) {
    own();
    // запись без известной версии затёрла бы чужое
    if (!sha) throw fail('no_diary');
    return String(await guard(cloud.save(toRow(state), Number(sha))));
  }

  /** Есть ли в аккаунте дневник. */
  const exists = async () => (await guard(cloud.version())) != null;

  /**
   * Перенос. upload(diary) — свежий полный дневник, личные поля уже заперты новым ключом (profile.vault).
   * Флаг переключения ставится только после того, как запись прочитана обратно и совпала.
   */
  function prepareMove() {
    const raw = newDataKey(), key = encodeKey(raw), code = newRecoveryCode();
    return {
      key, code,
      async upload(diary) {
        const row = toRow(diary), key_wrap = await wrapDataKey(raw, code, {iterations});
        await guard(cloud.save({...row, key_wrap}, null));
        const back = await guard(cloud.load());
        if (!back || !sameContent(back.data, row.data) || !sameContent(back.secret, row.secret)) throw fail('verify_failed');
        keepOn(key);
      },
    };
  }

  /** Новое устройство: ключ дневника достаётся кодом восстановления. */
  async function unlock(code) {
    const row = await guard(cloud.load());
    if (!row) throw fail('no_diary');
    keepOn(encodeKey(await unwrapDataKey(row.key_wrap, code)));
  }

  /** Новый код восстановления на устройстве, где ключ уже есть. */
  async function renewCode() {
    own();
    const stored = storage.getItem(DK);
    if (!stored) throw fail('bad_key');
    const code = newRecoveryCode(), key_wrap = await wrapDataKey(decodeKey(stored), code, {iterations});
    const ver = await guard(cloud.version());
    if (ver == null) throw fail('no_diary');
    await guard(cloud.save({key_wrap}, ver));
    return code;
  }

  return {on, user: () => auth.user(), getRemote, putRemote, exists, prepareMove, unlock, renewCode};
}
