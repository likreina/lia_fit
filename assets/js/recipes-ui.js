// «Мои рецепты»: блюдо из продуктов → калории и БЖУ на 100 г и на порцию.
// Хранятся в profile.recipes (синхронизируются), появляются в поиске продуктов и добавляются порцией в дневник.
import {esc, fmt, num} from './core.js';
import {FOODS, MEALS, recipeTotals} from './nutrition.js';
import {RECIPES, MEAL_CODE} from './recipes-db.js';
import {RECIPE_CREDITS} from './recipe-credits.js';
import {imageUrl} from './supabase-config.js';
import {ALLERGENS, ALG_NAME, recipeAllergens} from './allergens.js';

const $ = s => document.querySelector(s);
let C = null, edit = null;
const recipes = () => C.PR().recipes || [];
const kc = v => Math.round(v).toLocaleString('ru-RU');
const base = () => [...C.myFoods(), ...FOODS];

export const recipeFoods = () => recipes().map(r => { const t = recipeTotals(r); return [r.name, t.k100, t.p100, t.f100, t.c100, true]; });

export function renderRecipes() {
  if (!C) return;
  const L = recipes();
  C.setHTML($('#frec'), `<h3>Мои рецепты</h3>
    ${L.length ? `<ul class="rcl">${L.map(r => { const t = recipeTotals(r); return `<li><div><b>${esc(r.name)}</b><small>${kc(t.k100)} ккал на 100 г · порция ${t.portion} г — ${kc(t.kcal / t.serv)} ккал · Б ${fmt(Math.round(t.p / t.serv))} г · Ж ${fmt(Math.round(t.f / t.serv))} г · У ${fmt(Math.round(t.c / t.serv))} г</small></div>
      <span class="acts">${C.canWrite() ? `<button type="button" class="sm" data-radd="${esc(r.id)}">+ Порция</button><button type="button" class="ghost sm" data-red="${esc(r.id)}" aria-label="Изменить рецепт ${esc(r.name)}">✎</button><button type="button" class="ghost sm" data-rdel="${esc(r.id)}" aria-label="Удалить рецепт ${esc(r.name)}">✕</button>` : ''}</span></li>`; }).join('')}</ul>`
      : '<p class="note">Добавь ингредиенты и укажи количество порций. Готовое блюдо появится в поиске с калориями и БЖУ на порцию.</p>'}
    ${C.canWrite() ? '<button type="button" class="ghost rnew" data-rnew>+ Новый рецепт</button>' : ''}`);
}

const mv = v => v != null && v !== '' ? esc(fmt(v)) : '';
const rowHTML = (it = {}) => `<li class="rcrow">
  <button type="button" class="rcsum"><b translate="no"></b><small></small></button>
  <input class="rcn" list="rc_names" value="${esc(it.name || '')}" placeholder="Продукт" aria-label="Продукт">
  <input autocomplete="off" class="rcg" inputmode="decimal" value="${it.g ? esc(fmt(it.g)) : ''}" placeholder="г" aria-label="Граммы">
  <input autocomplete="off" class="rck" inputmode="decimal" value="${mv(it.k100)}" placeholder="ккал/100 г" aria-label="Калорий на 100 г">
  <button type="button" class="ghost ic" data-rrm aria-label="Убрать продукт">✕</button>
  <span class="rcm"><span class="rcml" aria-hidden="true">на 100 г:</span><input autocomplete="off" class="rcp" inputmode="decimal" value="${mv(it.p100)}" placeholder="Б" aria-label="Белки на 100 г"><input autocomplete="off" class="rcf" inputmode="decimal" value="${mv(it.f100)}" placeholder="Ж" aria-label="Жиры на 100 г"><input autocomplete="off" class="rcc" inputmode="decimal" value="${mv(it.c100)}" placeholder="У" aria-label="Углеводы на 100 г"></span></li>`;

function readForm() {
  const items = [...document.querySelectorAll('#rc_rows .rcrow')].map(li => {
    const v = c => num(li.querySelector(c).value);
    const p100 = v('.rcp'), f100 = v('.rcf'), c100 = v('.rcc');
    return {name: li.querySelector('.rcn').value.trim(), g: v('.rcg') || 0, k100: v('.rck'), p100: p100 || 0, f100: f100 || 0, c100: c100 || 0, ...(p100 == null && f100 == null && c100 == null ? {nobju: true} : {})};
  }).filter(x => x.name || x.g);
  // порций может быть дробное число: 2,5 порции
  return {name: $('#rc_name').value.trim(), serv: Math.max(0.5, Math.round((num($('#rc_serv').value) || 1) * 2) / 2), yieldG: num($('#rc_yield').value) || 0, items};
}
// По макету «Новый рецепт»: заполненный продукт сворачивается в строку «название — вес и калории», тап раскрывает поля.
function collapse() {
  for (const li of document.querySelectorAll('#rc_rows .rcrow')) {
    const name = li.querySelector('.rcn').value.trim(), g = num(li.querySelector('.rcg').value), k = num(li.querySelector('.rck').value);
    if (!name || !(g > 0) || k == null) continue;
    li.querySelector('.rcsum b').textContent = name;
    li.querySelector('.rcsum small').textContent = `${fmt(g)} г · ${kc(g * k / 100)} ккал`;
    li.classList.add('rcdone');
  }
}
function total() {
  const r = readForm(), t = recipeTotals(r);
  const nb = r.items.filter(x => x.nobju && x.name);
  const all = t.total ? `Всего ${kc(t.kcal)} ккал · ${t.total} г. На 100 г: ${kc(t.k100)} ккал, Б ${fmt(t.p100)} г · Ж ${fmt(t.f100)} г · У ${fmt(t.c100)} г. Порция ${t.portion} г — ${kc(t.kcal / t.serv)} ккал.` : '';
  const missing = t.total && nb.length ? ` Состав не указан для: ${nb.map(x => x.name).join(', ')} — БЖУ блюда будут неполными.` : '';
  C.setHTML($('#rc_tot'), t.total
    ? `<span class="rcper"><span>На порцию</span> <b>${kc(t.kcal / t.serv)} ккал · Б ${fmt(Math.round(t.p / t.serv))} г</b></span><small>${esc(all + missing)}</small>`
    : 'Добавь продукты и граммы.');
}
function openRC(r) {
  edit = r || null;
  $('#rcvt').textContent = r ? 'Изменить рецепт' : 'Новый рецепт';
  $('#rc_name').value = r?.name || ''; $('#rc_serv').value = r?.serv || 2; $('#rc_yield').value = r?.yieldG ? fmt(r.yieldG) : '';
  $('#rc_names').innerHTML = base().map(x => `<option value="${esc(x[0])}"></option>`).join('');
  $('#rc_rows').innerHTML = (r?.items?.length ? r.items : [{}, {}]).map(rowHTML).join('');
  if (r) collapse();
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
      if(!C.change({t: 'prof', p: {recipes: recipes().filter(x => x.id !== r.id)}}))return;
      C.flash('Рецепт удалён', {label: 'Вернуть', fn: () => C.change({t: 'prof', p: {recipes: [...recipes(), r]}})});
    } else if (b.dataset.radd && r) {
      const t = recipeTotals(r);
      C.addFood({name: r.name, g: t.portion, k100: t.k100, p100: t.p100, f100: t.f100, c100: t.c100});
    }
  });
  $('#rc_add').onclick = () => { collapse(); $('#rc_rows').insertAdjacentHTML('beforeend', rowHTML()); $('#rc_rows').lastElementChild.querySelector('.rcn').focus(); };
  $('#rc_rows').addEventListener('click', e => { const s = e.target.closest('.rcsum'); if (s) { const li = s.closest('li'); li.classList.remove('rcdone'); li.querySelector('.rcn').focus(); } });
  $('#rc_rows').addEventListener('click', e => { const b = e.target.closest('[data-rrm]'); if (b) { b.closest('li').remove(); total(); } });
  // точное совпадение с продуктом из базы (ввод или выбор из подсказок) — подставляем калории и БЖУ сразу
  $('#rc_rows').addEventListener('input', e => {
    if (!e.target.classList.contains('rcn')) return;
    const li = e.target.closest('li'), v = e.target.value.trim().toLowerCase(), hit = base().find(x => x[0].toLowerCase() === v);
    if (hit) { li.querySelector('.rck').value = fmt(hit[1]); li.querySelector('.rcp').value = fmt(hit[2]); li.querySelector('.rcf').value = fmt(hit[3]); li.querySelector('.rcc').value = fmt(hit[4]); }
  });
  $('#rcform').addEventListener('input', total);
  $('#rc_cancel').onclick = () => C.dismiss($('#rcv'));
  $('#rcform').addEventListener('submit', e => {
    e.preventDefault();
    const r = readForm();
    if (!r.name) { $('#rc_err').textContent = 'Назови блюдо'; $('#rc_name').focus(); return; }
    const bad = r.items.find(x => !(x.g > 0) || x.k100 == null);
    document.querySelectorAll('#rc_rows [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (bad || !r.items.length) {
      $('#rc_err').textContent = bad ? `Укажи граммы и калории для «${bad.name || 'продукта'}»` : 'Добавь хотя бы один продукт';
      if (bad) { const li = [...document.querySelectorAll('#rc_rows .rcrow')].find(x => x.querySelector('.rcn').value.trim() === bad.name); const f = li && (!(bad.g > 0) ? li.querySelector('.rcg') : li.querySelector('.rck')); if (f) { li.classList.remove('rcdone'); f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', 'rc_err'); f.focus(); } }
      return;
    }
    const nr = {...r, id: edit?.id || 'r-' + Date.now().toString(36)};
    if(!C.change({t: 'prof', p: {recipes: edit ? recipes().map(x => (x.id === nr.id ? nr : x)) : [...recipes(), nr]}}))return;
    C.closeOv($('#rcv')); C.receipt(edit ? 'Рецепт обновлён' : 'Рецепт сохранён — он есть в поиске продуктов');
  });
}

/* ---------- подборка рецептов: база с фото, по приёму пищи и под оставшиеся калории ---------- */
const FM = new Map(FOODS.map(f => [f[0], f]));
const dbItems = r => r.i.map(([name, g]) => { const f = FM.get(name) || [name, 0, 0, 0, 0]; return {name, g, k100: f[1], p100: f[2], f100: f[3], c100: f[4]}; });
// аллергены — по справочнику продуктов (allergens.js); «без X» = ни одного продукта с X,
// продукт без данных = рецепт не показываем при любом исключении (лучше не показать, чем ошибиться)
const diff = r => r.s.length <= 2 && r.t <= 10 ? 'Очень легко' : r.t <= 25 ? 'Легко' : 'Средне';
const DB = RECIPES.map(r => ({...r, items: dbItems(r), T: recipeTotals({serv: 1, items: dbItems(r)}), ...((a) => ({alg: a.alg, unk: a.unknown}))(recipeAllergens(r.i))}));
let rOpen = false, pN = 6, pMeal = null, pFit = true, pTag = '', pTime = 0, pNo = new Set(), pick = null, pScale = 1;
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack'; };
// своё фото из админки важнее встроенного; подпись автора — только у встроенного
const img = (r, cls = '') => {
  const src = r.img ? imageUrl(r.img) : RECIPE_CREDITS[r.id] ? `../assets/img/recipes/${r.id}.webp` : '';
  return src ? `<img class="${cls}" src="${src}" alt="" loading="lazy" width="480" height="360">` : '';
};
const macro = (t, k = 1) => `Б ${Math.round(t.p * k)} г · Ж ${Math.round(t.f * k)} г · У ${Math.round(t.c * k)} г`;
let pQ = '';
const norm = x => String(x).toLowerCase().replace(/ё/g, 'е');

export function renderPicks() {
  if (!C) return;
  const meal = pMeal || mealNow(), code = MEAL_CODE[meal], left = C.left();
  const q = norm(pQ.trim());
  let L = DB.filter(r => (q ? (norm(r.n).includes(q) || r.i.some(([n]) => norm(n).includes(q))) : r.m.includes(code)) && (!pTag || r.tags.includes(pTag)) && (!pTime || r.t <= pTime) && !r.alg.some(a => pNo.has(a)) && !(pNo.size && r.unk.length));
  const all = L.length;
  if (pFit && left != null) L = L.filter(r => r.T.kcal <= left);
  // Сначала порции с белком от 30 г (как он показан на карточке), внутри групп — по доле белка в калориях.
  const hearty = r => Math.round(r.T.p) >= 30;
  L.sort((a, b) => hearty(b) - hearty(a) || b.T.p / b.T.kcal - a.T.p / a.T.kcal);
  const lt = left == null ? '<p class="note">Задай норму калорий в «Дневнике питания» — подборка покажет, что помещается в остаток дня.</p>'
    : left <= 0 ? '<p class="rleft">На сегодня норма набрана. Если голодно — выбирай лёгкие перекусы.</p>'
      : `<p class="rleft">Осталось на сегодня: ${kc(left)} ккал</p>`;
  C.setHTML($('#rpick'), `${lt}
    ${q ? `<p class="note">Поиск по всем приёмам пищи: «${esc(pQ.trim())}»</p>` : ''}<div class="rbar"><div class="chips" role="group" aria-label="Приём пищи"${q ? ' hidden' : ''}>${MEALS.map(([k, t]) => `<button type="button" class="chip" data-pm="${k}" aria-pressed="${k === meal}">${t}</button>`).join('')}</div>
    <details class="rfilt"${rOpen ? ' open' : ''}><summary>Фильтры${(F => F ? ` (${F})` : '')((pFit && left != null && left > 0 ? 1 : 0) + (pTag ? 1 : 0) + (pTime ? 1 : 0) + pNo.size)}</summary>
    <div class="chips rflt" role="group" aria-label="Фильтры">${left != null && left > 0 ? `<button type="button" class="chip" data-pfit aria-pressed="${pFit}">Помещается в остаток</button>` : ''}<button type="button" class="chip" data-ptag="hp" aria-pressed="${pTag === 'hp'}">Много белка</button><button type="button" class="chip" data-ptag="veg" aria-pressed="${pTag === 'veg'}">Без мяса и рыбы</button><button type="button" class="chip" data-ptime="20" aria-pressed="${pTime === 20}">До 20 минут</button></div>
    <details class="ralg" open><summary>Исключить продукты${pNo.size ? ` (${pNo.size})` : ''}</summary><div class="chips" role="group" aria-label="Исключить продукты">${ALLERGENS.map(([k, t]) => `<button type="button" class="chip" data-pno="${k}" aria-pressed="${pNo.has(k)}">${t}</button>`).join('')}</div></details></details></div>
    <h3>Подборка рецептов</h3>
    ${L.length ? `<ul class="rgrid">${L.slice(0, pN).map(r => `<li><button type="button" class="rcard" data-rid="${r.id}">${img(r, 'rimg') || '<span class="rph" aria-hidden="true"></span>'}<span class="rcb"><b>${esc(r.n)}</b><small>${kc(r.T.kcal)} ккал · ${macro(r.T)}</small><small class="rct">${r.t} мин · ${diff(r)}${r.tags.includes('hp') ? ' · много белка' : ''}</small></span></button></li>`).join('')}</ul>${L.length > pN ? `<button type="button" class="ghost rmore" data-pmore>Показать ещё (${L.length - pN})</button>` : ''}`
      : `<p class="note">${all ? 'На целую порцию калорий не хватает. Сними фильтр «Помещается в остаток» и выбери половину порции в рецепте.' : q ? 'По этому запросу рецептов нет — попробуй другое слово или ингредиент.' : 'Под эти фильтры рецептов нет.'}</p>`}`);
}

function renderPickDlg() {
  const r = pick, k = pScale, t = r.T, left = C.left();
  $('#rd_body').innerHTML = `${img(r, 'rdimg')}
    <h2 id="rdt" tabindex="-1">${esc(r.n)}</h2>
    <p class="rdmeta"><span>⏱ ${r.t} мин</span><span>${diff(r)}</span>${r.tags.includes('hp') ? '<span>Много белка</span>' : ''}${r.tags.includes('veg') ? '<span>Без мяса и рыбы</span>' : ''}<span>${Math.round(t.g * k)} г</span></p>
    <dl class="rdk"><div><dt>Ккал</dt><dd>${kc(t.kcal * k)}</dd></div><div><dt>Белки</dt><dd>${Math.round(t.p * k)}</dd></div><div><dt>Жиры</dt><dd>${Math.round(t.f * k)}</dd></div><div><dt>Углеводы</dt><dd>${Math.round(t.c * k)}</dd></div></dl>
    ${left != null && left > 0 ? `<p class="note">${t.kcal * k <= left ? `Помещается в остаток: после него останется ${kc(left - t.kcal * k)} ккал.` : `Больше остатка на ${kc(t.kcal * k - left)} ккал — уменьши порцию.`}</p>` : ''}
    <div class="f rdsc"><span class="lb" id="rd_scl">Порция</span><div class="chips" role="group" aria-labelledby="rd_scl">${[0.5, 0.75, 1, 1.5, 2].map(x => `<button type="button" class="chip" data-sc="${x}" aria-pressed="${x === k}">${x === 1 ? '1 порция' : String(x).replace('.', ',') + '×'}</button>`).join('')}</div></div>
    <p class="note ralgl">${r.alg.length ? `Аллергены: <b>${esc(r.alg.map(x => ALG_NAME[x]).join(', '))}</b>` : 'Основных аллергенов в составе нет'}${r.unk.length ? ` · нет данных: ${esc(r.unk.join(', '))}` : ''}. Проверяй упаковку: состав у производителей разный.</p>
    <h3>Ингредиенты</h3><ul class="rdi">${r.items.map(it => `<li><span>${esc(it.name)}</span><b>${Math.round(it.g * k)} г</b></li>`).join('')}</ul>
    <p class="note">Калории и БЖУ рассчитаны приблизительно. Значения зависят от продукта и способа приготовления.</p>
    <h3>Как готовить</h3><ol class="rds">${r.s.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    ${!r.img && RECIPE_CREDITS[r.id] ? `<p class="note rdcr">Фото: ${esc(RECIPE_CREDITS[r.id].a || 'автор не указан')}, <a href="${esc(RECIPE_CREDITS[r.id].u)}" target="_blank" rel="noopener">${esc(RECIPE_CREDITS[r.id].l)}</a>, Wikimedia Commons</p>` : ''}`;
  $('#rd_meal').innerHTML = MEALS.map(([m, n]) => `<option value="${m}" ${m === (pMeal || mealNow()) ? 'selected' : ''}>${n}</option>`).join('');
  mealSegments();
}
// По макету приём пищи в рецепте выбирают переключателем; значение по-прежнему хранит список.
function mealSegments() {
  const v = $('#rd_meal').value;
  $('#rd_seg').innerHTML = MEALS.map(([m, n]) => `<button type="button" data-rdmeal="${m}" aria-pressed="${m === v}">${n}</button>`).join('');
}

export function initPicks() {
  $('#rq')?.addEventListener('input', e => { pQ = e.target.value; pN = 6; renderPicks(); });
  $('#rpick').addEventListener('toggle', e => { if (e.target.classList?.contains('rfilt')) rOpen = e.target.open; }, true);
  $('#rpick').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pmore != null) pN += 6;
    else if (b.dataset.pm) { pMeal = b.dataset.pm; pN = 6; }
    else if (b.dataset.pfit != null) pFit = !pFit;
    else if (b.dataset.ptag) pTag = pTag === b.dataset.ptag ? '' : b.dataset.ptag;
    else if (b.dataset.ptime) pTime = pTime ? 0 : +b.dataset.ptime;
    else if (b.dataset.pno) { const k = b.dataset.pno; pNo.has(k) ? pNo.delete(k) : pNo.add(k); }
    else if (b.dataset.rid) {
      openRecipe(b.dataset.rid);
      return;
    } else return;
    renderPicks();
  });
  $('#rd_body').addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (b) { pScale = +b.dataset.sc; renderPickDlg(); $(`#rd_body [data-sc="${b.dataset.sc}"]`).focus(); } });
  $('#rd_seg').addEventListener('click', e => { const b = e.target.closest('[data-rdmeal]'); if (!b) return; $('#rd_meal').value = b.dataset.rdmeal; mealSegments(); $(`#rd_seg [data-rdmeal="${b.dataset.rdmeal}"]`).focus(); });
  $('#rd_add').onclick = () => {
    const r = pick, t = r.T, g = Math.round(t.g * pScale), meal = $('#rd_meal').value;
    if(!C.change({t: 'fup', e: {id: 'f-' + C.fDay() + '-' + Date.now().toString(36), date: C.fDay(), meal, name: r.n, g, k100: t.k100, p100: t.p100, f100: t.f100, c100: t.c100}}))return;
    C.closeOv($('#rdv')); C.receipt(`Добавлено: ${r.n} — ${kc(t.kcal * pScale)} ккал`);
  };
  $('#rd_save').onclick = () => {
    const r = pick;
    if (recipes().some(x => x.name === r.n)) { C.flash('Этот рецепт уже есть в «Моих рецептах»'); return; }
    if(!C.change({t: 'prof', p: {recipes: [...recipes(), {id: 'r-' + Date.now().toString(36), name: r.n, serv: 1, yieldG: 0, items: r.items}]}}))return;
    C.receipt('Сохранено в «Мои рецепты» — можно менять продукты и граммы');
  };
  $('#rd_close').onclick = () => C.dismiss($('#rdv'));
}


export function openRecipe(id) {
  pick = DB.find(r => r.id === id);
  if (!pick) return;
  pScale = 1;
  const left = C.left();
  if (left != null && left > 0 && pick.T.kcal > left) pScale = [0.75, 0.5].find(x => pick.T.kcal * x <= left) || 0.5;
  renderPickDlg();
  $('#rdv').dataset.recipe = id;
  C.openOv($('#rdv'));
  $('#rdt').focus({preventScroll: true});
}

export function recipeFilters() {
  return {meal:pMeal,fit:pFit?'':'off',tag:pTag,time:pTime,exclude:[...pNo].join(','),count:pN>6?pN:''};
}

export function restoreRecipes(p) {
  pMeal=MEALS.find(([k])=>k===p.get('meal'))?.[0] || null;
  pFit=p.get('fit')!=='off';
  pTag=['hp','veg'].includes(p.get('tag'))?p.get('tag'):'';
  pTime=p.get('time')==='20'?20:0;
  pNo=new Set(ALLERGENS.map(([k])=>k).filter(k=>(p.get('exclude')||'').split(',').includes(k)));
  pQ=$('#rq').value;
  pN=Math.min(DB.length,Math.max(6,Number(p.get('count'))||6));
  rOpen=!!(pTag||pTime||pNo.size||!pFit);
  renderPicks();
}
