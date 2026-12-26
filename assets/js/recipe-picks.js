// Подборка рецептов из базы и проверка своего рецепта — общие для сайта и приложения iPhone
import {FOODS, recipeTotals} from './nutrition.js';
import {RECIPES, MEAL_CODE} from './recipes-db.js';
import {recipeAllergens} from './allergens.js';

const FM = new Map(FOODS.map(f => [f[0], f]));
const dbItems = r => r.i.map(([name, g]) => { const f = FM.get(name) || [name, 0, 0, 0, 0]; return {name, g, k100: f[1], p100: f[2], f100: f[3], c100: f[4]}; });
// аллергены — по справочнику продуктов (allergens.js); «без X» = ни одного продукта с X,
// продукт без данных = рецепт не показываем при любом исключении (лучше не показать, чем ошибиться)
export const diff = r => r.s.length <= 2 && r.t <= 10 ? 'Очень легко' : r.t <= 25 ? 'Легко' : 'Средне';
export const DB = RECIPES.map(r => ({...r, items: dbItems(r), T: recipeTotals({serv: 1, items: dbItems(r)}), ...((a) => ({alg: a.alg, unk: a.unknown}))(recipeAllergens(r.i))}));
const norm = x => String(x).toLowerCase().replace(/ё/g, 'е');

/** Рецепты под приём пищи (или поиск по всем), фильтры и остаток калорий; all — сколько было до «помещается в остаток» */
export function pickRecipes({meal, query = '', tag = '', time = 0, no = new Set(), fit = true, left = null}) {
  const code = MEAL_CODE[meal], q = norm(query.trim());
  let list = DB.filter(r => (q ? (norm(r.n).includes(q) || r.i.some(([n]) => norm(n).includes(q))) : r.m.includes(code)) && (!tag || r.tags.includes(tag)) && (!time || r.t <= time) && !r.alg.some(a => no.has(a)) && !(no.size && r.unk.length));
  const all = list.length;
  if (fit && left != null) list = list.filter(r => r.T.kcal <= left);
  // Сначала порции с белком от 30 г (как он показан на карточке), внутри групп — по доле белка в калориях.
  const hearty = r => Math.round(r.T.p) >= 30;
  list.sort((a, b) => hearty(b) - hearty(a) || b.T.p / b.T.kcal - a.T.p / a.T.kcal);
  return {list, all};
}

/** Что не так в своём рецепте: {message, item} или null */
export function recipeProblem(r) {
  if (!r.name) return {message: 'Назови блюдо'};
  const bad = r.items.find(x => !(x.g > 0) || x.k100 == null);
  if (!bad && r.items.length) return null;
  return {message: bad ? `Укажи граммы и калории для «${bad.name || 'продукта'}»` : 'Добавь хотя бы один продукт', item: bad};
}
