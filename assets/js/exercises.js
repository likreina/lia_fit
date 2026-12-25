// Модель упражнений: семейство (основное упражнение) → вариант → параметры выполнения.
// Справочник (catalog.js) остаётся списком названий с мышцами; здесь каждое название получает
// постоянный идентификатор семейства (fid) и варианта (vid), а запись дневника — структурированные
// параметры: число снарядов, опора рукой, степ, глубина, резинка, хват.
//
// Три независимых вопроса (повторный аудит 1А/1Б, раздел 5):
//   • одно ли это основное упражнение — sameFamily();
//   • засчитывается ли в программу — решает program.js по fid и обязательным параметрам тренера;
//   • можно ли сравнивать веса напрямую — compKey(): совпадает только при тех же варианте и условиях.
// Без DOM — покрыто модульными тестами (tests/unit/exercises.test.js).
import {CARRY, EQ, splitVid} from './engine/catalog-map.js';
import {CATALOG} from './catalog.js';

// Семейства: n — название, uni — выполняется на каждую сторону отдельно, subs — разумные замены
// (другие движения; засчитываются в программу только как замена), prog — упрощения/усложнения.
export const FAMILIES = {
  squat: {n: 'Приседания', subs: ['leg_press', 'hack_squat', 'goblet']},
  front_squat: {n: 'Фронтальный присед', subs: ['squat', 'hack_squat']},
  plie_squat: {n: 'Присед плие', subs: ['squat', 'hip_adduction']},
  hack_squat: {n: 'Гакк-присед', subs: ['leg_press', 'squat']},
  reverse_hack: {n: 'Обратный гакк-присед', subs: ['hack_squat', 'leg_press']},
  pendulum_squat: {n: 'Присед в маятнике', subs: ['hack_squat', 'leg_press']},
  single_leg_squat: {n: 'Приседания на одной ноге', uni: true, subs: ['bulgarian', 'step_up', 'single_leg_press']},
  leg_press: {n: 'Жим ногами', subs: ['hack_squat', 'squat']},
  single_leg_press: {n: 'Жим одной ногой', uni: true, subs: ['bulgarian', 'lunge', 'step_up']},
  leg_extension: {n: 'Разгибание ног', subs: ['sissy_squat']},
  sissy_squat: {n: 'Сисси-присед', subs: ['leg_extension']},
  bulgarian: {n: 'Болгарские выпады', uni: true, subs: ['reverse_lunge', 'single_leg_press', 'step_up', 'lunge']},
  lunge: {n: 'Выпады', uni: true, subs: ['reverse_lunge', 'bulgarian', 'single_leg_press', 'step_up']},
  reverse_lunge: {n: 'Выпады назад', uni: true, subs: ['lunge', 'bulgarian', 'step_up']},
  walking_lunge: {n: 'Выпады в ходьбе', uni: true, subs: ['lunge', 'reverse_lunge']},
  lateral_lunge: {n: 'Боковые выпады', uni: true, subs: ['lunge', 'hip_adduction']},
  curtsy_lunge: {n: 'Реверанс-выпады', uni: true, subs: ['lunge', 'reverse_lunge']},
  step_up: {n: 'Зашагивания', uni: true, subs: ['bulgarian', 'lunge', 'single_leg_press']},
  romanian_dl: {n: 'Румынская тяга', subs: ['stiff_leg_dl', 'leg_curl', 'hip_thrust']},
  single_leg_rdl: {n: 'Румынская тяга на одной ноге', uni: true, subs: ['romanian_dl']},
  stiff_leg_dl: {n: 'Тяга на прямых ногах', subs: ['romanian_dl']},
  deadlift: {n: 'Становая тяга', subs: ['romanian_dl']},
  good_morning: {n: 'Гуд морнинг', subs: ['romanian_dl', 'back_extension']},
  leg_curl: {n: 'Сгибание ног', subs: ['nordic_curl', 'romanian_dl']},
  nordic_curl: {n: 'Скандинавские сгибания', subs: ['leg_curl']},
  hip_thrust: {n: 'Ягодичный мост / хип-траст', subs: ['glute_bridge', 'single_leg_bridge']},
  glute_bridge: {n: 'Ягодичный мост на полу', subs: ['hip_thrust', 'single_leg_bridge']},
  single_leg_bridge: {n: 'Ягодичный мост на одной ноге', uni: true, subs: ['hip_thrust', 'glute_bridge']},
  frog_pump: {n: 'Фрогги', subs: ['glute_bridge']},
  glute_kickback: {n: 'Отведение ноги назад', uni: true, subs: ['scorpion', 'hip_thrust']},
  scorpion: {n: 'Скорпион', uni: true, subs: ['glute_kickback']},
  hip_abduction: {n: 'Отведение бедра в сторону', subs: ['band_walk']},
  band_walk: {n: 'Ходьба с резинкой', subs: ['hip_abduction']},
  hip_adduction: {n: 'Сведение ног', subs: ['plie_squat']},
  back_extension: {n: 'Гиперэкстензия', subs: ['reverse_hyper', 'good_morning']},
  reverse_hyper: {n: 'Обратная гиперэкстензия', subs: ['back_extension']},
  calf_raise: {n: 'Подъём на носки стоя', subs: ['calf_raise_seated']},
  calf_raise_seated: {n: 'Подъём на носки сидя', subs: ['calf_raise']},
  kb_swing: {n: 'Махи гирей', subs: ['hip_thrust', 'romanian_dl']},
  pullup: {n: 'Подтягивания', subs: ['lat_pulldown', 'australian_row']},
  australian_row: {n: 'Австралийские подтягивания', subs: ['pullup', 'seated_row']},
  lat_pulldown: {n: 'Вертикальная тяга', subs: ['pullup', 'pullover']},
  pullover: {n: 'Пуловер', subs: ['lat_pulldown']},
  seated_row: {n: 'Горизонтальная тяга сидя', subs: ['bent_row', 'tbar_row']},
  bent_row: {n: 'Тяга в наклоне', subs: ['seated_row', 'tbar_row']},
  tbar_row: {n: 'Тяга Т-грифа', subs: ['bent_row', 'seated_row']},
  face_pull: {n: 'Тяга к лицу', subs: ['rear_delt']},
  shrug: {n: 'Шраги', subs: []},
  bench_press: {n: 'Жим от груди', subs: ['incline_press', 'pushup', 'chest_fly']},
  incline_press: {n: 'Жим на наклонной скамье', subs: ['bench_press', 'overhead_press']},
  tbar_press: {n: 'Жим Т-грифа', subs: ['incline_press']},
  chest_fly: {n: 'Сведение рук', subs: ['bench_press']},
  pushup: {n: 'Отжимания', subs: ['bench_press', 'dip']},
  dip: {n: 'Отжимания на брусьях', subs: ['pushup', 'close_grip_bench']},
  overhead_press: {n: 'Вертикальный жим', subs: ['arnold_press', 'incline_press']},
  arnold_press: {n: 'Жим Арнольда', subs: ['overhead_press']},
  lateral_raise: {n: 'Боковые отведения рук', subs: ['upright_row', 'y_raise']},
  front_raise: {n: 'Подъём рук перед собой', subs: ['overhead_press']},
  upright_row: {n: 'Тяга к подбородку', subs: ['lateral_raise']},
  rear_delt: {n: 'Разведения на заднюю дельту', subs: ['face_pull']},
  y_raise: {n: 'Y-отведения', subs: ['lateral_raise', 'rear_delt']},
  biceps_curl: {n: 'Сгибание рук на бицепс', subs: ['hammer_curl', 'preacher_curl']},
  hammer_curl: {n: 'Молотковые сгибания', subs: ['biceps_curl']},
  preacher_curl: {n: 'Сгибание рук на скамье Скотта', subs: ['biceps_curl']},
  triceps_pushdown: {n: 'Разгибание рук на блоке', subs: ['overhead_triceps', 'french_press']},
  overhead_triceps: {n: 'Разгибание рук из-за головы', subs: ['triceps_pushdown', 'french_press']},
  french_press: {n: 'Французский жим', subs: ['overhead_triceps', 'triceps_pushdown']},
  triceps_kickback: {n: 'Разгибание рук в наклоне', uni: true, subs: ['triceps_pushdown']},
  close_grip_bench: {n: 'Жим узким хватом', subs: ['dip', 'french_press']},
  bench_dip: {n: 'Обратные отжимания', subs: ['dip', 'triceps_pushdown']},
  crunch: {n: 'Скручивания', subs: ['cable_crunch', 'reverse_crunch']},
  reverse_crunch: {n: 'Обратные скручивания', subs: ['leg_raise']},
  leg_raise: {n: 'Подъём ног', subs: ['reverse_crunch']},
  cable_crunch: {n: 'Молитва на пресс', subs: ['crunch']},
  plank: {n: 'Планка', subs: ['ab_wheel']},
  side_plank: {n: 'Боковая планка', uni: true, subs: ['side_bend']},
  russian_twist: {n: 'Русские скручивания', subs: ['woodchop']},
  side_bend: {n: 'Боковые наклоны', uni: true, subs: ['side_plank']},
  woodchop: {n: 'Дровосек', uni: true, subs: ['russian_twist']},
  ab_wheel: {n: 'Ролик для пресса', subs: ['plank']},
  vacuum: {n: 'Вакуум', subs: []},
};

// Справочник → семейство и вариант. Порядок как в catalog.js; p — параметры, заданные самим названием.
// Название варианта (vn) — то, что видно в списке вариантов упражнения.
const MAP = {
  'Присед со штангой': ['squat', 'bb', 'Со штангой'],
  'Фронтальный присед': ['front_squat', 'bb', 'Со штангой'],
  'Присед в Смите': ['squat', 'sm', 'В Смите'],
  'Присед в Смите глубокий': ['squat', 'sm', 'В Смите', {rom: 'deep'}],
  'Гоблет-присед': ['squat', 'goblet', 'С гантелью у груди'],
  'Присед с гирей': ['squat', 'kb', 'С гирей'],
  'Присед плие с гантелью': ['plie_squat', 'db', 'С гантелью'],
  'Обратный гакк-присед': ['reverse_hack', 'mc', 'В тренажёре'],
  'Пистолетик с опорой': ['single_leg_squat', 'bw', 'С собственным весом', {sp: 1}],
  'Гакк-присед': ['hack_squat', 'mc', 'В тренажёре'],
  'Присед в тренажёре (маятник)': ['pendulum_squat', 'mc', 'В тренажёре'],
  'Присед без веса': ['squat', 'bw', 'Без веса'],
  'Жим ногами 45°': ['leg_press', 'p45', 'Тренажёр 45°'],
  'Жим ногами горизонтальный': ['leg_press', 'hor', 'Горизонтальный'],
  'Жим ногами, высокая постановка': ['leg_press', 'p45', 'Тренажёр 45°', {stance: 'high'}],
  'Жим одной ногой, тренажёр 45° с блинами': ['single_leg_press', 'p45', 'Тренажёр 45°'],
  'Жим одной ногой, блочный тренажёр': ['single_leg_press', 'stack', 'Блочный тренажёр'],
  'Разгибания на квадрицепс': ['leg_extension', 'mc', 'В тренажёре'],
  'Сисси-присед': ['sissy_squat', 'bw', 'Без веса'],
  'Болгарские выпады': ['bulgarian', 'db', 'С гантелями'],
  'Болгарские в Смите': ['bulgarian', 'sm', 'В Смите'],
  'Выпады с гантелями': ['lunge', 'db', 'С гантелями'],
  'Выпады назад': ['reverse_lunge', 'db', 'С гантелями'],
  'Выпады в ходьбе': ['walking_lunge', 'db', 'С гантелями'],
  'Выпады со штангой': ['lunge', 'bb', 'Со штангой'],
  'Выпады в Смите': ['lunge', 'sm', 'В Смите'],
  'Боковые выпады': ['lateral_lunge', 'db', 'С гантелями'],
  'Реверанс-выпады': ['curtsy_lunge', 'db', 'С гантелями'],
  'Зашагивания': ['step_up', 'db', 'С гантелями'],
  'Румынская со штангой': ['romanian_dl', 'bb', 'Со штангой'],
  'Румынская с гантелями': ['romanian_dl', 'db', 'С гантелями'],
  'Румынская на 1 ноге': ['single_leg_rdl', 'db', 'С гантелями'],
  'Становая на прямых ногах в Смите': ['stiff_leg_dl', 'sm', 'В Смите'],
  'Румынская в Смите': ['romanian_dl', 'sm', 'В Смите'],
  'Становая тяга': ['deadlift', 'classic', 'Классическая'],
  'Становая сумо': ['deadlift', 'sumo', 'Сумо'],
  'Тяга на прямых ногах': ['stiff_leg_dl', 'bb', 'Со штангой'],
  'Наклоны со штангой (гуд морнинг)': ['good_morning', 'bb', 'Со штангой'],
  'Сгибания голени лежа': ['leg_curl', 'lying', 'Лёжа'],
  'Сгибания голени сидя': ['leg_curl', 'seated', 'Сидя'],
  'Сгибания голени стоя': ['leg_curl', 'standing', 'Стоя, одной ногой'],
  'Скандинавские сгибания': ['nordic_curl', 'bw', 'Без веса'],
  'Фрогги (лягушачий мост)': ['frog_pump', 'bw', 'Без веса'],
  'Ягодичный мост': ['hip_thrust', 'bb', 'Со штангой'],
  'Ягодичный мост (тренажёр)': ['hip_thrust', 'lever', 'Рычажный тренажёр'],
  'Ягодичный мост в Смите': ['hip_thrust', 'sm', 'В Смите'],
  'Ягодичный мост на одной ноге': ['single_leg_bridge', 'bw', 'Без веса'],
  'Ягодичный мостик лёжа на полу': ['glute_bridge', 'bw', 'Без веса'],
  'Скорпион': ['scorpion', 'bw', 'Без веса'],
  'Скорпион (тренажёр)': ['scorpion', 'mc', 'В тренажёре'],
  'Махи ногой на четвереньках': ['glute_kickback', 'bw', 'На четвереньках'],
  'Отведение ноги назад в кроссовере': ['glute_kickback', 'cb', 'В кроссовере'],
  'Отведение ноги назад в тренажёре': ['glute_kickback', 'mc', 'В тренажёре'],
  'Разведения на ягодицы, тренажёр': ['hip_abduction', 'mc', 'Блочный тренажёр сидя'],
  'Разведения на ягодицы, рычажный тренажёр': ['hip_abduction', 'lever', 'Рычажный тренажёр'],
  'Разведения на ягодицы стоя': ['hip_abduction', 'standing', 'Тренажёр стоя, одной ногой'],
  'Махи вбок на ягодицы': ['hip_abduction', 'cb', 'В кроссовере, одной ногой'],
  'Отведение ноги лёжа на боку': ['hip_abduction', 'side', 'Лёжа на боку'],
  'Ходьба с резинкой в стороны': ['band_walk', 'rb', 'С резинкой'],
  'Сведения ног в тренажёре': ['hip_adduction', 'mc', 'В тренажёре'],
  'Гиперэкстензия (стойка)': ['back_extension', 'bench', 'На стойке'],
  'Гиперэкстензия (тренажёр)': ['back_extension', 'mc', 'В тренажёре'],
  'Обратная гиперэкстензия': ['reverse_hyper', 'mc', 'В тренажёре'],
  'Ягодичная гиперэкстензия': ['back_extension', 'bench', 'На стойке', {focus: 'glutes'}],
  'Махи гирей': ['kb_swing', 'kb', 'С гирей'],
  'Подъёмы на носки стоя': ['calf_raise', 'mc', 'В тренажёре'],
  'Подъёмы на носки сидя': ['calf_raise_seated', 'lever', 'Рычажный тренажёр'],
  'Подъёмы на носки в Смите': ['calf_raise', 'sm', 'В Смите'],
  'Подъёмы на носки в жиме ногами': ['calf_raise', 'legpress', 'В тренажёре для жима ногами'],
  'Подтягивания': ['pullup', 'bw', 'С собственным весом'],
  'Подтягивания обратным хватом': ['pullup', 'bw', 'С собственным весом', {grip: 'reverse'}],
  'Подтягивания с резинкой': ['pullup', 'band', 'С резинкой'],
  'Подтягивания в гравитроне': ['pullup', 'gravitron', 'В гравитроне'],
  'Австралийские подтягивания': ['australian_row', 'bw', 'С собственным весом'],
  'Верхний блок, широкий хват': ['lat_pulldown', 'cb', 'Верхний блок', {grip: 'wide'}],
  'Верхний блок, параллельный хват': ['lat_pulldown', 'cb', 'Верхний блок', {grip: 'neutral'}],
  'Верхний блок, обратный хват': ['lat_pulldown', 'cb', 'Верхний блок', {grip: 'reverse'}],
  'Тяга верхнего блока одной рукой': ['lat_pulldown', 'one', 'Одной рукой'],
  'Верхний блок за голову': ['lat_pulldown', 'behind', 'За голову'],
  'Пуловер с канатом': ['pullover', 'rope', 'С канатом'],
  'Пуловер в кроссовере': ['pullover', 'cb', 'В кроссовере'],
  'Пуловер с гантелью': ['pullover', 'db', 'С гантелью'],
  'Рычажная тяга сверху': ['lat_pulldown', 'lever', 'Рычажный тренажёр'],
  'Тяга штанги в наклоне': ['bent_row', 'bb', 'Со штангой'],
  'Тяга гантели в наклоне': ['bent_row', 'db1', 'Гантель одной рукой'],
  'Тяга гантелей лёжа на наклонной скамье': ['bent_row', 'chest', 'С упором грудью'],
  'Тяга в Хаммере': ['seated_row', 'hammer', 'Хаммер'],
  'Тяга гантели в наклоне двумя руками': ['bent_row', 'db2', 'Гантели двумя руками'],
  'Тяга Т-грифа': ['tbar_row', 'lever', 'С упором'],
  'Нижний блок': ['seated_row', 'cb', 'Нижний блок'],
  'Нижний блок (тренажёр)': ['seated_row', 'stack1', 'Блочный тренажёр, одной рукой'],
  'Нижний блок, блочный тренажёр на обе руки': ['seated_row', 'stack', 'Блочный тренажёр'],
  'Рычажная горизонтальная тяга': ['seated_row', 'lever', 'Рычажный тренажёр'],
  'Тяга к лицу': ['face_pull', 'cb', 'На блоке'],
  'Шраги со штангой': ['shrug', 'bb', 'Со штангой'],
  'Шраги с гантелями': ['shrug', 'db', 'С гантелями'],
  'Жим штанги лёжа': ['bench_press', 'bb', 'Со штангой'],
  'Жим штанги на наклонной скамье': ['incline_press', 'bb', 'Со штангой'],
  'Жим от груди в Хаммере': ['bench_press', 'hammer', 'Хаммер'],
  'Жим Т-грифа': ['tbar_press', 'lever', 'Т-гриф'],
  'Жим гантелей лёжа': ['bench_press', 'db', 'С гантелями'],
  'Жим гантелей 45°': ['incline_press', 'db', 'С гантелями'],
  'Жим в Смите лёжа': ['bench_press', 'sm', 'В Смите'],
  'Жим в Смите на наклонной скамье': ['incline_press', 'sm', 'В Смите'],
  'Жим от груди в тренажёре': ['bench_press', 'mc', 'Блочный тренажёр'],
  'Рычажный жим от груди': ['bench_press', 'lever', 'Рычажный тренажёр'],
  'Бабочка': ['chest_fly', 'mc', 'Бабочка'],
  'Сведения в кроссовере': ['chest_fly', 'cb', 'В кроссовере'],
  'Разведения гантелей лёжа': ['chest_fly', 'db', 'С гантелями'],
  'Отжимания': ['pushup', 'floor', 'От пола'],
  'Отжимания от скамьи с упором руками': ['pushup', 'elev', 'От возвышения'],
  'Отжимания узко от Смита': ['pushup', 'smith', 'От грифа Смита, узко'],
  'Отжимания на брусьях': ['dip', 'bw', 'С собственным весом'],
  'Отжимания на брусьях в гравитроне': ['dip', 'gravitron', 'В гравитроне'],
  'Жим штанги стоя': ['overhead_press', 'bb', 'Со штангой стоя'],
  'Жим гантелей сидя': ['overhead_press', 'db', 'С гантелями сидя'],
  'Жим в Смите сидя': ['overhead_press', 'sm', 'В Смите'],
  'Жим в тренажёре на плечи': ['overhead_press', 'mc', 'В тренажёре'],
  'Жим Арнольда': ['arnold_press', 'db', 'С гантелями'],
  'Боковые отведения': ['lateral_raise', 'db', 'С гантелями'],
  // П-1: у владелицы и в программах тренера «Отведения вбок» делаются в наклоне — задняя дельта, своя история
  'Отведения вбок': ['rear_delt', 'db', 'С гантелями в наклоне'],
  'Отведения вбок в наклоне': ['rear_delt', 'db', 'С гантелями в наклоне'],
  'Отведения в сторону в кроссовере': ['lateral_raise', 'cb', 'В кроссовере'],
  'Отведения в тренажёре': ['lateral_raise', 'mc', 'В тренажёре'],
  'Подъёмы гантелей перед собой': ['front_raise', 'db', 'С гантелями'],
  'Подъём одной гантели перед собой двумя руками': ['front_raise', 'db_shared', 'Одна гантель двумя руками'],
  'Тяга штанги к подбородку': ['upright_row', 'bb', 'Со штангой'],
  'Разведения в наклоне': ['rear_delt', 'db', 'С гантелями в наклоне'],
  'Обратная бабочка': ['rear_delt', 'mc', 'Обратная бабочка'],
  'Y-подъемы': ['y_raise', 'db', 'С гантелями'],
  'Сгибания рук в тренажёре': ['biceps_curl', 'mc', 'В тренажёре'],
  'Подъём штанги на бицепс': ['biceps_curl', 'bb', 'Со штангой'],
  'Сгибания рук с гантелями': ['biceps_curl', 'db', 'С гантелями'],
  'Молотки': ['hammer_curl', 'db', 'С гантелями'],
  'Сгибания рук на скамье Скотта': ['preacher_curl', 'mc', 'В тренажёре'],
  'Сгибания рук в кроссовере': ['biceps_curl', 'cb', 'На блоке'],
  'Французский жим': ['french_press', 'bb', 'Со штангой лёжа'],
  'Разгибания рук на блоке': ['triceps_pushdown', 'cb', 'На блоке'],
  'Разгибания руки из-за головы': ['overhead_triceps', 'db', 'С гантелью'],
  'Разгибания в наклоне': ['triceps_kickback', 'db', 'С гантелью'],
  'Жим узким хватом': ['close_grip_bench', 'bb', 'Со штангой'],
  'Отжимания от скамьи сзади': ['bench_dip', 'bw', 'С собственным весом'],
  'Скручивания': ['crunch', 'floor', 'На полу'],
  'Скручивания на наклонной скамье': ['crunch', 'incline', 'На наклонной скамье'],
  'Обратные скручивания на прямой скамье': ['reverse_crunch', 'bench', 'На прямой скамье'],
  'Обратные скручивания на наклонной скамье': ['reverse_crunch', 'incline', 'На наклонной скамье'],
  'Подъем ног к турнику': ['leg_raise', 'hang', 'В висе'],
  'Подъём ног в упоре на локтях': ['leg_raise', 'chair', 'В упоре на локтях'],
  'Молитва на пресс, кроссовер': ['cable_crunch', 'cb', 'В кроссовере'],
  'Молитва на пресс, блочный тренажёр': ['cable_crunch', 'stack', 'Блочный тренажёр'],
  'Молитва на пресс, рычажный тренажёр': ['cable_crunch', 'lever', 'Рычажный тренажёр'],
  'Скручивания в тренажёре': ['crunch', 'mc', 'В тренажёре'],
  'Планка': ['plank', 'bw', 'На локтях'],
  'Боковая планка': ['side_plank', 'bw', 'На локте'],
  'Русские скручивания': ['russian_twist', 'bw', 'Без веса'],
  'Боковые наклоны с гантелью': ['side_bend', 'db', 'С гантелью'],
  'Дровосек в кроссовере': ['woodchop', 'cb', 'В кроссовере'],
  'Ролик для пресса': ['ab_wheel', 'bw', 'С колен'],
  'Вакуум': ['vacuum', 'bw', 'Без веса'],
};

const low = s => String(s ?? '').toLowerCase().replace(/ё/g, 'е');
const BY_NAME = new Map();
for (const c of CATALOG) {
  const m = MAP[c.n];
  if (!m) continue;
  const [fid, vid, vn, p] = m, e = {fid, vid, vn, p: p || {}, n: c.n, eq: c.eq};
  BY_NAME.set(low(c.n), e);
  for (const a of c.a || []) if (!BY_NAME.has(low(a))) BY_NAME.set(low(a), e);
}
// записи справочника без семейства — ошибка разметки (ловит тест)
export const unmapped = () => CATALOG.filter(c => !MAP[c.n]).map(c => c.n);
export const catalogEntry = n => BY_NAME.get(low(n)) || null;
export const famName = fid => FAMILIES[fid]?.n || (String(fid || '').startsWith('x:') ? fid.slice(2) : '');
// все варианты семейства из справочника: [{vid, vn, names:[...], p}]
export function variantsOf(fid) {
  const m = new Map();
  for (const [n, [f, vid, vn, p]] of Object.entries(MAP)) {
    if (f !== fid) continue;
    const k = vid + '|' + JSON.stringify(p || {});
    if (!m.has(k)) m.set(k, {vid, vn, p: p || {}, names: []});
    m.get(k).names.push(n);
  }
  return [...m.values()];
}

// Свои названия (из дневника и программ): семейство по ключевым словам, параметры — из текста.
// Порядок важен: более узкие правила раньше («болгарск» раньше «выпад», «на одной ноге» раньше «мост»).
/** @type {Array<[RegExp, string]>} */
const KW = [
  [/болгарск|сплит.?присед/, 'bulgarian'],
  [/жим\s+(одной|1)\s+ног/, 'single_leg_press'],
  [/румынск\S*\s+(на\s+)?(одной|1)\s+ног/, 'single_leg_rdl'],
  [/мост\S*\s+(на\s+)?(одной|1)\s+ног/, 'single_leg_bridge'],
  [/(пистолет|присед\S*\s+(на\s+)?(одной|1)\s+ног)/, 'single_leg_squat'],
  [/выпад\S*\s+назад|обратн\S+\s+выпад/, 'reverse_lunge'],
  [/выпад\S*\s+в\s+ходьбе/, 'walking_lunge'],
  [/боков\S*\s+выпад/, 'lateral_lunge'],
  [/реверанс/, 'curtsy_lunge'],
  [/выпад/, 'lunge'],
  [/зашагив|step.?up/, 'step_up'],
  [/фронтальн\S*\s+присед/, 'front_squat'],
  [/плие|сумо.?присед/, 'plie_squat'],
  [/обратн\S*\s+гакк/, 'reverse_hack'],
  [/гакк/, 'hack_squat'],
  [/маятник/, 'pendulum_squat'],
  [/сисси/, 'sissy_squat'],
  [/присед/, 'squat'],
  [/жим\s+ног|жим\s+платформ/, 'leg_press'],
  [/разгибан\S*\s+(ног|на\s+квадр)/, 'leg_extension'],
  [/румынск/, 'romanian_dl'],
  [/на\s+прямых\s+ногах|мертв/, 'stiff_leg_dl'],
  [/станов/, 'deadlift'],
  [/гуд\s*морн/, 'good_morning'],
  [/скандинав/, 'nordic_curl'],
  [/сгибан\S*\s+(ног|голен)/, 'leg_curl'],
  [/фрогги|лягуш/, 'frog_pump'],
  [/мостик\s+л[её]жа|на\s+полу|глют.?бридж/, 'glute_bridge'],
  [/ягодичн\S*\s+мост|хип.?траст|hip\s*thrust/, 'hip_thrust'],
  [/скорпион/, 'scorpion'],
  [/(отведен|мах)\S*\s+ног\S*\s+назад|кикб[еэ]к\s+(ног|в\s+кросс)|на\s+четвереньках/, 'glute_kickback'],
  [/(разведен|отведен)\S*\s+(на\s+ягодиц|ног|бедр)|абдукц|(махи|отведен|разведен)\S*\s.*на\s+ягодиц/, 'hip_abduction'],
  [/ходьба\s+с\s+резин/, 'band_walk'],
  [/сведен\S*\s+ног|аддукц/, 'hip_adduction'],
  [/обратн\S*\s+гиперэкст/, 'reverse_hyper'],
  [/гиперэкст/, 'back_extension'],
  [/носк\S*\s+сидя|икры\s+сидя/, 'calf_raise_seated'],
  [/носк|икр/, 'calf_raise'],
  [/мах\S*\s+гир|свинг/, 'kb_swing'],
  [/австрал|горизонтальн\S*\s+подтяг/, 'australian_row'],
  [/подтяг|гравитрон$/, 'pullup'],
  [/верхн\S*\s+блок|вертикальн\S*\s+тяг|тяга\s+сверху/, 'lat_pulldown'],
  [/пуловер|прямыми\s+руками/, 'pullover'],
  [/т-гриф\S*\s+(от\s+груди)?$/, 'tbar_row'],
  [/жим\s+т-гриф/, 'tbar_press'],
  [/нижн\S*\s+блок|горизонтальн\S*\s+(тяг|блок)|хаммер(?!.*жим)|тяга\s+в\s+хаммере/, 'seated_row'],
  [/тяга\s+(штанги|гантел\S*)\s+(в\s+наклоне|л[её]жа)|тяга\s+гантели|в\s+наклоне.*тяга/, 'bent_row'],
  [/тяга\s+к\s+лицу|face\s*pull/, 'face_pull'],
  [/шраг/, 'shrug'],
  [/узк\S*\s+хват/, 'close_grip_bench'],
  [/жим\S*\s+.*(наклонн|45|под\s+углом)/, 'incline_press'],
  [/жим\s+арнольд/, 'arnold_press'],
  [/жим\S*\s+.*(стоя|сидя|над\s+голов|армейск|на\s+плечи)/, 'overhead_press'],
  [/жим\S*\s+.*(л[её]жа|от\s+груди)|жим\s+в\s+хаммере/, 'bench_press'],
  [/бабочк|пек.?дек|сведен\S*\s+(рук|в\s+кросс)|кроссовер$|разведен\S*\s+гантел\S*\s+л[её]жа/, 'chest_fly'],
  [/брусь/, 'dip'],
  [/обратн\S*\s+отжим|отжиман\S*\s+от\s+скамьи\s+сзади/, 'bench_dip'],
  [/отжим/, 'pushup'],
  [/(махи|отведен|разведен|подъ[её]м)\S*\s+.*(в\s+стороны|вбок|в\s+сторону)|боков\S*\s+отведен/, 'lateral_raise'],
  [/перед\s+собой|фронтальн\S*\s+подъ[её]м/, 'front_raise'],
  [/к\s+подбородку/, 'upright_row'],
  [/задн\S*\s+дельт|обратн\S*\s+бабочк|(разведен|махи)\S*\s+в\s+наклоне/, 'rear_delt'],
  [/y-|у-отвед/, 'y_raise'],
  [/молот/, 'hammer_curl'],
  [/скотт/, 'preacher_curl'],
  [/бицепс|сгибан\S*\s+рук/, 'biceps_curl'],
  [/французск/, 'french_press'],
  [/из-за\s+головы/, 'overhead_triceps'],
  [/кикб[еэ]к|разгибан\S*\s+в\s+наклоне/, 'triceps_kickback'],
  [/трицепс|разгибан\S*\s+рук/, 'triceps_pushdown'],
  [/молитв/, 'cable_crunch'],
  [/обратн\S*\s+скруч/, 'reverse_crunch'],
  [/русск\S*\s+скруч/, 'russian_twist'],
  [/скруч/, 'crunch'],
  [/подъ[её]м\S*\s+ног|капитанск/, 'leg_raise'],
  [/боков\S*\s+планк/, 'side_plank'],
  [/планк/, 'plank'],
  [/боков\S*\s+наклон/, 'side_bend'],
  [/дровосек/, 'woodchop'],
  [/ролик/, 'ab_wheel'],
  [/вакуум/, 'vacuum'],
];
const famOfText = t => { for (const [re, f] of KW) if (re.test(t)) return f; return null; };
// оборудование из текста; без пометки — по семейству и весу (с весом в болгарских — гантели)
const eqOfText = t => /смит|smith/.test(t) ? 'sm' : /штанг/.test(t) ? 'bb' : /гантел/.test(t) ? 'db' : /гир/.test(t) ? 'kb'
  : /гравитрон/.test(t) ? 'gravitron' : /резин|эспандер/.test(t) ? 'band' : /кроссовер|блок/.test(t) ? 'cb' : /рычажн|хаммер/.test(t) ? 'lever'
  : /45\s*°|45\s*град|под\s+45/.test(t) ? 'p45' : /тренаж[её]р|машин/.test(t) ? 'mc' : /без\s+веса|св(оим|ой)\s+вес/.test(t) ? 'bw' : null;

// Параметры выполнения из текста (название, вариант, заметка) — только то, что сказано явно
export function paramsOfText(text) {
  const t = low(text), p = {};
  if (/(одн(ой|а)|1)\s+гантел/.test(t)) p.nd = 1;
  else if (/(дв(умя|е)|2)\s+гантел|гантел\S*\s+(в\s+)?обеих|по\s+гантел\S*\s+в\s+кажд/.test(t)) p.nd = 2;
  // R-04: сначала отрицания — «без поддержки» содержит «поддерж», «без степа» содержит «степ»
  if (/без\s+(поддерж|опор)/.test(t)) p.sp = 0;
  else if (/поддерж|с\s+опорой|опор\S*\s+(рук|о\s+)|держ\S*\s+за/.test(t)) p.sp = 1;
  if (/без\s+(степ|платформ|возвыш|подставк)|с\s+пола(?![а-я])/.test(t)) p.st = 0;
  else if (/степ|платформ|возвыш|с\s+подставк|дефицит/.test(t)) p.st = 1;
  if (/неполн\S*\s+амплитуд|частичн/.test(t)) p.rom = 'partial';
  else if (/глубок|полн\S*\s+амплитуд/.test(t)) p.rom = 'deep';
  else if (/обычн\S*\s+амплитуд/.test(t)) p.rom = 'norm';
  if (/обратн\S*\s+хват/.test(t)) p.grip = 'reverse';
  else if (/параллельн\S*\s+хват|нейтральн\S*\s+хват/.test(t)) p.grip = 'neutral';
  else if (/широк\S*\s+хват/.test(t)) p.grip = 'wide';
  else if (/обычн\S*\s+хват/.test(t)) p.grip = 'norm';
  return p;
}

// Запись дневника или строка программы → {fid, vid, vn, p, known, amb}
//   known — название есть в справочнике (или узнано по ключевым словам);
//   amb — что неизвестно и влияет на расчёт (число гантелей при «весе на руку»).
// Явные поля записи (fid, vid, nd, sp, st, rom, grip) важнее текста.
// S1 (этап 2, 06-architecture): разбор зависит только от этих полей записи — результат кэшируется по ним.
// Справочник и правила разбора статичны, поэтому кэш не устаревает; наружу отдаётся копия (p и amb не общие).
const RES = new Map();
// Старые записи после замены могли сохранить код исходного задания, а не
// выполненного упражнения. Снимаем только подтверждённый конфликт с src, без записи в дневник.
function actualVariant(it) {
  if(!it?.vid || !it.src || !it.ex || it.src===it.ex || it.was || it.band || /резин|эспандер|band/i.test([it.v,it.l,it.n].filter(Boolean).join(' '))) return it;
  const actual=catalogEntry(it.ex);
  if(!actual || it.vid===actual.vid || it.fid && it.fid!==actual.fid) return it;
  const original=resolveRaw({ex:it.src});
  return original.vid===it.vid && original.vid!=='any' ? {...it,vid:actual.vid} : it;
}
// Вес задан: общий w или хотя бы один подход sets[] с весом (A1-D03: запись только с весами в подходах — тоже «с весом»)
const hasW = it => it?.w > 0 || (Array.isArray(it?.sets) && it.sets.some(s => s?.w > 0));
const resKey = it => [it?.ex || it?.src || '', it?.v, it?.n, it?.fid, it?.vid, it?.mc ? 1 : 0, hasW(it) ? 1 : 0, it?.wt, it?.nd, it?.sp, it?.st, it?.rom, it?.grip, it?.band, it?.l].join('\u0001');
export function resolve(input) {
  const it=actualVariant(input);
  const k = resKey(it);
  let r = RES.get(k);
  if (!r) { if (RES.size > 20000) RES.clear(); r = resolveRaw(it); RES.set(k, r); }
  return {...r, p: {...r.p}, amb: [...r.amb]};
}
function resolveRaw(it) {
  const ex = it?.ex || it?.src || '', t = low([ex, it?.v, it?.n].filter(Boolean).join(' '));
  const ce = catalogEntry(ex);
  let fid = it?.fid || ce?.fid || null, vid = it?.vid || ce?.vid || null, vn = ce?.vn || '';
  const fromText = paramsOfText(t), p = {...(ce?.p || {}), ...fromText};
  if (!fid) { fid = famOfText(low(ex)) || famOfText(t); }
  if (fid && !vid) {
    const eq = eqOfText(t) || (it?.mc ? 'mc' : hasW(it) && (it?.wt === 'arm' || fid === 'bulgarian') ? 'db' : hasW(it) ? null : 'bw');
    // вариант справочника с тем же оборудованием, если есть
    const vs = variantsOf(fid), v = eq && (vs.find(x => x.vid === eq) || vs.find(x => x.vid.startsWith(eq)));
    vid = v ? v.vid : eq || 'any'; vn = v ? v.vn : '';
  }
  const known = !!fid;
  if (!fid) fid = 'x:' + low(ex).replace(/\s+/g, ' ').trim();
  for (const k of ['nd', 'sp', 'st']) if ((k !== 'nd' && it?.[k] === 0) || it?.[k] === 1 || it?.[k] === 2) p[k] = it[k];
  // F-04: явное «обычное» ('norm') отменяет амплитуду/хват из названия и старой заметки
  for (const k of ['rom', 'grip']) if (it?.[k] === 'norm') delete p[k]; else if (it?.[k]) p[k] = it[k];
  const bd = bandKey(it);
  if (bd) p.band = bd;
  // Обычное условие совпадает с базовым. В reqOf явное требование тренера сохраняется.
  for (const k of ['rom', 'grip']) if (p[k] === 'norm') delete p[k];
  // «С опорой» в старой заметке не уточняет число гантелей. В форме опора рукой записывает nd явно.
  // EX-03 — прежнее обозначение варианта болгарских выпадов со степа и поддержкой рукой.
  const supportedStep = fid === 'bulgarian' && p.st === 1 && /поддержкой/.test(low(it?.v || ''));
  if (p.nd == null && p.sp === 1 && vid === 'db' && (it?.sp === 1 || /опор\S*\s+рук/.test(t) || supportedStep)) p.nd = 1;
  const amb = [];
  const load = resolvedWeight(it, fid, vid, p, !!FAMILIES[fid]?.uni);
  if (load.countSelectable && load.wt === 'arm' && hasW(it) && load.count == null) amb.push('nd');
  return {fid, vid: vid || 'any', vn, p, known, amb, uni: !!FAMILIES[fid]?.uni};
}

const STANDARD_DB = new Set(['lateral_raise', 'rear_delt', 'front_raise', 'incline_press']);
const SIDE_RAISE = new Set(['lateral_raise', 'rear_delt', 'front_raise']);
const LEGACY_MIXED_DB = new Set(['bulgarian','romanian_dl','single_leg_rdl']);
const twoHandsOne = it => /(?:одн\S*\s+(?:гантел|снаряд)\S*.{0,24}(?:двумя|обеими)\s+рук|(?:двумя|обеими)\s+рук\S*.{0,24}одн\S*\s+(?:гантел|снаряд)|one\s+dumbbell.{0,24}both\s+hands)/iu.test([it?.ex, it?.v, it?.n].filter(Boolean).join(' '));

// Значение в поле, физические снаряды и работающие стороны — независимые характеристики.
// Сохранённое wt/nd не исправляем по каталогу: правило каталога заполняет только неизвестное.
function resolvedWeight(it, fid, vid, p, uni) {
  const sv = splitVid(fid, vid), db = sv.eq === 'db', carry = CARRY.has(fid);
  const machine = ['machine', 'assist'].includes(EQ[sv.eq]?.k);
  const shared = db && it?.nd!==2 && (fid === 'front_raise' && (vid==='db_shared'||twoHandsOne(it)) ||
    fid === 'bent_row' && /^тяга гантели в наклоне двумя руками$/u.test(low(it?.ex || '')));
  const standard = db && vid === 'db' && STANDARD_DB.has(fid) && !shared;
  const fixedCount = shared ? 1 : standard ? 2 : sv.nd;
  const explicit = it?.wt || (/на ногу/.test(it?.n || '') ? 'leg' : /на (каждую )?руку/.test(it?.n || '') ? 'arm' : '');
  const wt = shared ? 'total' : machine && carry && explicit === 'arm' ? 'total' : explicit || (standard || (db && LEGACY_MIXED_DB.has(fid) && hasW(it)) ? 'arm' : 'total');
  const count = shared ? 1 : p.nd === 1 || p.nd === 2 ? p.nd : fixedCount;
  const side = carry || wt === 'leg' ? 'leg' : wt === 'arm' ? 'arm' : null;
  // Отведения одной и той же гантелью по очереди — два повторения на разные руки, не один с удвоенным весом.
  // Для стандартной пары последовательное выполнение также можно записать отдельными подходами по сторонам.
  const separate = !!(it?.side === 'L' || it?.side === 'R' || it?.rL != null || it?.rR != null);
  const sideRaise = db && SIDE_RAISE.has(fid) && !shared;
  const limbs = carry ? 'carry' : shared ? 'both' : sv.limbs || (uni || wt === 'leg' || sideRaise || (wt === 'arm' && !machine && (separate || count === 1)) ? 'each' : 'both');
  const notation = sideRaise && wt === 'total' ? 'sum' : wt;
  const countSelectable = db && !fixedCount;
  const input = wt === 'arm' ? carry || fid === 'incline_press' || (db && !standard && limbs !== 'each') ? 'implement' : 'perSide' : wt === 'leg' ? 'perSide' : 'total';
  return {wt, notation, input, count, countSelectable, fixedCount, carry, side, limbs, shared, standard, sideRaise, machine, exercise:fid, variant:vid};
}

export function weightPolicy(it) {
  const r = resolve(it);
  return resolvedWeight(it, r.fid, r.vid, r.p, r.uni);
}
// резинка: явное поле или цвет в пометке («Зелёная резинка (17–54 кг)»); свой справочник — по id
/** @type {Array<[string, RegExp]>} */
const BAND_RE = [['orange', /оранж|ж[её]лт|orange|yellow/], ['red', /красн|\bred\b/], ['purple', /фиолет|purple/], ['green', /зел[её]н|green/], ['blue', /син|ч[её]рн|blue|black/]];
export function bandKey(it) {
  if (it?.band) return it.band;
  const t = low(it?.l || '');
  if (!/резин|band|эспандер/.test(t)) return null;
  for (const [k, re] of BAND_RE) if (re.test(t)) return k;
  return null;
}
// семейства, где «вес на руку» может значить и одну, и две гантели (держишь по одной в каждой руке или одну)

const rearDeltName = name => /^(отведения вбок(?: в наклоне)?)$/u.test(low(name).trim());
export const sameExerciseName = (a, b) => a === b || (rearDeltName(a) && rearDeltName(b));
export const sameFamily = (a, b) => resolve(a).fid === resolve(b).fid;
// Ключ сопоставимости: веса сравниваются напрямую, только если совпадают семейство, вариант,
// тренажёр, число снарядов, опора, степ, амплитуда, хват и помощь резинки (раздел 10.2).
// R-03: дополнительно — зал (если тренажёр не указан: в разных залах это разные машины), формат
// записи веса (общий / на руку / на ногу) и явное число сторон.
// Гравитрон (П-5, решение владелицы 16.12): помощь — не условие, а нагрузка (противовес). История одна при любой
// помощи; меньше помощи — тяжелее. Поэтому помощь в ключ не входит, а сравнение идёт по помощи и повторам
// (assistRecs, prsOf, ядро metrics.progressFacts), а не по «весу».
// Неизвестное число гантелей ('?') не равно подтверждённому: такие записи с ними не сравниваются.
// Отсутствие степа и опоры в записи = «без» (0) — так же, как явный 0 из «без степа».
const MACH = new Set(['mc', 'lever', 'cb', 'p45', 'sm', 'gravitron']);
const MV = new Map();
const isMachineVid = (fid, vid) => { const k = fid + ':' + vid; let v = MV.get(k); if (v == null) MV.set(k, v = MACH.has(vid) || ['machine', 'assist'].includes(EQ[splitVid(fid, vid).eq]?.k)); return v; };
export function compKey(it, gym = it?.gym) {
  const r = resolve(it), p = r.p, n = it?.n || '', w0 = it?.wt || (/на ногу/.test(n) ? 'leg' : /на (каждую )?руку/.test(n) ? 'arm' : '');
  const load = resolvedWeight(it, r.fid, r.vid, p, r.uni);
  // П-2: две гантели «на руку» и их сумма «общим весом» — одна нагрузка (asExt: вес × 2) и одна история
  const pair = load.wt === 'arm' && load.count === 2 && load.limbs !== 'each';
  const wt = load.shared ? 'shared' : load.sideRaise ? 'arm' : load.standard || load.carry ? (load.wt === 'total' || pair ? '' : load.wt) : w0 === 'total' || pair ? '' : w0;
  // П-4: тренажёр без указанного id — «вероятно тот же» только в этом зале (блоки, рычажные, Смит, гравитрон)
  const where = isMachineVid(r.fid, r.vid) && !it?.mc ? 'g:' + (gym || '?') : '';
  // Гантели «на ногу» без числа в старой записи — то же, что новая запись подставляет сама (две; с опорой рукой одна)
  const legDefault = load.countSelectable && load.wt === 'leg' ? (p.sp === 1 ? 1 : load.count ?? 2) : '';
  const nd = load.shared ? 1 : load.sideRaise ? '' : load.carry && load.countSelectable ? load.count??'?' :
    (load.standard && load.count === 2) || pair ? '' : p.nd ?? (r.amb.includes('nd') ? '?' : legDefault);
  return [r.fid, r.vid, it?.mc || '', where, wt, it?.sd === 1 || it?.sd === 2 ? 'sd' + it.sd : '', nd, p.sp ?? 0, p.st ?? 0, p.rom || '', p.grip || '', p.band || '', p.stance || '', p.focus || '', ''].join('|');
}
// вес на гравитроне — помощь (противовес): меньше помощи — сложнее
export const isAssistW = it => resolve(it).vid === 'gravitron';
// Подпись условий варианта: «две гантели, со степа, с опорой рукой»
export function condText(it) {
  const r = resolve(it), p = r.p, out = [];
  if (r.vn && !(r.vid === 'db' && (p.nd === 1 || p.nd === 2))) out.push(r.vn.toLowerCase());
  if (p.nd === 2) out.push('две гантели'); else if (p.nd === 1 && r.vid === 'db') out.push('одна гантель');
  if (p.st) out.push('со степа');
  if (p.sp === 1) out.push('с опорой рукой'); else if (p.sp === 0 && r.uni) out.push('без опоры');
  if (p.rom === 'deep') out.push('полная амплитуда'); else if (p.rom === 'partial') out.push('неполная амплитуда');
  if (p.grip) out.push({reverse: 'обратный хват', neutral: 'параллельный хват', wide: 'широкий хват'}[p.grip]);
  return [...new Set(out)].join(', ');
}

// Как классифицировать переход между двумя записями (раздел 2 и 10):
//   'same' — тот же вариант и условия; 'load' — тот же вариант, другой вес;
//   'variant' — другое оборудование или вариант того же упражнения;
//   'harder' / 'easier' — изменились условия сложности (степ, опора, резинка);
//   'cond' — условия изменились в разные стороны (степ добавлен, опора рукой тоже): только факт смены условий (П-6);
//   'sub' — другое упражнение (замена).
export function changeKind(a, b) {
  const A = resolve(a), B = resolve(b);
  if (A.fid !== B.fid) return 'sub';
  if (A.vid !== B.vid || (a.mc || '') !== (b.mc || '') || (A.p.nd ?? null) !== (B.p.nd ?? null) || (A.p.grip || '') !== (B.p.grip || '')) {
    if (A.fid === 'pullup' && assistOf(a) > assistOf(b)) return 'easier';
    return 'variant';
  }
  if (A.vid === 'gravitron' && (+a.w || 0) !== (+b.w || 0)) return (+b.w || 0) < (+a.w || 0) ? 'harder' : 'easier';
  // П-6: степ и опора рукой меняются в разные стороны — не выводим «сложнее/легче» и не считаем тот же вариант
  const up = (!A.p.st && B.p.st) || (A.p.rom !== 'deep' && B.p.rom === 'deep') || (A.p.sp === 1 && B.p.sp !== 1) || (A.p.rom === 'partial' && B.p.rom !== 'partial'),
    down = (A.p.st && !B.p.st) || (A.p.rom === 'deep' && B.p.rom !== 'deep') || (A.p.sp !== 1 && B.p.sp === 1) || (A.p.rom !== 'partial' && B.p.rom === 'partial');
  if (up && down) return 'cond';
  const d = harder(B.p) - harder(A.p);
  if (d > 0) return 'harder';
  if (d < 0) return 'easier';
  return (+a.w || 0) === (+b.w || 0) ? 'same' : 'load';
}
// сложность условий: степ и полная амплитуда — сложнее, опора рукой — проще (уровень, не вес)
const harder = p => (p.st ? 1 : 0) + (p.rom === 'deep' ? 1 : p.rom === 'partial' ? -1 : 0) - (p.sp === 1 ? 1 : 0);
// помощь в подтягиваниях: резинка/гравитрон → кг помощи (из своего справочника резинок или по умолчанию)
export function assistOf(it, bands = []) {
  if (!it) return 0;
  const bk = bandKey(it), own = bands.find(b => b.id === bk);
  if (own) return ((+own.lo || 0) + (+own.hi || 0)) / 2;
  if (bk) { const d = {orange: 8.5, red: 13.5, purple: 24, green: 35.5, blue: 50}[bk]; if (d) return d; }
  const r = resolve(it);
  if (r.vid === 'gravitron') return +it.w || 0;
  return r.vid === 'band' ? 20 : 0;
}

// Подбор вариантов и замен для окна «Изменить вариант / Заменить упражнение» (раздел 8)
export function alternatives(it) {
  const r = resolve(it), vs = variantsOf(r.fid);
  const subs = (FAMILIES[r.fid]?.subs || []).map(f => ({fid: f, n: FAMILIES[f].n, names: variantsOf(f).flatMap(v => v.names)}));
  return {fid: r.fid, n: famName(r.fid), current: r.vid, variants: vs, subs};
}

// Вид перехода между двумя вариантами для отчёта (раздел 10): что именно изменилось.
//   'rom'  — амплитуда увеличена (степ, полная амплитуда);
//   'tech' — техника сложнее: убрана опора, меньше помощи резинки/гравитрона;
//   'self' — помощь больше не нужна (подтягивания без резинки);
//   'easier' — условия облегчены; 'variant' — другой способ или оборудование; 'sub' — замена.
export function stepKind(a, b, bands = []) {
  const k = changeKind(a, b);
  if (k === 'sub') return 'sub';
  if (k === 'cond') return 'variant';
  const A = assistOf(a, bands), B = assistOf(b, bands);
  if (A > 0 && B === 0) return 'self';
  if (A > B) return 'tech';
  if (B > A) return 'easier';
  const P = resolve(a).p, Q = resolve(b).p;
  if ((!P.st && Q.st) || (P.rom !== 'deep' && Q.rom === 'deep')) return 'rom';
  if (P.sp === 1 && Q.sp !== 1) return 'tech';
  if (k === 'easier') return 'easier';
  return k === 'same' || k === 'load' ? 'same' : 'variant';
}
export const STEP_T = {rom: 'Увеличена амплитуда', tech: 'Освоен более сложный вариант', self: 'Самостоятельное выполнение — помощь больше не нужна',
  easier: 'Условия облегчены', variant: 'Изменён способ выполнения', sub: 'Замена упражнения'};
