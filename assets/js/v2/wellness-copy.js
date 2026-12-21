import {locale} from '../i18n.js';

const en={
  'Неделя':'Week','Месяц':'Month','3 месяца':'3 months','Год':'Year','Всё время':'All time','Свои даты':'Custom dates','Период':'Period',
  'Дни недели':'Days of the week','Есть записи':'Entries recorded','Нет записей':'No entries',
  'За этот день нет записей о еде':'Nothing logged for this day','Пока нет записей о питании':'This is not zero calories. Nothing has been logged.',
  'Без нормы':'No target','Вода не записана':'No water logged','История питания':'Nutrition history',
  'Замеров пока нет':'No measurements yet','Записать замер':'Record a measurement','Добавь вес или любой замер. После второй записи можно будет сравнить результаты.':'Record your weight, waist or hips. Changes appear after the second measurement.',
  'За выбранный период замеров нет':'No measurements in the selected period','Выбери другой период.':'Choose a different period to see your records.',
  'Пока один замер. Изменение появится после второго.':'One measurement. Changes appear after the second.','Записи за период':'Records in this period','Дата замера':'Measurement date',
  'Ещё замеры':'More measurements','Последние значения за выбранный период.':'Latest values in the selected period.','нет замера':'no measurement',
  'Пока нет отметок самочувствия':'No well-being entries yet','Отметь самочувствие на экране «Сегодня». Здесь появится история.':'Log your mood in Today to see its history. Missing days are not zeroes.','Отметить сейчас':'Record now',
  'Настроение':'Mood','Отмечено дней':'Days recorded','Пропуски не учитываем':'Missing entry, not zero','Тренировка':'Workout',
  'Сон, энергия, мышцы, стресс':'Sleep, energy, muscles, stress','Итоги появятся после недели отметок':'Shown after a week of entries',
  'Сила и самочувствие':'Strength by mood rating','Сила по фазам цикла':'Strength by cycle phase',
  'Цикл не отслеживается':'Cycle tracking is off','История самочувствия доступна и без цикла.':'Your well-being history is available without cycle tracking.',
  'Мало данных':'Not enough data','Предварительно':'Preliminary','По всем сопоставимым тренировкам':'Across all comparable workouts','Тренировок':'Workouts','% от лучшего':'% of best result','Как считается':'How it is calculated',
  'Совпадение по датам не объясняет причину изменений.':'These entries coincide by date. That does not establish a cause.',
  'Предыдущий период':'Previous period','Следующий период':'Next period','Последние 28 дней':'Last 28 days',
  'Предыдущий день':'Previous day','Следующий день':'Next day','Восстановление':'Recovery',
  'отлично':'excellent','хорошо':'good','так себе':'so-so','плохо':'poor','средне':'medium','мало':'low','много':'high',
  'сильно болят':'very sore','немного':'slightly sore','не болят':'not sore','высокий':'high','средний':'medium','низкий':'low',
  'Сон':'Sleep','Энергия':'Energy','Мышцы':'Muscles','Стресс':'Stress',
  'месячные':'menstrual','фолликулярная':'follicular','овуляция':'ovulation','лютеиновая':'luteal',
};
const de={
  'Неделя':'Woche','Месяц':'Monat','3 месяца':'3 Monate','Год':'Jahr','Всё время':'Gesamter Zeitraum','Свои даты':'Eigener Zeitraum','Период':'Zeitraum',
  'Дни недели':'Wochentage','Есть записи':'Mit Einträgen','Нет записей':'Keine Einträge',
  'За этот день нет записей о еде':'Für diesen Tag gibt es keine Einträge','Пока нет записей о питании':'Das bedeutet nicht null Kalorien. Es gibt keine Einträge.',
  'Без нормы':'Ohne Ziel','Вода не записана':'Kein Wasser eingetragen','История питания':'Ernährungsverlauf',
  'Замеров пока нет':'Noch keine Messungen','Записать замер':'Messung erfassen','Добавь вес или любой замер. После второй записи можно будет сравнить результаты.':'Erfasse Gewicht, Taille oder Hüfte. Veränderungen erscheinen nach der zweiten Messung.',
  'За выбранный период замеров нет':'Im gewählten Zeitraum gibt es keine Messungen','Выбери другой период.':'Wähle einen anderen Zeitraum, um deine Einträge zu sehen.',
  'Пока один замер. Изменение появится после второго.':'Eine Messung. Veränderungen erscheinen nach der zweiten.','Записи за период':'Einträge im Zeitraum','Дата замера':'Messdatum',
  'Ещё замеры':'Weitere Messungen','Последние значения за выбранный период.':'Letzte Werte im gewählten Zeitraum.','нет замера':'keine Messung',
  'Пока нет отметок самочувствия':'Noch keine Einträge zum Wohlbefinden','Отметь самочувствие на экране «Сегодня». Здесь появится история.':'Erfasse deine Stimmung unter „Heute“. Fehlende Einträge werden nicht als Nullwerte angezeigt.','Отметить сейчас':'Wohlbefinden jetzt erfassen',
  'Настроение':'Stimmung','Отмечено дней':'Erfasste Tage','Пропуски не учитываем':'Kein Eintrag, nicht null','Тренировка':'Training',
  'Сон, энергия, мышцы, стресс':'Schlaf, Energie, Muskeln und Stress','Итоги появятся после недели отметок':'Anzeige nach einer Woche mit Einträgen',
  'Сила и самочувствие':'Kraft nach Stimmung','Сила по фазам цикла':'Kraft nach Zyklusphase',
  'Цикл не отслеживается':'Zykluserfassung ist ausgeschaltet','История самочувствия доступна и без цикла.':'Der Verlauf des Wohlbefindens ist auch ohne Zykluserfassung verfügbar.',
  'Мало данных':'Nicht genügend Daten','Предварительно':'Vorläufig','По всем сопоставимым тренировкам':'Über alle vergleichbaren Trainings','Тренировок':'Trainings','% от лучшего':'% der Bestleistung','Как считается':'Berechnungsmethode',
  'Совпадение по датам не объясняет причину изменений.':'Die Einträge fallen zeitlich zusammen. Das zeigt keinen ursächlichen Zusammenhang.',
  'Предыдущий период':'Vorheriger Zeitraum','Следующий период':'Nächster Zeitraum','Последние 28 дней':'Letzte 28 Tage',
  'Предыдущий день':'Vorheriger Tag','Следующий день':'Nächster Tag','Восстановление':'Regeneration',
  'отлично':'ausgezeichnet','хорошо':'gut','так себе':'geht so','плохо':'schlecht','средне':'mittel','мало':'niedrig','много':'hoch',
  'сильно болят':'stark schmerzend','немного':'leicht schmerzend','не болят':'schmerzfrei','высокий':'hoch','средний':'mittel','низкий':'niedrig',
  'Сон':'Schlaf','Энергия':'Energie','Мышцы':'Muskeln','Стресс':'Stress',
  'месячные':'Menstruation','фолликулярная':'Follikelphase','овуляция':'Eisprung','лютеиновая':'Lutealphase',
};
export function wellnessText(ru){
  const lang=locale().split('-')[0],dict=lang==='en'?en:lang==='de'?de:null;
  return dict&&Object.hasOwn(dict,ru)?dict[ru]:ru;
}
