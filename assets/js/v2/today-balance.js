// «Сегодня» на компьютере: две колонки заканчиваются на одной высоте.
// «Тренировки», «Быстро записать» под ними и «Эта неделя» стоят на месте, остальные раскладываются так,
// чтобы разница колонок была наименьшей. Остаток делят между собой карточки короткой колонки.
const GAP = 24, MOVE_COST = 40;

/**
 * Какие карточки поставить в правую колонку.
 * @param {{left:number, right:number, aside:boolean}[]} cards высота карточки в левой и правой колонке и её обычная колонка
 * @param {number} main высота закреплённых карточек слева
 * @param {number} aside высота закреплённых карточек справа
 * @returns {boolean[]} true — справа
 */
export function balanceColumns(cards, main, aside) {
  // Младший разряд у последней карточки: при равном счёте переезжают нижние, верхние стоят как в макете.
  const at = (mask, i) => !!(mask >> cards.length - 1 - i & 1);
  let best = cards.map(card => card.aside), cost = Infinity;
  for (let mask = 0; mask < 1 << cards.length; mask++) {
    let left = main, right = aside, moved = 0;
    cards.forEach((card, i) => {
      const toAside = at(mask, i);
      if (toAside) right += card.right + GAP; else left += card.left + GAP;
      if (toAside !== card.aside) moved++;
    });
    const next = Math.abs(left - right) + moved * MOVE_COST;
    if (next < cost) { cost = next; best = cards.map((_, i) => at(mask, i)); }
  }
  return best;
}

const wide = matchMedia('(min-width:1024px)');
/** @type {WeakMap<Element,{aside:boolean,order:number}>} */
const home = new WeakMap();

/** @param {HTMLElement} bento */
export function balanceToday(bento) {
  const main = bento.querySelector(':scope > .today-main'), aside = bento.querySelector(':scope > .today-aside');
  if (!main || !aside) return;
  const all = [...main.children, ...aside.children];
  if (all.some(card => !home.has(card))) {
    [...main.children].forEach((card, order) => home.set(card, {aside: false, order}));
    [...aside.children].forEach((card, order) => home.set(card, {aside: true, order: 100 + order}));
  }
  /** @param {Element} card */
  const place = card => /** @type {{aside:boolean,order:number}} */ (home.get(card));
  const cards = all.sort((a, b) => place(a).order - place(b).order);
  /** @param {Element} column @param {Element[]} list */
  const put = (column, list) => { if (list.some((card, i) => column.children[i] !== card) || column.children.length !== list.length) column.append(...list); };
  const focus = document.activeElement;
  const restore = () => { if (focus instanceof HTMLElement && focus !== document.activeElement && bento.contains(focus)) focus.focus({preventScroll: true}); };
  put(main, cards.filter(card => !place(card).aside));
  put(aside, cards.filter(card => place(card).aside));
  if (!wide.matches || !main.children.length || !aside.children.length) { restore(); return; }
  const pinned = [main.children[0], ...[...main.children].slice(1).filter(card => card.matches('.today-quickbox'))];
  const fixed = [...pinned, aside.children[0]];
  const free = cards.filter(card => !fixed.includes(card)).slice(0, 10);
  /** @param {Element} card */
  const height = card => card.getBoundingClientRect().height;
  // Скрытый экран не измерить: останется обычный порядок, пересчёт придёт из watchTodayBalance.
  if (!height(fixed[0])) { restore(); return; }
  // Узкая колонка переносит строки, поэтому карточки измеряются в обеих. data-measuring снимает растяжение последней карточки.
  bento.dataset.measuring = '';
  main.append(...free);
  const left = free.map(height);
  aside.append(...free);
  const narrow = free.map(height), left0 = pinned.reduce((sum, card) => sum + height(card) + GAP, -GAP), right0 = height(aside.children[0]);
  delete bento.dataset.measuring;
  const right = balanceColumns(free.map((card, i) => ({left: left[i], right: narrow[i], aside: place(card).aside})), left0, right0);
  put(main, [...pinned, ...free.filter((_, i) => !right[i])]);
  put(aside, [fixed[fixed.length - 1], ...free.filter((_, i) => right[i])]);
  restore();
}

/**
 * Пересчёт при появлении экрана и смене ширины. Высота меняется вместе с содержимым, его перерисовка зовёт balanceToday сама.
 * @param {HTMLElement} bento
 */
export function watchTodayBalance(bento) {
  let width = 0;
  new ResizeObserver(() => {
    if (bento.offsetWidth === width) return;
    width = bento.offsetWidth;
    // Перестановка внутри наблюдателя снова меняет размер, и Safari сообщает об ошибке. Поэтому следующим кадром.
    if (width) requestAnimationFrame(() => { if (bento.offsetWidth) balanceToday(bento); });
  }).observe(bento);
  document.fonts?.ready.then(() => { if (bento.offsetWidth) balanceToday(bento); });
}
