const SVG_NS = 'http://www.w3.org/2000/svg';

// On develop and UX-02 this is the existing Today route, not the General view (#sports).
const TODAY_ROUTE = '#progress';

/**
 * Render only the caller-selected Recovery empty state. Strings are localized by the caller.
 * @param {Document} doc
 * @param {{heading: string, explanation: string, actionLabel: string, todayHref: string}} copy
 * @returns {HTMLElement}
 */
export function createRecoveryEmptyCard(doc, {heading, explanation, actionLabel, todayHref}) {
  if (todayHref !== TODAY_ROUTE) throw new TypeError('Expected the existing Today route');
  for (const text of [heading, explanation, actionLabel]) {
    if (typeof text !== 'string' || !text.trim()) throw new TypeError('Localized card copy is required');
  }
  const card = doc.createElement('section');
  card.className = 'recovery-empty-card';

  const emblem = doc.createElement('span');
  emblem.className = 'recovery-empty-card__emblem';
  emblem.setAttribute('aria-hidden', 'true');
  const icon = doc.createElementNS(SVG_NS, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('focusable', 'false');
  const heart = doc.createElementNS(SVG_NS, 'path');
  heart.setAttribute('d', 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z');
  icon.append(heart);
  emblem.append(icon);

  const title = doc.createElement('h2');
  title.className = 'recovery-empty-card__heading';
  title.textContent = heading;
  const detail = doc.createElement('p');
  detail.className = 'recovery-empty-card__description';
  detail.textContent = explanation;
  const action = doc.createElement('a');
  action.className = 'recovery-empty-card__today';
  action.setAttribute('href', TODAY_ROUTE);
  action.textContent = actionLabel;
  card.append(emblem, title, detail, action);
  return card;
}
