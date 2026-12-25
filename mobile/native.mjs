// Свои значки STREBIVO в папках ios/ и android/, которые создаёт `npx cap add`.
// Запускать после `npx cap add …` и до сборки: node native.mjs ios (или android).
import {access, copyFile, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)).replace(/\/$/, '');
export const BRAND_RED = '#D62D20';
const DPI = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

async function put(from, to) {
  await access(to); // файл должен быть в шаблоне Capacitor: иначе путь в шаблоне поменялся и значок молча не встанет
  await copyFile(from, to);
}

export async function applyIcons(platform, dir = here) {
  const res = `${dir}/resources`;
  if (platform === 'ios') {
    await put(`${res}/ios/AppIcon-512@2x.png`, `${dir}/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`);
    return;
  }
  if (platform !== 'android') throw new Error('Платформа: ios или android');
  const main = `${dir}/android/app/src/main/res`;
  for (const d of DPI) {
    await put(`${res}/android/ic_launcher-${d}.png`, `${main}/mipmap-${d}/ic_launcher.png`);
    await put(`${res}/android/ic_launcher-${d}.png`, `${main}/mipmap-${d}/ic_launcher_round.png`);
    await put(`${res}/android/ic_launcher_foreground-${d}.png`, `${main}/mipmap-${d}/ic_launcher_foreground.png`);
  }
  const color = `${main}/values/ic_launcher_background.xml`, xml = await readFile(color, 'utf8');
  const next = xml.replace(/(<color name="ic_launcher_background">)[^<]*(<\/color>)/, `$1${BRAND_RED}$2`);
  if (next === xml && !xml.includes(BRAND_RED)) throw new Error('Не нашёлся цвет фона значка Android');
  await writeFile(color, next);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await applyIcons(process.argv[2]);
  console.log('Значки STREBIVO: ' + process.argv[2]);
}
