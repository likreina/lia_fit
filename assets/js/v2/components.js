// Поведение подключается только к явно переданному контейнеру.
// Нативный ввод и dialog сохраняют клавиатуру, фокус и Esc.
export function mountControls(root) {
  const controller = new AbortController();
  const options = {signal: controller.signal};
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
    if (button.dataset.dialog) root.querySelector('#' + CSS.escape(button.dataset.dialog)).showModal();
    if (button.dataset.step) {
      const input = button.closest('.stepper').querySelector('input');
      if (input.disabled || input.readOnly) return;
      const value = Number((input.value || input.placeholder).replace(',', '.'));
      if (!Number.isFinite(value)) return;
      const next = value + Number(button.dataset.step);
      input.value = String(Math.max(Number(input.dataset.min ?? -Infinity), Math.min(Number(input.dataset.max ?? Infinity), next)));
      input.dispatchEvent(new Event('input', {bubbles: true}));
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
