// Анимированная фигура-манекен для справочника: вид сбоку, движение по двум ключевым позам.
// Углы — мировые, в градусах (0 — вперёд/вправо, 90 — вниз, −90 — вверх). Опорная точка
// (стопа, таз или плечи) остаётся на месте, остальное считается от неё.
const L = {torso: 26, head: 34, ua: 14, fa: 13, th: 21, sh: 21};
const FLOOR = 104;

// k0 → k1; a — какая точка неподвижна; hl — какие сегменты подсветить; prop — снаряд/опора
const P = {
  squat: {a: 'foot', hl: 'legs', k0: {t: -90, ua: 0, fa: 0, th: 90, sh: 90}, k1: {t: -50, ua: 5, fa: 5, th: 8, sh: 118}},
  lunge: {a: 'foot', hl: 'legs', k0: {t: -90, ua: 90, fa: 90, th: 72, sh: 102, th2: 112, sh2: 100}, k1: {t: -88, ua: 90, fa: 90, th: 8, sh: 98, th2: 98, sh2: 172}},
  hinge: {a: 'foot', hl: 'hips', prop: 'bar', k0: {t: -90, ua: 90, fa: 90, th: 90, sh: 90}, k1: {t: -12, ua: 90, fa: 90, th: 78, sh: 96}},
  bridge: {a: 'shoulder', hl: 'hips', k0: {t: 180, ua: 4, fa: 0, th: -40, sh: 68}, k1: {t: 158, ua: 8, fa: 0, th: -2, sh: 100}},
  bench: {a: 'hip', hl: 'arms', prop: 'bench', k0: {t: 180, ua: -90, fa: -90, th: 35, sh: 95}, k1: {t: 180, ua: 62, fa: -105, th: 35, sh: 95}},
  ohp: {a: 'foot', hl: 'arms', k0: {t: -90, ua: 75, fa: -95, th: 90, sh: 90}, k1: {t: -92, ua: -86, fa: -90, th: 90, sh: 90}},
  pulldown: {a: 'hip', hl: 'arms', prop: 'seat', k0: {t: -96, ua: -78, fa: -84, th: 0, sh: 90}, k1: {t: -104, ua: 72, fa: -62, th: 0, sh: 90}},
  row: {a: 'hip', hl: 'arms', prop: 'seat', k0: {t: -80, ua: 2, fa: 0, th: -4, sh: 12}, k1: {t: -98, ua: 135, fa: 8, th: -4, sh: 12}},
  curl: {a: 'foot', hl: 'arms', k0: {t: -90, ua: 92, fa: 88, th: 90, sh: 90}, k1: {t: -90, ua: 88, fa: -62, th: 90, sh: 90}},
  triceps: {a: 'foot', hl: 'arms', k0: {t: -84, ua: 96, fa: -38, th: 90, sh: 90}, k1: {t: -84, ua: 94, fa: 88, th: 90, sh: 90}},
  raise: {a: 'foot', hl: 'arms', k0: {t: -90, ua: 88, fa: 86, th: 90, sh: 90}, k1: {t: -90, ua: 2, fa: 0, th: 90, sh: 90}},
  legext: {a: 'hip', hl: 'legs', prop: 'seat', k0: {t: -94, ua: 80, fa: 60, th: 0, sh: 92}, k1: {t: -94, ua: 80, fa: 60, th: -6, sh: -2}},
  legcurl: {a: 'hip', hl: 'legs', prop: 'seat', k0: {t: -94, ua: 80, fa: 60, th: 0, sh: 2}, k1: {t: -94, ua: 80, fa: 60, th: 0, sh: 105}},
  kick: {a: 'foot', hl: 'hips', k0: {t: -70, ua: 70, fa: 70, th: 92, sh: 92, th2: 96, sh2: 98}, k1: {t: -66, ua: 70, fa: 70, th: 92, sh: 92, th2: 150, sh2: 152}},
  crunch: {a: 'hip', hl: 'core', k0: {t: 182, ua: 10, fa: 5, th: -48, sh: 50}, k1: {t: 214, ua: -18, fa: -22, th: -48, sh: 50}},
  calf: {a: 'foot', hl: 'legs', lift: 6, k0: {t: -90, ua: 90, fa: 90, th: 90, sh: 90}, k1: {t: -90, ua: 90, fa: 90, th: 90, sh: 90}},
  plank: {a: 'hip', hl: 'core', k0: {t: 186, ua: 90, fa: 180, th: 6, sh: 6}, k1: {t: 183, ua: 88, fa: 180, th: 3, sh: 3}},
};

// какое движение показывать для упражнения: по названию, иначе по главной мышце
const RULES = [
  [/икр|носк|calf/i, 'calf'], [/планк|plank/i, 'plank'],
  [/отведени[ея] ног|разведени[ея] на ягод|разведени[ея] ног|кикбек|скорпион|мах[иа]? .*ног|махи вбок на ягод|абдук|отведения вбок|отведени[ея] назад/i, 'kick'],
  [/выпад|болгар|зашагив|сплит/i, 'lunge'],
  [/мост|thrust|тяга бедр/i, 'bridge'],
  [/румын|станов|гиперэкст|good morning|наклон со штанг|тяга на прямых/i, 'hinge'],
  [/разгибани[ея] ног|leg ext/i, 'legext'], [/сгибани[ея] (голен|ног)|leg curl/i, 'legcurl'],
  [/присед|гакк|хакк|hack|жим ног|жим одной ног|leg press/i, 'squat'],
  [/скручив|пресс|подъ[её]м ног|молитв|crunch/i, 'crunch'],
  [/подтяг|верхн\S* блок|вертикальн|pull-?up|pulldown/i, 'pulldown'],
  [/тяга|row/i, 'row'],
  [/трицепс|французск|разгибани[ея] рук|отжимани[ея] (узко|на брус|от скам)/i, 'triceps'],
  [/бицепс|сгибани[ея] рук|молот|curl/i, 'curl'],
  [/мах|подъ[её]м (гантел|рук)|разведени|y-подъ|отведени|face pull/i, 'raise'],
  [/жим .*(сто|над|вверх|сид)|армейск|швунг|overhead/i, 'ohp'],
  [/жим|отжиман|бабочк|сведени|кроссовер|пуловер|bench/i, 'bench'],
];
const BY_MUSCLE = {quads: 'squat', glutes: 'bridge', gmed: 'kick', hams: 'hinge', adductors: 'squat', calves: 'calf', chest: 'bench', lats: 'pulldown', midback: 'row', traps: 'row', erectors: 'hinge',
  frontdelt: 'ohp', sidedelt: 'raise', reardelt: 'row', biceps: 'curl', triceps: 'triceps', abs: 'crunch', obliques: 'crunch'};
export function patternOf(name, m = {}) {
  for (const [re, p] of RULES) if (re.test(name)) return p;
  const top = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  return (top && BY_MUSCLE[top[0]]) || 'squat';
}

const rad = d => d * Math.PI / 180, v = (p, a, l) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))];
function pose(k, cfg, lift = 0) {
  let H = [0, 0];
  const pts = () => {
    const S = v(H, k.t, L.torso), He = v(H, k.t, L.head), E = v(S, k.ua, L.ua), Wr = v(E, k.fa, L.fa);
    const K = v(H, k.th, L.th), F = v(K, k.sh, L.sh), K2 = v(H, k.th2 ?? k.th, L.th), F2 = v(K2, k.sh2 ?? k.sh, L.sh);
    return {H, S, He, E, Wr, K, F, K2, F2};
  };
  let p = pts();
  // опорная точка — на своём месте
  const target = cfg.a === 'foot' ? [58, FLOOR - lift] : cfg.a === 'shoulder' ? [34, FLOOR - 4] : cfg.prop === 'bench' ? [62, 74] : cfg.prop === 'seat' ? [46, 70] : [62, FLOOR - 5];
  const ref = cfg.a === 'foot' ? p.F : cfg.a === 'shoulder' ? p.S : p.H;
  H = [target[0] - ref[0], target[1] - ref[1]];
  p = pts();
  return p;
}

const ease = x => (1 - Math.cos(Math.PI * x)) / 2;
function frames(cfg, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = ease(i / n), k = {};
    for (const key of new Set([...Object.keys(cfg.k0), ...Object.keys(cfg.k1)])) {
      const a = cfg.k0[key] ?? cfg.k1[key], b = cfg.k1[key] ?? cfg.k0[key];
      k[key] = a + (b - a) * f;
    }
    out.push(pose(k, cfg, (cfg.lift || 0) * f));
  }
  return out.concat(out.slice(0, -1).reverse());
}

const r1 = x => Math.round(x * 10) / 10;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function figureSVG(name, m, dur = 2.8) {
  const key = patternOf(name, m), cfg = P[key], F = frames(cfg), still = reduced(), mid = F[Math.floor(F.length / 4)];
  const seg = (a, b, cls) => {
    if (still) return `<line class="${cls}" x1="${r1(mid[a][0])}" y1="${r1(mid[a][1])}" x2="${r1(mid[b][0])}" y2="${r1(mid[b][1])}"/>`;
    const an = (attr, pt, i) => `<animate attributeName="${attr}" dur="${dur}s" repeatCount="indefinite" values="${F.map(f => r1(f[pt][i])).join(';')}"/>`;
    return `<line class="${cls}" x1="${r1(F[0][a][0])}" y1="${r1(F[0][a][1])}" x2="${r1(F[0][b][0])}" y2="${r1(F[0][b][1])}">${an('x1', a, 0)}${an('y1', a, 1)}${an('x2', b, 0)}${an('y2', b, 1)}</line>`;
  };
  const dot = (pt, r, cls) => still ? `<circle class="${cls}" r="${r}" cx="${r1(mid[pt][0])}" cy="${r1(mid[pt][1])}"/>`
    : `<circle class="${cls}" r="${r}" cx="${r1(F[0][pt][0])}" cy="${r1(F[0][pt][1])}"><animate attributeName="cx" dur="${dur}s" repeatCount="indefinite" values="${F.map(f => r1(f[pt][0])).join(';')}"/><animate attributeName="cy" dur="${dur}s" repeatCount="indefinite" values="${F.map(f => r1(f[pt][1])).join(';')}"/></circle>`;
  const hl = cfg.hl, c = part => (hl === part || (hl === 'hips' && part === 'legs') ? 'fg-on' : 'fg-b');
  const prop = cfg.prop === 'bench' ? '<rect class="fg-p" x="30" y="77" width="56" height="6" rx="3"/><line class="fg-p2" x1="40" y1="83" x2="40" y2="104"/><line class="fg-p2" x1="78" y1="83" x2="78" y2="104"/>'
    : cfg.prop === 'seat' ? '<rect class="fg-p" x="30" y="73" width="34" height="6" rx="3"/><line class="fg-p2" x1="47" y1="79" x2="47" y2="104"/>' : '';
  const far = (P[key].k0.th2 != null) ? seg('H', 'K2', 'fg-far ' + c('legs')) + seg('K2', 'F2', 'fg-far ' + c('legs')) : seg('H', 'K2', 'fg-far fg-b') + seg('K2', 'F2', 'fg-far fg-b');
  return `<svg class="mnq" viewBox="0 0 120 112" role="img" aria-label="Схема движения"><line class="fg-fl" x1="6" y1="${FLOOR + 1.5}" x2="114" y2="${FLOOR + 1.5}"/>${prop}
    ${far}${seg('S', 'E', 'fg-far ' + c('arms'))}
    ${seg('H', 'S', hl === 'core' ? 'fg-on' : 'fg-b')}${seg('H', 'K', c('legs'))}${seg('K', 'F', c('legs'))}${seg('S', 'E', c('arms'))}${seg('E', 'Wr', c('arms'))}
    ${dot('H', 4.2, 'fg-j')}${dot('He', 7, 'fg-h')}${cfg.prop === 'bar' ? dot('Wr', 3.6, 'fg-w') : ''}</svg>`;
}
export const PATTERNS = Object.keys(P);
