// Archive 04: Monday–Sunday groups and a count/duration rollup.
// Callers continue to own date/sport filters, sorting, pagination and duration normalization.

/** @typedef {{date:string,durationSeconds?:number|null}} WeeklyRecord */
/** @typedef {{start:string,end:string}|null} CivilWeek */
const escapes = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
/** @param {string} value */
const escape = value => value.replace(/[&<>"']/g, ch => escapes[/** @type {keyof typeof escapes} */ (ch)]);

/** @param {string} iso @returns {CivilWeek} */
export function journalCivilWeek(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const day = new Date(iso+'T00:00:00Z');
  if (!Number.isFinite(+day) || day.toISOString().slice(0,10)!==iso) return null;
  day.setUTCDate(day.getUTCDate()-((day.getUTCDay()+6)%7));
  const start = day.toISOString().split('T')[0];
  day.setUTCDate(day.getUTCDate()+6);
  const end = day.toISOString().split('T')[0];
  return {start,end};
}

/**
 * Group already ordered display records without reordering rows. Use the same
 * filtered, pre-pagination facts for counts so a page cut cannot halve a week.
 * Missing or zero duration is unknown; do not mislabel a known subtotal as the
 * total for the week. The current duration normalizer stays with the caller.
 * @template {WeeklyRecord} T
 * @param {readonly T[]} visible
 * @param {readonly WeeklyRecord[]} [allFiltered]
 */
export function projectJournalWeeks(visible, allFiltered=visible) {
  /** @type {Map<string,{week:CivilWeek,records:T[]}>} */
  const groups = new Map();
  /** @type {Map<string,{count:number,complete:boolean,seconds:number}>} */
  const totals = new Map();
  for (const record of visible) {
    const week = journalCivilWeek(record.date), key = week?.start ?? '';
    const group = groups.get(key) ?? {week,records:[]};
    group.records.push(record);
    groups.set(key,group);
  }
  for (const record of allFiltered) {
    const key = journalCivilWeek(record.date)?.start ?? '';
    if (!groups.has(key)) continue;
    const total = totals.get(key) ?? {count:0,complete:true,seconds:0};
    const seconds = record.durationSeconds;
    total.count++;
    if (typeof seconds==='number' && Number.isFinite(seconds) && seconds>0) total.seconds += seconds;
    else total.complete = false;
    totals.set(key,total);
  }
  return [...groups].map(([key,{week,records}])=>{
    const total = totals.get(key);
    return {week,records,count:total?.count ?? records.length,
      durationSeconds:total?.complete && Number.isFinite(total.seconds) ? total.seconds : null};
  });
}

/**
 * Row markup is supplied by the existing Journal renderer, including each
 * <li>; all heading/total labels are escaped plain text supplied by the caller.
 * @template {WeeklyRecord} T
 * @param {ReturnType<typeof projectJournalWeeks<T>>} groups
 * @param {{renderRow:(record:T)=>string,formatRange:(start:string,end:string)=>string,
 * formatSummary:(count:number,durationSeconds:number|null)=>string,undatedLabel:string}} options
 */
export function renderJournalWeekGroups(groups,{renderRow,formatRange,formatSummary,undatedLabel}) {
  return groups.map(({week,records,count,durationSeconds})=>{
    const attrs = week ? ` data-week-start="${escape(week.start)}" data-week-end="${escape(week.end)}"` : '';
    const label = week ? formatRange(week.start,week.end) : undatedLabel;
    return `<section class="journal-period journal-week"${attrs}><h3><span>${escape(label)}</span><span class="journal-week-summary">${escape(formatSummary(count,durationSeconds))}</span></h3><ul class="journal-rows" role="list">${records.map(renderRow).join('')}</ul></section>`;
  }).join('');
}
