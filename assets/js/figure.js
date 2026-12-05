// Анимированная фигура-манекен для справочника упражнений.
// Позы задаются опорными точками: таз H, наклон корпуса t, стопы F/F2 и кисти Wr (или углы суставов),
// а колени и локти считаются обратной кинематикой — стопы не «скользят», руки держат снаряд.
// Вид сбоку: лицом вправо, углы в градусах (0 — вправо, 90 — вниз, −90 — вверх). Пол — y = 104.
// Движения в боковой плоскости (отведения рук и ног) показываются видом спереди.
const L = {torso: 26, neck: 8, ua: 14, fa: 13, th: 21, sh: 21, foot: 7};
const FLOOR = 104;

/* ---------- позы, вид сбоку ----------
   H — таз, t — угол корпуса (от таза к плечам), F/F2 — ближняя/дальняя стопа (цель), Wr — кисть (цель),
   wr — кисть относительно плеча, wrT — кисть в осях корпуса [к тазу, вперёд], K — нога задана углами {th, sh},
   kp/kp2/ep — куда сгибаются колени/локти, toe — «на носках», toeAt — носок закреплён, props — снаряды, hl — подсветка */
const STAND = {H: [58, 63], t: -90, F: [60, 104]};
const P = {
  squat: {hl: 'legs', bar: 'Wr', ep: 'down', k0: {...STAND, wr: [-4, -1]}, k1: {H: [42, 84], t: -52, F: [60, 104], wr: [-4, -1]}},
  legpress: {hl: 'legs', props: ['sled', 'backrest'], kp: 'up', k0: {H: [44, 86], t: -150, F: [60, 63], Wr: [52, 92]}, k1: {H: [44, 86], t: -150, F: [72, 52], Wr: [52, 92]}},
  lunge: {hl: 'legs', kp2: 'down', toe2: true, k0: {H: [55, 65], t: -88, F: [73, 104], F2: [37, 104], wr: [1, 27]}, k1: {H: [55, 83], t: -86, F: [73, 104], F2: [37, 104], wr: [1, 27]}},
  bulgarian: {hl: 'legs', props: ['benchBack'], kp2: 'down', k0: {H: [56, 64], t: -86, F: [72, 104], F2: [28, 82], wr: [1, 27]}, k1: {H: [54, 82], t: -80, F: [72, 104], F2: [28, 82], wr: [1, 27]}},
  hinge: {hl: 'hips', bar: 'Wr', k0: {...STAND, wr: [1, 27]}, k1: {H: [44, 64], t: -14, F: [60, 104], wr: [0, 27]}},
  hyper: {hl: 'hips', props: ['hyperpad'], kp: 'down', ep: 'tfront', k0: {H: [62, 72], t: 112, F: [32, 102], wrT: [6, 5]}, k1: {H: [62, 72], t: -45, F: [32, 102], wrT: [6, 5]}},
  bridge: {hl: 'hips', bar: 'H', kp: 'up', ep: 'down', k0: {H: [54, 97], t: 182, F: [78, 104], Wr: [50, 101]}, k1: {H: [54, 80], t: 146, F: [78, 104], Wr: [50, 101]}},
  bench: {hl: 'arms', bar: 'Wr', props: ['bench'], kp: 'up', ep: 'down', k0: {H: [70, 75], t: 180, F: [88, 104], Wr: [47, 66]}, k1: {H: [70, 75], t: 180, F: [88, 104], Wr: [44, 49]}},
  pushup: {hl: 'arms', ep: 'up', toe: true, k0: {H: [66, 82], t: 186, F: [104, 102], Wr: [39, 104]}, k1: {H: [66, 94], t: 182, F: [104, 102], Wr: [39, 104]}},
  ohp: {hl: 'arms', bar: 'Wr', ep: 'down', k0: {...STAND, wr: [5, -3]}, k1: {...STAND, wr: [1, -26]}},
  pulldown: {hl: 'arms', bar: 'Wr', props: ['seat', 'kneepad', 'cableUp'], ep: 'back', k0: {H: [46, 70], t: -100, K: {th: 0, sh: 90}, Wr: [45, 17]}, k1: {H: [46, 70], t: -106, K: {th: 0, sh: 90}, Wr: [48, 42]}},
  row: {hl: 'arms', props: ['seat', 'cableFwd', 'footplate'], kp: 'up', ep: 'back', k0: {H: [40, 70], t: -76, F: [78, 84], Wr: [70, 58]}, k1: {H: [40, 70], t: -94, F: [78, 84], Wr: [50, 60]}},
  bentrow: {hl: 'arms', bar: 'Wr', ep: 'up', k0: {H: [44, 66], t: -22, F: [58, 104], Wr: [68, 83]}, k1: {H: [44, 66], t: -22, F: [58, 104], Wr: [62, 56]}},
  curl: {hl: 'arms', bar: 'Wr', ep: 'back', k0: {...STAND, wr: [1, 27]}, k1: {...STAND, wr: [7, 3]}},
  triceps: {hl: 'arms', props: ['cableTop'], ep: 'back', k0: {...STAND, t: -84, wr: [9, 9]}, k1: {...STAND, t: -84, wr: [4, 27]}},
  legext: {hl: 'legs', props: ['seat', 'backrestUp'], ep: 'down', k0: {H: [46, 70], t: -96, K: {th: 0, sh: 95}, Wr: [42, 74]}, k1: {H: [46, 70], t: -96, K: {th: -4, sh: -4}, Wr: [42, 74]}},
  legcurl: {hl: 'legs', props: ['seat', 'backrestUp'], ep: 'down', k0: {H: [46, 70], t: -100, K: {th: 0, sh: 0}, Wr: [42, 74]}, k1: {H: [46, 70], t: -100, K: {th: 0, sh: 108}, Wr: [42, 74]}},
  legcurlLie: {hl: 'legs', props: ['benchLong'], ep: 'down', k0: {H: [62, 74], t: 180, K: {th: 2, sh: 2}, Wr: [26, 82]}, k1: {H: [62, 74], t: 180, K: {th: 2, sh: -112}, Wr: [26, 82]}},
  kick: {hl: 'hips', props: ['post'], ep: 'down', k0: {H: [58, 64], t: -78, F: [61, 104], F2: [56, 104], Wr: [84, 54]}, k1: {H: [58, 64], t: -74, F: [61, 104], F2: [24, 84], Wr: [84, 54]}},
  crunch: {hl: 'core', kp: 'up', ep: 'tback', k0: {H: [62, 97], t: 182, F: [86, 104], wrT: [-4, -3]}, k1: {H: [62, 97], t: 214, F: [86, 104], wrT: [-4, -3]}},
  legraise: {hl: 'core', props: ['pullbar'], k0: {H: [60, 58], t: -90, K: {th: 92, sh: 90}, wr: [0, -26]}, k1: {H: [60, 58], t: -94, K: {th: -2, sh: 2}, wr: [0, -26]}},
  calf: {hl: 'legs', k0: {...STAND, wr: [1, 27], toeAt: [67, 104]}, k1: {H: [58, 57], t: -90, F: [61, 98], wr: [1, 27], toeAt: [67, 104]}},
  plank: {hl: 'core', ep: 'down', toe: true, k0: {H: [62, 92], t: 180, F: [102, 101], Wr: [48, 103]}, k1: {H: [62, 90], t: 179, F: [102, 101], Wr: [48, 103]}},
};

/* ---------- позы, вид спереди ----------
   a — угол рук от вертикали (наружу), e — сгиб в локте, lg — угол ноги наружу; seat — сидя (бёдра к зрителю) */
const FRONT = {
  raise: {hl: 'arms', bar: true, k0: {a: 10, e: 8, lg: 0}, k1: {a: 86, e: 14, lg: 0}},
  yraise: {hl: 'arms', bar: true, k0: {a: 18, e: 4, lg: 0}, k1: {a: 145, e: 4, lg: 0}},
  abduct: {hl: 'hips', seat: true, k0: {a: 14, e: 0, lg: 6}, k1: {a: 14, e: 0, lg: 62}},
  legside: {hl: 'hips', one: true, k0: {a: 30, e: 10, lg: 0}, k1: {a: 30, e: 10, lg: 36}},
};

// какое движение показывать: сначала по названию, иначе по главной мышце
const RULES = [
  [/икр|носк|calf/i, 'calf'], [/планк|plank/i, 'plank'],
  [/разведени[ея] (на ягод|ног)|абдук|сведени[ея] ног|аддук/i, 'abduct'],
  [/(отведени[ея]|мах[иа]?) (ноги )?(в сторону|вбок)/i, 'legside'],
  [/отведени[ея] (ноги )?назад|кикбек|скорпион|мах[иа]? ног/i, 'kick'],
  [/болгар|сплит/i, 'bulgarian'], [/выпад|зашагив/i, 'lunge'],
  [/мост|thrust|тяга бедр/i, 'bridge'],
  [/гиперэкст/i, 'hyper'],
  [/румын|станов|good morning|наклон со штанг|тяга на прямых/i, 'hinge'],
  [/разгибани[ея] ног|leg ext/i, 'legext'], [/сгибани[ея] (голен|ног)\S* леж/i, 'legcurlLie'], [/сгибани[ея] (голен|ног)|leg curl/i, 'legcurl'],
  [/жим ног|жим одной ног|leg press/i, 'legpress'],
  [/присед|гакк|хакк|hack/i, 'squat'],
  [/подъ[её]м\S* ног|подъ[её]м\S* колен/i, 'legraise'],
  [/скручив|пресс|молитв|crunch/i, 'crunch'],
  [/подтяг|верхн\S* блок|вертикальн|pull-?up|pulldown/i, 'pulldown'],
  [/тяга (гантел|штанг)|в наклоне|bent/i, 'bentrow'],
  [/тяга|нижн\S* блок|row|face pull/i, 'row'],
  [/трицепс|французск|разгибани[ея] рук|отжимани[ея] (узко|на брус|от скам)/i, 'triceps'],
  [/бицепс|сгибани[ея] рук|молот|curl/i, 'curl'],
  [/y-подъ|y-raise/i, 'yraise'],
  [/боков|мах|подъ[её]м (гантел|рук)|разведени|отведени/i, 'raise'],
  [/жим .*(сто|над|вверх|сид)|армейск|швунг|overhead/i, 'ohp'],
  [/отжиман|push-?up/i, 'pushup'],
  [/жим|бабочк|сведени|кроссовер|пуловер|bench/i, 'bench'],
];
const BY_MUSCLE = {quads: 'squat', glutes: 'bridge', gmed: 'abduct', hams: 'hinge', adductors: 'abduct', calves: 'calf', chest: 'bench', lats: 'pulldown', midback: 'row', traps: 'row', erectors: 'hyper',
  frontdelt: 'ohp', sidedelt: 'raise', reardelt: 'row', biceps: 'curl', triceps: 'triceps', abs: 'crunch', obliques: 'crunch'};
export function patternOf(name, m = {}) {
  for (const [re, p] of RULES) if (re.test(name)) return p;
  const top = Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  return (top && BY_MUSCLE[top[0]]) || 'squat';
}

/* ---------- геометрия ---------- */
const rad = d => d * Math.PI / 180;
const v = (p, a, l) => [p[0] + l * Math.cos(rad(a)), p[1] + l * Math.sin(rad(a))];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const DIR = {up: [0, -1], down: [0, 1], fwd: [1, 0], back: [-1, 0]};
// двухзвенная обратная кинематика: из двух положений сустава берём то, что ближе к pref
function ik(A, T, l1, l2, pref) {
  const dx = T[0] - A[0], dy = T[1] - A[1], d0 = Math.hypot(dx, dy) || 1e-6;
  const d = Math.min(Math.max(d0, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01), base = Math.atan2(dy, dx);
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const J1 = [A[0] + l1 * Math.cos(base + a), A[1] + l1 * Math.sin(base + a)], J2 = [A[0] + l1 * Math.cos(base - a), A[1] + l1 * Math.sin(base - a)];
  const dot = J => (J[0] - A[0]) * pref[0] + (J[1] - A[1]) * pref[1];
  const J = dot(J1) >= dot(J2) ? J1 : J2, ang = Math.atan2(T[1] - J[1], T[0] - J[0]);
  return [J, [J[0] + l2 * Math.cos(ang), J[1] + l2 * Math.sin(ang)]]; // кисть/стопа — не дальше, чем дотягивается конечность
}

function sidePose(k, cfg) {
  const H = k.H, tn = k.t, S = v(H, tn, L.torso), N = v(S, tn, L.neck * 0.5), He = v(S, tn, L.neck + 2);
  const front = [Math.cos(rad(tn + 90)), Math.sin(rad(tn + 90))], back = [-front[0], -front[1]];
  const pref = (key, def) => (key === 'tfront' ? front : key === 'tback' ? back : DIR[key || def]);
  let Wt = k.Wr || (k.wr ? add(S, k.wr) : null);
  if (!Wt && k.wrT) { const al = [-Math.cos(rad(tn)), -Math.sin(rad(tn))]; Wt = [S[0] + al[0] * k.wrT[0] + front[0] * k.wrT[1], S[1] + al[1] * k.wrT[0] + front[1] * k.wrT[1]]; }
  const [E, Wr] = ik(S, Wt, L.ua, L.fa, pref(cfg.ep, 'back'));
  let K, F;
  if (k.K) { K = v(H, k.K.th, L.th); F = v(K, k.K.sh, L.sh); }
  else [K, F] = ik(H, k.F, L.th, L.sh, pref(cfg.kp, 'fwd'));
  let K2 = K, F2 = F;
  if (k.F2) [K2, F2] = ik(H, k.F2, L.th, L.sh, pref(cfg.kp2 || cfg.kp, 'fwd'));
  // стопа: перпендикулярно голени вперёд; «на носках» — почти по линии голени; у подъёма на носки носок закреплён
  const toeOf = (Kn, Fn, tip) => {
    if (k.toeAt) return k.toeAt;
    const a = Math.atan2(Fn[1] - Kn[1], Fn[0] - Kn[0]) * 180 / Math.PI;
    return v(Fn, tip ? a + (Fn[0] >= Kn[0] ? 40 : -40) : a - 90, L.foot);
  };
  const T = toeOf(K, F, cfg.toe), T2 = k.F2 ? toeOf(K2, F2, cfg.toe2 || cfg.toe) : T;
  return {H, S, N, He, E, Wr, K, F, K2, F2, T, T2};
}

function frontPose(k, cfg) {
  const cx = 60, hipY = cfg.seat ? 74 : 62, sY = hipY - L.torso, He = [cx, sY - 9];
  const SL = [cx - 9, sY], SR = [cx + 9, sY], HL = [cx - 5, hipY], HR = [cx + 5, hipY];
  const arm = (S, sgn) => { const a = 90 + sgn * k.a, E = v(S, a, L.ua), W = v(E, a + sgn * k.e * (k.a > 90 ? -1 : 1), L.fa); return [E, W]; };
  const [EL, WL] = arm(SL, 1), [ER, WR] = arm(SR, -1);
  let KL, FL, KR, FR;
  if (cfg.seat) { // сидя: бёдра направлены к зрителю — короткие, голени вниз
    KL = v(HL, 90 + k.lg, 13); KR = v(HR, 90 - k.lg, 13); FL = [KL[0], KL[1] + L.sh]; FR = [KR[0], KR[1] + L.sh];
  } else {
    const l = cfg.one ? 2 : k.lg;
    KL = v(HL, 90 + l, L.th); FL = v(KL, 90 + l, L.sh);
    KR = v(HR, 90 - k.lg, L.th); FR = v(KR, 90 - k.lg, L.sh);
  }
  return {He, SL, SR, HL, HR, EL, WL, ER, WR, KL, FL, KR, FR};
}

const ease = x => (1 - Math.cos(Math.PI * x)) / 2;
function lerpK(a, b, f) {
  if (Array.isArray(a)) return a.map((x, i) => x + (b[i] - x) * f);
  if (a && typeof a === 'object') { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b || {})])) o[key] = lerpK(a[key] ?? b[key], b?.[key] ?? a[key], f); return o; }
  return typeof a === 'number' ? a + ((b ?? a) - a) * f : a;
}
function frames(cfg, poseFn, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(poseFn(lerpK(cfg.k0, cfg.k1, ease(i / n)), cfg));
  return out.concat(out.slice(1, -1).reverse()); // туда и обратно
}

/* ---------- SVG ---------- */
const r1 = x => Math.round(x * 10) / 10;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function painter(F, dur, still) {
  const mid = F[Math.floor(F.length / 2)];
  const vals = (pt, i) => F.map(f => r1(f[pt][i])).join(';') + ';' + r1(F[0][pt][i]);
  const an = (attr, pt, i) => `<animate attributeName="${attr}" dur="${dur}s" repeatCount="indefinite" values="${vals(pt, i)}"/>`;
  const seg = (a, b, cls) => still ? `<line class="${cls}" x1="${r1(mid[a][0])}" y1="${r1(mid[a][1])}" x2="${r1(mid[b][0])}" y2="${r1(mid[b][1])}"/>`
    : `<line class="${cls}" x1="${r1(F[0][a][0])}" y1="${r1(F[0][a][1])}" x2="${r1(F[0][b][0])}" y2="${r1(F[0][b][1])}">${an('x1', a, 0)}${an('y1', a, 1)}${an('x2', b, 0)}${an('y2', b, 1)}</line>`;
  const dot = (pt, r, cls) => still ? `<circle class="${cls}" r="${r}" cx="${r1(mid[pt][0])}" cy="${r1(mid[pt][1])}"/>`
    : `<circle class="${cls}" r="${r}" cx="${r1(F[0][pt][0])}" cy="${r1(F[0][pt][1])}">${an('cx', pt, 0)}${an('cy', pt, 1)}</circle>`;
  return {seg, dot};
}
// неподвижные снаряды и опоры
const PROPS = {
  bench: '<rect class="fg-p" x="26" y="78" width="58" height="6" rx="3"/><line class="fg-p2" x1="36" y1="84" x2="36" y2="104"/><line class="fg-p2" x1="74" y1="84" x2="74" y2="104"/>',
  benchLong: '<rect class="fg-p" x="18" y="77" width="70" height="6" rx="3"/><line class="fg-p2" x1="28" y1="83" x2="28" y2="104"/><line class="fg-p2" x1="78" y1="83" x2="78" y2="104"/>',
  benchBack: '<rect class="fg-p" x="14" y="83" width="26" height="6" rx="3"/><line class="fg-p2" x1="27" y1="89" x2="27" y2="104"/>',
  seat: '<rect class="fg-p" x="30" y="73" width="34" height="6" rx="3"/><line class="fg-p2" x1="47" y1="79" x2="47" y2="104"/>',
  backrest: '<line class="fg-p" x1="20" y1="72" x2="46" y2="91"/><line class="fg-p2" x1="40" y1="92" x2="40" y2="104"/>',
  backrestUp: '<line class="fg-p" x1="35" y1="70" x2="31" y2="38"/>',
  kneepad: '<rect class="fg-p" x="60" y="61" width="12" height="5" rx="2.5"/>',
  hyperpad: '<line class="fg-p" x1="24" y1="104" x2="66" y2="76"/>',
  pullbar: '<line class="fg-p" x1="36" y1="5" x2="84" y2="5"/>',
  footplate: '<line class="fg-p" x1="84" y1="74" x2="84" y2="96"/>',
  cableFwd: '<line class="fg-p2" x1="110" y1="56" x2="110" y2="104"/>',
  post: '<line class="fg-p" x1="90" y1="40" x2="90" y2="104"/>',
};
// снаряды, которые двигаются вместе с телом
function moving(cfg, F, seg) {
  const has = p => (cfg.props || []).includes(p);
  let s = '';
  if (has('sled')) { for (const f of F) { f.P1 = add(f.F, [-8, -8]); f.P2 = add(f.F, [7, 7]); } s += seg('P1', 'P2', 'fg-p'); }
  if (has('cableUp')) { for (const f of F) f.CU = [46, 2]; s += seg('CU', 'Wr', 'fg-c'); }
  if (has('cableTop')) { for (const f of F) f.CT = [78, 2]; s += seg('CT', 'Wr', 'fg-c'); }
  if (has('cableFwd')) { for (const f of F) f.CF = [110, 58]; s += seg('CF', 'Wr', 'fg-c'); }
  return s;
}

export function figureSVG(name, m, dur = 2.8) {
  const key = patternOf(name, m), still = reduced();
  if (FRONT[key]) return frontSVG(FRONT[key], dur, still);
  const cfg = P[key], F = frames(cfg, sidePose), {seg, dot} = painter(F, dur, still);
  const hl = cfg.hl, on = part => (hl === part || (hl === 'hips' && part === 'legs') ? 'fg-on' : 'fg-b');
  const props = (cfg.props || []).map(p => PROPS[p] || '').join('');
  const legs2 = cfg.k0.F2 ? seg('H', 'K2', 'fg-far ' + on('legs')) + seg('K2', 'F2', 'fg-far ' + on('legs')) + seg('F2', 'T2', 'fg-far ' + on('legs')) : '';
  return `<svg class="mnq" viewBox="0 0 120 112" role="img" aria-label="Схема движения"><line class="fg-fl" x1="4" y1="${FLOOR + 1.5}" x2="116" y2="${FLOOR + 1.5}"/>${props}${moving(cfg, F, seg)}
    ${legs2}${seg('H', 'S', hl === 'core' ? 'fg-on' : 'fg-b')}${seg('S', 'N', 'fg-b')}
    ${seg('H', 'K', on('legs'))}${seg('K', 'F', on('legs'))}${seg('F', 'T', on('legs'))}
    ${seg('S', 'E', on('arms'))}${seg('E', 'Wr', on('arms'))}
    ${dot('H', 3.6, 'fg-j')}${dot('He', 6.5, 'fg-h')}${cfg.bar ? dot(cfg.bar, 3.4, 'fg-w') : ''}</svg>`;
}

function frontSVG(cfg, dur, still) {
  const F = frames(cfg, frontPose), {seg, dot} = painter(F, dur, still), hl = cfg.hl;
  const arm = hl === 'arms' ? 'fg-on' : 'fg-b', leg = hl === 'hips' ? 'fg-on' : 'fg-b', legL = cfg.one ? 'fg-b' : leg;
  const seat = cfg.seat ? '<rect class="fg-p" x="38" y="76" width="44" height="6" rx="3"/><line class="fg-p2" x1="60" y1="82" x2="60" y2="104"/>' : '';
  return `<svg class="mnq" viewBox="0 0 120 112" role="img" aria-label="Схема движения, вид спереди"><line class="fg-fl" x1="4" y1="${FLOOR + 1.5}" x2="116" y2="${FLOOR + 1.5}"/>${seat}
    ${seg('SL', 'SR', 'fg-b')}${seg('HL', 'HR', 'fg-b')}${seg('SL', 'HL', 'fg-b')}${seg('SR', 'HR', 'fg-b')}
    ${seg('HL', 'KL', legL)}${seg('KL', 'FL', legL)}${seg('HR', 'KR', leg)}${seg('KR', 'FR', leg)}
    ${seg('SL', 'EL', arm)}${seg('EL', 'WL', arm)}${seg('SR', 'ER', arm)}${seg('ER', 'WR', arm)}
    ${dot('He', 6.5, 'fg-h')}${cfg.bar ? dot('WL', 3, 'fg-w') + dot('WR', 3, 'fg-w') : ''}</svg>`;
}
export const PATTERNS = [...Object.keys(P), ...Object.keys(FRONT)];
export const _poses = {P, FRONT, sidePose, frontPose, lerpK};
