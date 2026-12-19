import {deviceEraseWord} from '../device-erase-journal.js';

const COPY = {
  ru: {
    title: 'Удалить данные с устройства?',
    effect: 'Удалятся только локальные данные выбранного дневника в этом браузере. Другие дневники и данные в GitHub останутся.',
    media: 'Фото, видео и черновики не входят в копию дневника.',
    pending: 'Неотправленные изменения исчезнут с устройства. Перед удалением проверь резервную копию.',
    skipBackup: 'Продолжить без копии', confirmPending: 'Понимаю, что неотправленные изменения будут удалены',
    backup: 'Скачать копию', backupError: 'Не удалось скачать копию.',
    label: 'Для подтверждения введи УДАЛИТЬ', cancel: 'Отмена',
    erase: 'Удалить с устройства', error: 'Не удалось завершить удаление. Проверь состояние дневника перед повтором.',
  },
  en: {
    title: 'Delete data from this device?',
    effect: 'Only this diary’s local data in this browser will be deleted. Other diaries and data on GitHub will remain.',
    media: 'The diary backup does not include photos, videos or drafts.',
    pending: 'Unsynced changes will be removed from this device. Check your backup before deleting.',
    skipBackup: 'Continue without a backup', confirmPending: 'I understand that unsynced changes will be removed',
    backup: 'Download backup', backupError: 'Could not download a backup.',
    label: 'Type DELETE to confirm', cancel: 'Cancel',
    erase: 'Delete from this device', error: 'Could not finish deleting. Check the diary’s status before trying again.',
  },
  de: {
    title: 'Daten von diesem Gerät löschen?',
    effect: 'Nur lokale Daten des ausgewählten Tagebuchs in diesem Browser werden gelöscht. Andere Tagebücher und die Daten auf GitHub bleiben erhalten.',
    media: 'Die Sicherung enthält keine Fotos, Videos oder Entwürfe.',
    pending: 'Nicht synchronisierte Änderungen werden von diesem Gerät entfernt. Prüfe vor dem Löschen deine Sicherung.',
    skipBackup: 'Ohne Sicherung fortfahren', confirmPending: 'Ich verstehe, dass nicht synchronisierte Änderungen gelöscht werden',
    backup: 'Sicherung herunterladen', backupError: 'Die Sicherung konnte nicht heruntergeladen werden.',
    label: 'Gib zur Bestätigung LÖSCHEN ein', cancel: 'Abbrechen',
    erase: 'Von diesem Gerät löschen', error: 'Das Löschen konnte nicht abgeschlossen werden. Prüfe den Zustand des Tagebuchs vor einem erneuten Versuch.',
  },
};

let sequence = 0;

// No storage access. The caller captures and revalidates the selected scope in
// each callback. Only an explicit true from erase confirms completed deletion.
export function bindDeviceEraseDialog({doc = document, locale, downloadBackup, erase}) {
  let active = null;
  const element = (tag, label, className) => {
    const el = doc.createElement(tag);
    if (label) el.textContent = label;
    if (className) el.className = className;
    return el;
  };
  const button = (label, style) => {
    const el = element('button', label, style);
    el.type = 'button';
    return el;
  };
  return function openDeviceErase({opener = doc.activeElement, scope, diaryName, hasPending}) {
    if (active || typeof scope !== 'string' || !scope || typeof hasPending !== 'boolean') return false;
    const language = locale().split(/[-_]/)[0];
    const word = deviceEraseWord(language) ?? deviceEraseWord('ru');
    const copy = Object.hasOwn(COPY,language) ? COPY[language] : COPY.ru;
    const id = 'device-erase-' + ++sequence;
    const dialog = element('dialog', '', 'ds device-erase-sheet');
    const title = element('h2', copy.title);
    const diary = element('p', diaryName);
    const effect = element('p', copy.effect, 'note');
    const status = element('p', '', 'note');
    const backup = button(copy.backup, 'ghost');
    const cancel = button(copy.cancel, 'ghost');
    const remove = button(copy.erase, 'danger device-erase-confirm');
    const controls = element('div', '', 'device-erase-actions');
    const label = element('label', copy.label);
    const input = element('input');
    title.id = id + '-title';
    effect.id = id + '-effect';
    input.id = id + '-word';
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    label.htmlFor = input.id;
    input.setAttribute('autocapitalize', 'off');
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.setAttribute('aria-describedby', effect.id);
    status.setAttribute('role', 'status');
    controls.append(cancel, remove);
    dialog.append(title, diary, effect);
    if (hasPending) {
      const pending = element('p', copy.pending, 'note');
      pending.id = id + '-pending';
      dialog.setAttribute('aria-describedby', effect.id + ' ' + pending.id);
      dialog.append(pending);
    }
    const check = (suffix, text) => {
      const line = element('label', '', 'device-erase-check');
      const box = element('input');
      box.id = id + suffix;
      box.type = 'checkbox';
      line.htmlFor = box.id;
      line.append(box, element('span', text));
      return [line, box];
    };
    const [skipLine, skip] = check('-skip', copy.skipBackup);
    const [pendingLine, pending] = check('-loss', copy.confirmPending);
    dialog.append(backup, element('p', copy.media, 'note'), skipLine);
    if (hasPending) dialog.append(pendingLine);
    dialog.append(label, input, controls, status);

    let busy = false, backupSaved = false;
    const typed = () => input.value === word;
    const choicesReady = () => (backupSaved || skip.checked === true) &&
      (!hasPending || pending.checked === true);
    const update = () => {
      backup.disabled = busy;
      cancel.disabled = busy;
      input.readOnly = busy;
      skipLine.hidden = backupSaved;
      skip.disabled = busy || backupSaved;
      pending.disabled = busy;
      remove.disabled = busy || !typed() || !choicesReady();
      dialog.setAttribute('aria-busy', String(busy));
    };
    const doOperation = async (work, error, onFailure) => {
      if (busy || !dialog.open) return;
      busy = true;
      status.textContent = '';
      update();
      try {
        if (await work() === true) return true;
      } catch {
        // Keep this dialog open. Never expose an underlying storage/sync error.
      } finally {
        busy = false;
        update();
      }
      status.textContent = error;
      onFailure?.();
      return false;
    };
    backup.addEventListener('click', async () => {
      if (await doOperation(() => downloadBackup(scope), copy.backupError)) {
        backupSaved = true;
        update();
      }
      if (dialog.open && !busy) backup.focus({preventScroll: true});
    });
    cancel.addEventListener('click', () => { if (!busy) dialog.close(); });
    remove.addEventListener('click', async () => {
      if (!typed() || !choicesReady()) return;
      // Captured choices are not a storage lease. The caller has to compare
      // actual queue/current scope against its own confirmed source revision.
      const choices = Object.freeze({
        locale: deviceEraseWord(language) ? language : 'ru', typed: input.value,
        backup: Object.freeze(backupSaved ? {choice:'saved',exportSucceeded:true}
          : {choice:'skip',explicitSkip:true}), acceptedPending: hasPending && pending.checked === true
      });
      if (await doOperation(() => erase(scope, choices), copy.error, () => {
        // A failed attempt cannot be repeated on a second click or key repeat.
        input.value = '';
        update();
        input.focus({preventScroll: true});
      })) dialog.close();
    });
    input.addEventListener('input', update);
    skip.addEventListener('change', update);
    pending.addEventListener('change', update);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
    });
    dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    dialog.addEventListener('close', () => {
      active = null;
      dialog.remove();
      if (opener?.isConnected) opener.focus({preventScroll: true});
    });
    update();
    doc.body.append(dialog);
    active = dialog;
    try {
      dialog.showModal();
    } catch (error) {
      active = null;
      dialog.remove();
      throw error;
    }
    cancel.focus({preventScroll: true});
    return true;
  };
}
