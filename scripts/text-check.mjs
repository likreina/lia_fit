// Проверка текстов на запрещённые обороты из scripts/banned-phrases.txt.
// Смотрим русские тексты интерфейса: страницы, скрипты, словари. Запуск: node scripts/text-check.mjs
import {readFileSync, readdirSync} from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
export const PHRASES = read('scripts/banned-phrases.txt').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const FILES = ['index.html', 'app/index.html', 'assets/i18n/ru.txt', 'assets/i18n/content-ru.txt',
  ...readdirSync(new URL('assets/js/', root)).filter(f => f.endsWith('.js')).map(f => 'assets/js/' + f)];
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function check(files = FILES) {
  const hits = [];
  const res = PHRASES.map(p => [p, new RegExp(`(?<![а-яёa-z])${esc(p).replace(/ё/g, '[её]')}`, 'iu')]);
  for (const f of files) {
    read(f).split('\n').forEach((line, i) => {
      for (const [p, re] of res) if (re.test(line)) hits.push(`${f}:${i + 1}: «${p}» — ${line.trim().slice(0, 120)}`);
    });
  }
  return hits;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const h = check();
  console.log(h.length ? 'Запрещённые обороты:\n' + h.join('\n') : 'Тексты в порядке');
  process.exit(h.length ? 1 : 0);
}
