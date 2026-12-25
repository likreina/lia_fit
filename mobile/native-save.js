// Скачивание файлов внутри приложения (iPhone и Android).
// Сайт сохраняет копию, Excel и PDF ссылкой с атрибутом download. В приложении Capacitor
// такая ссылка ничего не делает: оболочка не обрабатывает загрузки (WebViewDelegationHandler в
// @capacitor/ios 9.2.1 без WKDownloadDelegate). Поэтому здесь файл пишется во временную папку
// приложения и открывается системное меню «Поделиться»: «Сохранить в Файлы», AirDrop, почта.
// В браузере файл не подключается (mobile/prepare.mjs добавляет его только в сборку приложения).
(function (root) {
  'use strict';

  const cap = () => root.Capacitor;
  const native = () => !!cap()?.isNativePlatform?.();
  const canceled = e => /cancel/i.test(String(e?.message || e?.errorMessage || e || ''));

  // Только буквы, цифры, пробел, точка, дефис и подчёркивание: имя становится путём во временной папке.
  function safeName(name) {
    const visible = [...String(name || '')].map(ch => ch.charCodeAt(0) < 32 ? ' ' : ch).join('');
    const clean = visible.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    return clean && !/^\.+$/.test(clean) ? clean.slice(0, 120) : 'strebivo-file';
  }

  function base64(blob) {
    return new Promise((resolve, reject) => {
      const r = new root.FileReader();
      r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }

  async function saveBlob(blob, name) {
    const C = cap(), path = safeName(name);
    const {uri} = await C.nativePromise('Filesystem', 'writeFile', {path, data: await base64(blob), directory: 'CACHE'});
    try {
      await C.nativePromise('Share', 'share', {title: path, files: [uri]});
    } catch (e) {
      if (!canceled(e)) throw e;
    }
  }

  async function saveLink(a) {
    const name = a.getAttribute('download') || a.href.split('/').pop();
    try {
      const blob = await (await root.fetch(a.href)).blob();
      await saveBlob(blob, name);
    } catch (e) {
      // Нового текста на экране нет: словари ведёт отдельная задача. Причина — в журнале Safari/Xcode.
      root.console.error('STREBIVO: файл не сохранён', e);
    }
  }

  const fileLink = a => !!a && a.hasAttribute('download') && /^(blob|data):/.test(a.href || '');

  function install() {
    if (!native() || root.__strebivoNativeSave) return false;
    root.__strebivoNativeSave = true;
    const proto = root.HTMLAnchorElement.prototype, click = proto.click;
    // Сайт вызывает a.click() в коде, иногда у ссылки вне страницы, поэтому перехват — в самом click().
    proto.click = function () {
      if (fileLink(this)) { saveLink(this); return; }
      return click.call(this);
    };
    // Нажатие пальцем на ссылку со страницы.
    root.document.addEventListener('click', e => {
      const a = e.target?.closest?.('a');
      if (!fileLink(a)) return;
      e.preventDefault();
      saveLink(a);
    }, true);
    return true;
  }

  root.StrebivoNativeSave = {install, safeName, saveBlob};
  install();
})(globalThis);
