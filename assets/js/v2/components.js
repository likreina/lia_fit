// Меняем только разделитель. Незавершённый ввод не округляем при смене языка.
export function localizeDecimal(input) {
  const locale = input.closest('[lang]')?.lang || 'ru';
  const separator = new Intl.NumberFormat(locale).formatToParts(1.5).find(p => p.type === 'decimal').value;
  if (/^\d+[.,]\d*$/.test(input.value)) input.value = input.value.replace(/[.,]/, separator);
}

function stepValue(input, step) {
  const raw = (input.value || input.placeholder).replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(raw) || !Number.isFinite(Number(step))) return;
  // Складываем в целых долях шага, чтобы не накапливать погрешность дробных прибавлений.
  const precision = Math.max(...[raw, step].map(s => s.split('.')[1]?.length || 0));
  const scale = 10 ** precision;
  const sum = Math.round(Number(raw) * scale) + Math.round(Number(step) * scale);
  if (!Number.isSafeInteger(sum)) return;
  const next = Math.max(Number(input.dataset.min ?? -Infinity), Math.min(Number(input.dataset.max ?? Infinity), sum / scale));
  input.value = String(next);
  if (input.inputMode === 'decimal') localizeDecimal(input);
  input.dispatchEvent(new Event('input', {bubbles: true}));
}

function mountMenu(trigger, options) {
  const menu = document.getElementById(trigger.getAttribute('aria-controls'));
  const items = () => [...menu.querySelectorAll('[role=menuitem]:not([hidden]):not(:disabled)')];
  function close(restore) {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus();
  }
  function open(index) {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    items().at(index)?.focus();
  }
  trigger.addEventListener('click', () => menu.hidden ? open(0) : close(true), options);
  trigger.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open(e.key === 'ArrowDown' ? 0 : -1);
    }
  }, options);
  menu.addEventListener('keydown', e => {
    const active = items();
    const index = active.indexOf(e.target);
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') {
      close(true);
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      const next = (index + delta + active.length) % active.length;
      active[e.key === 'Home' ? 0 : e.key === 'End' ? active.length - 1 : next]?.focus();
    }
  }, options);
  // До showModal возвращаем фокус к видимой кнопке, чтобы dialog запомнил её.
  menu.addEventListener('click', e => {
    if (e.target.closest('[role=menuitem]')) close(true);
  }, options);
  document.addEventListener('pointerdown', e => {
    if (!menu.hidden && !trigger.contains(e.target) && !menu.contains(e.target)) close(false);
  }, options);
  window.matchMedia('(min-width: 1024px)').addEventListener('change', () => close(false), options);
}

// Поведение подключается только к явно переданному контейнеру.
// Нативный ввод и dialog сохраняют клавиатуру, фокус и Esc.
export function mountControls(root) {
  const controller = new AbortController();
  const options = {signal: controller.signal};
  root.querySelectorAll('[aria-haspopup=menu]').forEach(button => mountMenu(button, options));
  root.addEventListener('focusout', e => {
    if (e.target.matches('.stepper input[inputmode=decimal]')) localizeDecimal(e.target);
  }, options);
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.matches('[role=switch]')) {
      button.setAttribute('aria-checked', String(button.getAttribute('aria-checked') !== 'true'));
    }
    if (button.hasAttribute('aria-pressed')) {
      const group = button.closest('[data-exclusive]');
      const selected = button.getAttribute('aria-pressed') === 'true';
      group?.querySelectorAll('[aria-pressed]').forEach(el => el.setAttribute('aria-pressed', 'false'));
      button.setAttribute('aria-pressed', String(Boolean(group) || !selected));
    }
    if (button.dataset.dialog) {
      if (!button.closest('[role=menu]')) button.focus();
      root.querySelector('#' + CSS.escape(button.dataset.dialog)).showModal();
    }
    if (button.dataset.step) {
      const input = button.closest('.stepper').querySelector('input');
      if (input.disabled || input.readOnly) return;
      stepValue(input, button.dataset.step);
    }
  }, options);
  root.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.matches('input[enterkeyhint]')) return;
    event.preventDefault();
    const fields = [...(event.target.form || root).querySelectorAll('input[enterkeyhint]:enabled')];
    const next = fields[fields.indexOf(event.target) + 1];
    if (event.target.getAttribute('enterkeyhint') === 'next' && next) next.focus();
    else event.target.blur();
  }, options);
  return () => controller.abort();
}

// Не подменяем пропуски нулём. Кольцо лишь дополняет текст.
export function renderMetric(container, {value, goal, missing, setGoal}) {
  container.replaceChildren();
  const number = document.createElement('strong');
  number.className = 'stat';
  number.textContent = Number.isFinite(value) ? String(value) : '—';
  container.append(number);
  if (!Number.isFinite(value)) {
    container.append(document.createTextNode(missing));
  } else if (!(Number.isFinite(goal) && goal > 0)) {
    container.append(setGoal);
  } else {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 76 76');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'ring');
    for (const color of ['var(--line)', 'currentColor']) {
      const circle = document.createElementNS(svg.namespaceURI, 'circle');
      for (const [key, val] of Object.entries({cx: 38, cy: 38, r: 32, fill: 'none', stroke: color, 'stroke-width': 6, pathLength: 100})) {
        circle.setAttribute(key, val);
      }
      if (color === 'currentColor') circle.setAttribute('stroke-dasharray', Math.max(0, Math.min(100, 100 * value / goal)) + ' 100');
      svg.append(circle);
    }
    container.append(' / ' + goal, svg);
  }
}
