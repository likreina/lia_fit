import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {applyIcons, BRAND_RED} from '../../mobile/native.mjs';

const shim = readFileSync(new URL('../../mobile/native-save.js', import.meta.url), 'utf8');

// Окружение страницы в приложении: ссылка, FileReader и мост Capacitor с записью вызовов.
function page({nativePlatform = true, shareError = null} = {}) {
  const calls = [], listeners = [];
  class A {
    constructor(attrs = {}) { this.attrs = attrs; this.href = attrs.href || ''; this.clicked = 0; }
    hasAttribute(n) { return n in this.attrs; }
    getAttribute(n) { return this.attrs[n] ?? null; }
    closest() { return this; }
  }
  A.prototype.click = function () { this.clicked++; };
  const win = {
    HTMLAnchorElement: A,
    document: {addEventListener: (type, fn, capture) => listeners.push({type, fn, capture})},
    fetch: async href => ({blob: async () => ({href})}),
    FileReader: class { readAsDataURL(b) { this.result = 'data:application/json;base64,' + Buffer.from(b.href).toString('base64'); this.onload(); } },
    console: {error: (...a) => calls.push(['error', ...a])},
    Capacitor: {
      isNativePlatform: () => nativePlatform,
      nativePromise: async (plugin, method, options) => {
        calls.push([plugin, method, options]);
        if (plugin === 'Filesystem') return {uri: 'file:///cache/' + options.path};
        if (shareError) throw shareError;
        return {};
      },
    },
  };
  win.window = win;
  vm.runInNewContext(shim, win);
  return {win, A, calls, listeners};
}
const settle = () => new Promise(r => setTimeout(r, 0));

test('приложение: ссылка download пишет файл во временную папку и открывает «Поделиться»', async () => {
  const {win, A, calls} = page();
  const a = new A({download: 'lia-fit-2026-12-25.json', href: 'blob:capacitor://localhost/1'});
  a.click();
  await settle(); await settle();
  assert.equal(a.clicked, 0);
  assert.deepEqual(calls[0].slice(0, 2), ['Filesystem', 'writeFile']);
  assert.equal(calls[0][2].path, 'lia-fit-2026-12-25.json');
  assert.equal(calls[0][2].directory, 'CACHE');
  assert.equal(Buffer.from(calls[0][2].data, 'base64').toString(), 'blob:capacitor://localhost/1');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1])), ['Share', 'share', {title: 'lia-fit-2026-12-25.json', files: ['file:///cache/lia-fit-2026-12-25.json']}]);
  assert.equal(win.__strebivoNativeSave, true);
});

test('приложение: обычные ссылки и закрытое без выбора меню не мешают', async () => {
  const {A, calls} = page({shareError: new Error('Share canceled')});
  const plain = new A({href: 'https://strebivo.com/'});
  plain.click();
  assert.equal(plain.clicked, 1);
  new A({download: 'r.pdf', href: 'blob:x'}).click();
  await settle(); await settle();
  assert.equal(calls.filter(c => c[0] === 'error').length, 0);
});

test('браузер: без моста Capacitor скачивание не трогается', () => {
  const {A, listeners} = page({nativePlatform: false});
  const a = new A({download: 'f.json', href: 'blob:x'});
  a.click();
  assert.equal(a.clicked, 1);
  assert.equal(listeners.length, 0);
});

test('имя файла не выходит из временной папки', () => {
  const {win} = page();
  assert.equal(win.StrebivoNativeSave.safeName('../../a/b.json'), '.. .. a b.json');
  assert.equal(win.StrebivoNativeSave.safeName('..'), 'strebivo-file');
  assert.equal(win.StrebivoNativeSave.safeName('Отчёт: март.pdf'), 'Отчёт март.pdf');
});

test('значки STREBIVO ложатся в шаблоны iPhone и Android', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'strebivo-icons-'));
  try {
    const ios = join(dir, 'ios/App/App/Assets.xcassets/AppIcon.appiconset'), res = join(dir, 'android/app/src/main/res');
    await mkdir(ios, {recursive: true});
    await writeFile(join(ios, 'AppIcon-512@2x.png'), 'capacitor');
    await mkdir(join(res, 'values'), {recursive: true});
    await writeFile(join(res, 'values/ic_launcher_background.xml'), '<resources>\n<color name="ic_launcher_background">#FFFFFF</color>\n</resources>');
    for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
      await mkdir(join(res, 'mipmap-' + d), {recursive: true});
      for (const f of ['ic_launcher', 'ic_launcher_round', 'ic_launcher_foreground']) await writeFile(join(res, `mipmap-${d}/${f}.png`), 'capacitor');
    }
    const own = new URL('../../mobile/resources/', import.meta.url);
    // Источник значков — настоящие файлы из mobile/resources.
    const {cp} = await import('node:fs/promises');
    await cp(own, join(dir, 'resources'), {recursive: true});
    await applyIcons('ios', dir);
    await applyIcons('android', dir);
    assert.deepEqual(await readFile(join(ios, 'AppIcon-512@2x.png')), await readFile(new URL('ios/AppIcon-512@2x.png', own)));
    assert.deepEqual(await readFile(join(res, 'mipmap-xxxhdpi/ic_launcher_round.png')), await readFile(new URL('android/ic_launcher-xxxhdpi.png', own)));
    assert.match(await readFile(join(res, 'values/ic_launcher_background.xml'), 'utf8'), new RegExp(BRAND_RED));
    await assert.rejects(applyIcons('web', dir));
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
