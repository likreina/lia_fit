// Проверка словарей: в каждом переводе столько же строк, сколько в ru.txt, и те же подстановки {0}, {1}…
// Запуск: node scripts/i18n-check.mjs (его же вызывает модульный тест)
import {readFileSync, readdirSync} from 'node:fs';
const dir = new URL('../assets/i18n/', import.meta.url);
const lines = f => readFileSync(new URL(f, dir), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'));
const ph = s => (s.match(/\{\d\}/g) || []).sort().join('');
export function check() {
  const errs = [];
  for (const [src, re] of [['ru.txt', /^[a-z]{2}\.txt$/], ['content-ru.txt', /^content-[a-z]{2}\.txt$/]]) {
    const S = lines(src);
    for (const f of readdirSync(dir).filter(f => re.test(f) && f !== src)) {
      const T = lines(f);
      if (T.length !== S.length) { errs.push(`${f}: ${T.length} строк, а в ${src} — ${S.length}`); }
      const n = Math.min(T.length, S.length);
      for (let i = 0; i < n; i++) {
        if (ph(S[i]) !== ph(T[i])) { errs.push(`${f}:${i + 1}: подстановки не совпадают — «${S[i]}» → «${T[i]}»`); if (errs.length > 20) return errs; }
      }
    }
  }
  return errs;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const e = check();
  console.log(e.length ? e.join('\n') : 'Словари в порядке');
  process.exit(e.length ? 1 : 0);
}
