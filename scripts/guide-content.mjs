// Тексты раздела «Гид»: из трёх файлов владельца в assets/js/guide/content-<язык>.js.
// Запуск: node scripts/guide-content.mjs <ru.md> <en.md> <de.md>
// Тексты берутся слово в слово (кроме «кг» в таблице статьи 6 и двух фраз с названием GitHub, см. ниже). Не выводятся: SEO и GEO, оглавление и таблицы для дизайнера,
// строки с «⚑» и предложения про отметку «до отказа», пока её нет в приложении (статьи 14 и 15).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';

const L = {
  ru: {cats: ['Рубрика «Как пользоваться»', 'Рубрика «Как прогрессировать»', 'Рубрика «Тренировки и восстановление»', 'Частые вопросы'],
    sub: 'Подзаголовок', diary: 'В дневнике.', diaryTitle: 'В дневнике', alt: 'Иллюстрация', short: 'Коротко', related: 'Связанные', mark: 'до отказа', kg: 'кг',
    github: [['Данные в GitHub и на других устройствах останутся.', 'Синхронизированная копия и данные на других устройствах останутся.'], ['Ключ GitHub вводи', 'Ключ доступа вводи']]},
  en: {cats: ['Topic “How to use”', 'Topic “How to progress”', 'Topic “Training and recovery”', 'FAQ'],
    sub: 'Subtitle', diary: 'In the diary.', diaryTitle: 'In the diary', alt: 'Illustration', short: 'In short', related: 'Related', mark: 'to failure', kg: 'kg',
    github: [['Data in GitHub and on other devices stays.', 'The synced copy and data on other devices stay.'], ['your GitHub key', 'your access key']]},
  de: {cats: ['Rubrik „So funktioniert\'s“', 'Rubrik „So machst du Fortschritte“', 'Rubrik „Training und Erholung“', 'Häufige Fragen'],
    sub: 'Untertitel', diary: 'Im Tagebuch.', diaryTitle: 'Im Tagebuch', alt: 'Illustration', short: 'Kurz gesagt', related: 'Verwandte Texte', mark: 'bis zum Muskelversagen', kg: 'kg',
    github: [['Daten in GitHub und auf anderen Geräten bleiben erhalten.', 'Die synchronisierte Kopie und die Daten auf anderen Geräten bleiben erhalten.'], ['Den GitHub-Schlüssel', 'Den Zugriffsschlüssel']]},
};
export const ORDER = {use: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 37, 38, 39], progress: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23],
  recovery: [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36], faq: [24]};
const HIDE_MARK = new Set([14, 15]);
const catOf = n => Object.keys(ORDER).find(k => ORDER[k].includes(n));
const fail = m => { throw new Error(m); };

const cells = line => line.replace(/^\||\|$/g, '').split('|').map(s => s.trim());

// Пометка «⚑» для разработчика занимает одну строку. Она может стоять вплотную к тексту
// (в статье 1 — перед продолжением списка), поэтому убирается только сама строка.
function dropNotes(lines) {
  const out = [];
  const item = l => /^(- |\d+\. )/.test(l ?? '');
  lines.forEach((l, i) => {
    if (!l.startsWith('⚑')) { out.push(l); return; }
    // пометка разорвала список пустой строкой — список остаётся одним
    if (out.at(-1) === '' && item(out.at(-2)) && item(lines[i + 1])) out.pop();
  });
  return out;
}

export function parseText(lang, n, title, body) {
  const t = L[lang];
  const out = {n, title, sub: '', alt: '', short: '', related: [], doctor: '', blocks: []};
  // всё после SEO не выводится
  const cut = body.findIndex(l => l.startsWith('**SEO**'));
  const kept = (cut < 0 ? body : body.slice(0, cut)).filter(l => l !== '---' && !l.startsWith('# '));
  // решение владельца (25.12): GitHub в текстах не называется; синхронизация пока идёт по ключу доступа
  const lines = dropNotes(kept).map(l => t.github.reduce((s, [from, to]) => s.replace(from, to), l));
  const chunks = [];
  let cur = [];
  for (const l of [...lines, '']) {
    if (l.trim()) { cur.push(l); continue; }
    if (cur.length) chunks.push(cur);
    cur = [];
  }
  chunks.shift(); // строка «Рубрика «…» · статья N из M» — считается из содержимого
  for (let chunk of chunks) {
    const first = chunk[0];
    const label = first.match(/^\*\*([^*]+?):\*\*\s*(.*)$/);
    if (label?.[1] === t.sub) { out.sub = label[2]; continue; }
    if (label?.[1] === t.alt) { out.alt = label[2]; continue; }
    if (label?.[1] === t.short) { out.short = label[2]; continue; }
    if (label?.[1] === t.related) { out.related = [...label[2].matchAll(/[«“„]([^»”“]+)[»”“]/g)].map(m => m[1]); continue; }
    if (/^\*[^*].*[^*]\*$/.test(first) && chunk.length === 1) { out.doctor = first.slice(1, -1); continue; }
    if (first.startsWith(`**${t.diary}**`)) {
      let text = chunk.join(' ').slice(t.diary.length + 4).trim();
      if (HIDE_MARK.has(n)) {
        // конец предложения — знак и пробел: «2.5 kg» не разрывается
        const all = text.split(/(?<=[.!?])\s+/);
        const i = all.findIndex(s => s.includes(t.mark));
        if (i < 0) fail(`${lang} ${n}: нет предложения про «${t.mark}»`);
        // в 15 следующее предложение («Тогда совет…») тоже про эту отметку
        all.splice(i, n === 15 ? 2 : 1);
        text = all.join(' ');
      }
      if (text) out.blocks.push({t: 'h', v: t.diaryTitle}, {t: 'diary', v: text});
      continue;
    }
    if (n === 24) {
      const qa = first.match(/^\*\*([^*]+)\*\*\s*(.+)$/);
      if (!qa) fail(`${lang} 24: не вопрос: ${first}`);
      out.blocks.push({t: 'faq', q: qa[1], a: qa[2]});
      continue;
    }
    const heading = chunk.length && first.match(/^\*\*([^*]+)\*\*$/);
    if (heading) { out.blocks.push({t: 'h', v: heading[1].replace(/:$/, '')}); chunk = chunk.slice(1); if (!chunk.length) continue; }
    if (/^\d+\. /.test(chunk[0])) {
      out.blocks.push({t: 'ol', v: chunk.map(l => l.match(/^\d+\. (.*)$/)?.[1] ?? fail(`${lang} ${n}: ${l}`))});
    } else if (chunk[0].startsWith('- ')) {
      const items = chunk.map(l => l.startsWith('- ') ? l.slice(2) : fail(`${lang} ${n}: ${l}`));
      const bold = items.map(x => x.match(/^\*\*([^*]+)\*\*\s*(?:[—–]\s*)?(.*)$/));
      if (bold.every(Boolean)) out.blocks.push({t: 'cards', v: bold.map(m => [m[1], m[2]])});
      else out.blocks.push({t: 'ul', v: items});
    } else if (chunk[0].startsWith('|')) {
      const [head, , ...rows] = chunk;
      const table = rows.map(cells);
      // решение владельца (23.12): в таблице шагов веса у каждого числа есть «кг», в файле текстов у последней строки его нет
      if (n === 6) for (const row of table) if (/^[\d.,]+$/.test(row[1])) row[1] += ` ${t.kg}`;
      out.blocks.push({t: 'table', head: cells(head), rows: table});
    } else out.blocks.push({t: 'p', v: chunk.join(' ')});
  }
  return out;
}

export function parse(lang, md) {
  const t = L[lang], texts = {}, catNames = {}, catDesc = {};
  const lines = md.split(/\r?\n/);
  const start = lines.findIndex(l => l.startsWith('# ' + t.cats[0]));
  if (start < 0) fail(`${lang}: не найдено начало текстов`);
  let head = null;
  const flush = () => { if (head) texts[head.n] = parseText(lang, head.n, head.title, head.body); head = null; };
  for (const line of lines.slice(start)) {
    const m = line.match(/^## (\d+)\. (.+)$/);
    if (m) { flush(); head = {n: +m[1], title: m[2].trim(), body: []}; continue; }
    if (line.startsWith('# ')) { flush(); continue; }
    head?.body.push(line);
  }
  flush();
  for (const [i, k] of Object.keys(ORDER).entries()) catNames[k] = t.cats[i].replace(/^[^«“„]*[«“„]/, '').replace(/[»”“]$/, '');
  // строка под названием на экране рубрики — из списка «три рубрики» в начале файла
  const intro = lines.slice(0, start).filter(l => /^\s+[1-3]\. /.test(l)).slice(0, 3);
  for (const [i, k] of ['use', 'progress', 'recovery'].entries()) catDesc[k] = intro[i]?.split(' — ')[1]?.replace(/\.$/, '') ?? fail(`${lang}: нет описания рубрики ${k}`);
  const all = Object.values(ORDER).flat();
  for (const n of all) if (!texts[n]) fail(`${lang}: нет текста ${n}`);
  if (Object.keys(texts).length !== all.length) fail(`${lang}: лишние тексты`);
  for (const x of Object.values(texts)) {
    x.cat = catOf(x.n);
    x.related = x.related.map(title => Object.values(texts).find(y => y.title === title)?.n ?? fail(`${lang} ${x.n}: нет «${title}»`));
    if (x.n !== 24 && (!x.sub || !x.alt || !x.short || !x.blocks.length)) fail(`${lang} ${x.n}: неполный текст`);
  }
  return {cats: catNames, catDesc, order: ORDER, texts};
}

if (process.argv[1]?.endsWith('guide-content.mjs')) {
  const files = process.argv.slice(2);
  if (files.length !== 3) fail('Нужны три файла: ru.md en.md de.md');
  const dir = new URL('../assets/js/guide/', import.meta.url);
  mkdirSync(dir, {recursive: true});
  ['ru', 'en', 'de'].forEach((lang, i) => {
    const data = parse(lang, readFileSync(files[i], 'utf8'));
    writeFileSync(new URL(`content-${lang}.js`, dir), `// Создано scripts/guide-content.mjs из файла текстов «Гида». Руками не править.\nexport default ${JSON.stringify(data, null, 1)};\n`);
    console.log(lang, Object.keys(data.texts).length, 'текстов');
  });
}
