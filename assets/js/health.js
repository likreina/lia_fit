// Ограничения по здоровью: хронические заболевания и перенесённые операции → упражнения,
// которые могут быть опасны («избегать») или требуют осторожности. Это общая справка
// по типичным рекомендациям, а не назначение: решение всегда за врачом.
// Выбор пользователя хранится только на устройстве (localStorage) — data.json публичный.
import {catalogOf} from './muscles.js';
import {PICKABLE} from './catalog.js';
import {esc} from './core.js';
import {touchLocal} from './vault.js';
import {FAMILIES, resolve, variantsOf} from './exercises.js';

// Виды нагрузки, которые определяем у упражнения
export const LOADS = {
  axial: 'осевая нагрузка на позвоночник',
  flex: 'скручивание позвоночника под нагрузкой (сгибание корпуса)',
  rot: 'скручивание корпуса с поворотом',
  iap: 'высокое давление в животе (натуживание)',
  inv: 'положение головой вниз или ноги выше головы',
  over: 'вес над головой',
  imp: 'положение плеча с риском защемления (импинджмента)',
  kneeDeep: 'глубокое сгибание колена под весом',
  kneeShear: 'сдвигающая нагрузка на колено (разгибание с весом на голени)',
  impact: 'ударная нагрузка (прыжки, рывки)',
  hipDeep: 'глубокое сгибание или сведение бедра',
  chest: 'нагрузка на грудные мышцы',
  wrist: 'упор на кисти',
  neck: 'нагрузка на шею',
  hang: 'вис на руках',
  supine: 'лёжа на спине',
};

// Правила по названию (и оборудованию) — порядок не важен, теги суммируются
const R = (re, tags, eq) => ({re, tags, eq});
const RULES = [
  R(/присед|гакк/i, ['kneeDeep', 'hipDeep']),
  R(/присед со штангой|фронтальн|присед в смите|выпады в смите|болгарские в смите|присед с гирей|гоблет/i, ['axial', 'iap']),
  R(/глубок|сисси|плие|сумо/i, ['kneeDeep', 'hipDeep']),
  R(/сисси|разгибания на квадрицепс|разгибани[яе] ног/i, ['kneeShear']),
  R(/жим ног|жим одной ног|платформ/i, ['kneeDeep', 'hipDeep', 'iap']),
  R(/выпад|зашагив|реверанс/i, ['kneeDeep']),
  R(/выпады с гантел|выпады назад|выпады в ходьбе|болгарск/i, ['axial']),
  R(/становая|румынская|тяга на прямых|гуд морнинг|наклоны со штангой/i, ['axial', 'iap', 'flex']),
  R(/тяга штанги в наклоне|тяга т-гриф|тяга гантели в наклоне/i, ['axial', 'iap']),
  R(/шраги/i, ['axial', 'neck']),
  R(/жим штанги стоя|жим гантелей сидя|жим в смите сидя|жим в тренажёре на плечи|жим арнольда|армейск|жим над голов|жим из-за голов/i, ['over', 'axial']),
  R(/тяга штанги к подбородку|тяга к подбородку|из-за голов|за голову/i, ['imp']),
  R(/скручивани|молитва|ролик для пресса|подъ[её]м ног|подъем ног|русские/i, ['flex', 'iap']),
  R(/русские скручивания|дровосек|боковые наклоны/i, ['rot']),
  R(/скручивания на наклонной|обратная гиперэкстензия/i, ['inv']),
  R(/гиперэкстензия|скорпион/i, ['flex']),
  R(/планка|вакуум/i, ['iap']),
  R(/планка|отжимани(?!я на брусьях)/i, ['wrist']),
  R(/жим штанги лёжа|жим штанги на наклонной|жим гантелей лёжа|жим гантелей 45|жим в смите лёжа|жим в смите на наклонной|жим от груди|рычажный жим|бабочка$|сведения в кроссовере|разведения гантелей лёжа|отжимани|пуловер|жим узким хватом/i, ['chest']),
  R(/брусьях/i, ['chest', 'imp']),
  R(/лёжа|лежа|ягодичный мост|ягодичный мостик|пуловер|французский жим/i, ['supine']),
  R(/сгибания голени лежа|тяга гантелей лёжа на наклонной|обратная гиперэкстензия|отведение ноги лёжа на боку/i, ['-supine']),
  R(/подтягивани|подъем ног к турнику|подъём ног к турнику|подъём ног в висе/i, ['hang']),
  R(/сведения ног|сведение ног/i, ['hipDeep']),
  R(/махи гирей|прыж|бёрпи|берпи|бег|скакал/i, ['impact']),
  R(/махи гирей/i, ['axial']),
  R(/болгарск/i, ['kneeDeep', 'hipDeep']),
  R(/выпады со штангой/i, ['axial', 'iap']),
  R(/^(?!обратн).*бабочка|жим т-грифа/i, ['chest']),
];

export function loadsOf(ex) {
  const c = catalogOf(ex), name = c ? c.n + ' ' + (c.a || []).join(' ') : String(ex || '');
  const out = new Set();
  for (const r of RULES) if (r.re.test(name)) for (const t of r.tags) t[0] === '-' ? out.delete(t.slice(1)) : out.add(t);
  return out;
}

// avoid — «опасно, лучше исключить», care — «с осторожностью и после консультации»
const C = (id, n, avoid, care, tip) => ({id, n, avoid, care, tip});
export const CONDITIONS = [
  C('hernia_lumbar', 'Грыжа или протрузия поясничного отдела', ['axial', 'flex', 'rot'], ['iap', 'impact', 'kneeDeep'], 'Обычно разрешены упражнения без осевой нагрузки: тренажёры с опорой спины, гиперэкстензия без округления — по согласованию с врачом.'),
  C('hernia_cervical', 'Грыжа или протрузия шейного отдела', ['neck', 'imp'], ['over', 'axial', 'flex'], 'Избегай резких движений головой и нагрузки на шею.'),
  C('osteochondrosis', 'Остеохондроз', [], ['axial', 'flex', 'rot', 'impact'], 'Чаще всего помогает укрепление мышц спины без осевой нагрузки.'),
  C('scoliosis', 'Сколиоз 2–4 степени', ['axial'], ['rot', 'impact', 'hang'], 'Упражнения подбирают индивидуально — лучше с ЛФК-специалистом.'),
  C('hypertension', 'Гипертония', ['inv'], ['iap', 'over', 'axial'], 'Не задерживай дыхание: выдох на усилии. Тяжёлые подходы до отказа — нежелательны.'),
  C('heart', 'Болезни сердца (ИБС, аритмия, сердечная недостаточность)', ['iap'], ['inv', 'over', 'axial', 'impact'], 'Нагрузку и пульс согласуй с кардиологом.'),
  C('glaucoma', 'Глаукома, высокая близорукость, риск отслойки сетчатки', ['inv', 'iap'], ['impact', 'axial', 'over'], 'Опасны натуживание и положение головой вниз.'),
  C('varicose', 'Варикоз вен ног, тромбофлебит', [], ['axial', 'iap', 'impact', 'kneeDeep'], 'Компрессионный трикотаж на тренировке — по рекомендации флеболога.'),
  C('knee_oa', 'Артроз коленного сустава', ['impact'], ['kneeDeep', 'kneeShear'], 'Обычно подходят упражнения с неполной амплитудой и укрепление ягодиц.'),
  C('knee_injury', 'Травма мениска или связок колена', ['kneeShear', 'impact'], ['kneeDeep', 'rot'], ''),
  C('hip_oa', 'Артроз тазобедренного сустава', ['impact'], ['hipDeep', 'kneeDeep', 'axial'], ''),
  C('shoulder', 'Импинджмент плеча, травма вращательной манжеты', ['imp'], ['over', 'hang', 'chest'], 'Отведения рук выше плеча и жимы из-за головы обычно исключают.'),
  C('diastasis', 'Диастаз прямых мышц живота', ['flex'], ['iap', 'rot'], 'Скручивания, подъёмы ног и планки — только после разрешения специалиста.'),
  C('abd_hernia', 'Пупочная или паховая грыжа', ['iap', 'flex'], ['axial', 'rot'], ''),
  C('pelvic', 'Пролапс органов малого таза, недержание', ['iap', 'impact'], ['axial', 'flex'], 'Полезны упражнения на мышцы тазового дна — по согласованию с врачом.'),
  C('osteoporosis', 'Остеопороз', ['flex', 'rot'], ['impact', 'axial'], 'Скручивания и наклоны с округлённой спиной повышают риск переломов позвонков.'),
  C('asthma', 'Бронхиальная астма', [], ['impact'], 'Держи ингалятор рядом и разминайся постепенно.'),
  C('diabetes', 'Сахарный диабет (с ретинопатией)', ['inv'], ['iap', 'impact'], 'Контролируй сахар до и после тренировки.'),
  C('carpal', 'Туннельный синдром запястья', [], ['wrist'], ''),
  C('neck_pain', 'Хроническая боль в шее', ['neck'], ['over', 'imp'], ''),
  C('pregnancy', 'Беременность', ['flex', 'impact', 'inv'], ['iap', 'supine', 'axial', 'rot'], 'Программу на время беременности согласуй с акушером-гинекологом.'),
  C('postpartum', 'Восстановление после родов (до 3–6 месяцев)', ['iap', 'flex', 'impact'], ['axial', 'rot'], 'Сначала — разрешение врача и мышцы тазового дна.'),
];
export const SURGERIES = [
  C('hip_replace', 'Эндопротез тазобедренного сустава', ['hipDeep', 'impact'], ['kneeDeep', 'axial', 'rot'], 'Избегай сгибания бедра больше 90° и сведения ноги за среднюю линию.'),
  C('knee_replace', 'Эндопротез коленного сустава', ['impact', 'kneeDeep'], ['kneeShear'], ''),
  C('knee_surgery', 'Артроскопия, операция на мениске или связках колена', ['kneeShear', 'impact'], ['kneeDeep', 'rot'], ''),
  C('spine_surgery', 'Операция на позвоночнике', ['axial', 'flex', 'rot', 'impact'], ['iap', 'hang', 'over'], ''),
  C('shoulder_surgery', 'Операция на плече', ['imp', 'over', 'hang'], ['chest'], ''),
  C('csection', 'Кесарево сечение', ['flex', 'iap'], ['rot', 'axial', 'impact'], ''),
  C('abdominal', 'Лапароскопия или полостная операция на животе', ['iap', 'flex'], ['axial', 'rot'], ''),
  C('hernia_repair', 'Удаление грыжи (паховой, пупочной)', ['iap', 'flex'], ['axial'], ''),
  C('breast', 'Маммопластика (импланты груди)', ['chest'], ['over', 'wrist'], 'Жимы и разведения на грудь обычно запрещены первые месяцы.'),
  C('abdominoplasty', 'Абдоминопластика', ['flex', 'iap'], ['rot'], ''),
  C('eye', 'Операция на глазах (в т. ч. лазерная коррекция)', ['inv', 'iap'], ['impact'], 'Ограничения обычно действуют несколько недель — сроки уточни у офтальмолога.'),
  C('heart_surgery', 'Операция на сердце (стернотомия)', ['chest', 'iap'], ['over', 'axial'], ''),
  C('wrist_surgery', 'Операция на запястье или кисти', ['wrist'], [], ''),
];
const ALL = new Map([...CONDITIONS, ...SURGERIES].map(c => [c.id, c]));
export const conditionById = id => ALL.get(id) || null;

// Оценка упражнения для выбранных состояний: {level: 'avoid'|'care'|null, reasons:[{c, load, level}]}
export function assess(ex, ids) {
  const L = loadsOf(ex), reasons = [];
  for (const id of ids || []) {
    const c = ALL.get(id);
    if (!c) continue;
    for (const t of c.avoid) if (L.has(t)) reasons.push({c, load: t, level: 'avoid'});
    for (const t of c.care) if (L.has(t)) reasons.push({c, load: t, level: 'care'});
  }
  return {level: reasons.some(r => r.level === 'avoid') ? 'avoid' : reasons.length ? 'care' : null, reasons};
}

// Список упражнений справочника (и своих) с риском для выбранных состояний
export function riskyList(ids, extra = []) {
  const names = [...new Set([...PICKABLE.map(c => c.n), ...extra.filter(n => !catalogOf(n))])];
  return names.map(n => ({ex: n, ...assess(n, ids)})).filter(x => x.level)
    .sort((a, b) => (a.level === b.level ? a.ex.localeCompare(b.ex, 'ru') : a.level === 'avoid' ? -1 : 1));
}

// Замены упражнения без ограничений для выбранных состояний: сначала другие варианты того же движения,
// потом родственные движения справочника. По одному названию на вариант; пусто — безопасной замены нет.
export function safeReplacements(ex, ids, limit = 3) {
  const own = resolve({ex}), out = [], self = catalogOf(ex)?.n || ex;
  for (const fid of [own.fid, ...(FAMILIES[own.fid]?.subs || [])]) {
    const names = variantsOf(fid).map(v => v.names.map(catalogOf).find(c => c && PICKABLE.includes(c))?.n)
      .filter(n => n && n !== self && !out.includes(n) && !assess(n, ids).level);
    out.push(...new Set(names.slice(0, 2))); // не больше двух на движение, чтобы выбор был разным
  }
  return out.slice(0, limit);
}
// Упражнения программы с ограничениями: причина и замены. Саму программу не меняет.
export function programRisks(program, ids) {
  const names = [...new Set((program?.days || []).flatMap(d => (d.items || []).map(i => i.ex || i.src)).filter(Boolean))];
  return names.map(ex => ({ex, ...assess(ex, ids)})).filter(x => x.level).map(x => ({...x, swaps: safeReplacements(x.ex, ids)}));
}

/* ---------- выбор пользователя (только на устройстве) ---------- */
const KEY = 'lia_health';
export function loadHealth() { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && Array.isArray(x.ids) ? x : {ids: [], other: ''}; } catch (e) { return {ids: [], other: ''}; } }
export function saveHealth(h) { try { localStorage.setItem(KEY, JSON.stringify(h)); } catch (e) { /* приватный режим */ } touchLocal(); }

// Значок у упражнения в справочнике, программе и прогрессе (пусто, если ничего не выбрано)
export function riskBadge(ex) {
  const ids = loadHealth().ids;
  if (!ids.length || !ex) return '';
  const a = assess(ex, ids);
  if (!a.level) return '';
  const why = [...new Set(a.reasons.map(r => r.c.n))].join('; ');
  return ` <span class="risk ${a.level}" title="${esc((a.level === 'avoid' ? 'Может быть опасно: ' : 'С осторожностью: ') + why)}"><span aria-hidden="true">${a.level === 'avoid' ? '⛔' : '⚠'}</span> ${a.level === 'avoid' ? 'не рекомендуется' : 'осторожно'}<span class="sr">: ${esc(why)} (из раздела «Здоровье»)</span></span>`;
}
// Строкой на всю ширину карточки справочника: предупреждение и из-за чего оно.
export function riskLine(ex) {
  const ids = loadHealth().ids;
  if (!ids.length || !ex) return '';
  const a = assess(ex, ids);
  if (!a.level) return '';
  const why = [...new Set(a.reasons.map(r => r.c.n))].map(esc).join('</span>; <span>');
  return `<p class="risk lrisk ${a.level}"><span aria-hidden="true">${a.level === 'avoid' ? '⛔' : '⚠'}</span> <span>${a.level === 'avoid' ? 'Не рекомендуется' : 'Осторожно'}</span>: <span>${why}</span></p>`;
}
// То же развёрнуто, для карточки упражнения: что именно и откуда (раздел «Особенности здоровья»)
export function riskNote(ex) {
  const ids = loadHealth().ids;
  if (!ids.length || !ex) return '';
  const a = assess(ex, ids);
  if (!a.level) return '';
  const why = [...new Set(a.reasons.map(r => r.c.n))].join(', ');
  return `<p class="risknote ${a.level}">${a.level === 'avoid' ? '⛔ Может быть опасно' : '⚠ С осторожностью'}: ${esc(why)}. <a href="#health">Особенности здоровья</a></p>`;
}
