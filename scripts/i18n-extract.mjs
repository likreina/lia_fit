// Достаёт русские строки из исходников JS: литералы '…', "…" и шаблоны `…${x}…` (→ {0}, с вложенными
// шаблонами), режет по HTML-тегам — так, как их увидит DOM. Печатает JSON-список.
import {readFileSync} from 'node:fs';
const CYR = /[А-Яа-яЁё]/, out = new Set();
const push = s => { for (const m of s.matchAll(/(?:aria-label|placeholder|title|alt)="([^"]*)"/g)) push(m[1]); for (let p of s.split(/<[^>]*>|&[a-z]+;|\\n/)) { p = p.replace(/\s+/g, ' ').trim(); if (CYR.test(p.replace(/\{\d+\}/g, ''))) { let k = 0; out.add(p.replace(/\{\d+\}/g, () => `{${k++}}`)); } } };
function scan(src) {
  let i = 0;
  const n = src.length;
  // возвращает текст шаблона с {n} вместо ${…}; вложенные шаблоны и строки внутри ${} тоже собираются
  function template() { // i указывает после `
    let txt = '', k = 0;
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') { txt += src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; code(1); txt += `{${k++}}`; continue; }
      txt += src[i++];
    }
    i++;
    push(txt);
  }
  function str(q) { let s = ''; while (i < n && src[i] !== q && src[i] !== '\n') { if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; } s += src[i++]; } i++; push(s); }
  function code(stopDepth) { // до закрывающей } при stopDepth=1, иначе до конца
    let depth = stopDepth ? 1 : 0, prev = '';
    while (i < n) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; if (i < 2) i = n; continue; }
      if (c === '`') { i++; template(); prev = 'x'; continue; }
      if (c === "'" || c === '"') { i++; str(c); prev = 'x'; continue; }
      if (c === '/' && /[(,=:[!&|?{};+\-*%<>~^]|^$|return$/.test(prev)) { // регулярное выражение
        i++; let cls = false;
        while (i < n && (src[i] !== '/' || cls) && src[i] !== '\n') { if (src[i] === '\\') i++; else if (src[i] === '[') cls = true; else if (src[i] === ']') cls = false; i++; }
        i++; while (/[a-z]/.test(src[i] || '')) i++; prev = 'x'; continue;
      }
      if (c === '{') depth++;
      if (c === '}') { depth--; if (stopDepth && depth === 0) { i++; return; } }
      if (!/\s/.test(c)) prev = /[A-Za-z0-9_$]/.test(c) ? (/[A-Za-z]/.test(c) && src.slice(i - 5, i + 1) === 'return' ? 'return' : 'x') : c;
      i++;
    }
  }
  code(0);
}
for (const f of process.argv.slice(2)) scan(readFileSync(f, 'utf8'));
console.log(JSON.stringify([...out].sort()));
