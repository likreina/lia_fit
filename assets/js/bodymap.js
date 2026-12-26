// Схема тела спереди и сзади: каждая мышца — область, которую можно подсветить
// (выбор в справочнике, тепловая карта нагрузки). Контуры заданы точками левой
// половины тела и сглаживаются; правая половина — зеркальное отражение.
import {MNAME} from './muscles.js';
import {esc} from './core.js';

// Замкнутая сглаженная кривая через точки (Catmull-Rom → кубические Безье)
function smooth(pts) {
  const n = pts.length, p = i => pts[(i + n) % n];
  let d = `M${p(0)[0]} ${p(0)[1]}`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = p(i - 1), [x1, y1] = p(i), [x2, y2] = p(i + 1), [x3, y3] = p(i + 2);
    const c1 = [x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6], c2 = [x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${x2} ${y2}`;
  }
  return d + 'Z';
}
const mirror = pts => pts.map(([x, y]) => [200 - x, y]).reverse();

// Силуэт (общий для обеих сторон)
const BODY = {
  torso: [[100, 64], [84, 66], [66, 72], [54, 80], [49, 96], [53, 120], [60, 152], [66, 190], [63, 214], [65, 232], [100, 238]],
  arm: [[56, 78], [44, 90], [40, 124], [38, 158], [34, 196], [31, 236], [41, 238], [47, 200], [53, 162], [59, 128], [63, 100]],
  leg: [[64, 226], [100, 236], [98, 300], [96, 342], [93, 402], [92, 440], [77, 442], [74, 402], [70, 342], [65, 292]],
};

const FRONT = {
  sidedelt: [[52, 84], [60, 77], [59, 92], [58, 106], [52, 113], [47, 99]],
  frontdelt: [[62, 75], [73, 77], [75, 95], [67, 110], [59, 106], [59, 90]],
  chest: [[98, 80], [77, 79], [67, 93], [68, 112], [82, 121], [98, 119]],
  biceps: [[49, 116], [60, 114], [60, 140], [54, 158], [45, 156], [45, 132]],
  abs: [[88, 125], [98.5, 125], [98.5, 202], [90, 199], [86, 170], [86, 140]],
  obliques: [[71, 125], [83, 129], [84, 170], [86, 197], [74, 192], [67, 160], [67, 138]],
  quads: [[70, 242], [90, 243], [94, 270], [92, 320], [82, 334], [74, 326], [68, 290], [66, 258]],
  adductors: [[92, 243], [99, 245], [98, 272], [94, 294], [92, 270]],
  calves: [[72, 352], [78, 347], [81, 372], [77, 400], [72, 382]],
};

const BACK = {
  midback: [[99.5, 68], [86, 70], [70, 79], [80, 92], [90, 114], [99.5, 152]],
  sidedelt: [[52, 84], [58, 79], [56, 96], [54, 110], [47, 100]],
  reardelt: [[60, 77], [71, 80], [74, 97], [64, 108], [56, 102], [56, 88]],
  triceps: [[47, 113], [58, 112], [60, 136], [54, 156], [45, 154], [43, 132]],
  lats: [[66, 110], [80, 104], [92, 126], [90, 168], [80, 190], [70, 180], [64, 150], [62, 124]],
  erectors: [[91, 154], [98.5, 156], [98.5, 214], [90, 212], [88, 182]],
  gmed: [[67, 211], [84, 205], [90, 213], [82, 226], [67, 228]],
  glutes: [[70, 227], [90, 219], [99, 225], [99, 262], [86, 272], [72, 266], [66, 248]],
  hams: [[70, 274], [96, 276], [94, 320], [86, 338], [76, 333], [70, 302]],
  calves: [[72, 348], [82, 343], [94, 351], [92, 385], [84, 405], [76, 393], [70, 370]],
};

const silhouette = () => Object.values(BODY).map(p => {
  const half = smooth(p), other = smooth(mirror(p));
  return `<path class="bs" d="${half}"/><path class="bs" d="${other}"/>`;
}).join('') + '<ellipse class="bs" cx="100" cy="34" rx="19" ry="23"/><rect class="bs" x="91" y="52" width="18" height="16" rx="6"/>'
  + '<ellipse class="bs" cx="36" cy="248" rx="7" ry="11"/><ellipse class="bs" cx="164" cy="248" rx="7" ry="11"/>'
  + '<ellipse class="bs" cx="85" cy="448" rx="10" ry="6"/><ellipse class="bs" cx="115" cy="448" rx="10" ry="6"/>';

function side(map, values, selected) {
  return Object.entries(map).map(([k, pts]) => {
    const v = values?.[k] || 0, on = selected?.has(k);
    const attrs = `class="bm${on ? ' on' : ''}${v > 0 ? ' hot' : ''}" data-bm="${k}" style="--v:${v.toFixed(3)}"`;
    const t = `<title>${MNAME[k]}</title>`;
    return `<path ${attrs} d="${smooth(pts)}">${t}</path><path ${attrs} d="${smooth(mirror(pts))}">${t}</path>`;
  }).join('');
}

// values: мышца → интенсивность 0…1 (тепловая карта), selected: Set выбранных мышц
export function bodyMap(values = {}, selected = new Set(), label = 'Схема мышц') {
  return `<svg class="body" viewBox="0 0 430 480" role="img" aria-label="${esc(label)}">
    <g>${silhouette()}${side(FRONT, values, selected)}<text x="100" y="474" text-anchor="middle">Спереди</text></g>
    <g transform="translate(230 0)">${silhouette()}${side(BACK, values, selected)}<text x="100" y="474" text-anchor="middle">Сзади</text></g>
  </svg>`;
}

// Те же контуры для приложения iPhone: оно рисует схему само
export function bodyShapes() {
  const both = pts => [smooth(pts), smooth(mirror(pts))];
  const muscles = map => Object.entries(map).map(([key, pts]) => ({key, paths: both(pts)}));
  return {body: Object.values(BODY).flatMap(both), front: muscles(FRONT), back: muscles(BACK)};
}

// Какие мышцы есть на схеме (для проверки, что ничего не забыто)
export const MAPPED = new Set([...Object.keys(FRONT), ...Object.keys(BACK)]);
