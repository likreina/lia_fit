// Точечные правки текстов из админки. Ключ правки — русская строка из assets/i18n/ru.txt.
// Без DOM: разбор словарей, поиск и проверки перед сохранением.
export const LANG_CODES = ['ru', 'en', 'de'];
export const lines = t => t.split(/\r?\n/).filter(l => l && !l.startsWith('#'));

// Словари «строка в строку» → список строк с переводами
export function catalog(ru, en, de) {
  const seen = new Set();
  return ru.map((key, i) => ({key, ru: key, en: en[i] ?? '', de: de[i] ?? ''}))
    .filter(r => !seen.has(r.key) && seen.add(r.key));
}
// «~» помечает слова внутри составных строк — человеку его не показываем
export const show = s => s.replace(/^~/, '');

export function search(rows, query, edits, {onlyEdited = false, limit = 50} = {}) {
  const q = query.trim().toLowerCase().replace(/ё/g, 'е');
  const hit = s => s.toLowerCase().replace(/ё/g, 'е').includes(q);
  const found = rows.filter(r => (!onlyEdited || edits[r.key]) &&
    (!q || LANG_CODES.some(l => hit(show(edits[r.key]?.[l] ?? r[l])))));
  return {total: found.length, rows: found.slice(0, limit)};
}

const slots = s => (s.match(/\{\d\}/g) || []).sort().join('');
// Что не так с новым текстом: null — можно сохранять
export function problem(row, lang, value, banned = []) {
  const v = value.trim();
  if (!v) return 'Текст пустой. Чтобы вернуть исходный, нажми «Вернуть как было».';
  if (v.length > 2000) return 'Слишком длинный текст: не больше 2000 знаков.';
  if (/[<>]/.test(v)) return 'Убери знаки < и >: в тексте не должно быть разметки.';
  const need = slots(row.ru);
  if (slots(v) !== need) {
    return need ? `Сохрани подстановки ${need.match(/\{\d\}/g).join(' ')}: на их месте приложение покажет числа и названия.`
      : 'Здесь не должно быть подстановок вида {0}.';
  }
  const low = v.toLowerCase().replace(/ё/g, 'е');
  const bad = lang === 'ru' && banned.find(p => new RegExp(`(?<![а-яa-z])${p.toLowerCase().replace(/ё/g, 'е').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(low));
  return bad ? `Оборот «${bad}» запрещён правилами текстов. Напиши проще.` : null;
}
