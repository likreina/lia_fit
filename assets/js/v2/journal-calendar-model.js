// UX-05, archive 04: Monday-first calendar of recorded sessions only (Q10).
// Civil dates are not instants. UTC is used only for calendar arithmetic,
// never to convert a workout timestamp into its local calendar date.

/** @typedef {{ date: string, sport: string }} JournalCalendarRecord */
/** @typedef {{ from?: string, to?: string, sport?: string }} JournalCalendarFilter */
/** @template T @typedef {{ date: string, inMonth: boolean, records: T[] }} JournalCalendarDay */

/** @param {string} value */
function parseDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.length !== 10) {
    throw new RangeError('Expected a calendar date in YYYY-MM-DD format');
  }

  const date = new Date(value + 'T00:00:00.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new RangeError('Invalid calendar date: ' + value);
  }
  return date;
}

/**
 * Builds successive Monday-to-Sunday weeks for a YYYY-MM month. Supply only
 * recorded, already normalized date-only facts; no plan, draft or timestamp is
 * interpreted here. Range bounds are inclusive; absent sport means all.
 * Dated padding cells of neighboring months intentionally show no records,
 * as in archive 04. Navigation/selected day and localized labels belong to UI.
 * Output buckets retain source order and references, with no record mutation.
 *
 * @template {JournalCalendarRecord} T
 * @param {string} month
 * @param {readonly T[]} records
 * @param {JournalCalendarFilter} [filter]
 * @returns {{ month: string, weeks: JournalCalendarDay<T>[][] }}
 */
export function projectJournalMonth(month, records, {from, to, sport} = {}) {
  if (typeof month !== 'string' || month.length !== 7 || !/^\d{4}-\d{2}$/.test(month)) {
    throw new RangeError('Expected a calendar month in YYYY-MM format');
  }
  const cursor = parseDateOnly(month + '-01');
  const monthIndex = cursor.getUTCMonth();
  if (from !== undefined) parseDateOnly(from);
  if (to !== undefined) parseDateOnly(to);
  if (from !== undefined && to !== undefined && from > to) {
    throw new RangeError('Calendar range starts after it ends');
  }

  /** @type {Map<string, T[]>} */
  const byDay = new Map();
  for (const record of records) {
    const day = record.date;
    parseDateOnly(day);
    if (!day.startsWith(month + '-') || (from !== undefined && day < from)
      || (to !== undefined && day > to) || (sport !== undefined && sport !== record.sport)) continue;

    const bucket = byDay.get(day);
    if (bucket) bucket.push(record);
    else byDay.set(day, [record]);
  }

  cursor.setUTCDate(1 - (cursor.getUTCDay() + 6) % 7);
  /** @type {JournalCalendarDay<T>[][]} */
  const weeks = [];
  do {
    /** @type {JournalCalendarDay<T>[]} */
    const week = [];
    for (let i = 0; i < 7; i++) {
      const iso = cursor.toISOString();
      if (iso.length !== 24) throw new RangeError('Calendar grid extends beyond four-digit years');
      const date = iso.slice(0, 10);
      const inMonth = cursor.getUTCMonth() === monthIndex;
      week.push({date, inMonth, records: inMonth ? (byDay.get(date) ?? []) : []});
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (cursor.getUTCMonth() === monthIndex);

  return {month, weeks};
}
