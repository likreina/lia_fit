// UX-05 calendar grid only. No routing, state, generated dates or event listeners.

/** @typedef {import('./journal-calendar-model.js').JournalCalendarRecord} CalendarRecord */
/** @template T @typedef {import('./journal-calendar-model.js').JournalCalendarDay<T>} CalendarDay */
/**
 * @template T
 * @typedef {{
 *   weekdayLabels: readonly string[],
 *   formatMonth: (month: string) => string,
 *   formatDayNumber: (date: string) => string,
 *   formatDayLabel: (date: string, recordCount: number, plannedCount: number) => string,
 *   formatRecordTitle: (record: T) => string,
 *   isPlanned?: (record: T) => boolean,
 *   selectedDate?: string,
 *   todayDate?: string
 * }} CalendarViewOptions
 */

/** @type {Record<string, string>} */
const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
/** @param {string} text */
const escaped = text => text.replace(/[&<>"']/g, character => entities[character]);

/**
 * Accepts projectJournalMonth output. Formatters receive the original civil
 * date strings and must return plain localized text. Weekday labels are Mon–Sun.
 * The table uses native day buttons in chronological tab order, not an ARIA
 * grid; callers own selection, navigation, focus restoration and the day panel.
 * Archive 04: pad with neighboring dates but leave their cells noninteractive
 * and marker-free; one record marker/title per recorded session.
 *
 * @template {CalendarRecord} T
 * @param {{month: string, weeks: readonly (readonly CalendarDay<T>[])[]}} projection
 * @param {CalendarViewOptions<T>} options
 * @returns {string}
 */
export function renderJournalCalendarGrid(projection, {
  weekdayLabels, formatMonth, formatDayNumber, formatDayLabel, formatRecordTitle, isPlanned, selectedDate, todayDate,
}) {
  if (weekdayLabels.length !== 7) throw new RangeError('Calendar requires seven Monday-to-Sunday labels');
  const columns = weekdayLabels.map(label => `<th scope="col">${escaped(label)}</th>`).join('');

  /** @param {CalendarDay<T>} day */
  const cell = ({date, inMonth, records}) => {
    const iso = escaped(date);
    const number = `<time datetime="${iso}">${escaped(formatDayNumber(date))}</time>`;
    if (!inMonth) return `<td class="journal-calendar-padding">${number}</td>`;

    const plannedCount = isPlanned ? records.filter(isPlanned).length : 0;
    const label = escaped(formatDayLabel(date, records.length-plannedCount, plannedCount));
    const current = todayDate === date ? ' aria-current="date"' : '';
    const markers = records.length ? `<span class="journal-calendar-records" aria-hidden="true">${records.map(record =>
      `<span class="journal-calendar-record" data-sport="${escaped(record.sport)}"${isPlanned?.(record)?' data-planned':''}>${escaped(formatRecordTitle(record))}</span>`,
    ).join('')}</span>` : '';
    const descriptionId='journal-calendar-records-'+iso;
    const description=records.length?`<span hidden id="${descriptionId}">${escaped(records.map(formatRecordTitle).join('; '))}</span>`:'';
    return `<td><button class="journal-calendar-day" type="button" data-date="${iso}" aria-label="${label}" aria-pressed="${selectedDate === date}"${current}${description?` aria-describedby="${descriptionId}"`:''}>${number}${markers}</button>${description}</td>`;
  };

  return `<table class="journal-calendar" data-qa="journal-calendar"><caption data-qa="calendar-month">${escaped(formatMonth(projection.month))}</caption><thead><tr>${columns}</tr></thead><tbody>${projection.weeks.map(week => `<tr>${week.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
}
