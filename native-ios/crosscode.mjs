// Готовит native-ios/Resources для сборки в CrossCode: всё, что лежит в папке, попадает в корень приложения.
import {copyFileSync, cpSync, mkdirSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from './build-core.mjs';

const at = path => fileURLToPath(new URL(path, import.meta.url));

export const prepare = async out => {
  rmSync(out, {recursive: true, force: true});
  mkdirSync(out, {recursive: true});
  await bundle(join(out, 'core.js'));
  for (const weight of ['Regular', 'Medium', 'SemiBold', 'Bold']) copyFileSync(at(`App/Fonts/Inter-${weight}.ttf`), join(out, `Inter-${weight}.ttf`));
  cpSync(at('../assets/img/ex'), join(out, 'ex'), {recursive: true});
  cpSync(at('../assets/img/guide/ru'), join(out, 'ru'), {recursive: true});
  // значок один, крупный: iPhone сам уменьшает его до нужного размера
  copyFileSync(at('App/Assets.xcassets/AppIcon.appiconset/icon.png'), join(out, 'AppIcon60x60@3x.png'));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await prepare(at('Resources'));
  console.log('Готово: native-ios/Resources');
}
