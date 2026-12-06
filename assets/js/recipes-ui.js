// «Мои рецепты»: блюдо из продуктов → калории и БЖУ на 100 г и на порцию.
// Хранятся в profile.recipes (синхронизируются), появляются в поиске продуктов и добавляются порцией в дневник.
import {esc, fmt, num} from './core.js';
import {FOODS, recipeTotals} from './nutrition.js';

const $ = s => document.querySelector(s);
let C = null, edit = null;
const recipes = () => C.PR().recipes || [];
const kc = v => Math.round(v).toLocaleString('ru-RU');
const base = () => [...C.myFoods(), ...FOODS];

export const recipeFoods = () => recipes().map(r => { const t = recipeTotals(r); return [r.name, t.k100, t.p100, t.f100, t.c100, true]; });

export function renderRecipes() {
  if (!C) return;
  const L = recipes();
  C.setHTML($('#frec'), `<div class="mhead"><h3>Мои рецепты</h3>${C.canWrite() ? '<button type="button" class="ghost sm" data-rnew>+ Новый рецепт</button>' : ''}</div>
    ${L.length ? `<ul class="rcl">${L.map(r => { const t = recipeTotals(r); return `<li><div><b>${esc(r.name)}</b><small>${kc(t.k100)} ккал на 100 г · порция ${t.portion} г — ${kc(t.kcal / t.serv)} ккал · Б ${fmt(Math.round(t.p / t.serv))} Ж ${fmt(Math.round(t.f / t.serv))} У ${fmt(Math.round(t.c / t.serv))}</small></div>
      <span class="acts">${C.canWrite() ? `<button type="button" class="sm" data-radd="${esc(r.id)}">+ Порция</button><button type="button" class="ghost sm" data-red="${esc(r.id)}" aria-label="Изменить рецепт ${esc(r.name)}">✎</button><button type="button" class="ghost sm" data-rdel="${esc(r.id)}" aria-label="Удалить рецепт ${esc(r.name)}">✕</button>` : ''}</span></li>`; }).join('')}</ul>`
      : '<p class="note">Собери блюдо из продуктов — дневник посчитает калории и БЖУ на порцию, а блюдо появится в поиске продуктов.</p>'}`);
}

const rowHTML = (it = {}) => `<li class="rcrow">
  <input class="rcn" list="rc_names" value="${esc(it.name || '')}" placeholder="Продукт" aria-label="Продукт">
  <input class="rcg" inputmode="decimal" value="${it.g ? esc(fmt(it.g)) : ''}" placeholder="г" aria-label="Граммы">
  <input class="rck" inputmode="decimal" value="${it.k100 != null ? esc(fmt(it.k100)) : ''}" placeholder="ккал/100 г" aria-label="Калорий на 100 г">
  <button type="button" class="ghost ic" data-rrm aria-label="Убрать продукт">✕</button>
  <input type="hidden" class="rcm" value="${esc(JSON.stringify([it.p100 || 0, it.f100 || 0, it.c100 || 0]))}"></li>`;

function readForm() {
  const items = [...document.querySelectorAll('#rc_rows .rcrow')].map(li => {
    const [p100, f100, c100] = JSON.parse(li.querySelector('.rcm').value || '[0,0,0]');
    return {name: li.querySelector('.rcn').value.trim(), g: num(li.querySelector('.rcg').value) || 0, k100: num(li.querySelector('.rck').value), p100, f100, c100};
  }).filter(x => x.name || x.g);
  return {name: $('#rc_name').value.trim(), serv: Math.max(1, Math.round(num($('#rc_serv').value) || 1)), yieldG: num($('#rc_yield').value) || 0, items};
}
function total() {
  const r = readForm(), t = recipeTotals(r);
  $('#rc_tot').textContent = t.total ? `Всего ${kc(t.kcal)} ккал · ${t.total} г. На 100 г: ${kc(t.k100)} ккал, Б ${fmt(t.p100)} Ж ${fmt(t.f100)} У ${fmt(t.c100)}. Порция ${t.portion} г — ${kc(t.kcal / t.serv)} ккал.` : 'Добавь продукты и граммы.';
}
function openRC(r) {
  edit = r || null;
  $('#rcvt').textContent = r ? 'Изменить рецепт' : 'Новый рецепт';
  $('#rc_name').value = r?.name || ''; $('#rc_serv').value = r?.serv || 2; $('#rc_yield').value = r?.yieldG ? fmt(r.yieldG) : '';
  $('#rc_names').innerHTML = base().map(x => `<option value="${esc(x[0])}"></option>`).join('');
  $('#rc_rows').innerHTML = (r?.items?.length ? r.items : [{}, {}]).map(rowHTML).join('');
  $('#rc_err').textContent = ''; total();
  C.openOv($('#rcv')); $('#rc_name').focus({preventScroll: true});
}

export function initRecipes(ctx) {
  C = ctx;
  $('#frec').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const r = recipes().find(x => x.id === (b.dataset.radd || b.dataset.red || b.dataset.rdel));
    if (b.dataset.rnew != null) openRC(null);
    else if (b.dataset.red && r) openRC(r);
    else if (b.dataset.rdel && r) {
      C.change({t: 'prof', p: {recipes: recipes().filter(x => x.id !== r.id)}});
      C.flash('Рецепт удалён', {label: 'Отменить', fn: () => C.change({t: 'prof', p: {recipes: [...recipes(), r]}})});
    } else if (b.dataset.radd && r) {
      const t = recipeTotals(r);
      C.addFood({name: r.name, g: t.portion, k100: t.k100, p100: t.p100, f100: t.f100, c100: t.c100});
    }
  });
  $('#rc_add').onclick = () => { $('#rc_rows').insertAdjacentHTML('beforeend', rowHTML()); $('#rc_rows').lastElementChild.querySelector('.rcn').focus(); };
  $('#rc_rows').addEventListener('click', e => { const b = e.target.closest('[data-rrm]'); if (b) { b.closest('li').remove(); total(); } });
  // точное совпадение с продуктом из базы (ввод или выбор из подсказок) — подставляем калории и БЖУ сразу
  $('#rc_rows').addEventListener('input', e => {
    if (!e.target.classList.contains('rcn')) return;
    const li = e.target.closest('li'), v = e.target.value.trim().toLowerCase(), hit = base().find(x => x[0].toLowerCase() === v);
    if (hit) { li.querySelector('.rck').value = fmt(hit[1]); li.querySelector('.rcm').value = JSON.stringify([hit[2], hit[3], hit[4]]); }
  });
  $('#rcform').addEventListener('input', total);
  $('#rc_cancel').onclick = () => C.closeOv($('#rcv'));
  $('#rcform').addEventListener('submit', e => {
    e.preventDefault();
    const r = readForm();
    if (!r.name) { $('#rc_err').textContent = 'Назови блюдо'; $('#rc_name').focus(); return; }
    const bad = r.items.find(x => !(x.g > 0) || x.k100 == null);
    if (bad || !r.items.length) { $('#rc_err').textContent = bad ? `Укажи граммы и калории для «${bad.name || 'продукта'}»` : 'Добавь хотя бы один продукт'; return; }
    const nr = {...r, id: edit?.id || 'r-' + Date.now().toString(36)};
    C.change({t: 'prof', p: {recipes: edit ? recipes().map(x => (x.id === nr.id ? nr : x)) : [...recipes(), nr]}});
    C.closeOv($('#rcv')); C.flash(edit ? 'Рецепт обновлён' : 'Рецепт сохранён — он есть в поиске продуктов');
  });
}
