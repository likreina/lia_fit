import {backupWorkouts} from './backup-ids.js';
// Окно «Загрузить дневник тренировок»: файл или текст → вопросы пользователю → запись в журнал.
import {gymName, esc, dLong, dShort, fmt, wFp} from './core.js';
import {newWorkoutItem} from './workout-patch.js';
import {parseDiary, fixYear} from './diary.js';
import {rowsFromText, matchExercise, normName} from './program.js';
import {readProgramFile} from './readers.js';
import {catalogOf} from './muscles.js';

let C = null, st = null;
const $ = s => document.querySelector(s);
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
const status = (t, bad) => { $('#dj_st').textContent = t; $('#dj_st').classList.toggle('flag', !!bad); };

export function initDiary(ctx) {
  C = ctx;
  const open = () => { st = null; step(1); $('#dj_text').value = ''; status(''); C.openOv($('#djv')); $('#djvt').focus({preventScroll: true}); };
  $('#djopen2').onclick = open;
  $('#dj_cancel').onclick = () => C.dismiss($('#djv'));
  $('#dj_back').onclick = () => step(1);
  $('#dj_lbl').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#dj_file').click(); } });
  $('#dj_file').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    status('Читаю файл…');
    if (/\.json$/i.test(f.name) || f.type === 'application/json') { try { backup(JSON.parse(await f.text())); } catch (err) { status('Не получилось прочитать резервную копию.', true); } return; }
    try {
      const r = await readProgramFile(f, s => status(s));
      analyze(r.text ? rowsFromText(r.text) : r.rows);
    } catch (err) {
      status({xls: 'Старый формат .xls не читается — сохрани таблицу как .xlsx.', doc: 'Word пока не поддерживается — скопируй текст в поле ниже.', type: 'Такой файл не подходит.'}[err.code] || 'Не получилось прочитать файл.', true);
    }
  });
  $('#dj_go').onclick = () => { const t = $('#dj_text').value.trim(); if (!t) { status('Выбери файл или вставь текст.', true); $('#dj_text').focus(); return; } analyze(rowsFromText(t)); };
  $('#dj_list').addEventListener('input', onAnswer);
  $('#dj_list').addEventListener('change', onAnswer);
  $('#dj_list').addEventListener('click', e => { const b = e.target.closest('[data-djgym]'); if (b) { st.gym = b.dataset.djgym; render(); } });
  $('#djform').addEventListener('submit', e => { e.preventDefault(); if (st) commit(); });
}

function step(n) {
  $('#dj_in').hidden = n !== 1; $('#dj_qs').hidden = n !== 2;
  $('#dj_go').hidden = n !== 1; $('#dj_ok').hidden = n !== 2; $('#dj_back').hidden = n !== 2;
}

function analyze(rows) {
  const r = parseDiary(rows);
  if (!r.workouts.length) { status('Тренировок не найдено. Нужны даты и упражнения с подходами, например «12.09» и «Присед 3х10 40».', true); return; }
  const td = C.today(), y = +td.slice(0, 4);
  // год для дат без года: если с текущим годом дата в будущем — прошлый год
  const future = r.workouts.some(w => w.date.startsWith('????') && w.date.replace('????', y) > td);
  const mine = C.exNames(), alias = C.PR().alias || {};
  const names = [...new Set(r.workouts.flatMap(w => w.items.map(i => i.name)))];
  const map = {};
  for (const n of names) {
    if (mine.includes(n)) { map[n] = {ex: n, known: true}; continue; }
    const m = matchExercise(n, mine, alias);
    map[n] = {ex: m ? m.ex : '', known: false, sug: !!m};
  }
  st = {raw: r, year: future ? y - 1 : y, gym: C.gyms()[0] || '', dup: 'skip', wt: 'catalog', map, skip: new Set()};
  step(2); render();
  $('#dj_list').querySelector('input,select,button')?.focus({preventScroll: true});
}

function prepared() {
  return fixYear(st.raw.workouts, st.year).map((w, i) => ({...w, i, gym: w.gym || st.gym})).sort((a, b) => (a.date < b.date ? -1 : 1)).filter(w => !st.skip.has(w.i));
}

function render() {
  const r = st.raw, ws = prepared(), all = fixYear(r.workouts, st.year).sort((a, b) => (a.date < b.date ? -1 : 1)), W = C.W();
  const nItems = all.reduce((n, w) => n + w.items.length, 0);
  const noGym = r.workouts.filter(w => !w.gym).length;
  const dups = ws.filter(w => W.some(x => x.date === w.date));
  const unknown = Object.entries(st.map).filter(([, v]) => !v.known);
  const qs = [];
  qs.push(`<li><p class="qq">Найдено: <b>${all.length} ${plural(all.length, 'тренировка', 'тренировки', 'тренировок')}</b>${all.length ? ` с ${esc(dLong(all[0].date))} по ${esc(dLong(all[all.length - 1].date))}` : ''}, всего ${nItems} ${plural(nItems, 'упражнение', 'упражнения', 'упражнений')}. Всё верно?</p>
    <details class="djprev"><summary>Посмотреть и снять лишние</summary><ul>${fixYear(r.workouts, st.year).map((w, i) => `<li><label class="fdonly"><input type="checkbox" data-djw="${i}" ${st.skip.has(i) ? '' : 'checked'}> <b>${esc(dShort(w.date))}${w.gym ? ' · ' + esc(w.gym) : ''}</b> — ${esc(w.items.map(it => `${it.name} ${it.s}×${it.r}${it.w != null ? ' ' + fmt(it.w) : ''}`).join('; '))}</label></li>`).join('')}</ul></details></li>`);
  if (r.noYear) qs.push(`<li><p class="qq">В датах нет года. Какой это год?</p><select id="dj_year" aria-label="Год">${[0, 1, 2].map(k => C.today().slice(0, 4) - k).map(y => `<option ${y === st.year ? 'selected' : ''}>${y}</option>`).join('')}</select></li>`);
  if (noGym) qs.push(`<li><p class="qq">У ${noGym} ${plural(noGym, 'тренировки', 'тренировок', 'тренировок')} не указан зал. Какой поставить?</p>
    <div class="chips">${C.gyms().map(g => `<button type="button" class="chip" data-djgym="${esc(g)}" aria-pressed="${g === st.gym}">${esc(gymName(g))}</button>`).join('')}</div>
    <label class="f"><span class="sr">Свой вариант</span><input id="dj_gym" value="${esc(C.gyms().includes(st.gym) ? '' : st.gym)}" placeholder="другой зал" aria-label="Другой зал"></label></li>`);
  if (dups.length) qs.push(`<li><p class="qq">${dups.length} ${plural(dups.length, 'тренировка приходится', 'тренировки приходятся', 'тренировок приходятся')} на даты, где в дневнике уже есть записи (${esc(dups.slice(0, 4).map(w => dShort(w.date)).join(', '))}${dups.length > 4 ? '…' : ''}). Что сделать?</p>
    <div class="djr">${[['skip', 'Пропустить их — оставить то, что уже записано'], ['add', 'Добавить как отдельные тренировки'], ['replace', 'Заменить записанные на загружаемые']].map(([k, t]) => `<label class="fdonly"><input type="radio" name="dj_dup" value="${k}" ${st.dup === k ? 'checked' : ''}> ${t}</label>`).join('')}</div></li>`);
  if (unknown.length) qs.push(`<li><p class="qq">${unknown.length === 1 ? 'Этого упражнения' : 'Этих упражнений'} нет в дневнике. С чем ${unknown.length === 1 ? 'его' : 'их'} связать? Пусто — добавить как новое.</p>
    <div class="djmap">${unknown.map(([n, v]) => `<label class="f"><span>${esc(n)}</span><input data-djmap="${esc(n)}" list="pgexlist" value="${esc(v.ex)}" class="${v.sug ? 'chk' : ''}" placeholder="новое: ${esc(n)}" aria-label="Связать «${esc(n)}» с упражнением"></label>`).join('')}</div></li>`);
  const hasDb = all.some(w => w.items.some(it => !it.wt && catalogOf(st.map[it.name]?.ex || it.name)?.wt));
  if (hasDb) qs.push(`<li><p class="qq">Вес в упражнениях с гантелями и на одну ногу — как указан?</p><div class="djr">${[['catalog', 'На одну руку / ногу, как обычно (по справочнику)'], ['total', 'Общий вес']].map(([k, t]) => `<label class="fdonly"><input type="radio" name="dj_wt" value="${k}" ${st.wt === k ? 'checked' : ''}> ${t}</label>`).join('')}</div></li>`);
  if (r.bad.length) qs.push(`<li><p class="qq">${r.bad.length} ${plural(r.bad.length, 'строку', 'строки', 'строк')} не удалось разобрать — они не загрузятся. Если там тренировки, поправь текст и распознай снова.</p><details><summary>Показать</summary><ul class="note">${r.bad.slice(0, 30).map(b => `<li>${esc(b)}</li>`).join('')}</ul></details></li>`);
  C.setHTML($('#dj_list'), qs.join(''));
  // список упражнений для связывания
  const n = dups.length && st.dup === 'skip' ? ws.length - dups.length : ws.length;
  $('#dj_ok').textContent = `Загрузить ${n} ${plural(n, 'тренировку', 'тренировки', 'тренировок')}`;
  $('#dj_ok').disabled = !n;
}

function onAnswer(e) {
  const t = e.target;
  if (t.id === 'dj_year') st.year = +t.value;
  else if (t.id === 'dj_gym') { st.gym = t.value.trim() || C.gyms()[0] || ''; if (e.type === 'change') render(); return; }
  else if (t.name === 'dj_dup') st.dup = t.value;
  else if (t.name === 'dj_wt') st.wt = t.value;
  else if (t.dataset.djw != null) { const i = +t.dataset.djw; t.checked ? st.skip.delete(i) : st.skip.add(i); }
  else if (t.dataset.djmap != null) { st.map[t.dataset.djmap].ex = t.value.trim(); t.classList.remove('chk'); return; }
  else return;
  if (e.type === 'change') render();
}

function commit() {
  const W = C.W(), list = [], del = [], dfp = {};
  let skipped = 0;
  const alias = {...(C.PR().alias || {})};
  for (const w of prepared()) {
    const same = W.filter(x => x.date === w.date);
    if (same.length && st.dup === 'skip') { skipped++; continue; }
    if (same.length && st.dup === 'replace') for (const x of same) { del.push(x.id); dfp[x.id] = wFp(x); }
    const items = w.items.map(it => {
      const ex = st.map[it.name]?.ex || it.name, cat = catalogOf(ex);
      if (ex !== it.name) alias[normName(it.name)] = ex;
      const wt = it.wt || (st.wt === 'catalog' ? cat?.wt || 'total' : 'total');
      return {ex, m: ['mc', 'pl', 'cb', 'sm'].includes(cat?.eq), s: it.s, r: it.r, w: it.w ?? null, wt, ...(it.nd===1||it.nd===2?{nd:it.nd}:{}), l: it.l || '', v: '', n: it.n || ''};
    });
    list.push({id: 'w-' + w.date + '-' + Date.now().toString(36) + list.length, date: w.date, gym: w.gym || st.gym || '—', items: items.map(newWorkoutItem)});
  }
  if (!list.length) { C.flash('Нечего загружать — все тренировки уже есть в дневнике'); return; }
  // заменяются только тренировки, которые с момента выбора не меняли: правки с другого устройства не теряются
  if(!C.changeBatch([{t:'ups',list,del,dfp},{t:'prof',p:{alias}}]))return;
  C.closeOv($('#djv'));
  location.hash = 'journal';
  C.flash(`Загружено ${list.length} ${plural(list.length, 'тренировка', 'тренировки', 'тренировок')}${skipped ? ` · пропущено ${skipped}` : ''}${del.length ? ` · заменено ${del.length}` : ''}`);
}

// Резервная копия (.json, как «⋯ → Резервная копия»): добавляет то, чего ещё нет в дневнике, ничего не удаляя.
export function backupPlan(bk, cur) {
  const ids = new Set(cur.W.map(w => String(w.id))), bids = new Set(cur.B.map(m => m.id)), aids = new Set(cur.A.map(a => a.id));
  const ws = backupWorkouts((Array.isArray(bk.workouts) ? bk.workouts : []).filter(w => w && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && Array.isArray(w.items)),cur.W).filter(w=>!ids.has(String(w.id)));
  const bs = (Array.isArray(bk.body) ? bk.body : []).filter(m => m && m.id && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && !bids.has(m.id));
  const as = (Array.isArray(bk.profile?.acts) ? bk.profile.acts : []).filter(a => a && a.id && !aids.has(a.id));
  return {ws, bs, as};
}
function backup(bk) {
  if (!bk || typeof bk !== 'object' || !(Array.isArray(bk) || Array.isArray(bk.workouts) || Array.isArray(bk.body))) { status('В файле нет тренировок и замеров.', true); return; }
  const {ws, bs, as} = backupPlan(Array.isArray(bk)?{workouts:bk}:bk, {W: C.W(), B: C.B(), A: C.PR().acts || []});
  if (!ws.length && !bs.length && !as.length) { status('Всё из этой копии уже есть в дневнике.'); return; }
  const parts = [ws.length && `${ws.length} ${plural(ws.length, 'тренировку', 'тренировки', 'тренировок')}`, bs.length && `${bs.length} ${plural(bs.length, 'замер', 'замера', 'замеров')}`, as.length && `${as.length} ${plural(as.length, 'другую тренировку', 'другие тренировки', 'других тренировок')}`].filter(Boolean).join(', ');
  if (!confirm(`Добавить из резервной копии ${parts}? То, что уже записано, не изменится.`)) { status(''); return; }
  const ops=[];
  if(ws.length)ops.push({t:'ups',list:ws,del:[]});
  if(bs.length)ops.push({t:'bups',list:bs});
  if(as.length)ops.push({t:'aups',list:as});
  if(!C.changeBatch(ops))return;
  C.closeOv($('#djv'));
  C.flash('Добавлено: ' + parts);
}
