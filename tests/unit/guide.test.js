import {test} from 'node:test';
import assert from 'node:assert/strict';
import ru from '../../assets/js/guide/content-ru.js';
import en from '../../assets/js/guide/content-en.js';
import de from '../../assets/js/guide/content-de.js';
import {search, mark, readState, homeHTML, articleHTML, faqHTML, LABELS} from '../../assets/js/guide-ui.js';
import {readFileSync} from 'node:fs';
import {parseText} from '../../scripts/guide-content.mjs';

const all = {ru, en, de};

test('в каждом языке 39 текстов: 13 материалов, 13 и 12 статей и 11 вопросов', () => {
  for (const data of Object.values(all)) {
    assert.equal(Object.keys(data.texts).length, 39);
    assert.deepEqual(['use', 'progress', 'recovery'].map(k => data.order[k].length), [13, 13, 12]);
    assert.equal(data.texts[24].blocks.filter(b => b.t === 'faq').length, 11);
    for (const x of Object.values(data.texts)) {
      assert.equal(!!x.doctor, x.cat === 'progress' || x.cat === 'recovery', `строка про врача, текст ${x.n}`);
    }
  }
});

test('служебное из файлов на экран не попадает', () => {
  for (const [lang, data] of Object.entries(all)) {
    const text = JSON.stringify(data);
    assert.ok(!/⚑|SEO|GEO|FAQPage|\/gid\/|\/guide\//.test(text), lang);
  }
  for (const n of [14, 15]) {
    assert.ok(!JSON.stringify(ru.texts[n].blocks.filter(b => b.t === 'diary')).includes('до отказа'));
    assert.ok(!JSON.stringify(en.texts[n].blocks.filter(b => b.t === 'diary')).includes('to failure'));
    assert.ok(!JSON.stringify(de.texts[n].blocks.filter(b => b.t === 'diary')).includes('bis zum Muskelversagen'));
  }
});

test('счётчики склоняются по содержимому раздела', () => {
  assert.equal(LABELS.ru.all('use', 13), 'Все 13 материалов ›');
  assert.equal(LABELS.ru.all('progress', 13), 'Все 13 статей ›');
  assert.equal(LABELS.ru.all('recovery', 12), 'Все 12 статей ›');
  assert.equal(LABELS.ru.questions(11), '11 вопросов');
  assert.deepEqual([1, 2, 5, 21].map(n => LABELS.ru.questions(n)), ['1 вопрос', '2 вопроса', '5 вопросов', '21 вопрос']);
  assert.equal(LABELS.de.all('use', 1), 'Alle 1 Beitrag ›');
  assert.ok(homeHTML(ru, LABELS.ru).includes('11 вопросов'));
});

test('поиск: заголовок и текст, без регистра и разницы «ё» и «е»', () => {
  assert.ok(search(ru, 'ДВОЙНАЯ').some(h => h.n === 12), 'по заголовку');
  assert.ok(search(ru, 'гравитрон').some(h => h.n === 4), 'по основному тексту');
  assert.deepEqual(search(ru, 'еще').map(h => h.n), search(ru, 'ещё').map(h => h.n));
  assert.deepEqual(search(ru, 'кроссфит'), []);
  assert.equal(mark('Ещё <раз>', 'еще'), '<b>Ещё</b> &lt;раз&gt;');
});

test('стрелки и карточки не выходят за рубрику', () => {
  const first = articleHTML(ru, LABELS.ru, 'ru', 11), last = articleHTML(ru, LABELS.ru, 'ru', 23);
  assert.equal(first.match(/class="gd-arrow"/g).length, 1);
  assert.equal(last.match(/class="gd-arrow"/g).length, 1);
  assert.ok(!first.includes('‹ Предыдущая') && !last.includes('Следующая ›'));
});

test('ссылки из частых вопросов ведут в названные тексты', () => {
  assert.match(faqHTML(ru, LABELS.ru), /«<a href="#guide\?a=6">|<a href="#guide\?a=6">«Совет по весу»<\/a>/);
  assert.deepEqual(readState('#guide?a=6'), {s: '', a: 6, q: ''});
});

test('таблица шагов веса в материале 6 совпадает с шагами в тренировке', () => {
  const table = ru.texts[6].blocks.find(b => b.t === 'table');
  // sections/workout/live-ui.js требует браузер, поэтому таблица читается из исходника
  const source = readFileSync(new URL('../../assets/js/sections/workout/live-ui.js', import.meta.url), 'utf8');
  const STEP_TABLE = Function('return ' + source.match(/export const STEP_TABLE = (\[[\s\S]*?\n\]);/)[1])();
  assert.deepEqual(table.rows.map(r => [r[0], parseFloat(r[1].replace(',', '.')), r[2] || '']), STEP_TABLE);
});

test('блоки каждого текста совпадают во всех трёх языках', () => {
  const shape = x => x.blocks.map(b => b.t + (Array.isArray(b.v) ? b.v.length : b.rows?.length ?? ''));
  for (const n of Object.keys(ru.texts)) {
    assert.deepEqual(shape(en.texts[n]), shape(ru.texts[n]), `en, текст ${n}`);
    assert.deepEqual(shape(de.texts[n]), shape(ru.texts[n]), `de, текст ${n}`);
  }
  assert.equal(ru.texts[1].blocks.find(b => b.t === 'cards').v.length, 5);
});

test('сборка текстов: пометка «⚑» не забирает соседние строки, дробное число не рвёт предложение', () => {
  const list = parseText('ru', 1, 'Т', ['Рубрика', '', '- **А** — раз.', '', '⚑ пометка', '- **Б** — два.']);
  assert.deepEqual(list.blocks, [{t: 'cards', v: [['А', 'раз.'], ['Б', 'два.']]}]);
  const diary = parseText('en', 14, 'T', ['Topic', '', '**In the diary.** One. If you go to failure, it waits. It is 2.5 kg a side.']);
  assert.equal(diary.blocks[1].v, 'One. It is 2.5 kg a side.');
});

test('«Гид» не называет GitHub (решение владельца 25.12)', async () => {
  for (const lang of ['ru', 'en', 'de']) {
    const {default: data} = await import(`../../assets/js/guide/content-${lang}.js`);
    assert.doesNotMatch(JSON.stringify(data), /github/i, lang);
  }
});
