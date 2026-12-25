// Справочник упражнений: доли мышц (в %, сумма 100), оборудование, вид тренажёра.
// Доли — приблизительные оценки по типовой биомеханике; у любого упражнения их можно
// переопределить в дневнике. Мышцы — ключи из muscles.js.
//
// Поля: n — название, eq — оборудование, m — доли мышц,
// bw — доля веса тела для подходов без веса, uni — на одну сторону (тоннаж ×2),
// mt — вид тренажёра для расчёта сопротивления (smith, legpress, hack, cable, stack, lever),
// wt — как обычно записывается вес: 'arm' — на одну руку (гантель), 'leg' — на одну ногу,
// a — другие названия.

import {saved, mergeExercises} from './content-items.js';

export const EQ = {
  bb: 'Штанга', db: 'Гантели', sm: 'Смит', mc: 'Тренажёр', pl: 'Рычажный тренажёр',
  cb: 'Блок / кроссовер', bw: 'Свой вес', kb: 'Гиря', rb: 'Резинка',
};

/** @typedef {{n: string, eq: string, m: Record<string, number>, a?: string[], mt?: string, [k: string]: any}} CatalogEx */
/** @type {(n: string, eq: string, m: Record<string, number>, o?: object) => CatalogEx} */
const E = (n, eq, m, o = {}) => ({n, eq, m, ...o});

export const CATALOG = [
  // ---------- ноги: приседания и жимы ----------
  E('Присед со штангой', 'bb', {quads: 45, glutes: 30, adductors: 15, erectors: 10}, {a: ['Приседания со штангой', 'Присед'], legband: true}),
  E('Фронтальный присед', 'bb', {quads: 60, glutes: 20, adductors: 10, erectors: 5, abs: 5}, {legband: true}),
  E('Присед в Смите', 'sm', {quads: 50, glutes: 30, adductors: 15, erectors: 5}, {mt: 'smith', legband: true}),
  E('Присед в Смите глубокий', 'sm', {quads: 45, glutes: 35, adductors: 15, erectors: 5}, {mt: 'smith', legband: true, hidden: true}),
  E('Гоблет-присед', 'db', {quads: 50, glutes: 30, adductors: 15, abs: 5}, {a: ['Кубковый присед'], legband: true}),
  E('Присед с гирей', 'kb', {quads: 50, glutes: 30, adductors: 15, abs: 5}, {legband: true}),
  E('Присед плие с гантелью', 'db', {adductors: 35, quads: 35, glutes: 30}, {a: ['Плие', 'Сумо-присед'], legband: true}),
  E('Обратный гакк-присед', 'mc', {glutes: 50, quads: 35, hams: 10, adductors: 5}, {mt: 'hack', a: ['Обратные приседания в гакке']}),
  E('Пистолетик с опорой', 'bw', {quads: 55, glutes: 30, adductors: 10, calves: 5}, {uni: true, bw: .85, wt: 'leg', a: ['Приседания на 1 ноге']}),
  E('Гакк-присед', 'mc', {quads: 65, glutes: 25, adductors: 10}, {mt: 'hack', a: ['Гакк-машина']}),
  E('Присед в тренажёре (маятник)', 'mc', {quads: 60, glutes: 30, adductors: 10}, {mt: 'lever'}),
  E('Присед без веса', 'bw', {quads: 50, glutes: 35, adductors: 15}, {bw: .7, a: ['Воздушные приседания'], legband: true}),
  E('Жим ногами 45°', 'pl', {quads: 55, glutes: 30, adductors: 10, hams: 5}, {mt: 'legpress', a: ['Жим ногами', 'Жим платформы']}),
  E('Жим ногами горизонтальный', 'mc', {quads: 55, glutes: 30, adductors: 10, hams: 5}, {mt: 'stack'}),
  E('Жим ногами, высокая постановка', 'pl', {glutes: 45, quads: 35, hams: 15, adductors: 5}, {mt: 'legpress'}),
  E('Жим одной ногой, тренажёр 45° с блинами', 'pl', {quads: 55, glutes: 30, adductors: 10, hams: 5}, {uni: true, mt: 'legpress', wt: 'leg'}),
  E('Жим одной ногой, блочный тренажёр', 'mc', {quads: 55, glutes: 30, adductors: 10, hams: 5}, {uni: true, mt: 'stack', wt: 'leg'}),
  E('Разгибания на квадрицепс', 'mc', {quads: 100}, {mt: 'stack', a: ['Разгибания ног сидя', 'Разгибание ног']}),
  E('Сисси-присед', 'bw', {quads: 90, abs: 10}, {bw: .5}),

  // ---------- ноги: выпады и шаги ----------
  E('Болгарские выпады', 'db', {quads: 40, glutes: 40, adductors: 10, hams: 10}, {uni: true, bw: .8, a: ['Болгарские сплит-приседания'], wt: 'arm'}),
  E('Болгарские в Смите', 'sm', {quads: 40, glutes: 40, adductors: 10, hams: 10}, {uni: true, bw: .8, mt: 'smith'}),
  E('Выпады с гантелями', 'db', {quads: 45, glutes: 35, adductors: 10, hams: 10}, {uni: true, bw: .8, wt: 'leg'}),
  E('Выпады назад', 'db', {glutes: 45, quads: 35, hams: 10, adductors: 10}, {uni: true, bw: .8, a: ['Обратные выпады'], wt: 'leg'}),
  E('Выпады в ходьбе', 'db', {quads: 40, glutes: 40, hams: 10, adductors: 10}, {uni: true, bw: .8, wt: 'leg'}),
  E('Выпады со штангой', 'bb', {quads: 40, glutes: 40, hams: 10, adductors: 10}, {uni: true, bw: .8}),
  E('Выпады в Смите', 'sm', {quads: 40, glutes: 40, hams: 10, adductors: 10}, {uni: true, bw: .8, mt: 'smith'}),
  E('Боковые выпады', 'db', {adductors: 35, quads: 35, glutes: 25, gmed: 5}, {uni: true, bw: .7, wt: 'leg'}),
  E('Реверанс-выпады', 'db', {glutes: 40, gmed: 20, quads: 30, adductors: 10}, {uni: true, bw: .7, a: ['Выпады-реверанс'], wt: 'leg'}),
  E('Зашагивания', 'db', {glutes: 45, quads: 40, hams: 10, adductors: 5}, {uni: true, bw: .9, a: ['Зашагивания на платформу'], wt: 'leg'}),

  // ---------- задняя поверхность бедра ----------
  E('Румынская со штангой', 'bb', {hams: 45, glutes: 35, erectors: 15, adductors: 5}, {a: ['Румынская тяга', 'Румынская тяга со штангой']}),
  E('Румынская с гантелями', 'db', {hams: 45, glutes: 35, erectors: 15, adductors: 5}, {wt: 'arm'}),
  E('Румынская на 1 ноге', 'db', {hams: 40, glutes: 40, gmed: 10, erectors: 10}, {uni: true, bw: .5, a: ['Румынская на одной ноге'], wt: 'leg'}),
  E('Становая на прямых ногах в Смите', 'sm', {hams: 50, glutes: 30, erectors: 20}, {mt: 'smith'}),
  E('Румынская в Смите', 'sm', {hams: 45, glutes: 35, erectors: 15, adductors: 5}, {mt: 'smith'}),
  E('Становая тяга', 'bb', {glutes: 30, hams: 25, erectors: 25, quads: 15, midback: 5}, {a: ['Классическая становая']}),
  E('Становая сумо', 'bb', {glutes: 30, adductors: 20, quads: 20, hams: 15, erectors: 15}),
  E('Тяга на прямых ногах', 'bb', {hams: 50, glutes: 25, erectors: 25}, {a: ['Мёртвая тяга']}),
  E('Наклоны со штангой (гуд морнинг)', 'bb', {hams: 40, erectors: 35, glutes: 25}, {a: ['Гуд морнинг']}),
  E('Сгибания голени лежа', 'mc', {hams: 100}, {mt: 'stack', a: ['Сгибания ног лёжа']}),
  E('Сгибания голени сидя', 'mc', {hams: 100}, {mt: 'stack', a: ['Сгибания ног сидя']}),
  E('Сгибания голени стоя', 'mc', {hams: 100}, {uni: true, mt: 'stack', wt: 'leg'}),
  E('Скандинавские сгибания', 'bw', {hams: 90, glutes: 10}, {bw: .6}),

  // ---------- ягодицы ----------
  E('Фрогги (лягушачий мост)', 'bw', {glutes: 80, adductors: 10, hams: 10}, {bw: .3, a: ['Лягушачий мост', 'Фрогги'], legband: true}),
  E('Ягодичный мост', 'bb', {glutes: 70, hams: 15, quads: 10, adductors: 5}, {a: ['Ягодичный мост со штангой', 'Хип-траст', 'Hip thrust'], legband: true}),
  E('Ягодичный мост (тренажёр)', 'pl', {glutes: 70, hams: 15, quads: 10, adductors: 5}, {mt: 'lever', legband: true}),
  E('Ягодичный мост в Смите', 'sm', {glutes: 70, hams: 15, quads: 10, adductors: 5}, {mt: 'smith', legband: true}),
  E('Ягодичный мост на одной ноге', 'bw', {glutes: 65, hams: 20, gmed: 10, quads: 5}, {uni: true, bw: .4, legband: true}),
  E('Ягодичный мостик лёжа на полу', 'bw', {glutes: 70, hams: 20, abs: 10}, {bw: .3, a: ['Глют-бридж'], legband: true}),
  E('Скорпион', 'bw', {glutes: 70, hams: 15, erectors: 15}, {uni: true, wt: 'leg'}),
  E('Скорпион (тренажёр)', 'mc', {glutes: 70, hams: 15, erectors: 15}, {uni: true, mt: 'stack', wt: 'leg'}),
  E('Махи ногой на четвереньках', 'bw', {glutes: 75, hams: 15, erectors: 10}, {uni: true, bw: .15, wt: 'leg', a: ['Махи вверх на четвереньках']}),
  E('Отведение ноги назад в кроссовере', 'cb', {glutes: 75, hams: 15, erectors: 10}, {uni: true, mt: 'cable', a: ['Махи ногой назад в кроссовере', 'Кикбэк в кроссовере'], wt: 'leg'}),
  E('Отведение ноги назад в тренажёре', 'mc', {glutes: 75, hams: 15, erectors: 10}, {uni: true, mt: 'stack', a: ['Glute kickback'], wt: 'leg'}),
  E('Разведения на ягодицы, тренажёр', 'mc', {gmed: 80, glutes: 20}, {mt: 'stack', a: ['Разведение ног в тренажёре', 'Абдукция в тренажёре']}),
  E('Разведения на ягодицы, рычажный тренажёр', 'pl', {gmed: 80, glutes: 20}, {mt: 'lever'}),
  E('Разведения на ягодицы стоя', 'mc', {gmed: 85, glutes: 15}, {uni: true, mt: 'stack', wt: 'leg'}),
  E('Махи вбок на ягодицы', 'cb', {gmed: 85, glutes: 15}, {uni: true, mt: 'cable', a: ['Отведение ноги в сторону в кроссовере'], wt: 'leg'}),
  E('Отведение ноги лёжа на боку', 'bw', {gmed: 85, glutes: 15}, {uni: true}),
  E('Ходьба с резинкой в стороны', 'rb', {gmed: 80, glutes: 20}),
  E('Сведения ног в тренажёре', 'mc', {adductors: 100}, {mt: 'stack', a: ['Сведение ног', 'Аддукция в тренажёре']}),
  E('Гиперэкстензия (стойка)', 'bw', {erectors: 40, glutes: 35, hams: 25}, {bw: .5, a: ['Гиперэкстензия']}),
  E('Гиперэкстензия (тренажёр)', 'mc', {erectors: 40, glutes: 35, hams: 25}, {mt: 'stack'}),
  E('Обратная гиперэкстензия', 'mc', {glutes: 50, hams: 25, erectors: 25}, {mt: 'lever'}),
  E('Ягодичная гиперэкстензия', 'bw', {glutes: 55, hams: 25, erectors: 20}, {bw: .5}),
  E('Махи гирей', 'kb', {glutes: 45, hams: 30, erectors: 15, abs: 10}, {a: ['Свинг гирей']}),

  // ---------- икры ----------
  E('Подъёмы на носки стоя', 'mc', {calves: 100}, {mt: 'stack', a: ['Икры стоя']}),
  E('Подъёмы на носки сидя', 'pl', {calves: 100}, {mt: 'lever', a: ['Икры сидя']}),
  E('Подъёмы на носки в Смите', 'sm', {calves: 100}, {mt: 'smith'}),
  E('Подъёмы на носки в жиме ногами', 'pl', {calves: 100}, {mt: 'legpress'}),

  // ---------- спина: вертикальные тяги ----------
  E('Подтягивания', 'bw', {lats: 55, biceps: 25, midback: 15, reardelt: 5}, {bw: 1, a: ['Подтягивания широким хватом']}),
  E('Подтягивания обратным хватом', 'bw', {lats: 50, biceps: 30, midback: 15, reardelt: 5}, {bw: 1}),
  E('Подтягивания с резинкой', 'rb', {lats: 55, biceps: 25, midback: 15, reardelt: 5}, {assisted: true, band: true, a: ['Подтягивания с резиной', 'Подтягивания с эспандером']}),
  E('Подтягивания в гравитроне', 'mc', {lats: 55, biceps: 25, midback: 15, reardelt: 5}, {mt: 'stack', assisted: true, a: ['Гравитрон']}),
  E('Австралийские подтягивания', 'bw', {lats: 35, midback: 30, biceps: 20, reardelt: 15}, {bw: .55, a: ['Горизонтальные подтягивания']}),
  E('Верхний блок, широкий хват', 'cb', {lats: 60, biceps: 15, midback: 15, reardelt: 10}, {mt: 'stack', a: ['Тяга верхнего блока', 'Верхний блок']}),
  E('Верхний блок, параллельный хват', 'cb', {lats: 55, biceps: 20, midback: 15, reardelt: 10}, {mt: 'stack'}),
  E('Верхний блок, обратный хват', 'cb', {lats: 50, biceps: 25, midback: 15, reardelt: 10}, {mt: 'stack'}),
  E('Тяга верхнего блока одной рукой', 'cb', {lats: 60, biceps: 20, midback: 10, reardelt: 10}, {uni: true, mt: 'cable', wt: 'arm'}),
  E('Верхний блок за голову', 'cb', {lats: 55, midback: 20, biceps: 15, reardelt: 10}, {mt: 'stack', a: ['Тяга верхнего блока за голову']}),
  E('Пуловер с канатом', 'cb', {lats: 70, triceps: 10, chest: 10, abs: 10}, {mt: 'cable'}),
  E('Пуловер в кроссовере', 'cb', {lats: 70, triceps: 10, chest: 10, abs: 10}, {mt: 'cable', a: ['Тяга прямыми руками']}),
  E('Пуловер с гантелью', 'db', {lats: 50, chest: 35, triceps: 15}),
  E('Рычажная тяга сверху', 'pl', {lats: 55, biceps: 20, midback: 15, reardelt: 10}, {mt: 'lever'}),

  // ---------- спина: горизонтальные тяги ----------
  E('Тяга штанги в наклоне', 'bb', {midback: 35, lats: 35, biceps: 10, reardelt: 10, erectors: 10}),
  E('Тяга гантели в наклоне', 'db', {lats: 45, midback: 30, biceps: 15, reardelt: 10}, {uni: true, a: ['Тяга гантели одной рукой'], wt: 'arm'}),
  E('Тяга гантелей лёжа на наклонной скамье', 'db', {midback: 45, lats: 25, reardelt: 20, biceps: 10}, {wt: 'arm'}),
  E('Тяга в Хаммере', 'pl', {midback: 40, lats: 40, biceps: 10, reardelt: 10}, {mt: 'lever', a: ['Хаммер', 'Горизонтальная тяга в Хаммере']}),
  E('Тяга гантели в наклоне двумя руками', 'db', {midback: 40, lats: 35, biceps: 15, reardelt: 10}, {wt: 'arm', a: ['Тяга гантелей в наклоне одновременно']}),
  E('Тяга Т-грифа', 'pl', {midback: 40, lats: 35, biceps: 10, reardelt: 10, erectors: 5}, {mt: 'lever'}),
  E('Нижний блок', 'cb', {midback: 40, lats: 35, biceps: 15, reardelt: 10}, {mt: 'stack', a: ['Тяга нижнего блока', 'Горизонтальная тяга']}),
  E('Нижний блок (тренажёр)', 'mc', {midback: 40, lats: 35, biceps: 15, reardelt: 10}, {uni: true, mt: 'stack', wt: 'arm'}),
  E('Нижний блок, блочный тренажёр на обе руки', 'mc', {midback: 40, lats: 35, biceps: 15, reardelt: 10}, {mt: 'stack'}),
  E('Рычажная горизонтальная тяга', 'pl', {midback: 40, lats: 35, biceps: 15, reardelt: 10}, {mt: 'lever'}),
  E('Тяга к лицу', 'cb', {reardelt: 50, midback: 40, sidedelt: 10}, {mt: 'cable', a: ['Face pull']}),
  E('Шраги со штангой', 'bb', {midback: 100}, {a: ['Шраги']}),
  E('Шраги с гантелями', 'db', {midback: 100}, {wt: 'arm'}),

  // ---------- грудь ----------
  E('Жим штанги лёжа', 'bb', {chest: 60, triceps: 25, frontdelt: 15}, {a: ['Жим лёжа']}),
  E('Жим штанги на наклонной скамье', 'bb', {chest: 55, frontdelt: 25, triceps: 20}, {a: ['Жим штанги лёжа 45°']}),
  E('Жим от груди в Хаммере', 'pl', {chest: 60, triceps: 20, frontdelt: 20}, {mt: 'lever'}),
  E('Жим Т-грифа', 'pl', {frontdelt: 45, chest: 25, triceps: 25, abs: 5}, {mt: 'lever', a: ['Жим Т-грифа от груди']}),
  E('Жим гантелей лёжа', 'db', {chest: 60, triceps: 20, frontdelt: 20}, {wt: 'arm'}),
  E('Жим гантелей 45°', 'db', {chest: 55, frontdelt: 25, triceps: 20}, {a: ['Жим гантелей на наклонной скамье', 'Жим гантелей под углом'], wt: 'arm'}),
  E('Жим в Смите лёжа', 'sm', {chest: 60, triceps: 25, frontdelt: 15}, {mt: 'smith'}),
  E('Жим в Смите на наклонной скамье', 'sm', {chest: 55, frontdelt: 25, triceps: 20}, {mt: 'smith'}),
  E('Жим от груди в тренажёре', 'mc', {chest: 60, triceps: 25, frontdelt: 15}, {mt: 'stack', a: ['Жим в тренажёре сидя']}),
  E('Рычажный жим от груди', 'pl', {chest: 60, triceps: 25, frontdelt: 15}, {mt: 'lever'}),
  E('Бабочка', 'mc', {chest: 85, frontdelt: 15}, {mt: 'stack', a: ['Пек-дек', 'Сведения рук в тренажёре']}),
  E('Сведения в кроссовере', 'cb', {chest: 85, frontdelt: 15}, {mt: 'cable', a: ['Кроссовер']}),
  E('Разведения гантелей лёжа', 'db', {chest: 85, frontdelt: 15}, {wt: 'arm'}),
  E('Отжимания', 'bw', {chest: 55, triceps: 25, frontdelt: 15, abs: 5}, {bw: .65}),
  E('Отжимания от скамьи с упором руками', 'bw', {chest: 55, triceps: 25, frontdelt: 15, abs: 5}, {bw: .45, a: ['Отжимания от возвышения']}),
  E('Отжимания узко от Смита', 'sm', {triceps: 40, chest: 40, frontdelt: 20}, {bw: .5}),
  E('Отжимания на брусьях', 'bw', {chest: 40, triceps: 40, frontdelt: 20}, {bw: 1, a: ['Брусья']}),
  E('Отжимания на брусьях в гравитроне', 'mc', {chest: 40, triceps: 40, frontdelt: 20}, {mt: 'stack', assisted: true}),

  // ---------- плечи ----------
  E('Жим штанги стоя', 'bb', {frontdelt: 50, sidedelt: 15, triceps: 25, abs: 10}, {a: ['Армейский жим']}),
  E('Жим гантелей сидя', 'db', {frontdelt: 50, sidedelt: 20, triceps: 30}, {a: ['Жим гантелей над головой'], wt: 'arm'}),
  E('Жим в Смите сидя', 'sm', {frontdelt: 50, sidedelt: 20, triceps: 30}, {mt: 'smith'}),
  E('Жим в тренажёре на плечи', 'mc', {frontdelt: 50, sidedelt: 20, triceps: 30}, {mt: 'stack'}),
  E('Жим Арнольда', 'db', {frontdelt: 50, sidedelt: 25, triceps: 25}, {wt: 'arm'}),
  E('Боковые отведения', 'db', {sidedelt: 85, midback: 10, frontdelt: 5}, {a: ['Махи гантелями в стороны', 'Махи гантелей', 'Разведения гантелей в стороны'], wt: 'arm'}),
  E('Отведения вбок', 'db', {reardelt: 70, midback: 30}, {a: ['Отведения вбок в наклоне'], wt: 'arm'}),
  E('Отведения в сторону в кроссовере', 'cb', {sidedelt: 85, midback: 10, frontdelt: 5}, {uni: true, mt: 'cable', wt: 'arm'}),
  E('Отведения в тренажёре', 'mc', {sidedelt: 90, midback: 10}, {mt: 'stack'}),
  E('Подъёмы гантелей перед собой', 'db', {frontdelt: 85, sidedelt: 10, chest: 5}, {a: ['Фронтальные подъёмы'], wt: 'arm'}),
  E('Подъём одной гантели перед собой двумя руками', 'db', {frontdelt: 85, sidedelt: 10, chest: 5}),
  E('Тяга штанги к подбородку', 'bb', {sidedelt: 50, midback: 30, frontdelt: 10, biceps: 10}),
  E('Разведения в наклоне', 'db', {reardelt: 70, midback: 30}, {a: ['Махи в наклоне'], wt: 'arm'}),
  E('Обратная бабочка', 'mc', {reardelt: 70, midback: 30}, {mt: 'stack', a: ['Задняя дельта в тренажёре']}),
  E('Y-подъемы', 'db', {midback: 50, reardelt: 25, sidedelt: 25}, {a: ['Y-raise', 'У-отведения'], wt: 'arm'}),

  // ---------- руки ----------
  E('Сгибания рук в тренажёре', 'mc', {biceps: 100}, {mt: 'stack', a: ['Бицепс в машине']}),
  E('Подъём штанги на бицепс', 'bb', {biceps: 100}, {a: ['Сгибания рук со штангой']}),
  E('Сгибания рук с гантелями', 'db', {biceps: 100}, {a: ['Бицепс с гантелями'], wt: 'arm'}),
  E('Молотки', 'db', {biceps: 100}, {a: ['Молотковые сгибания'], wt: 'arm'}),
  E('Сгибания рук на скамье Скотта', 'mc', {biceps: 100}, {mt: 'stack', a: ['Скамья Скотта']}),
  E('Сгибания рук в кроссовере', 'cb', {biceps: 100}, {mt: 'cable'}),
  E('Французский жим', 'bb', {triceps: 100}),
  E('Разгибания рук на блоке', 'cb', {triceps: 100}, {mt: 'cable', a: ['Разгибания на трицепс', 'Трицепс на блоке']}),
  E('Разгибания руки из-за головы', 'db', {triceps: 100}, {wt: 'arm'}),
  E('Разгибания в наклоне', 'db', {triceps: 100}, {uni: true, a: ['Кикбэк гантелью'], wt: 'arm'}),
  E('Жим узким хватом', 'bb', {triceps: 50, chest: 35, frontdelt: 15}),
  E('Отжимания от скамьи сзади', 'bw', {triceps: 75, chest: 15, frontdelt: 10}, {bw: .5, a: ['Обратные отжимания']}),

  // ---------- кор ----------
  E('Скручивания', 'bw', {abs: 100}, {bw: .3}),
  E('Скручивания на наклонной скамье', 'bw', {abs: 100}, {bw: .3}),
  E('Обратные скручивания на прямой скамье', 'bw', {abs: 100}, {bw: .3, a: ['Обратные скручивания']}),
  E('Обратные скручивания на наклонной скамье', 'bw', {abs: 100}, {bw: .3}),
  E('Подъем ног к турнику', 'bw', {abs: 90, obliques: 10}, {bw: .35, a: ['Подъём ног в висе']}),
  E('Подъём ног в упоре на локтях', 'bw', {abs: 90, obliques: 10}, {bw: .3, a: ['Капитанский стул']}),
  E('Молитва на пресс, кроссовер', 'cb', {abs: 90, obliques: 10}, {mt: 'cable', a: ['Молитва', 'Скручивания на блоке']}),
  E('Молитва на пресс, блочный тренажёр', 'mc', {abs: 90, obliques: 10}, {mt: 'stack'}),
  E('Молитва на пресс, рычажный тренажёр', 'pl', {abs: 90, obliques: 10}, {mt: 'lever'}),
  E('Скручивания в тренажёре', 'mc', {abs: 90, obliques: 10}, {mt: 'stack'}),
  E('Планка', 'bw', {abs: 70, obliques: 20, frontdelt: 10}),
  E('Боковая планка', 'bw', {obliques: 70, abs: 20, gmed: 10}, {uni: true}),
  E('Русские скручивания', 'bw', {obliques: 70, abs: 30}, {bw: .2}),
  E('Боковые наклоны с гантелью', 'db', {obliques: 85, erectors: 15}, {uni: true}),
  E('Дровосек в кроссовере', 'cb', {obliques: 70, abs: 20, frontdelt: 10}, {uni: true, mt: 'cable'}),
  E('Ролик для пресса', 'bw', {abs: 75, lats: 15, obliques: 10}, {bw: .4}),
  E('Вакуум', 'bw', {abs: 100}),
];

// копия встроенного списка для админки и наложение записей из неё
export const BASE_CATALOG = CATALOG.map(e => ({...e}));
mergeExercises(CATALOG, saved('exercise'));

// Что предлагать в списках выбора. Скрытые названия остаются в CATALOG: по ним читаются старые записи.
export const PICKABLE = CATALOG.filter(c => !c.hidden);
