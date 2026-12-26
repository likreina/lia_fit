import {adviceMode} from './advice-mode.js';
// Вкладка «Программа»: режим (самостоятельно / по программе тренера), загрузка и проверка программы,
// следующая тренировка, сетка плана и итоги. Данные — в profile.programs (синхронизируются).
import {esc, fmt, dLong, dShort, e1, num, doneToday, isHold, planCount, secT} from './core.js';
import {parseProgram, rowsFromText, matchExercise, normName, slots, nextSlot, progressOf, planAt, planWorkout, linkHistory, programResults, slotKey, doneSet, suggestStart, planFact, termOf, reportModel, ensureIds} from './program.js';
import {readProgramFile} from './readers.js';
import {canStoreOfflineOcr, hasOfflineOcr, downloadOfflineOcr, removeOfflineOcr, ocrPackageBytes} from './ocr-offline.js';
import {PICKABLE} from './catalog.js';
import {catalogEntry,isAssistW,sameExerciseName} from './exercises.js';
import {riskBadge} from './health.js';
import {downloadReport} from './report-pdf.js';
import {getLang,locale,tr,t} from './i18n.js';
import {assistanceNote, localProgramReport, PERIOD_NOTE} from './program-report-copy.js';
import {planWeightText} from './v2/plan-weight-copy.js';
import {programEmptyHTML,programNextHTML,programOverviewPart,wireProgramOverview} from './v2/program-overview.js';
import {stepFor} from './sections/workout/live-ui.js';
import {addDays} from './cycle.js';
import {todayPlanSheet} from './v2/today-plan-sheet.js';
import {pendingPlanSlot, planDateOf, planTimeOf, planDateChanges, restDaysOf, scheduledProgramEntries, scheduleDate, scheduleTime} from './program-schedule.js';
import {sportScheduleEntries} from './sport-schedule.js';
import {sportPlanContract} from './sport-plan.js';
import {SPORTS} from './session.js';
import {initSportPlanEditor} from './sport-plan-ui.js';
import {initProgramReviewSource} from './v2/program-review-source.js';
import {reportHistoryAction,reportHistoryId} from './v2/program-variant-disclosure.js';
// R-06: зал последней тренировки — вес с тренажёра без номера из другого зала в подсказку не переносится
// R-06: какие обязательные условия не выполнены — словами
const MISS = {vid: 'другое оборудование', mc: 'другой тренажёр', nd: 'другое число гантелей', sp: 'опора рукой', st: 'степ', rom: 'амплитуда', grip: 'хват'};
// причины «частично» от ядра; условия тренера уже показаны строкой выше
// причины ядра переводятся по одной: в словарях — шаблоны каждой причины (RU/EN/DE)
const whyTxt = r => (r.why || []).filter(t => !t.startsWith('условие тренера')).map(x => tr(x)).join(' · ');
const missTxt = m => (m || []).map(k => MISS[k] || k).join(', ') || 'другой вариант';
const lastGym = W => W.reduce((m, w) => (!m || w.date > m.date ? w : m), null)?.gym || null;

let pnId = null;
let C = null, draft = null, renderReviewSource, renderSportPlanEditor;
let sportScheduleSelection = '';
const pgMoreOpen = () => { try { return localStorage.getItem('lia_pgmore') === '1'; } catch { return false; } };
let pgTab = 'next', scheduleSelection = ''; // вкладка программы: следующая / календарь / результаты
const $ = s => document.querySelector(s);
const progs = () => C.PR().programs || [];
export const activeProgram = () => progs().find(p => p.status === 'active') || null;
// у каждой строки программы — постоянный planItemId (DATA-02): старые программы получают его при первом сохранении
const withIds = p => p.days?.some(d => d.items.some(i => !i.id)) ? ensureIds({...p, days: p.days.map(d => ({...d, items: d.items.map(i => ({...i}))}))}) : p;
const saveProgs = (list, extra = {}) => C.change({t: 'prof', p: {programs: list.map(withIds), ...extra}});
const upd = (id, fn) => saveProgs(progs().map(p => (p.id === id ? fn({...p}) : p)));
const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(Math.round(x * 100)) + '%';
const dayName = (p, d) => p.days[d]?.name || `День ${d + 1}`;

// По макету «Программы · Desktop» обзор на компьютере собран иначе, чем на телефоне.
const pgWide = matchMedia('(min-width:1024px)');
export function initProgram(ctx) {
  C = ctx;
  pgWide.addEventListener('change', renderProgram);
  $('#progAddHead').onclick = () => { const d = $('#pg_import'); d.open = true; d.scrollIntoView({block: 'start'}); $('#pg_lbl').focus({preventScroll: true}); };
  renderSportPlanEditor=initSportPlanEditor($('#pg_sport_plans'),ctx);
  wireProgramOverview($('#pg_body'),$('#pg_import'));
  initOfflineOcr();
  renderReviewSource=initProgramReviewSource($('#pg_days'));
  $('#pg_body').addEventListener('toggle', e => { if (e.target.id === 'pgmore') try { localStorage.setItem('lia_pgmore', e.target.open ? '1' : '0'); } catch { /* хранилище недоступно: строка просто закроется */ } }, true);
  $('#pg_body').addEventListener('click', e => { const t = e.target.closest('[data-pgtab]'); if (t) { pgTab = t.dataset.pgtab; renderProgram(); $(`#pg_body [data-pgtab="${pgTab}"]`)?.focus({preventScroll: true}); } }, true);
  const programBody = $('#pg_body');
  programBody.addEventListener('click', e => {
    const b = e.target.closest('[data-rest-clear]'), p = activeProgram();
    if (!b || !p || !C.canWrite()) return;
    if (!C.change({t: 'program-rest', id: p.id, date: b.dataset.restClear, on: false})) return;
    $('#pg_rest [name="restDate"]')?.focus();
    C.receipt('День отдыха отменён');
  });
  programBody.addEventListener('change', e => {
    if (e.target.name !== 'slot' || e.target.form?.id !== 'pg_schedule') return;
    scheduleSelection = e.target.value;
    fillScheduleForm(e.target.form);
  });
  programBody.addEventListener('submit', e => {
    if (e.target.id === 'pg_sport_schedule') { handleSportSchedule(e); return; }
    if (e.target.id === 'pg_rest') {
      e.preventDefault();
      const p = activeProgram(), date = e.target.elements.restDate.value;
      if (!p || !C.canWrite() || !scheduleDate(date)) return;
      if (!C.change({t: 'program-rest', id: p.id, date, on: true})) return;
      $('#pg_rest [name="restDate"]')?.focus();
      C.receipt('День отдыха отмечен');
      return;
    }
    if (e.target.id !== 'pg_schedule') return;
    e.preventDefault();
    const form = e.target, p = activeProgram(), [w,d] = scheduleSelection.split(':').map(Number);
    const cancel = e.submitter?.value === 'clear', date = cancel ? null : form.elements.date.value;
    if (!p || !C.canWrite() || !pendingPlanSlot(p,{w,d}) || !cancel && !scheduleDate(date)) return;
    const time = cancel ? null : form.elements.time.value || null;
    if (time && !scheduleTime(time)) return;
    const ops = planDateChanges(C.PR(), p, {w,d}, date, form.elements.weekly.checked, time);
    if (!ops.length || !C.changeBatch(ops)) return;
    $('#pg_schedule [name="slot"]')?.focus();
    C.receipt(cancel ? 'Дата тренировки снята' : 'Дата тренировки сохранена');
  });
  $('#pg_file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromFile(f); });
  $('#pg_lbl').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#pg_file').click(); } });
  const dz = $('#pg_drop');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('over'));
  dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) fromFile(f); });
  $('#pg_textgo').addEventListener('click', () => {
    const t = $('#pg_text').value.trim();
    if (!t) { status('Вставь текст программы — например, сообщение от тренера.', true); $('#pg_text').focus(); return; }
    openDraft(parseProgram(rowsFromText(t)), 'text', 'Программа из сообщения');
  });
  $('#tab-program').addEventListener('click', onClick);
  bindProgramStart();
  $('#pnform').addEventListener('submit', e => { e.preventDefault(); const name = $('#pn_name').value.trim().slice(0, 60), coach = $('#pn_coach').value.trim().slice(0, 60);
    if (!name) { $('#pn_err').textContent = 'Введи название'; $('#pn_name').focus(); return; }
    upd(pnId, x => { const y = {...x, name}; if (coach) y.coach = coach; else delete y.coach; return y; }); C.closeOv($('#pnv')); C.receipt('Сохранено'); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-ppdf],button[data-pxlsx]');
    if (!b) return;
    const p = progs().find(q => q.id === (b.dataset.ppdf || b.dataset.pxlsx));
    if (p) { if (b.dataset.pxlsx) void programExcel(p, b); else programPDF(p); }
  });
  // Аудит D47: нажатие видно сразу, повторное нажатие в ту же секунду не запускает второй старт
  document.addEventListener('click', e => { const b = e.target.closest('[data-pgstart]'); if (!b || b.dataset.starting) return; b.dataset.starting = '1'; b.setAttribute('aria-busy', 'true'); setTimeout(() => { delete b.dataset.starting; b.removeAttribute('aria-busy'); }, 1200); const [w,d]=b.dataset.pgstart.split(':').map(Number); startNext(Number.isSafeInteger(d)?{w,d}:undefined); });
  // окно проверки
  $('#pgform').addEventListener('input', onDraftInput);
  $('#pgform').addEventListener('click', onDraftClick);
  $('#pgform').addEventListener('submit', onDraftSubmit);
  // Mobile WebKit can leave the lower edge under the dialog boundary after Tab.
  $('#pgv').addEventListener('focusin', e => {
    const field = e.target;
    if (!field.matches('.pg_c')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== field) return;
      const r = field.getBoundingClientRect(), x = r.left + r.width / 2;
      if ([r.top + 2, r.bottom - 2].some(y => document.elementFromPoint(x,y) !== field))
        field.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    });
  });
  $('#pg_cancel').onclick = () => C.dismiss($('#pgv'));
}

function initOfflineOcr() {
  const panel = $('#pg_ocr_offline'), download = $('#pg_ocr_download'), remove = $('#pg_ocr_remove');
  const message = $('#pg_ocr_status');
  let busy = false;
  const refresh = async () => {
    panel.hidden = !canStoreOfflineOcr();
    if (panel.hidden || !panel.open) return;
    const mb = new Intl.NumberFormat(getLang(), {maximumFractionDigits: 1}).format(ocrPackageBytes / 1e6);
    $('#pg_ocr_size').textContent = t('Русский и английский · {0} МБ', mb);
    const ready = await hasOfflineOcr().catch(() => false);
    remove.hidden = !ready;
    download.hidden = ready;
    download.disabled = busy || !navigator.onLine;
    remove.disabled = busy;
    if (!busy) message.textContent = ready ? tr('Фото можно распознавать без интернета.') : navigator.onLine ? '' : tr('Подключись к интернету, чтобы скачать пакет.');
  };
  const action = async (install) => {
    if (busy) return;
    busy = true;
    download.disabled = remove.disabled = true;
    message.textContent = install ? tr('Скачиваю офлайн-пакет…') : '';
    try {
      if (install) await downloadOfflineOcr();
      else await removeOfflineOcr();
      busy = false;
      await refresh();
      (install ? remove : download).focus();
    } catch {
      busy = false;
      await refresh();
      message.textContent = tr(install ? 'Пакет не скачан. Проверь соединение и свободное место.' : 'Не удалось удалить пакет. Попробуй ещё раз.');
    }
  };
  panel.addEventListener('toggle', refresh);
  navigator.serviceWorker?.addEventListener('controllerchange', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('offline', refresh);
  download.addEventListener('click', () => { void action(true); });
  remove.addEventListener('click', () => { void action(false); });
  void refresh();
}

function status(t, bad) { const el = $('#pg_st'); el.textContent = t; el.classList.toggle('flag', !!bad); }

async function fromFile(f) {
  status('Читаю файл…');
  $('#pg_drop').setAttribute('aria-busy', 'true');
  try {
    const r = await readProgramFile(f, s => status(s));
    const parsed = parseProgram(r.rows, {ocr: r.ocr});
    if (!parsed.days.length) { status(r.ocr ? 'На фото не видна таблица подходов. Сними её крупнее и прямо или выбери PDF либо Excel.' : 'Не найдено упражнений с подходами вида «3×10». Проверь файл или вставь текст.', true); return; }
    status('');
    // имя файла с телефона («IMG_1234», «10») — не название
    const base = f.name.replace(/\.[^.]+$/, ''), nice = /[A-Za-zА-Яа-яЁё]{3}/.test(base) && !/^(img|image|photo|scan|screenshot|снимок|скриншот)[\s_-]*\d/i.test(base);
    openDraft(parsed, r.kind, nice ? base : 'Программа тренера', null, /^image\//.test(f.type) || r.kind === 'pdf' ? URL.createObjectURL(f) : null);
  } catch (err) {
    const m = {xls: 'Сохрани файл .xls в формате .xlsx и выбери его снова.',
      doc: 'Word пока не поддерживается — скопируй текст программы в поле ниже.',
      type: 'Такой файл не подходит. Можно: PDF, Excel (.xlsx), CSV, текст или фото.'}[err.code];
    if (err.message === 'ocr-offline') {
      status(tr('Офлайн-пакет не скачан. Подключись к интернету и скачай его или вставь текст программы.'), true);
      if (!$('#pg_ocr_offline').hidden) $('#pg_ocr_offline').open = true;
      return;
    }
    status(m || (err.message === 'ocr' ? 'Не загрузилось распознавание фото — проверь интернет или загрузи PDF / Excel.' : 'Не получилось прочитать файл. Попробуй другой формат или вставь текст.'), true);
  } finally { $('#pg_drop').removeAttribute('aria-busy'); }
}

/* ---------- проверка распознанного ---------- */
function openDraft(parsed, kind, name, edit, preview) {
  const mine = C.exNames(), alias = C.PR().alias || {};
  // срок: из недельных колонок или названный словами; не назван — 4 недели (месяц) и явный вопрос
  const said = Math.max(parsed.term || 0, termOf(name)), stated = Math.max(parsed.weeks > 1 ? parsed.weeks : 0, said);
  draft = {
    id: edit?.id || null, askWeeks: !edit && !stated, kind, notes: parsed.notes || [],
    name: edit?.name || name || 'Программа', coach: edit?.coach || '', start: edit?.start || C.today(),
    weeks: edit?.weeks || stated || 4,
    days: parsed.days.map(d => ({name: d.name, items: d.items.map(it => {
      const m = it.ex ? {ex: it.ex, score: 1} : matchExercise(it.src, mine, alias);
      return {src: it.src, ex: m ? m.ex : '', sure: !!m && m.score >= 0.8, plan: it.plan.map(p => ({...p})), note: it.note || '', ss: !!it.ss, askPlan: !it.plan.length, ...(it.w ? {w: it.w} : {}),
        // при правке плана строка сохраняет свой planItemId, обязательность варианта и альтернативы
        ...(it.id ? {id: it.id} : {}), ...Object.fromEntries(["req", "mc", "vid", "fid"].filter(k => it[k] != null).map(k => [k, it[k]])), ...(it.alt ? {alt: it.alt} : {})};
    })})),
    link: !edit, preview: preview || null,
  };
  if (!edit) draft.start = suggestStart(draftProgram(), C.WC()) || draft.start;
  renderDraft(true);
  C.openOv($('#pgv'));
  $('#pgvt').focus({preventScroll: true});
}

// недели сверх расписанных в файле повторяют последнюю (как planAt)
function cellsOf(it, weeks) { return [...Array(weeks)].map((_, i) => it.plan[i] || (i >= it.plan.length ? it.plan[it.plan.length - 1] : null) || null); }

function renderDraft(resetReviewSource=false) {
  $('#pg_err').textContent = ''; $('#pg_hint').hidden = false;
  const d = draft, nItems = d.days.reduce((n, x) => n + x.items.length, 0);
  const unc = d.days.reduce((n, x) => n + x.items.reduce((m, it) => m + cellsOf(it, d.weeks).filter(p => p && p.u).length, 0), 0);
  const noEx = d.days.reduce((n, x) => n + x.items.filter(it => !it.ex).length, 0);
  const ask = d.days.flatMap((x, di) => x.items.map((it, ii) => ({it, di, ii}))).filter(o => !o.it.ex || !o.it.sure);
  const bare = d.days.flatMap((x, di) => x.items.map((it, ii) => ({it, di, ii}))).filter(o => o.it.askPlan);
  const qs = [`<li><p class="qq">Найдено: <b>${d.days.length} ${plural(d.days.length, 'день', 'дня', 'дней')}</b> (${esc(d.days.map(x => x.name).join(', '))}) и <b>${nItems} ${plural(nItems, 'упражнение', 'упражнения', 'упражнений')}</b>. Сколько недель длится программа?</p>${d.askWeeks ? '<p class="note flag">Срок в файле не указан, поэтому стоит 4 недели (месяц). Измени, если нужно.</p>' : ''}
    <label class="f qin">Недель<input autocomplete="off" id="pg_weeks" inputmode="numeric" value="${d.weeks}"></label><p class="note">Дни можно переименовать, удалить или дополнить в плане ниже.</p></li>`];
  if (unc) qs.push(`<li><p class="qq"><span class="pgu">${unc} ${plural(unc, 'ячейка распознана', 'ячейки распознаны', 'ячеек распознано')} неуверенно.</span> Они выделены жёлтым в плане ниже — сверь их с файлом и поправь, если нужно.</p><button type="button" class="ghost sm" id="pg_okunc">Жёлтые клетки верны</button> ${d.preview ? `<a class="btn ghost sm" href="${d.preview}" target="_blank" rel="noopener">Открыть исходный файл</a>` : ''}</li>`);
  if (bare.length) qs.push(`<li><p class="qq">Не удалось прочитать подходы и повторы для ${bare.length} ${plural(bare.length, 'упражнения', 'упражнений', 'упражнений')}. Напиши, например 3×10.</p>
    <div class="djmap">${bare.map(o => `<label class="f"><span translate="no" data-literal>${esc(o.it.src)}</span><input autocomplete="off" class="pg_planq" data-qdi="${o.di}" data-qii="${o.ii}" value="${esc(o.it.plan[0]?.raw || '')}" placeholder="3×10" aria-label="Подходы и повторы для «${esc(o.it.src)}»"></label>`).join('')}</div></li>`);
  if (ask.length) qs.push(`<li><p class="qq">${noEx ? 'Нет пары в дневнике' : 'Пара под вопросом'} для ${ask.length} ${plural(ask.length, 'упражнения', 'упражнений', 'упражнений')}. С чем связать? Тогда подтянутся веса прошлых тренировок; пусто — останется как в файле.</p>
    <div class="djmap">${ask.map(o => `<label class="f"><span>${esc(o.it.src || 'новое')}</span><input class="pg_exq${o.it.ex ? ' chk' : ''}" data-qdi="${o.di}" data-qii="${o.ii}" list="pgexlist" value="${esc(o.it.ex)}" placeholder="как в файле" aria-label="С чем связать «${esc(o.it.src)}»"></label>`).join('')}</div></li>`);
  qs.push(`<li id="pg_linkbox"><p class="qq">С какой даты ты занимаешься по этой программе?</p><label class="f qin">Начало<input type="date" id="pg_start" value="${esc(d.start)}"></label>
    <label class="fdonly" id="pg_linkl"><input type="checkbox" id="pg_link"> <span id="pg_linkt"></span></label></li>`);
  qs.push(`<li><p class="qq">Как назвать программу?</p><label class="f qin"><span class="sr">Название</span><input id="pg_name" value="${esc(d.name)}" autocomplete="off" aria-label="Название программы"></label><label class="f qin" style="margin-top:8px">Тренер<input id="pg_coach" value="${esc(d.coach || '')}" autocomplete="off" placeholder="необязательно"></label></li>`);
  $('#pg_q').innerHTML = qs.join('');
  // Сводка по макету: название, объём и зелёная строка, когда у всех упражнений есть пара.
  const per = Math.max(0, ...d.days.map(x => x.items.length));
  $('#pg_sum').textContent = [d.name, `${d.days.length} ${plural(d.days.length, 'день', 'дня', 'дней')} × ${per} ${plural(per, 'упражнение', 'упражнения', 'упражнений')}`, `${d.weeks} ${plural(d.weeks, 'неделя', 'недели', 'недель')}`].filter(Boolean).join(' · ');
  $('#pg_ok').hidden = !nItems || ask.length > 0;
  $('#pg_ok').textContent = `✓ Все ${nItems} ${plural(nItems, 'упражнение связано', 'упражнения связаны', 'упражнений связаны')} с дневником`;
  $('#pg_more').open = unc > 0 || d.days.length <= 2;
  $('#pg_days').innerHTML = d.days.map((day, di) => `<section class="pgday" data-di="${di}">
    <div class="pgdh"><label class="f"><span class="sr">Название дня ${di + 1}</span><input class="pg_dn" value="${esc(day.name)}" aria-label="Название дня ${di + 1}"></label>
      <button type="button" class="ghost sm" data-pgdel-day="${di}" aria-label="Удалить ${esc(day.name)}">Удалить день</button></div>
    <div class="tscroll"><table class="pgt"><thead><tr><th>В файле</th><th>Упражнение в дневнике</th><th class="n">Вес, кг</th>${[...Array(d.weeks)].map((_, w) => `<th class="n">Нед. ${w + 1}</th>`).join('')}<th><span class="sr">Убрать</span></th></tr></thead><tbody>
    ${day.items.map((it, ii) => `<tr data-ii="${ii}"><td class="pgsrc"><span translate="no" data-literal>${esc(it.src)}</span>${it.ss ? ' <span class="tag">суперсет</span>' : ''}</td>
      <td><input class="pg_ex${!it.ex ? ' warn' : !it.sure ? ' chk' : ''}" list="pgexlist" value="${esc(it.ex)}" placeholder="как в файле" aria-label="Упражнение в дневнике для «${esc(it.src)}»">${riskBadge(it.ex || it.src)}
        <label class="pgreq"><input type="checkbox" class="pg_req" ${it.req ? 'checked' : ''}> Тренер требует именно этот вариант</label></td>
      <td>${it.plan.some(p => p.sets) ? '<span class="note">—</span>' : `<input autocomplete="off" class="pg_w" inputmode="decimal" size="5" value="${esc(it.w ? String(it.w).replace('.', ',') : '')}" aria-label="Вес для «${esc(it.src)}», кг">`}</td>
      ${cellsOf(it, d.weeks).map((p, w) => `<td><input autocomplete="off" class="pg_c${p && p.raw.length > 11 ? ' xlong' : p && p.raw.length > 7 ? ' long' : ''}${p && p.u ? ' unc' : ''}${!p ? ' warn' : ''}" data-w="${w}" value="${esc(p ? p.raw : '')}" inputmode="text" aria-label="${esc(it.src)}, неделя ${w + 1}" size="5"></td>`).join('')}
      <td><button type="button" class="ghost sm" data-pgdel="${ii}" aria-label="Убрать «${esc(it.src)}»">✕</button></td></tr>`).join('')}
    </tbody></table></div>
    <button type="button" class="ghost sm" data-pgadd="${di}">+ Упражнение</button></section>`).join('');
  $('#pgexlist').innerHTML = [...new Set([...C.exNames(), ...PICKABLE.map(c => c.n)])].map(n => `<option value="${esc(n)}">`).join('');
  $('#pg_notes').hidden = !d.notes.length;
  renderReviewSource?.(d,resetReviewSource);
  $('#pg_notes').innerHTML = d.notes.length ? `<summary>Пояснения из файла (${d.notes.length})</summary><ul>${d.notes.slice(0, 30).map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  linkPreview();
}

function linkPreview() {
  const box = $('#pg_linkl');
  if (!box) return;
  if (draft.id) { box.hidden = true; return; }
  const p = draftProgram(), n = linkHistory({...p, done: []}, C.WC()).length;
  box.hidden = false;
  $('#pg_link').checked = draft.link && n > 0;
  $('#pg_link').disabled = !n;
  $('#pg_linkt').textContent = n ? `Отметить сделанными ${n} ${plural(n, 'тренировку', 'тренировки', 'тренировок')} с ${dLong(p.start)} — они похожи на дни программы` : `С ${dLong(p.start)} нет тренировок, похожих на дни программы`;
}

const parseCell = v => {
  const t = String(v || '').trim();
  if (!t) return null;
  const m = t.match(/^([1-9])\s*[*xхХ×'’:]\s*(\d{1,3}(?:\s*[-–]\s*\d{1,3})?)/) || t.match(/^([1-9])\s+по\s+(\d{1,3})/);
  if (m) return {s: +m[1], r: parseInt(m[2], 10), raw: `${m[1]}×${m[2].replace(/\s/g, '')}`, u: false};
  const n = t.match(/\d+/g);
  return {s: n ? n.length : 1, r: n ? +n[0] : null, raw: t, u: false};
};

function onDraftInput(e) {
  const t = e.target, d = draft;
  if (t.id === 'pg_name') d.name = t.value;
  if (t.id === 'pg_coach') d.coach = t.value;
  else if (t.id === 'pg_start') { d.start = t.value; linkPreview(); }
  else if (t.id === 'pg_weeks') { const w = Math.max(1, Math.min(52, parseInt(t.value, 10) || 1)); if (w !== d.weeks && String(w) === t.value.trim()) { d.weeks = w; renderDraft(); $('#pg_weeks').focus(); } }
  else if (t.id === 'pg_link') d.link = t.checked;
  else if (t.classList.contains('pg_planq')) {
    const di = +t.dataset.qdi, ii = +t.dataset.qii, p = parseCell(t.value);
    d.days[di].items[ii].plan = p ? [p] : [];
    for (const c of document.querySelectorAll(`#pg_days [data-di="${di}"] [data-ii="${ii}"] .pg_c`)) { c.value = p ? p.raw : ''; c.classList.toggle('warn', !p); }
  }
  else {
    const di = +t.closest('[data-di]')?.dataset.di, ii = +t.closest('[data-ii]')?.dataset.ii;
    if (t.classList.contains('pg_dn')) d.days[di].name = t.value;
    else if (t.classList.contains('pg_exq')) { const it = d.days[+t.dataset.qdi].items[+t.dataset.qii]; it.ex = t.value.trim(); it.sure = true; t.classList.remove('chk');
      const ti = document.querySelector(`[data-di="${t.dataset.qdi}"] [data-ii="${t.dataset.qii}"] .pg_ex`); if (ti) { ti.value = it.ex; ti.classList.remove('warn', 'chk'); } linkPreviewSoon(); }
    else if (t.classList.contains('pg_req')) { const it = d.days[di].items[ii]; if (t.checked) it.req = true; else delete it.req; }
    else if (t.classList.contains('pg_ex')) { const it = d.days[di].items[ii]; it.ex = t.value.trim(); it.sure = true; t.classList.remove('warn', 'chk'); linkPreviewSoon(); }
    else if (t.classList.contains('pg_w')) {
      const it = d.days[di].items[ii], v = t.value.trim(), ok = /^\d{1,3}(?:[.,]\d*)?$/.test(v), n = ok ? parseFloat(v.replace(',', '.')) : 0;
      if (n > 0) it.w = n; else delete it.w;
      t.classList.toggle('warn', !!v && !ok);
    }
    else if (t.classList.contains('pg_c')) {
      const it = d.days[di].items[ii], w = +t.dataset.w, cells = cellsOf(it, d.weeks);
      cells[w] = parseCell(t.value);
      it.plan = cells.map(c => c || cells.find(Boolean) || {s: 3, r: 10, raw: '3×10'});
      t.classList.remove('unc', 'warn');
    }
  }
}
let lpT = 0;
const linkPreviewSoon = () => { clearTimeout(lpT); lpT = setTimeout(linkPreview, 300); };

function onDraftClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const d = draft;
  if (b.dataset.pgdel != null) { const di = +b.closest('[data-di]').dataset.di; d.days[di].items.splice(+b.dataset.pgdel, 1); renderDraft(); }
  else if (b.dataset.pgdelDay != null) { d.days.splice(+b.dataset.pgdelDay, 1); renderDraft(); }
  else if (b.dataset.pgadd != null) { d.days[+b.dataset.pgadd].items.push({src: '', ex: '', sure: true, plan: [{s: 3, r: 10, raw: '3×10'}], note: '', ss: false}); renderDraft();
    const rows = document.querySelectorAll(`[data-di="${b.dataset.pgadd}"] .pg_ex`); rows[rows.length - 1]?.focus(); }
  else if (b.id === 'pg_okunc') { for (const day of d.days) for (const it of day.items) for (const p of it.plan) p.u = false; renderDraft(); }
  else if (b.id === 'pg_addday') { d.days.push({name: `День ${d.days.length + 1}`, items: []}); renderDraft(); }
}

function draftProgram() {
  const d = draft;
  return {
    id: d.id || 'pg-' + Date.now().toString(36), name: d.name.trim() || 'Программа', ...(d.coach && d.coach.trim() ? {coach: d.coach.trim().slice(0, 60)} : {}), src: d.kind, start: d.start || C.today(), weeks: d.weeks,
    days: d.days.filter(x => x.items.length).map((x, i) => ({name: x.name.trim() || `День ${i + 1}`, items: x.items.filter(it => it.ex || it.src).map(it => ({
      src: it.src || it.ex, ex: it.ex || it.src, plan: cellsOf(it, d.weeks).map(p => p ? {s: p.s, r: p.r, raw: p.raw, ...(p.sets ? {sets: p.sets} : {})} : {s: 3, r: 10, raw: '3×10'}),
      ...(it.note ? {note: it.note} : {}), ...(it.ss ? {ss: true} : {}), ...(it.w ? {w: it.w} : {}),
      ...(it.id ? {id: it.id} : {}), ...Object.fromEntries(["req", "mc", "vid", "fid"].filter(k => it[k] != null).map(k => [k, it[k]])), ...(it.alt ? {alt: it.alt} : {})}))})),
  };
}

// первая клетка плана, где нечего сохранять без догадки
function openCell() {
  for (const [di, day] of draft.days.entries()) for (const [ii, it] of day.items.entries()) {
    if (!it.ex && !it.src) continue;
    for (const [i, p] of cellsOf(it, draft.weeks).entries()) if (!p || p.u) return {di, ii, w: i + 1, name: it.src || it.ex, unc: !!p?.u};
  }
  return null;
}

function onDraftSubmit(e) {
  e.preventDefault();
  const p = draftProgram();
  if (!p.days.length) { $('#pg_err').textContent = 'В программе нет ни одного упражнения'; return; }
  // непонятное не угадываем: пока есть пустые или неуверенные клетки, спрашиваем
  const open = openCell();
  if (open) {
    $('#pg_err').textContent = open.unc ? t('Сверь жёлтые клетки с файлом: «{0}», неделя {1}.', open.name, open.w) : t('Напиши подходы и повторы: «{0}», неделя {1}.', open.name, open.w);
    $('#pg_more').open = true;
    $('#pg_hint').hidden = true;
    // сначала к вопросу про это упражнение, иначе — к самой клетке
    (document.querySelector(`#pg_q .pg_planq[data-qdi="${open.di}"][data-qii="${open.ii}"]`)
      || document.querySelector(`#pg_days [data-di="${open.di}"] [data-ii="${open.ii}"] .pg_c[data-w="${open.w - 1}"]`))?.focus();
    return;
  }
  $('#pg_err').textContent = '';
  // запоминаем, как упражнения названы в файле: в следующий раз «Болгарский» сразу станет «Болгарские выпады»
  const alias = {...(C.PR().alias || {})};
  for (const day of p.days) for (const it of day.items) if (it.src && it.ex && it.src !== it.ex) alias[normName(it.src)] = it.ex;
  const list = progs();
  if (draft.id) {
    const old = list.find(x => x.id === draft.id) || {};
    if(!saveProgs(list.map(x => (x.id === draft.id ? {...old, ...p, done: (old.done || []).filter(s => s.w <= p.weeks && s.d < p.days.length)} : x)), {alias}))return;
    C.receipt('Программа обновлена');
  } else {
    const np = {...p, status: 'active', created: C.today(), done: []};
    if (draft.link) np.done = linkHistory(np, C.WC());
    if(!saveProgs([...list.map(x => (x.status === 'active' ? {...x, status: 'paused'} : x)), np], {alias, mode: 'program'}))return;
    C.flash(np.done.length ? `Программа создана · отмечено сделанных: ${np.done.length}` : 'Программа создана — следующая тренировка уже ждёт');
  }
  C.closeOv($('#pgv'));
  location.hash = 'program';
}

function fillScheduleForm(form) {
  const p = activeProgram();
  if (!p) return;
  const [w,d] = form.elements.slot.value.split(':').map(Number);
  const date = planDateOf(C.PR(), {id:p.id,w,d});
  form.elements.date.value = date || '';
  form.elements.time.value = planTimeOf(C.PR(),{id:p.id,w,d}) || '';
  form.elements.weekly.checked = false;
  form.querySelector('[value="clear"]').hidden = !date;
}
const slotLabel = (p, {w,d}) => t('Неделя {0} · {1}',w,dayName(p,d));
function scheduleHTML(p, can) {
  const entries = scheduledProgramEntries(C.PR()).filter(e => e.id === p.id);
  const completed = doneSet(p);
  const pending = can ? slots(p).filter(s=>!completed.has(slotKey(s.w,s.d))) : [];
  const selected = pending.find(s=>slotKey(s.w,s.d)===scheduleSelection) || pending[0];
  scheduleSelection = selected ? slotKey(selected.w,selected.d) : '';
  const value = selected ? planDateOf(C.PR(),{id:p.id,...selected}) : null;
  const time = selected ? planTimeOf(C.PR(),{id:p.id,...selected}) : null;
  return `<section class="panel" aria-labelledby="pg_schedule_title"><h3 id="pg_schedule_title">Расписание тренировок</h3>
    ${entries.length ? `<ul class="pg-schedule-list">${entries.map(s=>`<li>${scheduledDateHTML(s)}<span>${esc(slotLabel(p,s))}</span>${can ? `<button class="ghost sm" type="button" data-plan-edit="${slotKey(s.w,s.d)}">Перенести</button>` : ''}</li>`).join('')}</ul>` : '<p class="note">Даты ещё не назначены.</p>'}
    ${selected ? `<form id="pg_schedule"><div class="pg-schedule-fields"><label class="f">Тренировка<select name="slot">${pending.map(s=>`<option value="${slotKey(s.w,s.d)}"${slotKey(s.w,s.d)===scheduleSelection?' selected':''}>${esc(slotLabel(p,s))}</option>`).join('')}</select></label>
    <label class="f">Дата тренировки<input type="date" name="date" value="${esc(value || '')}" required></label>
    <label class="f">Время (необязательно)<input type="time" name="time" value="${esc(time || '')}"></label></div>
    <label class="ch"><input type="checkbox" name="weekly"> Повторять в этот день недели, если дата ещё не назначена</label>
    <div class="acts"><button class="primary" type="submit" value="save">Сохранить дату</button><button class="ghost" type="submit" value="clear" formnovalidate${value?'':' hidden'}>Снять дату</button></div></form>` : ''}
    ${restHTML(p, can)}
  </section>`;
}
// UX-03 · Q3: день отдыха отмечается явно; без отметки «Сегодня» не выдаёт пустой день за отдых
function restHTML(p, can) {
  const days = restDaysOf(C.PR(), p.id).filter(d => d >= C.today());
  return `<div class="pg-rest" data-pg-rest><h4>Дни отдыха</h4>
    ${days.length ? `<ul class="pg-schedule-list">${days.map(d=>`<li><time datetime="${esc(d)}">${esc(dLong(d))}</time><span>День отдыха</span>${can ? `<button class="ghost sm" type="button" data-rest-clear="${esc(d)}">Снять</button>` : ''}</li>`).join('')}</ul>` : '<p class="note">В расписании пока нет дней отдыха. Выбери даты, чтобы видеть их на экране «Сегодня».</p>'}
    ${can ? `<form id="pg_rest"><label class="f">Дата отдыха<input type="date" name="restDate" min="${esc(C.today())}" required></label>
    <div class="acts"><button class="ghost" type="submit">Отметить день отдыха</button></div></form>` : ''}</div>`;
}
const calendarSports = SPORTS.filter(s=>sportPlanContract(s.id)?.version===1);
const workoutSportName = id => calendarSports.find(s=>s.id===id)?.n || '';
const scheduledDateHTML = ({date,time}) => `<time datetime="${esc(date+(time?`T${time}`:''))}">${esc(dLong(date)+(time?` · ${time}`:''))}</time>`;
function handleSportSchedule(event) {
  event.preventDefault();
  if (!C.canWrite()) return;
  const form=event.target, selected=form.dataset.slotId, cancel=event.submitter?.value==='clear';
  const sport=form.elements.sport.value, date=cancel?null:form.elements.sportDate.value;
  const time=cancel?null:form.elements.sportTime.value;
  if (!workoutSportName(sport) || cancel&&!selected || !cancel&&(!scheduleDate(date)||!scheduleTime(time))) return;
  const current=selected?sportScheduleEntries(C.PR()).find(row=>row.id===selected):null;
  if (selected&&(!current||current.date!==form.dataset.fromDate||current.time!==form.dataset.fromTime||current.sport!==sport)) return;
  if (!cancel&&current?.date===date&&current?.time===time) return;
  const id=selected||`sp-slot-${crypto.randomUUID()}`;
  const previous=sportScheduleSelection;
  // The mutation re-renders synchronously; clear the editor only once.
  sportScheduleSelection='';
  if (!C.change({t:'sport-schedule',id,sport,date,time,fromDate:form.dataset.fromDate||null,fromTime:form.dataset.fromTime||null})) {
    sportScheduleSelection=previous;
    return;
  }
  const focus=cancel?null:$('#pg_sport_schedule_section [data-sport-slot-edit="'+id+'"]');
  (focus||$('#pg_sport_schedule [name="sport"]'))?.focus();
  C.receipt(cancel?'Дата тренировки снята':'Дата тренировки сохранена');
}
function sportScheduleHTML(profile,can) {
  const entries=sportScheduleEntries(profile).filter(s=>workoutSportName(s.sport))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
  if (!can && !entries.length) return '';
  const selected=can?entries.find(s=>s.id===sportScheduleSelection):null;
  return `<section class="panel" id="pg_sport_schedule_section" aria-labelledby="pg_sport_schedule_title"><h3 id="pg_sport_schedule_title">Расписание других видов спорта</h3>
    ${entries.length?`<ul class="pg-schedule-list">${entries.map(s=>`<li>${scheduledDateHTML(s)}<span>${esc(tr(workoutSportName(s.sport)))}</span>${can?`<button class="ghost sm" type="button" data-sport-slot-edit="${esc(s.id)}" aria-label="${esc(t('Перенести: {0} · {1}',tr(workoutSportName(s.sport)),dLong(s.date)+' · '+s.time))}">Перенести</button>`:''}</li>`).join('')}</ul>`:'<p class="note">Даты ещё не назначены.</p>'}
    ${can?`<form id="pg_sport_schedule" data-slot-id="${esc(selected?.id||'')}" data-from-date="${esc(selected?.date||'')}" data-from-time="${esc(selected?.time||'')}">
      <div class="pg-schedule-fields"><label class="f">Вид спорта<select name="sport"${selected?' disabled':''}>${calendarSports.map(s=>`<option value="${s.id}"${s.id===selected?.sport?' selected':''}>${esc(tr(s.n))}</option>`).join('')}</select></label>
      <label class="f">Дата тренировки<input name="sportDate" type="date" value="${esc(selected?.date||C.today())}" required></label>
      <label class="f">Время тренировки<input name="sportTime" type="time" value="${esc(selected?.time||'')}" required></label></div>
      <div class="acts"><button class="primary" type="submit" value="save">${selected?'Сохранить дату':'Запланировать тренировку'}</button>
      ${selected?`<button class="ghost" type="submit" value="clear" formnovalidate>Снять дату</button><button class="ghost" type="button" data-sport-slot-new>Новая дата</button>`:''}</div></form>`:''}
  </section>`;
}
// «Попап · По программе»: выбор дня перед стартом. День по расписанию выбран заранее;
// выбранный день записывается в свой слот программы тем же startNext, что и остальные старты.
let byDay = null, planSheet = null;
export function openProgramStart() {
  const p = activeProgram();
  if (!C?.canWrite() || !p || !nextSlot(p)) return false;
  const todayDate = C.today();
  const scheduled = scheduledProgramEntries(C.PR()).find(e => e.date === todayDate && pendingPlanSlot(p, e));
  byDay = (scheduled || nextSlot(p)).d;
  drawProgramStart();
  C.openOv($('#bypr'));
  $('#byprt').focus({preventScroll: true});
  return true;
}
function byproSlot(p) {
  const week = nextSlot(p).w;
  return pendingPlanSlot(p, {w: week, d: byDay}) ? {w: week, d: byDay} : null;
}
function drawProgramStart() {
  const p = activeProgram(), next = nextSlot(p), slot = byproSlot(p), s = slot || {w: next.w, d: byDay};
  const items = planWorkout(p, s, C.WC(), lastGym(C.WC()), {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()});
  const rows = previewForSlot(p, s, items).rows;
  const counts = items.map((_, i) => planAt(p.days[s.d].items[i], s.w).s), light = deloadSets(p, s.w, s.d);
  const even = counts.every(n => n === counts[0]) ? counts[0] : 0, n = items.length;
  C.setHTML($('#bypr_body'), `<p class="note bysub"><span translate="no">${esc(p.name)}</span>${p.coach ? ` · <span>${esc(tr('тренер'))}</span> <span translate="no">${esc(p.coach)}</span>` : ''}</p>
    <div class="chips bydays" role="group" aria-label="День программы">${p.days.map((_, d) => `<button type="button" class="chip" data-byday="${d}" aria-pressed="${d === byDay}">${esc(t('День {0}', d + 1))}</button>`).join('')}</div>
    <div class="bycard"><b>${esc(t('Неделя {0}', s.w))} · ${esc(t('День {0}', s.d + 1))}${light ? ` · ${esc(tr('разгрузка'))}` : ''}</b><small>${n} ${esc(plural(n, 'упражнение', 'упражнения', 'упражнений'))}${even ? ` · ${esc(t('по {0} {1}', even, plural(even, 'подход', 'подхода', 'подходов')))}` : ''}</small></div>
    <ul class="bylist">${items.slice(0, 3).map((it, i) => `<li><span translate="no">${esc(it.ex)}</span><small><span translate="no">${esc(String(it.plan).replace(/(\d)\s*[×x]\s*(\d)/g, '$1 × $2'))}</span>${(w => Number.isFinite(w) ? ` · ${esc(t('совет: {0} кг', fmt(w)))}` : '')(rows[i].weight ?? rows[i].guide?.w)}</small></li>`).join('')}</ul>
    ${n > 3 ? `<p class="bymore">${esc(t('+ ещё {0} {1}', n - 3, plural(n - 3, 'упражнение', 'упражнения', 'упражнений')))}</p>` : ''}
    ${slot ? '' : '<p class="note">Этот день на этой неделе уже записан.</p>'}`);
  $('#bypr_start').disabled = !slot;
}
function bindProgramStart() {
  // Лист внутри окна: всё вне открытого окна недоступно для нажатий.
  planSheet = todayPlanSheet('byprPlanSheet', $('#bypr'));
  $('#bypr').addEventListener('click', e => {
    const day = e.target.closest('[data-byday]');
    if (day) { byDay = +day.dataset.byday; drawProgramStart(); $(`#bypr [data-byday="${byDay}"]`).focus({preventScroll: true}); return; }
    const b = e.target.closest('button'), p = activeProgram();
    if (!b || !p) return;
    const slot = byproSlot(p);
    const start = () => { if (!slot) return; C.closeOv($('#bypr'), false, true); startNext(slot); };
    if (b.id === 'bypr_start') start();
    else if (b.id === 'bypr_free') { C.closeOv($('#bypr'), false, true); C.startLive(); }
    else if (b.id === 'bypr_plan') {
      const s = slot || {w: nextSlot(p).w, d: byDay};
      const items = planWorkout(p, s, C.WC(), lastGym(C.WC()), {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()});
      planSheet.show(previewForSlot(p, s, items), slot ? start : null, b);
    }
  });
}
// «Добавить упражнение»: упражнения дня программы идущей тренировки (или следующего по плану).
export function dayPicks(prog) {
  const p = prog ? progs().find(x => x.id === prog.id) : activeProgram();
  const s = prog || (p && nextSlot(p));
  if (!p || !s || !p.days[s.d]) return [];
  const items = planWorkout(p, s, C.WC(), lastGym(C.WC()), {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()});
  const rows = previewForSlot(p, s, items).rows;
  return items.map((it, i) => ({ex: it.ex, plan: String(it.plan).replace(/(\d)\s*[×x]\s*(\d)/g, '$1 × $2'), w: rows[i].weight ?? rows[i].guide?.w}));
}
export function openScheduledProgramWorkout(key, date) {
  if (!C?.canWrite()) return false;
  const slot = scheduledProgramEntries(C.PR()).find(e=>e.key === key && e.date === date);
  if (!slot || date > C.today()) return false;
  startNext(slot);
  return true;
}

/* ---------- тренировка по программе ---------- */
function slotPrefill(p, s) {
  const day = p.days[s.d], title = `Неделя ${s.w} · ${dayName(p, s.d)}`;
  // план тренера и подсказка по нагрузке — раздельно: в поля идёт план, подсказка показывается рядом
  const history = C.WC(), gym = lastGym(history);
  const items = planWorkout(p, s, history, gym, {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()}).map(({plan, prev, advice, guide, ...it}, i) => {
    void advice; void guide;
    const pl = planAt(day.items[i], s.w), assigned = day.items[i].w > 0;
    const src = day.items[i].src || (prev && it.src);
    // startLive calculates the real recommendation for the active exercise; the fallback
    // weight from planWorkout is not itself a recommendation for the new reps.
    return {...it, ...(src && normName(src) !== normName(it.ex) ? {src} : {}), plan: {s: pl.s, r: pl.r || it.r, w: assigned ? it.w : null, raw: plan || `${pl.s}×${pl.r}`, ...(pl.sets ? {sets: pl.sets.map(x => ({...x}))} : {})}};
  });
  return {title, gym, items};
}
// «Прошедшая тренировка»: упражнения и план следующего дня программы. Веса — только назначенные тренером.
export function programPrefill() {
  const p = activeProgram(), s = p && nextSlot(p);
  if (!s || !p.days[s.d]) return null;
  const {title, items} = slotPrefill(p, s);
  return {title, items: items.map(({plan, rec, ...it}) => { void rec; return {...it, s: plan.s, r: plan.r, w: plan.w}; })};
}
function startNext(slot) {
  const p = activeProgram();
  if (!p) return;
  const s = slot || nextSlot(p);
  if (!s || !pendingPlanSlot(p,s)) return;
  const {title, gym, items} = slotPrefill(p, s);
  if (C.startLive) { C.startLive(items, {title, gym, prog: {id: p.id, w: s.w, d: s.d}}); return; }
  C.openEd({id: '', date: C.today(), gym: '', items: items.map(({plan, rec, ...it}) => it)}, true, null, nw => progDone({id: p.id, w: s.w, d: s.d}, nw));
  $('#dt').textContent = title;
}
// Тренировка по программе записана — отмечаем слот, при последнем подводим итоги
export function programCompletion(pr, nw) {
  const p = progs().find(x => x.id === pr.id);
  if (!p) return null;
  const done = [...(p.done || []).filter(x => slotKey(x.w,x.d) !== slotKey(pr.w,pr.d)), {w:pr.w,d:pr.d,wid:nw.id,date:nw.date}];
  const fin = done.length >= slots(p).length;
  const workouts = fin ? [...C.WC().filter(w=>w.id!==nw.id),nw] : [];
  return {t:'program-complete', id:p.id,w:pr.w,d:pr.d,wid:nw.id,date:nw.date,
    ...(fin ? {result:programResults({...p,done},workouts,{bands:bandsOf()})} : {})};
}
export function programCompletionReceipt(pr, nw) {
  const p = progs().find(x => x.id === pr.id);
  if (!(p?.done || []).some(x=>x.w===pr.w&&x.d===pr.d&&x.wid===nw.id)) {
    C.flash('Тренировка сохранена. Проверь программу — обновить её не удалось.');
    return;
  }
  if (p.status === 'done') C.flash(`🎉 Программа «${p.name}» пройдена! Итоги — на вкладке «Программа»`);
  else { const nx=nextSlot(p); if(nx) C.flash(`Дальше по программе: неделя ${nx.w}, ${dayName(p,nx.d)}`); }
}
export function progDone(pr, nw) {
  const op = programCompletion(pr,nw);
  if (op && C.change(op)) programCompletionReceipt(pr,nw);
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const p = activeProgram();
  if (b.dataset.sportSlotEdit || b.hasAttribute('data-sport-slot-new')) {
    if (!C.canWrite()) return;
    sportScheduleSelection = b.dataset.sportSlotEdit || '';
    renderProgram();
    $('#pg_sport_schedule [name="sportDate"]')?.focus();
    return;
  }
  if (b.dataset.planEdit) {
    const form = $('#pg_schedule');
    if (!form || !C.canWrite()) return;
    form.elements.slot.value = scheduleSelection = b.dataset.planEdit;
    fillScheduleForm(form);
    form.elements.date.focus();
  }
  else if (b.dataset.pgo != null) { const [w, d] = b.dataset.pgo.split(':').map(Number); startNext({w, d}); }
  else if (b.dataset.pskip != null && p) { const s = nextSlot(p); if (s) upd(p.id, x => ({...x, done: [...(x.done || []), {w: s.w, d: s.d, wid: '', skip: true, date: C.today()}]})); C.flash('Тренировка пропущена', {label: 'Вернуть', fn: () => upd(p.id, x => ({...x, done: (x.done || []).slice(0, -1)}))}); }
  else if (b.dataset.pname) { const x = progs().find(q => q.id === b.dataset.pname); if (!x) return; pnId = x.id; $('#pn_name').value = x.name || ''; $('#pn_coach').value = x.coach || ''; $('#pn_err').textContent = ''; C.openOv($('#pnv')); $('#pn_name').focus(); }
  else if (b.dataset.pfin && p) { if (!confirm('Завершить программу и подвести итоги?')) return; upd(p.id, x => ({...x, status: 'done', finished: C.today(), result: resOf(x)})); C.flash('Программа завершена — итоги ниже'); }
  else if (b.dataset.pedit) { const x = progs().find(q => q.id === b.dataset.pedit); if (x) openDraft({days: x.days.map(d => ({name: d.name, items: d.items.map(it => ({...it}))})), weeks: x.weeks, notes: []}, x.src, x.name, x); }
  else if (b.dataset.pdel) { const x = progs().find(q => q.id === b.dataset.pdel); if (!x) return; const was = progs(); if(!saveProgs(was.filter(q => q.id !== x.id)))return; C.flash(`Программа «${x.name}» удалена. Тренировки в журнале остались`, {label: 'Вернуть', fn: () => saveProgs([...progs().filter(q => q.id !== x.id), x])}); }
  else if (b.dataset.pres) { saveProgs(progs().map(q => (q.id === b.dataset.pres ? {...q, status: 'active', finished: null, result: null} : q.status === 'active' ? {...q, status: 'paused'} : q))); }
  else if (b.dataset.plink && p) {
    const sel = $('#pg_linksel'), wid = sel && sel.value, s = nextSlot(p);
    if (!wid || !s) return;
    const w = C.WC().find(x => x.id === wid);
    if (!w || (p.done || []).some(entry => entry.wid === wid) ||
        !C.change({t:'program-complete',id:p.id,w:s.w,d:s.d,wid,date:w.date})) return;
    C.flash('Тренировка отмечена в программе');
  }
}

// тренер — отдельной заметной строкой под названием программы
const coachL = p => p.coach ? `<p class="pgcoach">Тренер: <b>${esc(p.coach)}</b></p>` : '';
const coachK = p => p.coach ? ` · тренер ${esc(p.coach)}` : '';
/* ---------- итоги программы в PDF ---------- */
const bandsOf = () => C.PR().bands || [];
const resOf = p => programResults(p, C.WC(), {bands: bandsOf()});
const exportReportHTML = p => `<div class="pg-export-actions" aria-label="${esc(tr('Выгрузить результаты программы'))}">
  <button type="button" class="ghost sm pgpdf" data-ppdf="${esc(p.id)}" aria-label="${esc(tr('Скачать PDF'))}">PDF</button>
  <button type="button" class="ghost sm" data-pxlsx="${esc(p.id)}" aria-label="${esc(tr('Скачать Excel'))}">Excel</button>${shareButton(p)}</div>`;
async function programExcel(p, button) {
  button.disabled = true;
  try {
    const {buildProgramWorkbook,loadExcelJS} = await import('./export.js');
    const wb = buildProgramWorkbook(await loadExcelJS(), p, C.WC(), bandsOf());
    const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    const a = document.createElement('a');
    a.href = url; a.download = `strebivo-program-${C.today()}.xlsx`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    C.flash(tr('Не удалось скачать Excel. Повтори попытку.'),undefined,{kind:'err'});
  } finally { button.disabled = false; }
}
const actualReportResult = (row,fallback) => row.latestWork.length ? row.latestWork.join(' / ') : fallback;
const printReportResult = row => row.latestWork.length ? row.latestWork.join('\n') : '—';
// «Итог» и «Динамика» — строками «название — значение», по одной на показатель.
function reportCell(row, fallback) {
  const cls = v => String(v).startsWith('−') || String(v).startsWith('-') ? 'down' : String(v).startsWith('+') ? 'up' : row.cls;
  if (row.progress) {
    const list = [...row.progress.series, ...(row.progress.maximum ? [row.progress.maximum] : [])]
      .map(x => [x.label, `${x.weights} (${x.value}, ${x.dates})`, cls(x.value)]);
    if (row.progress.ton) list.push([tr('Тоннаж'), row.progress.ton, cls(row.progress.ton)]);
    return {metrics: list};
  }
  if (row.metrics.length) return {metrics: row.metrics.map(x => [x.label, x.value, cls(x.value)])};
  return {lines: [{t: fallback, color: undefined}, ...(row.tonPct ? [{t: t('Тоннаж: {0}', row.tonPct), size: 9.5, color: '#666666'}] : [])]};
}
const line = (text, extra) => ({lines: [{t: text, ...extra}]});
// Данные картинки «Программа завершена»: тот же расчёт, что и в отчёте.
export function shareProgramData(id) {
  const p = progs().find(x => x.id === id);
  const r = p && resOf(p);
  return r ? {p, model: localProgramReport(reportModel(r, planFact(p, C.WC()))), range: {from: r.from, to: r.to}} : null;
}
// Отчёт тренеру по одной тренировке программы: план и факт по каждой строке дня (тот же расчёт, что в «План и факт»)
export function shareCoachData(wid, {weight = true} = {}) {
  for (const p of progs()) {
    if (!(p.done || []).some(x => x.wid === wid && !x.skip)) continue;
    const s = planFact(p, C.WC()).sessions.find(x => x.wid === wid);
    if (!s) return null;
    const rows = s.rows.map((r, k) => {
      const it = p.days[s.d].items[k], plan = planCount(r.ex, plTxt(r.plan)), w = +(it?.w ?? r.plan.w);
      const facts = r.parts.map(x => partTxt(weight ? x : {...x, w: 0, sets: x.sets?.map(q => ({...q, w: 0}))})).join('; ');
      return {name: r.ex, st: r.st, mark: ST[r.st][0], note: r.sub?.from ? `у тренера: ${r.sub.from}` : r.fact?.sub ? `замена: ${r.fact.sub}` : '',
        plan: weight && w > 0 && !/кг|kg/i.test(plan) ? `${plan} · ${fmt(w)} кг` : plan, done: r.parts.length > 0, fact: r.parts.length ? facts : 'не сделано'};
    });
    return {date: s.date, program: p.name, day: `Неделя ${s.w} · ${dayName(p, s.d)}`, rows, extra: s.extra,
      summary: `Подходы ${s.volume} из ${s.setsPlan} · по плану ${s.ok} из ${s.n} ${plural(s.n, 'упражнения', 'упражнений', 'упражнений')}`};
  }
  return null;
}
const shareButton = p => getLang() === 'ru' && p.status === 'done' ? `<button type="button" class="ghost sm" data-sharing="program" data-id="${esc(p.id)}">Поделиться</button>` : '';
function programPDF(p) {
  const r = resOf(p), M = localProgramReport(reportModel(r, planFact(p, C.WC())));
  const done = p.status === 'done';
  const kicker = tr(done ? 'Итоги программы' : 'Промежуточные итоги');
  const muted = {size: 9.5, color: '#8a8a8a'};
  void downloadReport({
    brand: 'STREBIVO',
    title: `${kicker} «${p.name}»`,
    kicker, name: p.name,
    status: tr(done ? 'Программа завершена' : 'Программа идёт · промежуточный отчёт'),
    sub: [
      p.coach ? `${tr('Тренер')}: ${p.coach}` : '',
      r.from ? `${dLong(r.from)} — ${dLong(r.to)}` : '',
      `${new Intl.NumberFormat(getLang(), {style: 'unit', unit: 'week', unitDisplay: 'long'}).format(p.weeks)}, ${tr(`${p.days.length} ${plural(p.days.length, 'тренировка', 'тренировки', 'тренировок')} в неделю`)}`,
    ].filter(Boolean).join(' · '),
    date: dLong(C.today()),
    footer: 'STREBIVO ' + tr('носит информационный характер и не заменяет врача и тренера.'),
    page: (n, all) => getLang() === 'ru' ? `Стр. ${n} из ${all}` : `${n} / ${all}`,
    more: getLang() === 'ru' ? 'продолжение' : '…',
    tiles: M.tiles,
    tables: [{title: tr('Результаты упражнений'), cols: [[tr('Упражнение'), 160], [tr('Первый результат'), 100], [tr('Последний результат'), 138], [tr('Итог'), 300]],
      rows: M.items.map(i => ({cells: [{lines: [{t: i.name, weight: 600}, {t: i.head, ...muted}]},
        line(i.single ? printReportResult(i) : i.first), line(i.single ? '—' : printReportResult(i)), reportCell(i, i.verdict)]}))},
    {title: tr('История вариантов'), cols: [[tr('Упражнение'), 138], [tr('Вариант'), 130], [tr('Тренировок'), 80, true], [tr('Было → стало'), 120], [tr('Динамика'), 230]],
      rows: M.items.filter(i => i.history).flatMap(i => i.vars.map(v => ({group: i.name, cells: [line(i.name, {weight: 600}),
        {lines: [{t: v.name}, ...(v.note ? [{t: v.note, ...muted}] : []), ...(v.sub ? [{t: `${tr('замена')}: ${v.ex}`, ...muted}] : [])]},
        line(String(v.n)), line(v.n > 1 ? `${v.first} → ${printReportResult(v)}` : printReportResult(v)), reportCell(v, v.change)]})))},
    ...(M.subs.length ? [{title: tr('Замены'), cols: [[tr('По плану'), 220], [tr('Фактически'), 220], [tr('Тренировок'), 90, true], [tr('Возврат'), 168]],
      rows: M.subs.map(x => ({cells: [line(x.orig), line(x.sub), line(String(x.n)), line(x.back ? tr('возврат к исходному') : '—')]}))}] : [])],
    note: {title: tr('Как считается'), text: tr(PERIOD_NOTE)},
  });
}

/* ---------- план и факт ---------- */
const plTxt = pl => pl.raw || `${pl.s}×${pl.r}`;
const partTxt = x => x.sets?.length ? x.sets.map(q => `${q.r}${+q.w > 0 ? `×${fmt(+q.w)}` : ''}`).join(', ') : `${x.s} × ${isHold(x.ex) ? secT(x.r) : x.r}${x.w > 0 ? ` · ${fmt(x.w)} кг` : ''}`;
const ST = {ok: ['✓', 'по плану'], dev: ['≈', 'с отклонением от плана'], nodata: ['?', 'нет данных о весе'], under: ['↓', 'меньше плана'], miss: ['—', 'не сделано']};
const SS = {done: ['Выполнена', 'up'], part: ['Частично', 'warn']};
// UX-10: перевыполнение видно отдельно от «по плану»; объём и соблюдение условий не меняются
const overTxt = (o, ex) => t('Сверх плана: {0}', [o.sets > 0 ? `+${o.sets} ${plural(o.sets, 'подход', 'подхода', 'подходов')}` : '', o.reps ? (isHold(ex) ? 'удержание дольше' : 'больше повторов') : '',
  o.w ? (o.assist ? 'меньше помощи' : 'вес выше плана') : ''].filter(Boolean).join(', '));
function factHTML(p, W) {
  const F = planFact(p, W);
  if (!F.sessions.length) return '<p class="note">План и факт появятся после первой тренировки по программе.</p>';
  return `<section class="pgfact" aria-labelledby="pgfh"><h3 id="pgfh">План и факт</h3>
    <p class="note">Рабочие подходы: <b>${F.volume} из ${F.setsPlan}</b>${F.volumePct != null ? ` (${Math.round(F.volumePct * 100)}%)` : ''} · Подходов по плану: <b>${F.setsDone} из ${F.setsPlan}</b>${F.setsPct != null ? ` (${Math.round(F.setsPct * 100)}%)` : ''} · упражнений: ${F.ok} из ${F.n}</p>
    ${[...F.sessions].reverse().map(s => `<article class="panel pfs" aria-label="${esc(dLong(s.date))}: неделя ${s.w}, ${esc(dayName(p, s.d))}">
      <div class="pfsh"><div><h4>${esc(dLong(s.date))}</h4><p class="note">Неделя ${s.w} · ${esc(dayName(p, s.d))}</p></div><span class="pfst ${SS[s.status][1]}">${SS[s.status][0]}</span></div>
      <ul class="pfl">${s.rows.map(r => `<li class="pf-${r.st}${r.over ? ' pf-over' : ''}"><div class="pfn"><b>${esc(r.ex)}</b>${r.over ? `<small class="pgsub pgover">${esc(overTxt(r.over, r.ex))}</small>` : ''}${r.sub?.from ? `<small class="pgsub">${esc(t('у тренера: {0}', r.sub.from))}</small>` : ''}${r.fact?.sub ? `<small class="pgsub">${r.parts.length > 1 ? `выполнено в ${r.parts.length} вариантах` : `замена: ${esc(r.fact.sub)}`}</small>` : r.fact?.var ? `<small class="pgsub">другой вариант: ${esc(r.fact.var)}</small>` : ''}${r.offVar ? `<small class="pgsub warn">не выполнено условие тренера: ${esc(missTxt(r.miss))} — отклонение</small>` : ''}${whyTxt(r) ? `<small class="pgsub">${esc(whyTxt(r))}</small>` : ''}${r.notes?.length ? `<small class="pgsub">${esc(r.notes.join(' · '))}</small>` : ''}${r.sets.dev ? `<small class="pgsub">${esc(r.sets.excessAssist ? assistanceNote(r.sets.excessAssist) : t('Подходов с весом ниже плана — {0}', r.sets.dev))}</small>` : ''}${r.sets.nodata ? `<small class="pgsub">${r.sets.nodata} подх. без веса — весовой план не засчитан</small>` : ''}</div>
        <span class="pfm" title="${ST[r.st][1]}"><span aria-hidden="true">${ST[r.st][0]}</span><span class="sr">${ST[r.st][1]}</span></span>
        <dl class="pfpf"><div><dt>План</dt><dd>${esc(planCount(r.ex, plTxt(r.plan)))}</dd></div><div><dt>Факт</dt><dd>${r.parts.length ? r.parts.map(x => `<span class="pfp">${r.parts.length > 1 ? `<small>${esc([x.ex, x.v].filter(Boolean).join(', '))}</small> ` : ''}${esc(partTxt(x))}</span>`).join('') : 'не сделано'}</dd></div>
          <div><dt>Подходы</dt><dd>${r.sets.done} / ${r.sets.plan}</dd></div></dl></li>`).join('')}</ul>
      <p class="pftot"><span>Всего подходов</span><b>${s.volume} / ${s.setsPlan}</b></p>
      <p class="pftot"><span>По условиям тренера</span><b class="${s.setsDone >= s.setsPlan ? 'up' : ''}">${s.setsDone} / ${s.setsPlan}</b></p>
      ${s.extra.length ? `<p class="note">Сверх плана: ${esc(s.extra.join(', '))}</p>` : ''}</article>`).join('')}
    <p class="note">В объём входят рабочие подходы в пределах плана. Отдельно считаем, где совпали повторы, вес и вариант упражнения.</p></section>`;
}

/* ---------- отрисовка вкладки ---------- */
function plural(n, a, b, c) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }

// Новый отчёт программы (раздел 12): сводка, краткий итог по каждому упражнению, раскрываемая
// история вариантов, отдельный блок реальных замен. Те же данные — в PDF и Excel (reportModel).
const literalName = n => catalogEntry(n) ? '' : ' translate="no"';
const metricsHTML = (row, fallback) => row.metrics.length
  ? `<span class="pgrxmetrics pgrx-statline">${row.metrics.map(x=>`<span data-metric="${x.id}" class="pgrx-stat"><span>${esc(x.label)}</span> <b${String(x.value).startsWith('+') ? ' class="up"' : ''}>${esc(x.value)}</b></span>`).join('')}</span>`
  : `<span class="pgrxmetrics"><span class="pgrxt ${row.cls}">${esc(fallback)}</span>${row.tonPct ? `<small>${esc(t('Тоннаж: {0}',row.tonPct))}</small>` : ''}</span>`;
const progressPairHTML = (p, lead = false) => `<span class="pg-progress-row${lead ? ' sr' : ''}" data-metric="${p.id}"${p.reps ? ` data-reps="${p.reps}"` : ''}>
  <span>${esc(p.label)}<small>${esc(p.dates)}</small></span><span>${esc(p.weights)}</span><b${String(p.value).startsWith('+') ? ' class="up"' : ''}>${esc(p.value)}</b></span>`;
// Макет «Силовые» (Лия, 21.12): первый показатель крупной строкой, остальные — столбцами.
// Строка для чтения с экрана остаётся в столбцах, крупная строка только для глаз.
const leadHTML = row => { const p = row.progress?.series[0]; return p ? `<span class="pgrx-lead" aria-hidden="true">
  <span class="pgrx-big">${esc(p.weights)}</span><b class="pgrx-delta ${p.value.startsWith('+') ? 'up' : ''}">${esc(p.value)}</b>
  <small>${esc(p.label)} · ${esc(p.dates)}</small></span>` : ''; };
const benchmarkHTML = (row, lead = false) => `<span class="pg-progress-track">${row.progress.series.slice(0,2).map((p, k) => progressPairHTML(p, lead && k === 0)).join('')}
  ${row.progress.ton ? `<span class="pg-progress-row" data-metric="ton"><span>${esc(tr('Тоннаж'))}</span><small>${esc(tr('Первая и последняя тренировка'))}</small><b${String(row.progress.ton).startsWith('+') ? ' class="up"' : ''}>${esc(row.progress.ton)}</b></span>` : ''}</span>`;
const moreBenchmarks = (row, start) => row.progress
  ? `<div class="pg-progress-track pg-progress-detail">${row.progress.series.slice(start).map(progressPairHTML).join('')}
    ${row.progress.maximum ? progressPairHTML(row.progress.maximum) : ''}</div>` : '';
// «Прогресс · Силовые»: показываем начало списка, остальное открывает кнопка «+ ещё».
const moreBtn = (n, phone, wide) => n <= phone ? '' : `<button type="button" class="pg-more${wide == null || n <= wide ? ' pg-more-phone' : ''}" data-pgmore>${[[n - phone, 'pg-more-n'], wide == null || n <= wide ? null : [n - wide, 'pg-more-w']].filter(Boolean)
  .map(([k, cls]) => `<span class="${cls}">${esc(t('+ ещё {0} {1}', k, plural(k, 'упражнение', 'упражнения', 'упражнений')))}</span>`).join('')}</button>`;
function reportBody(M, pid, scope='program', head=null) {
  const short = head != null;
  const tiles = `<dl class="pgtiles">${M.tiles.map(([l, v, sm, c]) => `<div><dt>${esc(l)}</dt><dd class="${c}">${esc(v)}</dd>${sm ? `<small>${esc(sm)}</small>` : ''}</div>`).join('')}</dl>`;
  const top = html => short ? `<div class="pg-top">${head}${html}</div>` : html;
  if (!M.items.length) return top(tiles + '<p class="note">По программе ещё не было тренировок.</p>');
  const grown = M.items.filter(i => i.pct != null).sort((a, b) => b.pct - a.pct), peak = Math.max(...grown.map(i => i.pct), 0);
  const growth = grown.length > 1 ? `<h4 class="pgrxh">${esc(tr('Изменение по упражнениям'))}</h4><ul class="pg-growth">${grown.map((i,n) =>
    `<li${short && n >= 5 ? ' class="pg-x-phone"' : ''}><span${literalName(i.name)}>${esc(i.name)}</span><span class="pg-growth-bar" aria-hidden="true"><i style="width:${peak > 0 && i.pct > 0 ? Math.max(2, Math.round(i.pct / peak * 100)) : 0}%"></i></span><b class="${i.pct > 0 ? 'up' : ''}">${esc(i.pctTxt)}</b></li>`).join('')}</ul>${short ? moreBtn(grown.length, 5) : ''}` : '';
  const items = `<h4 class="pgrxh">Результаты упражнений</h4><ul class="pgrx">${M.items.map((i,index) => {
    const id=reportHistoryId(scope,pid,index);
    return `<li${short && index >= 3 ? ` class="pg-x-phone${index >= 6 ? ' pg-x-wide' : ''}"` : ''}>${i.history ? `<details class="pgvh-details"><summary class="pgvh-summary" aria-labelledby="${id}-name ${id}-action" aria-describedby="${id}-results" aria-controls="${id}">` : '<div class="pgsingle">'}
      <span class="pgrxn"><b${i.history?` id="${id}-name"`:''}${literalName(i.name)}>${esc(i.name)}</b><small>${esc(i.head)}</small></span>
      <span class="pgrxv"${i.history?` id="${id}-results"`:''}>${i.progress ? leadHTML(i)+benchmarkHTML(i,true)+(i.latestWork.length>1?`<span class="note" data-qa="latest-work-sets"><small>${esc(tr('Последний результат'))}</small> ${esc(actualReportResult(i,i.last))}</span>`:'') : `<span class="pgrxfl">${i.single ? `<span><small>${esc(tr('Первый результат'))}</small>${esc(i.latestWork.length===1?i.first:actualReportResult(i,'—'))}</span>` : `<span><small>${esc(tr('Первый'))}</small>${esc(i.first)}</span><span aria-hidden="true">${i.separate ? '·' : '→'}</span><span><small>${esc(tr('Последний'))}</small>${esc(i.latestWork.length===1?i.last:actualReportResult(i,'—'))}</span>`}</span>
      ${metricsHTML(i,i.clarifications.length ? '' : i.verdict)}`}</span>${i.history ? reportHistoryAction(id,!i.separate&&i.vars.length===1)+'</summary>' : '</div>'}
      ${!i.history ? '' : `<ol id="${id}" class="pgvh" aria-label="${esc(tr(i.vars.length===1&&!i.separate?'Тренировки':'История вариантов'))}: ${esc(i.name)}">${i.vars.map(v => `<li>${i.vars.length===1&&!i.separate ? v.name!==v.ex ? `<p class="pgvhn"><b>${esc(v.name)}</b></p>` : '' : `<p class="pgvhn"><b${v.name === v.ex ? literalName(v.ex) : ''}>${esc(v.name)}</b>${v.sub ? ` <small class="pgsub">${esc(tr('замена'))}: <span${literalName(v.ex)}>${esc(v.ex)}</span></small>` : ''}<small>${esc(v.nTxt)}</small></p>
        <p class="pgvhr"><span>${v.n > 1 ? `${esc(v.first)} → ${esc(v.last)}` : esc(v.first)}</span>${v.progress?benchmarkHTML(v):metricsHTML(v,v.change)}</p>`}${moreBenchmarks(v,2)}${v.note ? `<p class="note">${esc(v.note)}</p>` : ''}
        ${v.sessions.length > 1 ? `<ul class="pg-session-history">${v.sessions.map(s=>`<li>
          ${s.wid ? `<a href="#journal?workout=${encodeURIComponent(s.wid)}">${esc(dShort(s.date))}</a>` : `<span>${esc(dShort(s.date))}</span>`}
          <span>${esc(s.lines.join(' / '))}</span></li>`).join('')}</ul>` : ''}</li>`).join('')}</ol>`}
    ${i.history ? '</details>' : ''}${C.canWrite() && i.clarifications.length ? '<div class="pg-clarifications">' + i.clarifications.map(x =>
      `<button type="button" class="ghost sm" data-ie="${esc(x.wid)}" data-ii="${x.ii}" data-iex="${esc(x.ex)}">${esc(t('Уточнить количество гантелей · {0}', dShort(x.date)))}</button>`).join('') + '</div>' : ''}</li>`;
  }).join('')}</ul>`;
  const subs = M.subs.length ? `<h4 class="pgrxh">Замены</h4><ul class="pgsubs">${M.subs.map(x => `<li><b${literalName(x.orig)}>${esc(x.orig)}</b><span>Использовалась замена: <span${literalName(x.sub)}>${esc(x.sub)}</span> · ${x.n} ${plural(x.n, 'тренировка', 'тренировки', 'тренировок')}${x.back ? ' · возврат к исходному упражнению' : ''}</span></li>`).join('')}</ul>` : '';
  return `${top(tiles + growth)}${items}${short ? moreBtn(M.items.length, 3, 6) : ''}${subs}<details class="pg-criteria"><summary>${esc(tr('Как это считается'))}</summary><p class="note">${esc(tr(PERIOD_NOTE))}</p><p class="note">${esc(tr('Вес сравниваем при одинаковых повторах в первой и последней подходящих тренировках. Тоннаж — по всем рабочим подходам первой и последней тренировок.'))}</p></details>`;
}
function resultsHTML(p, r, interim, acts = '') {
  if (!r) return '';
  const M = localProgramReport(reportModel(r, planFact(p, C.WC())));
  return `<section class="panel pgres" aria-labelledby="pgr-${esc(p.id)}"><div class="pgresh"><div><p class="ovpk">${interim ? 'Промежуточные итоги' : 'Итоги программы'}</p><h3 id="pgr-${esc(p.id)}" translate="no">${esc(p.name)}</h3>${coachL(p)}
    <p class="note">${r.from ? `${esc(dLong(r.from))} — ${esc(dLong(r.to))}` : ''}</p></div>
    ${r.sessions ? exportReportHTML(p) : ''}</div>
    ${reportBody(M, p.id)}
    ${acts ? `<div class="acts pgfoot">${acts}</div>` : ''}
  </section>`;
}

// в этот день упражнение меняли на другое (запись помечена «вместо»)
const hasSub = wid => !!wid && (C.W().find(w => w.id === wid)?.items || []).some(i => i.was);
function gridHTML(p, F) {
  const ds = doneSet(p), nx = nextSlot(p), part = new Set((F?.sessions || []).filter(x => x.status === 'part').map(x => x.wid));
  return p.days.map((day, d) => `<div class="pggrid"><h4>${esc(dayName(p, d))}</h4><div class="tscroll"><table class="pgt pgplan"><thead><tr><th>Упражнение</th>${[...Array(p.weeks)].map((_, w) => `<th class="n${nx && nx.w === w + 1 ? ' cur' : ''}">${w + 1}</th>`).join('')}</tr>
    <tr class="pgdone"><td>сделано</td>${[...Array(p.weeks)].map((_, w) => { const k = slotKey(w + 1, d), x = (p.done || []).find(q => slotKey(q.w, q.d) === k);
      return `<td class="n">${x ? (x.skip ? '<span class="pgskip" title="пропущено">✕<span class="sr">пропущено</span></span>' : part.has(x.wid) ? `<span class="warn" title="${esc(dLong(x.date))}: выполнена частично">◐<span class="sr">частично</span></span>` : (hasSub(x.wid) ? `<span class="up pgdev" title="${esc(dLong(x.date))}: с заменой упражнения">✓<sup aria-hidden="true">з</sup><span class="sr">, с заменой</span></span>` : `<span class="up" title="${esc(dLong(x.date))}">✓</span>`)) : nx && nx.w === w + 1 && nx.d === d ? '<span class="pgnow">●</span>' : ''}</td>`; }).join('')}</tr></thead>
    <tbody>${day.items.map(it => `<tr><td>${esc(it.ex || it.src)}${riskBadge(it.ex || it.src)}</td>${[...Array(p.weeks)].map((_, w) => `<td class="n${ds.has(slotKey(w + 1, d)) ? ' dn' : ''}">${esc(planAt(it, w + 1).raw)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`).join('');
}

export function renderProgram() {
  if (!C) return;
  journalResults();
  const p = activeProgram(), W = C.WC(), can = C.canWrite();
  let html = '';
  if (p) {
    const s = nextSlot(p), pr = progressOf(p), F = planFact(p, W), R = pr.done ? programResults(p, W, {bands: bandsOf()}) : null;
    const items = s ? planWorkout(p, s, W, lastGym(W), {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()}) : [];
    const used = new Set((p.done || []).map(x => x.wid));
    const recent = [...W].filter(w => !used.has(w.id) && w.date >= (p.start || '')).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8);
    const tab = pgTab;
    const pc = v => v != null ? `${Math.round(v * 100)}%` : '—';
    const tabs=`<div class="seg pgtabs" role="tablist" aria-label="Программа">${[['next', 'Следующая'], ['cal', 'Календарь'], ['res', 'Результаты']].map(([k, t]) => `<button type="button" role="tab" data-pgtab="${k}" aria-selected="${tab === k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>`;
    const wide = pgWide.matches;
    const head = wide ? `<div class="pgtop"><div class="pgmain">${programCardHTML(p, pr, s, can, true)}</div><div class="pgaside">${finishedHTML(W, can, true)}
        <section class="panel pghow"><h3>Как читать план</h3><p class="note">«2 × 8» — 2 рабочих подхода по 8 повторов. Вес подбирай по совету на экране тренировки.</p></section></div></div>${programGridHTML(p, s)}`
      : programCardHTML(p, pr, s, can) + programDaysHTML(p, s);
    const kpi = `<section class="panel pgkpibox"><dl class="pgkpi"><div><dt>Пройдено тренировок</dt><dd>${pr.done} / ${pr.all}</dd><small>${pc(pr.pct)} ${tab==='next'?esc(programOverviewPart()):'программы'}${pr.skipped ? ` · пропущено ${pr.skipped}` : ''}</small></div>
        <div><dt>Упражнения по плану</dt><dd>${F.n ? `${F.ok} / ${F.n}` : '—'}</dd><small>${F.n ? `${pc(F.pct)} ${tab==='next'?esc(tr('по плану')):'по плану'}` : 'после первой тренировки'}</small></div>
        <div><dt>Рабочие подходы</dt><dd>${F.setsPlan ? `${F.volume} / ${F.setsPlan}` : '—'}</dd><small>${F.setsPlan ? `${pc(F.volumePct)}${F.repsPlan ? ` · <span>${esc(t('Повторения {0} из {1}',F.repsDone,F.repsPlan))}</span>` : ''}` : 'после первой тренировки'}</small></div>
        <div><dt>По условиям тренера</dt><dd>${F.setsPlan ? `${F.setsDone} / ${F.setsPlan}` : '—'}</dd><small>${F.setsPlan ? pc(F.setsPct) : 'после первой тренировки'}</small></div></dl></section>`;
    html += wide ? head : head + finishedHTML(W, can);
    // По макету под днями программы ничего нет: показатели, следующая тренировка, календарь и результаты — в одной раскрывающейся строке.
    html += `<details class="panel pgmore" id="pgmore"${pgMoreOpen() ? ' open' : ''}><summary><h3>План и факт</h3></summary>`;
    html+=tabs;
    if (tab !== 'next') html += kpi;
    if(tab==='next') {
      const actions=s&&(can ? `<button type="button" class="primary pggo" data-pgo="${s.w}:${s.d}">Начать тренировку</button><button type="button" class="txt pgskipb" data-pskip>Пропустить тренировку</button>
        ${recent.length ? `<details class="pglinkd"><summary>Эта тренировка уже сделана?</summary><span class="pglink"><label class="sr" for="pg_linksel">Уже сделанная тренировка</label><select id="pg_linksel">${recent.map(w => `<option value="${esc(w.id)}">${esc(dShort(w.date))} · ${esc((w.items || []).slice(0, 2).map(i => i.ex).join(', '))}</option>`).join('')}</select><button type="button" class="ghost" data-plink="1">Отметить сделанной</button></span></details>` : ''}` : '');
      html+=`<div class="ux08-overview"><div class="ux08-queue">${programNextHTML({program:p,slot:s,progress:pr,items,dayName,risk:riskBadge,actions})}</div>${kpi}</div>`;
    }
    if (tab === 'cal') html += scheduleHTML(p, can) + `<section class="panel pgplanw"><h3>План по неделям</h3><p class="note">✓ выполнена · ◐ частично · ✕ пропущена · ● следующая</p>${gridHTML(p, F)}</section>`;
    if (tab === 'res') html += factHTML(p, W) + (R ? resultsHTML(p, R, true) : '');
    html += '</details>';
  }
  if(!p) html+=programEmptyHTML({can,hasHistory:progs().length>0});
  if (!p) html += finishedHTML(W, can);
  const paused = progs().filter(x => x.status === 'paused');
  if (paused.length) html += `<section class="panel"><h3>Приостановленные программы</h3><ul class="pgpaused">${paused.map(x => `<li><span>${esc(x.name)}${x.coach ? ` <small class="note">· ${esc(x.coach)}</small>` : ''} <small class="note">${progressOf(x).done} / ${progressOf(x).all}</small></span>${can ? `<span class="acts"><button type="button" class="ghost sm" data-pname="${esc(x.id)}">Название и тренер</button><button type="button" class="ghost sm" data-pres="${esc(x.id)}">Сделать текущей</button><button type="button" class="ghost sm" data-pdel="${esc(x.id)}">Удалить</button></span>` : ''}</li>`).join('')}</ul></section>`;
  if (!p || pgTab === 'cal') html += sportScheduleHTML(C.PR(),can);
  C.setHTML($('#pg_body'), html);
  $('#progSub').textContent = p ? [p.coach ? t('Тренер — {0}', p.coach) : '', `${p.days.length} ${tr(plural(p.days.length, 'день', 'дня', 'дней'))} ${tr('в неделю')}`].filter(Boolean).join(' · ') : '';
  renderSportPlanEditor();
  $('#pg_import').open = !p;
}

// «Программы» по макету Figma: карточка активной программы, дни и завершённые.
function programCardHTML(p, pr, s, can, wide) {
  const week = s ? s.w : p.weeks, slots = new Set((p.done || []).map(x => slotKey(x.w, x.d)));
  const light = Array.from({length: p.weeks}, (_, w) => p.days.every((_, d) => deloadSets(p, w + 1, d)) ? deloadSets(p, w + 1, 0) : 0);
  const weeks = light.map((n, w) => {
    const passed = p.days.every((_, d) => slots.has(slotKey(w + 1, d)));
    const label = wide ? `<b translate="no">${esc(t('Неделя {0}', w + 1))}</b><small>${n ? 'разгрузка' : passed ? 'готово' : ''}</small>` : w + 1;
    return `<li class="${[passed ? 'done' : '', s && w + 1 === week ? 'cur' : '', n ? 'light' : ''].filter(Boolean).join(' ')}">${label}</li>`;
  }).join('');
  const lightWeeks = light.map((n, w) => n ? w + 1 : 0).filter(Boolean), lightSets = light.find(Boolean);
  const meta = [p.start ? `<span>${esc(t('с {0}', dLong(p.start).replace(/\s*\d{4}\s*г\.$/, '')))}</span>` : '',
    `<span>${p.weeks} ${plural(p.weeks, 'неделя', 'недели', 'недель')}</span>`,
    p.coach ? `<span class="pgcoach">${esc(tr('Тренер:'))} <b translate="no">${esc(p.coach)}</b></span>` : ''].filter(Boolean).join(' · ');
  const menu = can ? `<details class="pgmenu"><summary aria-label="Управление программой"><svg class="ico-more" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/></svg></summary><div class="pgmenup" role="menu">
      <button type="button" role="menuitem" data-pedit="${esc(p.id)}">Изменить план</button><button type="button" role="menuitem" data-pname="${esc(p.id)}">Название и тренер</button>
      <button type="button" role="menuitem" data-help="program">Как работает программа</button>
      <button type="button" role="menuitem" data-pfin="1">Завершить и подвести итоги</button><button type="button" role="menuitem" class="dng" data-pdel="${esc(p.id)}">Удалить программу</button></div></details>` : '';
  if (wide) {
    const long = iso => dLong(iso).replace(/\s*\d{4}(\s*г\.)?$/, '');
    const per = new Set(p.days.map(d => d.items.length)), items = per.size === 1 ? [...per][0] : 0;
    const info = [p.start ? `${long(p.start)} — ${long(addDays(p.start, p.weeks * 7 - 1))}` : '',
      `${p.weeks} ${tr(plural(p.weeks, 'неделя', 'недели', 'недель'))}`,
      `${p.days.length} ${tr(plural(p.days.length, 'день', 'дня', 'дней'))}${items ? ` × ${items} ${tr(plural(items, 'упражнение', 'упражнения', 'упражнений'))}` : ''}`].filter(Boolean).join(' · ');
    const lightNote = lightWeeks.length ? `<span>${esc(t(lightWeeks.length > 1 ? 'Недели {0} — разгрузочные: по {1} {2} в каждом упражнении.' : 'Неделя {0} — разгрузочная: по {1} {2} в каждом упражнении.',
      lightWeeks.length === 2 ? t('{0} и {1}', ...lightWeeks) : lightWeeks.join(', '), lightSets, tr(plural(lightSets, 'подход', 'подхода', 'подходов'))))}</span> ` : '';
    return `<section class="panel pghead pgwide" aria-labelledby="pghh"><div class="pghr"><div><p class="pgbadge">Активная</p><h3 id="pghh" translate="no">${esc(p.name)}</h3>
      <p class="note pgmeta"><span translate="no">${esc(info)}</span></p>${p.coach ? `<p class="sr pgcoach">${esc(tr('Тренер:'))} <b translate="no">${esc(p.coach)}</b></p>` : ''}</div>
      <div class="pgprog" role="img" aria-label="${esc(t('Пройдено {0} из {1}', pr.done, pr.all))}"><b><span translate="no">${esc(t('{0} из {1}', pr.done, pr.all))}</span> <small>тренировок</small></b></div>${menu}</div>
      <span class="fbar pgbar" aria-hidden="true"><i style="width:${(pr.pct * 100).toFixed(0)}%"></i></span>
      <ol class="pgweeks" aria-hidden="true">${weeks}</ol>
      <p class="note pglight" translate="no">${lightNote}${s ? `<span>${esc(t('Сейчас — неделя {0}, день {1}.', s.w, s.d + 1))}</span>` : ''}</p></section>`;
  }
  return `<section class="panel pghead" aria-labelledby="pghh"><div class="pghr"><div><p class="pgbadge">Активная</p><h3 id="pghh" translate="no">${esc(p.name)}</h3></div>
    ${menu}</div>
    <p class="note pgmeta">${meta}</p>
    <div class="pgprog" role="img" aria-label="${esc(t('Пройдено {0} из {1}', pr.done, pr.all))}"><p><b translate="no">${esc(t('{0} из {1} тренировок', pr.done, pr.all))}</b><span translate="no">${esc(t('неделя {0} из {1}', week, p.weeks))}</span></p><span class="fbar"><i style="width:${(pr.pct * 100).toFixed(0)}%"></i></span></div>
    <ol class="pgweeks" aria-hidden="true">${weeks}</ol>
    ${lightWeeks.length ? `<p class="note pglight">${esc(t('Пунктир — разгрузочные недели {0}: по {1} {2}.', lightWeeks.join(', '), lightSets, plural(lightSets, 'подход', 'подхода', 'подходов')))}</p>` : ''}</section>`;
}
function programDaysHTML(p, s) {
  const week = s ? s.w : p.weeks;
  return `<h3 class="pgsec">Дни программы</h3><div class="panel pgdays">${p.days.map((day, d) => {
    const n = day.items.length, names = day.items.slice(0, 3).map(it => it.ex || it.src);
    return `<details class="pgday"><summary><span><b><span>${esc(dayName(p, d))}</span>${s && s.d === d ? ' <em>идёт</em>' : ''}</b><span>${n} ${plural(n, 'упражнение', 'упражнения', 'упражнений')}: <span translate="no">${esc(names.join(' · '))}</span>${n > 3 ? ` + ${n - 3}` : ''}</span></span></summary>
      <ol>${day.items.map(it => `<li><span translate="no">${esc(it.ex || it.src)}</span><b>${esc(it.plan?.length ? planCount(it.ex || it.src, plTxt(planAt(it, week))) : '')}</b></li>`).join('')}</ol></details>`;
  }).join('')}</div>`;
}
// Дни программы на компьютере: все карточки раскрыты, по две в ряд.
function programGridHTML(p, s) {
  const week = s ? s.w : p.weeks;
  return `<div class="pgdgrid">${p.days.map((day, d) => `<section class="panel pgdcard${s && s.d === d ? ' cur' : ''}"><div class="pgdh"><h3>${esc(dayName(p, d))}</h3><span translate="no">${esc(t('Неделя {0}', week))}${s && s.d === d ? ` · ${esc(tr('идёт'))}` : ''}</span></div>
      <ol>${day.items.map(it => `<li><span translate="no">${esc(it.ex || it.src)}</span><b>${esc(it.plan?.length ? planCount(it.ex || it.src, plTxt(planAt(it, week))).replace(/(\d)\s*[×x]\s*(\d)/g, '$1 × $2') : '')}</b></li>`).join('')}</ol></section>`).join('')}</div>`;
}
function finishedHTML(W, can, wide) {
  const done = progs().filter(x => x.status === 'done').sort((a, b) => ((a.finished || '') < (b.finished || '') ? 1 : -1));
  if (!done.length) return '';
  const long = iso => dLong(iso).replace(/\s*\d{4}(\s*г\.)?$/, '');
  const list = `${done.map(x => {
    const r = programResults(x, W, {bands: bandsOf()}), from = r?.from || x.start, to = r?.to || x.finished;
    const count = `${x.weeks} ${plural(x.weeks, 'неделя', 'недели', 'недель')}`;
    const summary = wide
      ? `<span><b translate="no">${esc(x.name)}</b><span class="pgfw">${count}</span><span class="pgfd">${from && to ? `<span translate="no">${esc(long(from))} — ${esc(long(to))}</span> · ` : ''}<span>завершена</span></span><span class="pgfo">Открыть отчёт</span></span>`
      : `<span><b translate="no">${esc(x.name)}</b><span>${from && to ? `${esc(dShort(from))} — ${esc(dShort(to))} · ` : ''}${count}</span></span>`;
    return `<details class="pgfin"><summary>${summary}</summary>${resultsHTML(x, r, false, can ? `<button type="button" class="ghost sm" data-pname="${esc(x.id)}">Название и тренер</button><button type="button" class="ghost sm" data-pres="${esc(x.id)}">Продолжить программу</button><button type="button" class="ghost sm" data-pdel="${esc(x.id)}">Удалить</button>` : '')}</details>`;
  }).join('')}`;
  return wide ? `<section class="panel pgdonecard"><h3>Завершённые</h3>${list}</section>` : `<h3 class="pgsec">Завершённые</h3>${list}`;
}

// Read-only preview of what the coach actually assigned for this slot.
function previewForSlot(p,s,items) {
  return {slot:[p.id,s.w,s.d],title:p.days[s.d].name||tr(dayName(p,s.d)),program:p.name,coach:p.coach||'',week:s.w,
    rows:p.days[s.d].items.map((it,i)=>{
      const cell=it.plan?.[s.w-1]||it.plan?.at(-1);
      const sets=Array.isArray(cell?.sets)&&cell.sets.length&&cell.sets.every(x=>Number.isFinite(x?.w)&&Number.isFinite(x?.r))
        ?cell.sets.map(({w,r})=>({w,r})):null;
      const scheme=planCount(it.ex||it.src,cell?.raw||(cell?.s&&cell?.r?`${cell.s}×${cell.r}`:''));
      const weight=!sets&&Number.isFinite(it.w)?it.w:null;
      const guide=!sets&&weight==null?items[i].guide:null;
      const name=it.ex||it.src||'';
      return {name,known:!!catalogEntry(name),scheme,sets,weight,guide,wt:items[i].wt,assist:isAssistW(items[i]),loadItem:items[i]};
    })};
}
// Разгрузка по самому плану: на этой неделе у всех упражнений дня одно число подходов, и оно меньше, чем неделей раньше.
function deloadSets(p, week, d) {
  const cells = p.days[d].items.map(it => [it.plan?.[week - 1]?.s, it.plan?.[week - 2]?.s]);
  const n = cells[0]?.[0];
  return week > 1 && n > 0 && cells.every(([now, was]) => now === n && was > now) ? n : 0;
}
// Активная тренировка по программе: название, разгрузочная неделя и заметки тренера к упражнениям дня.
export function liveProgramInfo(prog) {
  const p = progs().find(x => x.id === prog?.id), day = p?.days[prog.d];
  if (!day) return null;
  return {name: p.name, light: !!deloadSets(p, prog.w, prog.d), note: ex => day.items.find(it => sameExerciseName(it.src, ex))?.note || ''};
}
// «Сегодня»: первые упражнения дня с планом и советом по весу; полный план — в листе «Посмотреть план».
const TODAY_ROWS = 4;
function todayAdvice(source, item) {
  const g = item.guide;
  const load = g ? planWeightText(Number.isFinite(g.w) && g.known !== false && g.kind !== 'progress-target' && !g.farBasis ? {...g, kind: 'coach'} : g, item.wt, isAssistW(item), item)
    : Number.isFinite(source.w) ? t('{0} кг', fmt(source.w)) : '';
  return [load.replace(/^Совет: /, ''), source.note].filter(Boolean).join(' · ');
}
function todayTableHTML(sources, items) {
  if (!items.length) return '';
  return `<table class="today-table"><thead><tr><th scope="col">Упражнение</th><th scope="col">План</th><th scope="col" class="today-adv">Совет</th></tr></thead><tbody>${items.slice(0, TODAY_ROWS).map((it, i) => {
    const advice = todayAdvice(sources[i], it);
    return `<tr><td><span translate="no">${esc(it.ex)}</span>${advice ? `<small><span>Совет</span>: <span translate="no">${esc(advice)}</span></small>` : ''}</td><td><b>${esc(String(it.plan).replace(/(\d)\s*[×xх]\s*(\d)/g, '$1 × $2'))}</b></td><td class="today-adv" translate="no">${esc(advice)}</td></tr>`;
  }).join('')}</tbody></table>`;
}
// Для «Обзора»: следующая тренировка активной программы.
export function overviewProgram(scheduled=null,again=false) {
  if (!C) return null;
  const p = activeProgram();
  if (!p) return null;
  const s = scheduled || nextSlot(p);
  if (!s) return {state:'program-end',html:`<div class="ovplan"><p class="ovpk">${esc(p.name)}</p><p class="ovpt">Программа пройдена 🏁</p><a class="btn primary" href="#journal">Смотреть итоги</a></div>`};
  const items = planWorkout(p, s, C.WC(), lastGym(C.WC()), {stepOf: stepFor, today: C.today(), adviceMode: adviceMode()});
  if (!scheduled && !again && C.WC().some(w => w.date === C.today())) return {state:'done',html:`<div class="ovplan ovdone"><p class="ovpk">${esc(p.name)}${coachK(p)}</p><p class="ovpt">${esc(doneToday(C.PR().sex))}</p>
    <p class="note">Отдыхай и восстанавливайся. Следующая по плану — неделя ${s.w} · ${esc(dayName(p, s.d))}: ${esc(items.map(i => i.ex).join(', '))}.</p><a class="btn ghost sm" href="#program">План программы</a>
    ${C.canWrite()?'<button type="button" class="ghost sm" data-qa="live">Ещё тренировка</button>':''}</div>`};
  // Аудит D17: сначала неделя и день, затем объём; программа и тренер — в подробностях плана.
  const day = p.days[s.d]?.name && !/^день \d+$/i.test(p.days[s.d].name) ? p.days[s.d].name : `день ${s.d + 1}`;
  const light = deloadSets(p, s.w, s.d);
  const done = progressOf(p);
  return {state:'planned',preview:previewForSlot(p,s,items),html:`<div class="ovplan"><p class="ovpk today-next">Следующая по программе</p><p class="ovpt today-plan-day">${scheduled?.time ? `<span>${esc(scheduled.time)}</span> · ` : ''}<span>Неделя ${s.w} · ${esc(day.charAt(0).toLocaleUpperCase(locale())+day.slice(1))}</span></p>${light?`<p class="today-deload">${esc(t('Разгрузочная неделя: по {0} {1}',light,plural(light,'подход','подхода','подходов')))}</p>`:''}${todayTableHTML(p.days[s.d].items, items)}<details class="today-plan"><summary class="ovpt">Посмотреть план</summary>
    <p class="note today-plan-source"><span translate="no">${esc(p.name)}</span>${p.coach?` · <span>${esc(tr('Тренер:'))}</span> <span translate="no">${esc(p.coach)}</span>`:''}</p>
    <ol class="ovpl">${items.map(it => `<li><span class="ovpn">${esc(it.ex)}</span><b class="ovps">${esc(it.plan)}</b>${it.guide ? `<small class="ovpw" translate="no">${esc(planWeightText(it.guide,it.wt,isAssistW(it),it))}</small>` : ''}</li>`).join('')}</ol></details>
    ${C.canWrite() ? `<button type="button" class="primary ovpgo" data-pgstart="${s.w}:${s.d}">${esc(day === `день ${s.d + 1}` ? t('Начать День {0}', s.d + 1) : tr('Начать тренировку'))}</button>
    <div class="today-links"><button type="button" class="today-other" data-qa="other-sport">+ Другой вид спорта</button><button type="button" class="today-past" data-qa="w">Записать прошедшую</button></div>` : ''}
    <div class="today-program"><p><span>${esc(t('{0} · неделя {1} из {2}', p.name, s.w, p.weeks))}</span><b>${esc(t('{0} из {1}', done.done, done.all))}</b></p><span class="today-bar" aria-hidden="true"><i style="width:${(done.pct * 100).toFixed(0)}%"></i></span></div></div>`};
}
// «Прогресс»: первым — итог текущей программы с даты её начала (сделано из плана, как выросли веса),
// ниже — итоги прошлых программ, свёрнутые
export function progressPrograms(pfx = 'gp') {
  if (!C) return '';
  const cur = activeProgram(), past = progs().filter(p => p.status === 'done').slice(-6).reverse();
  const one = (p, open) => {
    const r = resOf(p), M = localProgramReport(reportModel(r, planFact(p, C.WC())));
    const head = `${esc(p.name)}`, since = p.start ? `с ${esc(dLong(p.start))}` : r.from ? `с ${esc(dLong(r.from))}` : '';
    const exports = r.sessions ? exportReportHTML(p) : '';
    return open ? `<section class="panel gprog" aria-labelledby="${pfx}-${esc(p.id)}">${reportBody(M, p.id, pfx, `<div class="jresh"><div><p class="ovpk">Текущая программа${since ? ' · ' + since : ''}</p><h3 id="${pfx}-${esc(p.id)}" translate="no">${head}</h3>${coachL(p)}</div>${exports}</div>`)}</section>`
      : `<details class="gprog gpast"><summary><span translate="no">${head}</span><small class="note">${r.from ? `${esc(dShort(r.from))} — ${esc(dShort(r.to))} · ` : ''}${r.sessions} из ${r.planned}${r.avgPct != null ? ` · сила ${pct(r.avgPct)}` : ''}</small></summary>${exports}${reportBody(M, p.id, pfx)}</details>`;
  };
  return (cur ? one(cur, true) : '') + (past.length ? `<div class="gpasts"><h3 class="gph">Прошлые программы</h3>${past.map(p => one(p, false)).join('')}</div>` : '');
}
// названия упражнений текущей программы (с вариантами и заменами) — чтобы поднять их в списке «Прогресса»
export function programExercises() {
  const p = activeProgram();
  if (!p) return null;
  const set = new Set();
  for (const d of p.days) for (const i of d.items) { set.add(normName(i.ex || i.src)); for (const a of i.alt || []) set.add(normName(a)); }
  for (const w of C.WC()) for (const i of w.items || []) if (i.was && set.has(normName(i.was))) set.add(normName(i.ex));
  return {name: p.name, from: p.start || programResults(p, C.WC()).from || '', has: ex => set.has(normName(ex))};
}
// «Журнал»: краткая карточка текущей программы — неделя, сделанные тренировки, изменение силы и выгрузки.
export function journalProgramCard() {
  const p = C && activeProgram();
  if (!p) return '';
  const done = progressOf(p), next = nextSlot(p), r = resOf(p), week = next ? next.w : p.weeks;
  const slots = new Map((p.done || []).map(x => [slotKey(x.w, x.d), x]));
  const count = t('{0} из {1}', done.done, done.all), label = t('Пройдено {0} из {1}', done.done, done.all);
  const grid = Array.from({length: p.weeks}, (_, w) => `<span class="jpweek${w + 1 === week ? ' cur' : ''}"><span>${esc(t('Н{0}', w + 1))}</span>${p.days.map((_, d) => {
    const x = slots.get(slotKey(w + 1, d));
    return `<i class="${x ? x.skip ? 'skip' : 'done' : next && next.w === w + 1 && next.d === d ? 'next' : ''}"></i>`;
  }).join('')}${p.days.every((_, d) => deloadSets(p, w + 1, d)) ? `<em>${esc(tr('разгрузка'))}</em>` : ''}</span>`).join('');
  const meta = [p.coach ? `<span translate="no">${esc(p.coach)}</span>` : '', p.start ? `<span>${esc(t('с {0}', dLong(p.start).replace(/\s*\d{4}\s*г\.$/, '')))}</span>` : '',
    `<span>${esc(tr(`${p.weeks} ${plural(p.weeks, 'неделя', 'недели', 'недель')}`))}</span>`].filter(Boolean).join(' · ');
  return `<a class="jpbrief" href="#program"><span><b>${esc(t('{0} · неделя {1} из {2}', p.name, week, p.weeks))}</b><span>${esc(count)}</span></span><span class="today-bar" aria-hidden="true"><i style="width:${(done.pct * 100).toFixed(0)}%"></i></span></a>
    <section class="jpcard" aria-labelledby="jpname"><p class="jpk">${esc(tr('Текущая программа'))}</p><h3 id="jpname" translate="no">${esc(p.name)}</h3><p class="jpmeta">${meta}</p>
    <div class="jpgrid" role="img" aria-label="${esc(label)}">${grid}</div>
    <dl class="jpstats"><div><dt>${esc(tr('тренировок'))}</dt><dd>${esc(count)}</dd></div>${r.avgPct != null ? `<div><dt>${esc(tr('изменение силы'))}</dt><dd>${esc(pct(r.avgPct))}</dd></div>` : ''}</dl>
    ${r.sessions ? `<div class="jpacts"><button type="button" class="ghost" data-ppdf="${esc(p.id)}">${esc(tr('Отчёт PDF'))}</button><button type="button" class="ghost" data-pxlsx="${esc(p.id)}">Excel</button></div>` : ''}</section>`;
}
// журнал: та же картина, что в «Прогрессе» — первой текущая программа, прошлые свёрнуты; у каждой выгрузка в PDF
function journalResults() {
  const el = $('#jres');
  if (el) C.setHTML(el, progressPrograms('jr'));
}
void e1; void num;

document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-pgmore]');
  if (!b) return;
  b.previousElementSibling?.classList.add('pg-all');
  b.remove();
});
