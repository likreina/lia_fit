// Вид активной тренировки по утверждённому прототипу. Существующие формы и ID не дублируются.
import {esc,planCount} from '../../core.js';
import {getLang,tr,t} from '../../i18n.js';

const copy = {
  hide:['Свернуть','Minimize','Minimieren'], finish:['Завершить','Finish','Beenden'],
  finishLong:['Завершить тренировку','Finish workout','Training beenden'],
  finishTitle:['Завершить тренировку?','Finish workout?','Training beenden?'],
  apply:['Завершить и сохранить','Finish and save','Beenden und speichern'],
  resume:['Продолжить тренировку','Continue workout','Training fortsetzen'],
  exit:['Выйти без сохранения','Exit without saving','Ohne Speichern verlassen'],
  settings:['Параметры тренировки','Workout details','Trainingsdetails'],
  settingsNamed:['{0} · Параметры тренировки','{0} · Workout details','{0} · Trainingsdetails'],
  exercises:['Упражнения','Exercises','Übungen'],
  addExercise:['Упражнение','Exercise','Übung'], search:['Поиск','Search','Suchen'],
  progress:['{0} из {1}','{0} of {1}','{0} von {1}'], totals:['Подходы · {0} из {1}','{0} of {1} sets','{0} von {1} Sätzen'],
  started:['начато','started','begonnen'], ready:['готово','done','fertig'],
  mode:['Вид подходов','Set display','Satzansicht'], focus:['Один подход','Set focus','Satzfokus'], table:['Все подходы','All sets','Alle Sätze'],
  set:['Подход {0} из {1}','Set {0} of {1}','Satz {0} von {1}'],
  edit:['Изменить подход {0}','Set {0} · editing','Satz {0} · Korrektur'],
  saveEdit:['Сохранить изменения','Save correction','Korrektur speichern'],
  cancelEdit:['Отменить изменения','Cancel correction','Korrektur verwerfen'],
  editSet:['Исправить подход {0}','Edit set {0}','Satz {0} korrigieren'],
  selectSet:['Открыть подход {0}','Open set {0}','Satz {0} öffnen'],
  mark:['Готово: подход {0}','Mark set {0} done','Satz {0} abhaken'],
  warm:['Разминка','Warm-up','Aufwärmsatz'], drop:['Дроп-сет','Drop set','Drop-Satz'],
  markedWarm:['Отметить разминку','Mark warm-up done','Aufwärmsatz abhaken'],
  markedDrop:['Отметить дроп-сет','Mark drop set done','Drop-Satz abhaken'],
  noSets:['Все подходы сделаны','All sets done','Alle Sätze erledigt'],
  noSetsHint:['Перейди к следующему упражнению или добавь подход.','Go to the next exercise or add a set.','Wechsle zur nächsten Übung oder füge einen Satz hinzu.'],
  setsLabel:['Подходы упражнения','Exercise sets','Sätze der Übung'],
  enterWeight:['Укажи вес в килограммах','Enter the weight for this set','Gib das Gewicht für diesen Satz ein'],
  next:['Далее','Next','Weiter'], nextExercise:['Следующее упражнение','Next exercise','Nächste Übung'],
  addSet:['Подход','Set','Satz'], addSetFeedback:['Подход добавлен','Set added','Satz hinzugefügt'],
  coach:['План тренера','Coach’s plan','Trainerplan'], previous:['Прошлый раз','Last time','Letztes Mal'],
  record:['Рекорд','Record','Rekord'], suggested:['Совет','Suggestion','Vorschlag'],
  mismatch:['Условия изменились','Previous result is not comparable','Der vorherige Eintrag ist nicht vergleichbar'],
  mismatchNd:['В прошлой записи нет количества гантелей. Укажи одну или две, чтобы сравнить вес.','Last time it was not noted whether you used one dumbbell or two. No weight was filled in.','Beim letzten Mal war nicht vermerkt, ob eine oder zwei Kurzhanteln. Kein Gewicht übernommen.'],
  mismatchWhy:['Изменились зал, оборудование или вариант упражнения. Введи вес вручную.','Different gym, equipment or conditions. No weight was filled in.','Anderes Studio, Gerät oder andere Bedingungen. Kein Gewicht übernommen.'],
  placeholders:['Серые цифры — подсказка. Проверь вес и повторы перед отметкой подхода.','Grey numbers are a hint. Check the weight and reps before marking the set.','Graue Zahlen sind ein Hinweis. Prüfe Gewicht und Wiederholungen, bevor du den Satz abhakst.'],
  implementWeight:['Вес одной гантели, кг','Weight of one dumbbell, kg','Gewicht je Hantel, kg'],
  weight:['Вес, кг','Weight, kg','Gewicht, kg'], arm:['Вес на руку, кг','Weight, kg per arm','Gewicht, kg je Arm'],
  leg:['Вес на ногу, кг','Weight, kg per leg','Gewicht, kg je Bein'], reps:['Повторы','Reps','Wiederholungen'],
  repsLeg:['Повторы на ногу','Reps per leg','Wdh. je Bein'], repsArm:['Повторы на руку','Reps per arm','Wdh. je Arm'],
  assistance:['Помощь, кг','Assistance, kg','Unterstützung, kg'],
  assistanceHint:['Чем меньше помощь, тем тяжелее упражнение','Less assistance means more strength','Weniger Unterstützung heißt mehr Kraft'],
  seconds:['Время, мм:сс','Duration, mm:ss','Dauer, mm:ss'], holdInvalid:['Укажи время в формате мм:сс, например 01:30','Use mm:ss, for example 01:30','Zeit als mm:ss eingeben, z. B. 01:30'], extra:['Дополнительный вес','Add weight','Zusatzgewicht'],
  labelSet:['{0}, подход {1}, {2}','{0}, set {1}, {2}','{0}, Satz {1}, {2}'],
  fromLast:['из прошлого раза','from last time','vom letzten Mal'],
  validation:['Впиши повторы этого подхода','Enter the reps for this set','Gib die Wiederholungen ein'],
  invalidWeight:['Укажи вес числом, например 7,5','Enter a number for weight','Gib eine Zahl für das Gewicht ein'],
  gymLock:['Зал выбран для всей тренировки. Его можно изменить до первого отмеченного подхода.','The gym applies to the whole workout. It cannot change after a set is marked.','Das Studio gilt für das ganze Training. Nach dem ersten abgehakten Satz kann es nicht geändert werden.'],
  gymRequired:['Выбери зал для сравнения результатов на тренажёрах','Choose a gym to track equipment progress','Wähle ein Studio, um den Gerätefortschritt zu verfolgen'],
  rest:['Отдых','Rest','Pause'], restShort:['−15','−15','−15'], restLong:['+15','+15','+15'],
  restFewer:['На 15 секунд меньше','15 seconds less','15 Sekunden weniger'],
  restMore:['На 15 секунд больше','15 seconds more','15 Sekunden mehr'],
  restDone:['Дальше','Next','Weiter'], restDoneLabel:['Закончить отдых','End rest','Pause beenden'],
  remember:['Запомнить {0} для этого упражнения','Remember {0} for this exercise','{0} für diese Übung merken'],
  remembered:['Время отдыха сохранено на устройстве','Rest duration saved on this device','Pausendauer auf diesem Gerät gespeichert'],
  notRemembered:['Не удалось сохранить время отдыха. Попробуй ещё раз.','Could not save rest duration','Pausendauer konnte nicht gespeichert werden'],
  doneCount:['Отмечено подходов — {0}. Только они попадут в журнал.','Sets marked: {0}. Only marked sets will go into your journal.','Abgehakte Sätze: {0}. Nur abgehakte Sätze kommen ins Tagebuch.'],
  allDoneCount:['Отмечено подходов: {0}.','Sets marked: {0}.','Abgehakte Sätze: {0}.'],
  emptyConfirm:['Ни один подход не отмечен','No sets marked','Keine Sätze abgehakt'],
  emptyHow:['Можно сохранить подходы, где вписаны повторы, или выйти без записи.','Save the sets with entered reps, or exit without saving.','Speichere Sätze mit eingetragenen Wiederholungen oder verlasse das Training ohne Speichern.'],
  emptyNo:['Повторы нигде не вписаны, сохранять пока нечего.','No reps have been entered. There is nothing to save yet.','Es wurden noch keine Wiederholungen eingetragen. Es gibt nichts zu speichern.'],
  saveAsIs:['Сохранить как есть','Save as is','So speichern'],
  exitTitle:['Выйти без сохранения?','Exit without saving?','Ohne Speichern verlassen?'],
  exitAbout:['Запись не попадёт в журнал. Сразу после выхода можно нажать «Вернуть».','This workout will not appear in the journal. You can undo this immediately.','Dieses Training erscheint nicht im Tagebuch. Der Vorgang lässt sich sofort rückgängig machen.'],
  pendingCorrection:['Сначала сохрани или отмени изменения подхода','Save or cancel the correction before finishing','Speichere oder verwirf die Korrektur vor dem Beenden'],
  changed:['Данные изменились. Закрой окно и проверь тренировку.','Workout details changed. Close this dialog and review before saving.','Trainingsdaten haben sich geändert. Schließe den Dialog und prüfe sie vor dem Speichern.'],
  hold:['Сохранение не подтверждено. Черновик остался на устройстве. Перед повтором проверь журнал.','Could not confirm the write. The draft remains. Check the journal before saving again.','Speichern konnte nicht bestätigt werden. Der Entwurf bleibt erhalten. Prüfe das Tagebuch vor erneutem Speichern.'],
  correctionSaved:['Подход изменён','Correction saved in this workout','Korrektur im aktuellen Training gespeichert'],
  markedNoWeight:['Подход отмечен без веса. Чтобы добавить вес, нажми на подход','Set marked without weight. Tap the set to add it','Satz ohne Gewicht abgehakt. Tippe auf den Satz, um es zu ergänzen'],
  gymToFinish:['Выбери зал, и тренировка завершится','Choose a gym to finish the workout','Wähle ein Studio, um das Training zu beenden'],
  marked:['Подход отмечен','Set marked in this workout','Satz im aktuellen Training abgehakt'],
  demo:['Демо: {0}. Журнал не изменён.','Demo: {0}. The journal is unchanged.','Demo: {0}. Das Tagebuch wurde nicht verändert.'],
  close:['Закрыть','Close','Schließen']
};
// Only computed catalog labels are translated here. User exercise names, notes and equipment IDs are not reclassified.
const conditionText={
  'бабочка':['Pec deck','Butterfly'],
  'без веса':['No weight','Ohne Gewicht'],
  'блочный тренажёр':['Cable machine','Kabelzug'],
  'блочный тренажёр сидя':['Seated cable machine','Kabelzug sitzend'],
  'блочный тренажёр, одной рукой':['Cable machine, one arm','Kabelzug, einarmig'],
  'в висе':['Hanging','Im Hang'],
  'в гравитроне':['Assisted machine','Unterstützungsgerät'],
  'в кроссовере':['Cable crossover','Kabel-Crossover'],
  'в кроссовере, одной ногой':['Cable crossover, one leg','Kabel-Crossover, einbeinig'],
  'в смите':['Smith machine','Smith-Maschine'],
  'в тренажёре':['Machine','Am Gerät'],
  'в тренажёре для жима ногами':['Leg press machine','Beinpresse'],
  'в упоре на локтях':['Supported on elbows','Im Unterarmstütz'],
  'верхний блок':['High pulley','Oberer Kabelzug'],
  'гантели двумя руками':['Dumbbells, both arms','Kurzhanteln, beidarmig'],
  'гантель одной рукой':['Dumbbell, one arm','Kurzhantel, einarmig'],
  'горизонтальный':['Horizontal','Horizontal'],
  'за голову':['Behind the head','Hinter dem Kopf'],
  'классическая':['Standard','Klassisch'],
  'лёжа':['Lying','Liegend'],
  'лёжа на боку':['Side-lying','In Seitenlage'],
  'на блоке':['Cable','Am Kabelzug'],
  'на локте':['On one elbow','Auf einem Ellenbogen'],
  'на локтях':['On elbows','Auf den Ellenbogen'],
  'на наклонной скамье':['On an incline bench','Auf der Schrägbank'],
  'на полу':['On the floor','Am Boden'],
  'на скамье':['On a bench','Auf der Bank'],
  'на стойке':['On a rack','Am Rack'],
  'на четвереньках':['On all fours','Im Vierfüßlerstand'],
  'нижний блок':['Low pulley','Unterer Kabelzug'],
  'обратная бабочка':['Reverse pec deck','Butterfly Reverse'],
  'одной рукой':['One arm','Einarmig'],
  'от возвышения':['From a raised surface','Von einer Erhöhung'],
  'от грифа смита, узко':['From a Smith bar, close grip','An der Smith-Stange, enger Griff'],
  'от пола':['From the floor','Vom Boden'],
  'рычажный тренажёр':['Lever machine','Hebelgerät'],
  'с гантелью':['With a dumbbell','Mit Kurzhantel'],
  'с гантелью у груди':['Dumbbell at chest','Kurzhantel vor der Brust'],
  'с гантелями':['With dumbbells','Mit Kurzhanteln'],
  'с гантелями в наклоне':['Bent over with dumbbells','Vorgebeugt mit Kurzhanteln'],
  'с гантелями сидя':['Seated with dumbbells','Sitzend mit Kurzhanteln'],
  'с гирей':['With a kettlebell','Mit Kettlebell'],
  'с канатом':['With a rope','Mit Seil'],
  'с колен':['From the knees','Auf den Knien'],
  'с резинкой':['With a band','Mit Widerstandsband'],
  'с собственным весом':['Bodyweight','Mit Körpergewicht'],
  'с упором':['Supported','Mit Abstützung'],
  'с упором грудью':['Chest-supported','Mit Brustauflage'],
  'сидя':['Seated','Sitzend'],
  'со штангой':['With a barbell','Mit Langhantel'],
  'со штангой лёжа':['Lying with a barbell','Liegend mit Langhantel'],
  'со штангой стоя':['Standing with a barbell','Stehend mit Langhantel'],
  'стоя, одной ногой':['Standing, one leg','Stehend, einbeinig'],
  'сумо':['Sumo','Sumo'],
  'т-гриф':['T-bar','T-Griff'],
  'тренажёр 45°':['45° machine','45°-Gerät'],
  'тренажёр стоя, одной ногой':['Standing machine, one leg','Gerät stehend, einbeinig'],
  'хаммер':['Hammer Strength machine','Hammer-Strength-Gerät'],
  'две гантели':['Two dumbbells','Zwei Kurzhanteln'],
  'одна гантель':['One dumbbell','Eine Kurzhantel'],
  'со степа':['Using a step','Mit Stepper'],
  'с опорой рукой':['With hand support','Mit Handstütze'],
  'без опоры':['Unsupported','Ohne Stütze'],
  'полная амплитуда':['Full range of motion','Voller Bewegungsumfang'],
  'неполная амплитуда':['Partial range of motion','Teilweiser Bewegungsumfang'],
  'обратный хват':['Reverse grip','Untergriff'],
  'параллельный хват':['Neutral grip','Neutralgriff'],
  'широкий хват':['Wide grip','Breiter Griff'],
};
export function workoutConditions(text) {
  const lang=getLang();
  if(lang!=='en'&&lang!=='de')return text;
  const out=[];
  let remaining=text;
  while(remaining){
    // A small number of equipment names contain a comma as part of the label.
    const match=Object.keys(conditionText).filter(x=>remaining===x||remaining.startsWith(x+', ')).sort((a,b)=>b.length-a.length)[0];
    const part=match||remaining.split(', ',1)[0];
    out.push(match?conditionText[match][lang==='en'?0:1]:tr(part));
    remaining=remaining.slice(part.length).replace(/^, /,'');
  }
  return out.join(', ');
}
export function ux(key,...values) {
  const lang=getLang(), text=copy[key][lang==='en'?1:lang==='de'?2:0];
  return text.replace(/\{(\d+)\}/g,(_,n)=>String(values[n]??''));
}
export const ue = (key,...values) => esc(ux(key,...values));
export const uxIcon = name => {
  const paths={left:'<path d="m15 6-6 6 6 6"/>',more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m4 12 5 5L20 6"/>',swap:'<path d="M4 8h16m-4-4 4 4-4 4m4 4H4m4-4-4 4 4 4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',clip:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9zM8 11h8m-8 4h6"/>',cup:'<path d="M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-4 1h8"/>',bulb:'<path d="M9 18h6m-5 3h4M8 12a5 5 0 1 1 8 0l-1 3H9z"/>'};
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||''}</svg>`;
};

const node=(tag,cls,id)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(id)el.id=id;
  return el;
};
const by=id=>document.getElementById(id);
export function mountWorkoutLayout() {
  const overlay=by('lv'), dlg=overlay.querySelector('.lvd');
  if(dlg.classList.contains('ux04'))return;
  dlg.classList.add('ux04');
  const header=dlg.querySelector('.lvtop'), heading=by('lv_h'), min=by('lv_min'), done=by('lv_done');
  const settings=dlg.querySelector('.lvset'), panel=settings.querySelector('.lvsetp');
  const gym=dlg.querySelector('.lvgym'), watch=dlg.querySelector('.lvwatch'), footer=dlg.querySelector('.lvfoot');
  const nav=node('nav','lv-exercise-strip','lv_exercises'), main=node('div','lv-content'), head=node('div','lv-heading');
  nav.setAttribute('aria-label',ux('exercises'));
  min.classList.add('lv-minimize');min.innerHTML=uxIcon('left')+`<span aria-hidden="true">${ue('hide')}</span>`;min.setAttribute('aria-label',ux('hide'));
  done.className='lv-finish-link';done.innerHTML=`<span class="lsp-short">${ue('finish')}</span><span class="lsp-long">${ue('finishLong')}</span>`;
  done.setAttribute('aria-haspopup','dialog');done.setAttribute('aria-controls','lvend');
  const title=node('button','lv-title','lv_title');
  title.type='button';title.setAttribute('aria-expanded','false');title.setAttribute('aria-controls','lv_details');
  title.setAttribute('aria-label',ux('settings'));
  const subtitle=node('p','lv-session-facts'), going=node('span','lv-going'), gymName=node('span','lv-gym-name'), count=by('lv_prog');
  going.textContent=tr('идёт')+' ';count.className='sr';
  subtitle.append(gymName,going,by('lv_time'),count);
  head.append(heading,subtitle,title);
  header.replaceChildren(min,head,done);
  if(document.documentElement.classList.contains('pdemo')||document.documentElement.dataset.channel==='test'){
    const badge=node('small','lv-channel');
    badge.textContent=document.documentElement.classList.contains('pdemo')?tr('Демо'):'TEST';
    subtitle.append(' · ',badge);
  }
  const details=node('div','lv-details','lv_details');details.hidden=true;
  const gymTip=node('p','lv-gym-lock note');gymTip.hidden=true;
  const nameLabel=node('label','f');nameLabel.textContent=tr('Название тренировки');
  const nameField=node('input','','lv_name_edit');nameField.maxLength=80;nameField.autocomplete='off';nameLabel.append(nameField);
  // Макет «Настройки тренировки»: подзаголовок, залы чипами, отдых, часы; название — ниже.
  const sheetSub=node('p','lv-sheet-sub note','lv_sheet_sub');sheetSub.setAttribute('translate','no');
  const gymHead=node('p','lv-cap');gymHead.textContent=tr('Зал');
  const chips=node('div','chips lv-gyms','lv_gyms');chips.setAttribute('role','group');chips.setAttribute('aria-label',tr('Зал'));chips.dataset.exclusive='';
  gym.classList.add('sr');gym.querySelector('select').tabIndex=-1;
  const restHead=node('p','lv-cap');restHead.textContent=tr('Отдых между подходами');
  panel.prepend(panel.querySelector('.lvsh'),sheetSub,gymHead,chips,gym,gymTip);panel.querySelector('#lv_rest_seg').before(restHead);panel.append(watch,nameLabel);
  const hint=panel.querySelector('.note:not(.lv-sheet-sub):not(.lv-gym-lock)');hint?.classList.add('lv-keys');
  const watchTitle=watch.querySelector('summary'), optional=node('span','lv-optional');
  watchTitle.textContent=tr('Данные с часов');optional.textContent=tr('необязательно');watchTitle.append(optional);
  details.append(settings);
  settings.open=false;
  settings.addEventListener('toggle',()=>{
    if(!settings.open&&!details.hidden){
      details.hidden=true;title.setAttribute('aria-expanded','false');
      if(overlay.classList.contains('on')&&settings.contains(document.activeElement))title.focus({preventScroll:true});
    }
  });
  settings.querySelector('summary').classList.add('sr');settings.querySelector('summary').tabIndex=-1;
  const addGroup=node('div','lv-entry','lv_entry');
  // По макету «Добавить упражнение» — окно с заголовком и крестиком; в пустой тренировке тот же блок стоит на странице.
  const card=node('div','lv-entry-card'), entryHead=node('div','lv-entry-head'), entryTitle=node('h2',''), entryClose=node('button','ghost');
  entryTitle.textContent=tr('Добавить упражнение');entryClose.type='button';entryClose.textContent='×';
  entryClose.dataset.entryClose='';entryClose.setAttribute('aria-label',tr('Закрыть'));
  entryHead.append(entryTitle,entryClose);
  card.append(entryHead,by('lv_empty'),by('lv_qf'),node('div','lv-picks','lv_picks'));addGroup.append(card);
  const next=node('div','lv-next-slot','lv_next');
  const feedback=node('p','lv-feedback','lv_feedback');feedback.hidden=true;
  const restRow=node('div','lv-rest-row'), rest=by('lv_rest');restRow.append(by('lv_rbtn'),by('lv_rsel'));
  main.append(details,by('lv_err'),by('lv_save'),by('lv_list'),restRow,rest,next,addGroup,feedback);
  const ctl=node('button','primary lv-set-action','lv_set_action');ctl.type='button';ctl.hidden=true;
  const undoCorrection=node('button','ghost lv-correction-cancel','lv_cancel_correction');undoCorrection.type='button';undoCorrection.hidden=true;
  footer.querySelector('.lvbar').append(ctl,undoCorrection);
  const more=rest.querySelector('[data-rd]');
  more.dataset.rd='15';more.textContent=ux('restLong');more.setAttribute('aria-label',ux('restMore'));
  const less=node('button','ghost');less.type='button';less.dataset.rd='-15';less.textContent=ux('restShort');less.setAttribute('aria-label',ux('restFewer'));
  more.before(less);
  const end=rest.querySelector('[data-rskip]');end.textContent=tr('Пропустить');end.setAttribute('aria-label',ux('restDoneLabel'));
  const restOwner=node('small','lv-rest-owner','lv_rest_owner');rest.querySelector('#lv_rv').after(restOwner);
  const remember=node('button','ghost lv-rest-remember','lv_rremember');remember.type='button';remember.dataset.rremember='';remember.hidden=true;rest.append(remember);
  const quit=panel.querySelector('#lv_cancel');
  // Аудит D08: у большого пальца остаются «Отдых» и основная кнопка; выход без записи — последним пунктом меню тренировки.
  quit.textContent=tr('Отменить тренировку');quit.className='lv-exit ghost';
  const rule=panel.querySelector('hr');
  if(rule)panel.append(rule);
  panel.append(quit);
  const finder=by('lv_names'), bands=by('bandlist'), sr=by('lv_say');
  const segs=node('div','lv-segs','lv_segs');segs.setAttribute('aria-hidden','true');
  dlg.replaceChildren(header,segs,nav,main,footer,finder,bands,sr);
  // Подсказка под таймером: «из 01:30 · настроено для этого упражнения»
  const of=node('small','lv-rest-of','lv_rof');rest.querySelector('#lv_rbar').parentElement.after(of);
  // На компьютере «Готово» стоит рядом с таймером отдыха, как в макете
  const wide=matchMedia('(min-width:900px)'), place=()=>{if(wide.matches)next.before(footer);else main.after(footer);};
  wide.addEventListener('change',place);place();
  const finish=by('lvend');
  finish.classList.add('ux04-end');finish.setAttribute('aria-describedby','lve_t');
  const err=node('p','note flag lv-finish-error','lve_err');err.setAttribute('role','alert');err.tabIndex=-1;by('lve_t').after(err);
  const summary=finish.querySelector('[data-close]');summary.setAttribute('aria-label',ux('close'));
  if(!document.querySelector('link[href*="/live-workout.css"]')){
    // Resolve beside the app's already-versioned shell sheet: source and bundled paths differ.
    const anchor=document.querySelector('link[href*="/v2/shell.css"]');
    const base=new URL(anchor?.getAttribute('href')||'../assets/css/v2/shell.css',document.baseURI);
    const css=new URL('./live-workout.css',base);css.search=base.search;
    const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=css.href;document.head.append(sheet);
  }
  by('lv_rbtn').textContent=ux('rest');
}
export function exerciseNavHtml(list,current,currentSet=-1) {
  const finished=list.filter(e=>e.sets.length&&e.sets.every(s=>s.done)).length;
  return `<p class="lv-strip-label">${ue('exercises')}<span>${ue('progress',finished,list.length)}</span></p>${list.map((e,i)=>{
    const n=e.sets.filter(s=>s.done).length, total=e.sets.length;
    const state=total&&n===total?ux('ready'):n?ux('started'):'';
    const reps=e.plan?.r||e.sets.find(s=>s.r>0)?.r;
    const line=i===current&&currentSet>=0?t('Подход {0} из {1}',currentSet+1,total):planCount(e.ex,e.plan?.raw||(reps?`${total} × ${reps}`:'')).replace(/(\d)\s*[×x]\s*(?=\d)/g,'$1 × ');
    return `<button type="button" data-live-ex="${i}" aria-pressed="${i===current}"><i class="lv-ex-num" aria-hidden="true">${state===ux('ready')?uxIcon('check'):i+1}</i><span><b>${esc(tr(e.ex))}</b><small class="lv-ex-line" translate="no">${esc(line)}</small></span><small class="lv-exercise-progress sr" title="${esc(state||ux('setsLabel'))}">${ue('progress',n,total)}</small></button>`;
  }).join('')}<button type="button" data-live-search><b>${uxIcon('plus')}${ue('addExercise')}</b><small class="sr">${ue('search')}</small></button>`;
}
