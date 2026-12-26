// Перевод названий упражнений, которые вписал пользователь: свой словарь, без внешних сервисов.
// Название разбирается на движение, инвентарь и условия и собирается заново на нужном языке.
// Если хоть одно слово незнакомо, название остаётся как есть: половина на половину хуже, чем по-русски.
// Записи дневника не меняются — это только показ.

/** @typedef {[RegExp, string, string]} Rule — шаблон (в нижнем регистре, ё → е), английский, немецкий */
const W = '[а-я-]*';
const R = (src, en, de) => /** @type {Rule} */ ([new RegExp(`(^|\\s)(?:${src.replace(/~/g, W)})(?=\\s|$)`), en, de]);

// Движение: без него строка не считается упражнением («Со штангой» — это не упражнение).
// Порядок важен: длинные и узкие раньше общих.
const MOVE = [
  R('гакк-присед~', 'hack squat', 'Hackenschmidt-Kniebeuge'),
  R('(?:гоблет|кубков~)[ -]присед~', 'goblet squat', 'Goblet-Kniebeuge'),
  R('болгарск~ (?:сплит-)?(?:присед~|выпад~)', 'Bulgarian split squat', 'Bulgarische Kniebeuge'),
  R('сисси-присед~', 'sissy squat', 'Sissy-Kniebeuge'),
  R('присед~ плие|плие(?:-присед~)?', 'plié squat', 'Plié-Kniebeuge'),
  R('(?:фронтальн~ присед~|присед~ фронтальн~)', 'front squat', 'Frontkniebeuge'),
  R('присед~ сумо|сумо-присед~', 'sumo squat', 'Sumo-Kniebeuge'),
  R('присед(?:ани~)?', 'squat', 'Kniebeuge'),
  R('румынск~(?: тяг~| станов~)?', 'Romanian deadlift', 'Rumänisches Kreuzheben'),
  R('(?:станов~ тяг~|тяг~) на прямых ногах|мертв~ тяг~', 'stiff-leg deadlift', 'Kreuzheben mit gestreckten Beinen'),
  R('станов~ сумо|сумо[ -](?:станов~|тяг~)', 'sumo deadlift', 'Sumo-Kreuzheben'),
  R('(?:классическ~ )?станов~(?: тяг~)?', 'deadlift', 'Kreuzheben'),
  R('(?:тяг~ )?(?:вертикальн~ тяг~|верхн~ блок~)', 'lat pulldown', 'Latziehen'),
  R('(?:тяг~ )?(?:нижн~ блок~|горизонтальн~ тяг~)', 'seated row', 'Rudern sitzend'),
  R('тяг~ к лицу', 'face pull', 'Face Pull'),
  R('тяг~(?: штанг~)? к подбородку', 'upright row', 'Aufrechtes Rudern'),
  R('тяг~ т-гриф~', 'T-bar row', 'T-Bar-Rudern'),
  R('тяг~(?: (?:штанг~|гантел~))? в наклоне', 'bent-over row', 'vorgebeugtes Rudern'),
  R('рычажн~ тяг~ сверху', 'lever pulldown', 'Latziehen am Hebel'),
  R('жим~ ног~', 'leg press', 'Beinpresse'),
  R('жим~ платформ~', 'leg press', 'Beinpresse'),
  R('жим~ одной ног~', 'single-leg press', 'einbeinige Beinpresse'),
  R('жим~(?: (?:штанг~|гантел~))? лежа', 'bench press', 'Bankdrücken'),
  R('жим~(?: (?:штанг~|гантел~))? на наклонной(?: скамье)?', 'incline bench press', 'Schrägbankdrücken'),
  R('армейск~ жим~|жим~(?: (?:штанг~|гантел~))? (?:стоя|над головой|на плечи)', 'overhead press', 'Schulterdrücken'),
  R('жим~ арнольда', 'Arnold press', 'Arnold-Press'),
  R('жим~ узким хватом', 'close-grip bench press', 'enges Bankdrücken'),
  R('жим~ от груди', 'chest press', 'Brustpresse'),
  R('французск~ жим~', 'skull crusher', 'French Press'),
  R('жим~', 'press', 'Drücken'),
  // «Ягодичный мост» в справочнике — со штангой: в приложении это Hip Thrust; мост на полу — Glute Bridge (EXACT)
  R('ягодичн~ мост~|мост~ на ягодиц~', 'hip thrust', 'Hip Thrust'),
  R('глют-бридж', 'glute bridge', 'Glute Bridge'),
  R('хип[ -]?траст~', 'hip thrust', 'Hip Thrust'),
  R('лягушач~ мост~|фрогги', 'frog bridge', 'Froschbrücke'),
  R('болгарск~', 'Bulgarian split squat', 'Bulgarische Kniebeuge'),
  R('(?:обратн~ )?выпад~ назад|обратн~ выпад~', 'reverse lunge', 'Ausfallschritt rückwärts'),
  R('выпад~ в ходьбе', 'walking lunge', 'Ausfallschritte im Gehen'),
  R('боков~ выпад~', 'lateral lunge', 'seitlicher Ausfallschritt'),
  R('реверанс-выпад~|выпад~-реверанс', 'curtsy lunge', 'Knicks-Ausfallschritt'),
  R('выпад~', 'lunge', 'Ausfallschritt'),
  R('зашагивани~(?: на платформу)?', 'step-up', 'Step-up'),
  R('гуд морнинг', 'good morning', 'Good Morning'),
  R('скандинавск~ сгибани~', 'Nordic curl', 'Nordic Curl'),
  R('сгибани~ (?:голени|ног)', 'leg curl', 'Beinbeugen'),
  R('разгибани~ (?:ног|на квадрицепс)', 'leg extension', 'Beinstrecken'),
  R('отведени~ ног~ назад|мах~ (?:ног~|ногой) назад', 'glute kickback', 'Glute Kickback'),
  R('отведени~ (?:ног~|бедра)(?: в сторону)?|разведени~ (?:ног|на ягодицы)', 'hip abduction', 'Hüftabduktion'),
  R('сведени~ ног', 'hip adduction', 'Hüftadduktion'),
  R('обратн~ гиперэкстензи~', 'reverse hyperextension', 'Reverse Hyperextension'),
  R('гиперэкстензи~', 'back extension', 'Rückenstrecken'),
  R('(?:мах~|свинг~) гир~', 'kettlebell swing', 'Kettlebell Swing'),
  R('(?:подъем~ на носки|икры)', 'calf raise', 'Wadenheben'),
  R('австралийск~ подтягивани~|горизонтальн~ подтягивани~', 'inverted row', 'Rudern am niedrigen Holm'),
  R('подтягивани~', 'pull-up', 'Klimmzug'),
  R('отжимани~ на брусьях|брусья', 'dip', 'Dips'),
  R('отжимани~', 'push-up', 'Liegestütz'),
  R('пуловер~', 'pullover', 'Pullover'),
  R('шраг~', 'shrug', 'Shrugs'),
  R('бабочк~|сведени~(?: рук)?', 'fly', 'Fliegende'),
  R('разведени~', 'fly', 'Fliegende'),
  R('(?:боков~ )?(?:отведени~|мах~)(?: рук)? (?:в стороны|в сторону|вбок)|боков~ отведени~', 'lateral raise', 'Seitheben'),
  R('(?:фронтальн~ подъем~|подъем~(?: (?:одной )?(?:рук|гантел~))? перед собой)', 'front raise', 'Frontheben'),
  R('молотк~(?:ов~ сгибани~)?|молотки', 'hammer curl', 'Hammercurl'),
  R('(?:сгибани~(?: рук)?(?: на бицепс)?|подъем~(?: штанг~)? на бицепс|бицепс)', 'biceps curl', 'Bizepscurl'),
  R('(?:разгибани~(?: рук~?)?(?: на трицепс)?|трицепс)', 'triceps extension', 'Trizepsdrücken'),
  R('обратн~ скручивани~', 'reverse crunch', 'umgekehrter Crunch'),
  R('русск~ скручивани~', 'Russian twist', 'Russian Twist'),
  R('скручивани~|молитв~(?: на пресс)?', 'crunch', 'Crunch'),
  R('подъем~ ног', 'leg raise', 'Beinheben'),
  R('боков~ планк~', 'side plank', 'Seitstütz'),
  R('планк~', 'plank', 'Plank'),
  R('дровосек~', 'woodchop', 'Woodchopper'),
  R('боков~ наклон~', 'side bend', 'Seitbeuge'),
  R('(?:ролик~ (?:для пресса)?)', 'ab wheel rollout', 'Bauchroller'),
  R('вакуум~', 'stomach vacuum', 'Vakuum'),
  R('тяг~', 'row', 'Rudern'),
];

// Инвентарь и положение: в английском встают перед движением или после него, в немецком — после.
// [шаблон, английский, немецкий, спереди ли в английском]
const P = (src, en, de, front = false) => ({r: R(src, en, de), front});
const PART = [
  P('(?:в|на) (?:машине |тренажере )?смит~', 'Smith machine', 'an der Multipresse', true),
  P('(?:со |с )?штанг~', 'barbell', 'mit Langhantel', true),
  P('(?:с )?одной гантел~|гантел~ одной рукой', 'one-dumbbell', 'mit einer Kurzhantel', true),
  P('(?:с )?гантел~', 'dumbbell', 'mit Kurzhanteln', true),
  P('(?:с )?гир~', 'kettlebell', 'mit Kettlebell', true),
  P('(?:с )?резинк~|(?:с )?эспандер~|с резиной', 'banded', 'mit Band', true),
  P('(?:в|на) кроссовере|(?:в )?кроссовер~|на блоке|на блоках', 'cable', 'am Kabelzug', true),
  P('в гравитроне', 'assisted', 'mit Unterstützung', true),
  P('(?:в|на) хаммере|(?:в )?хаммер~', 'Hammer Strength', 'an der Hammer-Maschine', true),
  P('блочн~ тренажер~', 'cable machine', 'am Kabelzug', true),
  P('рычажн~(?: тренажер~)?', 'lever', 'an der Hebelmaschine', true),
  P('(?:в |на )?тренажер~', 'machine', 'an der Maschine', true),
  P('с канатом', 'rope', 'mit Seil', true),
  P('на наклонной(?: скамье)?', 'incline', 'auf der Schrägbank', true),
  P('на прямой скамье', 'flat-bench', 'auf der Flachbank', true),
  P('на скамье скотта', 'preacher', 'an der Scottbank', true),
  P('сидя', 'seated', 'sitzend', true),
  P('стоя', 'standing', 'stehend', true),
  P('лежа на боку', 'side-lying', 'in Seitenlage', true),
  P('лежа', 'lying', 'liegend', true),
  P('на одной ноге|на 1 ноге|одной ног~', 'single-leg', 'einbeinig', true),
  P('одной рукой', 'one-arm', 'einarmig', true),
  P('двумя руками', 'two-arm', 'beidarmig'),
  P('обратн~ хватом', 'reverse-grip', 'im Untergriff', true),
  P('обратн~', 'reverse', 'umgekehrt', true),
  P('широк~ хват~', 'wide-grip', 'mit weitem Griff', true),
  P('узк~ хват~', 'close-grip', 'mit engem Griff', true),
  P('параллельн~ хват~|нейтральн~ хват~', 'neutral-grip', 'im neutralen Griff', true),
  P('узко', 'narrow', 'eng', true),
  P('горизонтальн~', 'horizontal', 'horizontal', true),
  P('45°', '45°', '45°', true),
  P('за голову', 'behind the neck', 'in den Nacken'),
  P('из-за головы', 'overhead', 'über Kopf'),
  P('над головой', 'overhead', 'über Kopf', true),
  P('в наклоне', 'bent-over', 'vorgebeugt', true),
  P('(?:с )?упором грудью', 'chest-supported', 'mit Bruststütze', true),
  P('с упором(?: руками)?', 'supported', 'mit Stütze'),
  P('с колен', 'kneeling', 'kniend', true),
  P('в висе|к турнику', 'hanging', 'im Hang', true),
  P('в упоре на локтях', 'captain’s chair', 'im Unterarmstütz', true),
  P('на локтях|на локте', 'forearm', 'auf den Unterarmen', true),
  P('на четвереньках', 'quadruped', 'im Vierfüßlerstand', true),
  P('на полу|от пола', 'floor', 'am Boden', true),
  P('от возвышения', 'incline', 'erhöht', true),
  P('от скамьи(?: сзади)?', 'bench', 'an der Bank', true),
  P('(?:без веса|с собственным весом)', 'bodyweight', 'mit Körpergewicht', true),
  P('у груди', 'front-held', 'vor der Brust', true),
  P('в стороны', 'lateral', 'seitlich', true),
  P('на грудь', 'chest', 'für die Brust'),
  P('на спину', 'back', 'für den Rücken'),
  P('на плечи', 'shoulder', 'für die Schultern'),
  P('на трицепс', 'triceps', 'für den Trizeps'),
  P('на бицепс', 'biceps', 'für den Bizeps'),
  P('на ягодицы', 'glute', 'für das Gesäß'),
  P('на пресс', 'ab', 'für den Bauch'),
  P('на заднюю дельту', 'rear-delt', 'für die hintere Schulter', true),
  P('глубок~', 'deep', 'tief', true),
  P('классическ~', 'conventional', 'klassisch', true),
  P('сумо', 'sumo', 'Sumo', true),
  P('с паузой', 'paused', 'mit Pause', true),
];

// Названия, которые по словам не собираются
const EXACT = new Map([
  ['обратный гакк-присед', ['Reverse hack squat', 'Umgekehrte Hackenschmidt-Kniebeuge']],
  ['присед в маятнике', ['Pendulum squat', 'Pendelkniebeuge']],
  ['ягодичный мост / хип-траст', ['Hip thrust', 'Hip Thrust']],
  ['ягодичный мост на полу', ['Floor glute bridge', 'Glute Bridge am Boden']],
  ['ягодичный мостик лежа на полу', ['Glute bridge on the floor', 'Glute Bridge am Boden']],
  ['ходьба с резинкой', ['Banded walk', 'Gehen mit Band']],
  ['вертикальный жим', ['Overhead press', 'Schulterdrücken']],
  ['боковые отведения рук', ['Lateral raise', 'Seitheben']],
  ['y-отведения', ['Y raise', 'Y-Heben']],
  ['горизонтальная тяга сидя', ['Seated row', 'Rudern sitzend']],
  ['обратные приседания в гакке', ['Reverse hack squat', 'Umgekehrte Hackenschmidt-Kniebeuge']],
  ['пистолетик с опорой', ['Assisted pistol squat', 'Pistol Squat mit Stütze']],
  ['гакк-машина', ['Hack squat machine', 'Hackenschmidt-Maschine']],
  ['присед в тренажере маятник', ['Pendulum squat', 'Pendelkniebeuge']],
  ['воздушные приседания', ['Air squat', 'Kniebeuge ohne Gewicht']],
  ['жим ногами высокая постановка', ['High-stance leg press', 'Beinpresse mit hoher Fußstellung']],
  ['жим одной ногой тренажер 45° с блинами', ['Plate-loaded 45° single-leg press', 'Einbeinige 45°-Beinpresse mit Scheiben']],
  ['жим гантелей 45°', ['Incline dumbbell press', 'Schrägbankdrücken mit Kurzhanteln']],
  ['жим гантелей под углом', ['Incline dumbbell press', 'Schrägbankdrücken mit Kurzhanteln']],
  ['жим т-грифа', ['T-bar press', 'T-Bar-Drücken']],
  ['жим т-грифа от груди', ['T-bar chest press', 'T-Bar-Brustpresse']],
  ['жим в тренажере на плечи', ['Machine shoulder press', 'Schulterpresse an der Maschine']],
  ['становая на прямых ногах в смите', ['Smith machine stiff-leg deadlift', 'Kreuzheben mit gestreckten Beinen an der Multipresse']],
  ['наклоны со штангой гуд морнинг', ['Barbell good morning', 'Good Morning mit Langhantel']],
  ['фрогги лягушачий мост', ['Frog bridge', 'Froschbrücke']],
  ['скорпион', ['Scorpion kickback', 'Scorpion Kickback']],
  ['скорпион тренажер', ['Machine scorpion kickback', 'Scorpion Kickback an der Maschine']],
  ['махи ногой на четвереньках', ['Quadruped leg kickback', 'Beinheben rückwärts im Vierfüßlerstand']],
  ['махи вверх на четвереньках', ['Quadruped leg kickback', 'Beinheben rückwärts im Vierfüßlerstand']],
  ['махи вбок на ягодицы', ['Glute side raise', 'Seitliches Beinheben']],
  ['кикбэк в кроссовере', ['Cable kickback', 'Kickback am Kabelzug']],
  ['кикбэк гантелью', ['Dumbbell kickback', 'Kickback mit Kurzhantel']],
  ['абдукция в тренажере', ['Machine hip abduction', 'Abduktion an der Maschine']],
  ['аддукция в тренажере', ['Machine hip adduction', 'Adduktion an der Maschine']],
  ['ходьба с резинкой в стороны', ['Banded lateral walk', 'Seitliches Gehen mit Band']],
  ['гиперэкстензия стойка', ['Back extension on a bench', 'Rückenstrecken an der Bank']],
  ['ягодичная гиперэкстензия', ['Glute-focused back extension', 'Rückenstrecken mit Gesäßfokus']],
  ['подъемы на носки в жиме ногами', ['Leg press calf raise', 'Wadenheben in der Beinpresse']],
  ['гравитрон', ['Assisted pull-up machine', 'Gravitron']],
  ['верхний блок обратный хват', ['Reverse-grip lat pulldown', 'Latziehen im Untergriff']],
  ['тяга прямыми руками', ['Straight-arm pulldown', 'Überzüge am Kabel mit gestreckten Armen']],
  ['хаммер', ['Hammer Strength machine', 'Hammer-Maschine']],
  ['тяга гантелей в наклоне одновременно', ['Two-arm dumbbell row', 'Beidarmiges Rudern mit Kurzhanteln']],
  ['тяга гантелей лежа на наклонной скамье', ['Chest-supported dumbbell row', 'Kurzhantelrudern auf der Schrägbank']],
  ['нижний блок блочный тренажер на обе руки', ['Two-arm cable seated row', 'Beidarmiges Rudern sitzend am Kabelzug']],
  ['пек-дек', ['Pec deck', 'Pec Deck']],
  ['кроссовер', ['Cable crossover', 'Cable Crossover']],
  ['отжимания узко от смита', ['Close-grip push-up on the Smith machine', 'Enger Liegestütz an der Multipresse']],
  ['махи гантелями в стороны', ['Dumbbell lateral raise', 'Seitheben mit Kurzhanteln']],
  ['махи гантелей', ['Dumbbell lateral raise', 'Seitheben mit Kurzhanteln']],
  ['отведения в тренажере', ['Machine lateral raise', 'Seitheben an der Maschine']],
  ['махи в наклоне', ['Bent-over lateral raise', 'Vorgebeugtes Seitheben']],
  ['задняя дельта в тренажере', ['Rear-delt machine fly', 'Reverse Fly an der Maschine']],
  ['y-подъемы', ['Y raise', 'Y-Heben']],
  ['у-отведения', ['Y raise', 'Y-Heben']],
  ['бицепс в машине', ['Machine biceps curl', 'Bizepscurl an der Maschine']],
  ['молотковые сгибания', ['Hammer curl', 'Hammercurl']],
  ['скамья скотта', ['Preacher curl', 'Scottcurl']],
  ['капитанский стул', ['Captain’s chair', 'Beinheben im Unterarmstütz']],
]);

// Подписи вариантов («Сидя», «С гантелями»). Отдельно от названий: в записях пользователя их не переводим
const VARIANTS = new Map([
  ['Со штангой', ['Barbell', 'Mit Langhantel']],
  ['В Смите', ['Smith machine', 'An der Multipresse']],
  ['С гантелью у груди', ['Dumbbell at the chest', 'Kurzhantel vor der Brust']],
  ['С гирей', ['Kettlebell', 'Mit Kettlebell']],
  ['Без веса', ['Bodyweight', 'Ohne Gewicht']],
  ['С гантелью', ['Dumbbell', 'Mit Kurzhantel']],
  ['В тренажёре', ['Machine', 'An der Maschine']],
  ['С собственным весом', ['Bodyweight', 'Mit Körpergewicht']],
  ['Тренажёр 45°', ['45° machine', '45°-Maschine']],
  ['Горизонтальный', ['Horizontal', 'Horizontal']],
  ['Блочный тренажёр', ['Cable machine', 'Kabelzugmaschine']],
  ['С гантелями', ['Dumbbells', 'Mit Kurzhanteln']],
  ['Классическая', ['Conventional', 'Klassisch']],
  ['Сумо', ['Sumo', 'Sumo']],
  ['Лёжа', ['Lying', 'Liegend']],
  ['Сидя', ['Seated', 'Sitzend']],
  ['Стоя, одной ногой', ['Standing, single-leg', 'Stehend, einbeinig']],
  ['Рычажный тренажёр', ['Lever machine', 'Hebelmaschine']],
  ['На четвереньках', ['Quadruped', 'Im Vierfüßlerstand']],
  ['В кроссовере', ['Cable', 'Am Kabelzug']],
  ['Блочный тренажёр сидя', ['Seated cable machine', 'Kabelzugmaschine sitzend']],
  ['Тренажёр стоя, одной ногой', ['Standing machine, single-leg', 'Maschine stehend, einbeinig']],
  ['В кроссовере, одной ногой', ['Cable, single-leg', 'Am Kabelzug, einbeinig']],
  ['Лёжа на боку', ['Side-lying', 'In Seitenlage']],
  ['С резинкой', ['Banded', 'Mit Band']],
  ['На стойке', ['On a bench', 'An der Bank']],
  ['В тренажёре для жима ногами', ['In the leg press', 'In der Beinpresse']],
  ['В гравитроне', ['Assisted', 'Mit Unterstützung']],
  ['Верхний блок', ['Lat pulldown', 'Latzug']],
  ['Одной рукой', ['One arm', 'Einarmig']],
  ['За голову', ['Behind the neck', 'In den Nacken']],
  ['С канатом', ['Rope', 'Mit Seil']],
  ['Хаммер', ['Hammer Strength', 'Hammer-Maschine']],
  ['Нижний блок', ['Low cable', 'Unterer Kabelzug']],
  ['Блочный тренажёр, одной рукой', ['Cable machine, one arm', 'Kabelzugmaschine, einarmig']],
  ['Гантель одной рукой', ['One dumbbell, one arm', 'Eine Kurzhantel, einarmig']],
  ['С упором грудью', ['Chest-supported', 'Mit Bruststütze']],
  ['Гантели двумя руками', ['Dumbbells, both arms', 'Kurzhanteln, beidarmig']],
  ['С упором', ['Supported', 'Mit Stütze']],
  ['На блоке', ['Cable', 'Am Kabelzug']],
  ['Т-гриф', ['T-bar', 'T-Bar']],
  ['Бабочка', ['Pec deck', 'Butterfly']],
  ['От пола', ['From the floor', 'Vom Boden']],
  ['От возвышения', ['Incline', 'Erhöht']],
  ['От грифа Смита, узко', ['Smith bar, close grip', 'An der Smith-Stange, eng']],
  ['Со штангой стоя', ['Standing barbell', 'Langhantel stehend']],
  ['С гантелями сидя', ['Seated dumbbells', 'Kurzhanteln sitzend']],
  ['Одна гантель двумя руками', ['One dumbbell, both hands', 'Eine Kurzhantel, beidhändig']],
  ['С гантелями в наклоне', ['Bent-over dumbbells', 'Kurzhanteln vorgebeugt']],
  ['Обратная бабочка', ['Reverse pec deck', 'Reverse Butterfly']],
  ['Со штангой лёжа', ['Lying barbell', 'Langhantel liegend']],
  ['На полу', ['On the floor', 'Am Boden']],
  ['На наклонной скамье', ['Incline bench', 'Schrägbank']],
  ['На прямой скамье', ['Flat bench', 'Flachbank']],
  ['В висе', ['Hanging', 'Im Hang']],
  ['В упоре на локтях', ['Captain’s chair', 'Im Unterarmstütz']],
  ['На локтях', ['On the forearms', 'Auf den Unterarmen']],
  ['На локте', ['On one forearm', 'Auf einem Unterarm']],
  ['С колен', ['Kneeling', 'Kniend']],
]);

/** @returns {string|null} */
export const variantName = (s, lang) => (lang === 'ru' ? null : VARIANTS.get(s)?.[lang === 'de' ? 1 : 0] ?? null);

const EQUIP = new Set(['Smith machine', 'barbell', 'one-dumbbell', 'dumbbell', 'kettlebell', 'banded', 'cable', 'assisted', 'Hammer Strength', 'cable machine', 'lever', 'machine', 'rope']);

const low = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * @param {string} name название по-русски
 * @param {string} lang 'en' | 'de' | …; кроме немецкого отдаётся английский
 * @returns {string|null} перевод или null, если название разобрано не целиком
 */
export function exName(name, lang) {
  if (lang === 'ru' || !/[а-яё]/i.test(name) || name.length > 80) return null;
  const de = lang === 'de', pick = r => (de ? r[2] : r[1]);
  let rest = low(name);
  const whole = EXACT.get(rest);
  if (whole) return whole[de ? 1 : 0];
  const move = MOVE.find(r => r[0].test(rest));
  if (!move) return null;
  // «жим гантелей лежа»: инвентарь внутри названия движения не теряется
  rest = rest.replace(move[0], m => ` ${m.match(/(?:штанг|гантел)[а-я]*/)?.[0] ?? ''} `).replace(/\s+/g, ' ').trim();
  // в английском: положение и хват, потом инвентарь, потом движение
  const front = [], equip = [], back = [];
  for (const {r, front: before} of PART) {
    if (!r[0].test(rest)) continue;
    rest = rest.replace(r[0], ' ').replace(/\s+/g, ' ').trim();
    if (!before || de) back.push(pick(r));
    else (EQUIP.has(r[1]) ? equip : front).push(pick(r));
  }
  // одно слово «бицепс» или «трицепс» — это мышца, а не упражнение
  if (rest || (!front.length && !equip.length && !back.length && /^(бицепс|трицепс)$/.test(low(name)))) return null;
  return cap([...front, ...equip, pick(move), ...back].join(' '));
}
