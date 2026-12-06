// Генератор объёмной анимированной лисы: node scripts/fox.mjs → assets/img/fox*.svg
// Объём — радиальные градиенты (свет сверху-слева, тень снизу-справа), блики и мягкие тени.
// Анимация живёт внутри SVG (CSS @keyframes), поэтому работает и в <img>; при
// prefers-reduced-motion лиса стоит спокойно.
import {writeFileSync} from 'node:fs';

const defs = `<defs>
<radialGradient id="fur" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#ffc07a"/><stop offset=".45" stop-color="#ff8a2e"/><stop offset="1" stop-color="#c94f0c"/></radialGradient>
<radialGradient id="fur2" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#ffb066"/><stop offset=".55" stop-color="#f57a22"/><stop offset="1" stop-color="#b8460a"/></radialGradient>
<radialGradient id="cream" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#fffdf9"/><stop offset=".7" stop-color="#fbe9d6"/><stop offset="1" stop-color="#e9c9a8"/></radialGradient>
<radialGradient id="dark" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#5a4235"/><stop offset="1" stop-color="#17110d"/></radialGradient>
<radialGradient id="eye" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#3b2c24"/><stop offset="1" stop-color="#0c0806"/></radialGradient>
<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f3f0"/><stop offset=".45" stop-color="#b9b8b4"/><stop offset=".55" stop-color="#8f8e8a"/><stop offset="1" stop-color="#d9d8d4"/></linearGradient>
<linearGradient id="plate" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a4a48"/><stop offset=".5" stop-color="#232322"/><stop offset="1" stop-color="#0e0e0d"/></linearGradient>
<linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3a39"/><stop offset="1" stop-color="#121211"/></linearGradient>
<radialGradient id="shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#6b2a04" flood-opacity=".28"/></filter>
</defs>`;

const css = (extra = '') => `<style>
.br{animation:br 3.2s ease-in-out infinite;transform-origin:100px 182px}
.tl{animation:tl 2.6s ease-in-out infinite;transform-origin:134px 150px}
.bl{animation:bl 4.6s infinite;transform-origin:100px 70px}
.er{animation:er 5.5s ease-in-out infinite;transform-origin:142px 40px}
@keyframes br{0%,100%{transform:scale(1,1)}50%{transform:scale(1.012,.985)}}
@keyframes tl{0%,100%{transform:rotate(0)}50%{transform:rotate(-9deg)}}
@keyframes bl{0%,44%,48%,100%{transform:scaleY(1)}46%{transform:scaleY(.08)}}
@keyframes er{0%,86%,100%{transform:rotate(0)}90%{transform:rotate(-8deg)}94%{transform:rotate(3deg)}}
${extra}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

// хвост, тело, лапы — общие для всех поз
const tail = `<g class="tl"><path d="M132 156 Q190 150 180 98 Q168 128 136 130 Z" fill="url(#fur2)"/><path d="M180 98 Q186 116 172 130 Q168 112 180 98Z" fill="url(#cream)"/></g>`;
const body = `<path d="M68 184 Q60 140 74 112 L126 112 Q140 140 132 184 Z" fill="url(#fur)"/>
<path d="M84 184 Q78 150 100 134 Q122 150 116 184 Z" fill="url(#cream)"/>
<ellipse cx="84" cy="180" rx="12" ry="7" fill="url(#dark)"/><ellipse cx="116" cy="180" rx="12" ry="7" fill="url(#dark)"/>
<ellipse cx="80" cy="177" rx="4" ry="1.6" fill="#fff" opacity=".25"/><ellipse cx="112" cy="177" rx="4" ry="1.6" fill="#fff" opacity=".25"/>`;

// голова: уши, морда, глаза (моргают), нос с бликом, щёки, повязка
const head = (eyes = 'open') => `<g class="er"><path d="M140 48 L150 6 L112 30 Z" fill="url(#fur)"/><path d="M137 41 L143 17 L121 31 Z" fill="url(#dark)"/></g>
<path d="M60 48 L50 6 L88 30 Z" fill="url(#fur)"/><path d="M63 41 L57 17 L79 31 Z" fill="url(#dark)"/>
<path d="M100 22 C136 22 154 46 152 73 C150 102 125 120 100 124 C75 120 50 102 48 73 C46 46 64 22 100 22Z" fill="url(#fur)"/>
<path d="M54 80 Q76 84 100 113 Q124 84 146 80 Q140 114 100 124 Q60 114 54 80Z" fill="url(#cream)"/>
<ellipse cx="78" cy="38" rx="16" ry="7" fill="#fff" opacity=".22" transform="rotate(-18 78 38)"/>
${eyes === 'closed'
    ? `<path d="M72 72 Q80 78 88 72" stroke="#17110d" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M112 72 Q120 78 128 72" stroke="#17110d" stroke-width="3.2" fill="none" stroke-linecap="round"/>`
    : `<g class="bl"><ellipse cx="80" cy="70" rx="7.5" ry="8.5" fill="url(#eye)"/><ellipse cx="120" cy="70" rx="7.5" ry="8.5" fill="url(#eye)"/><circle cx="82.6" cy="66.6" r="2.8" fill="#fff"/><circle cx="122.6" cy="66.6" r="2.8" fill="#fff"/><circle cx="77.5" cy="73" r="1.1" fill="#fff" opacity=".7"/><circle cx="117.5" cy="73" r="1.1" fill="#fff" opacity=".7"/></g>`}
<path d="M92 96 Q100 102 108 96 Q100 89 92 96Z" fill="url(#dark)"/><ellipse cx="97.5" cy="93.6" rx="2.6" ry="1.3" fill="#fff" opacity=".55"/>
<path d="M92 104 Q100 112 108 104" stroke="#17110d" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle cx="65" cy="90" r="7" fill="#ff6b5a" opacity=".32"/><circle cx="135" cy="90" r="7" fill="#ff6b5a" opacity=".32"/>
<path d="M59 51 Q100 38 141 51 L141 60 Q100 47 59 60 Z" fill="url(#band)"/><path d="M62 52 Q100 41 138 52" stroke="#ff7a2a" stroke-width="1.6" fill="none" opacity=".9"/>`;

const arm = (x1, y1, cx, cy, x2, y2) => `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" stroke="url(#fur)" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="${x2}" cy="${y2}" r="8.5" fill="url(#fur)"/><circle cx="${x2 - 2.5}" cy="${y2 - 3}" r="2.6" fill="#fff" opacity=".28"/>`;
const barbell = (y) => `<rect x="12" y="${y - 4.5}" width="176" height="9" rx="4.5" fill="url(#metal)"/>
<rect x="14" y="${y - 21}" width="15" height="42" rx="5" fill="url(#plate)"/><rect x="30" y="${y - 15}" width="10" height="30" rx="4" fill="url(#plate)"/>
<rect x="171" y="${y - 21}" width="15" height="42" rx="5" fill="url(#plate)"/><rect x="160" y="${y - 15}" width="10" height="30" rx="4" fill="url(#plate)"/>
<rect x="16" y="${y - 19}" width="4" height="38" rx="2" fill="#fff" opacity=".18"/><rect x="173" y="${y - 19}" width="4" height="38" rx="2" fill="#fff" opacity=".18"/>`;

const svg = (inner, extraCss = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${defs}${css(extraCss)}
<ellipse cx="100" cy="188" rx="64" ry="8" fill="url(#shadow)"/>
<g class="br" filter="url(#soft)">${inner}</g></svg>
`;

// штанга: верх тела и штанга вместе «жмут» вверх-вниз
const liftCss = `.up{animation:up 2.4s cubic-bezier(.45,0,.25,1) infinite}@keyframes up{0%,100%{transform:translateY(0)}45%,60%{transform:translateY(-7px)}}`;
const lift = svg(`${tail}${body}<g class="up">${head()}${arm(80, 124, 60, 124, 54, 143)}${arm(120, 124, 140, 124, 146, 143)}${barbell(142.5)}</g>`, liftCss);

const waveCss = `.wv{animation:wv 1.4s ease-in-out infinite;transform-origin:124px 124px}@keyframes wv{0%,100%{transform:rotate(0)}50%{transform:rotate(-18deg)}}`;
const wave = svg(`${tail}${body}${head()}${arm(80, 124, 66, 140, 70, 156)}<g class="wv">${arm(120, 124, 148, 110, 156, 82)}</g>`, waveCss);

const thinkCss = `.q{animation:q 2.8s ease-in-out infinite}@keyframes q{0%,100%{transform:translateY(0);opacity:.9}50%{transform:translateY(-6px);opacity:1}}`;
const think = svg(`${tail}${body}${head()}${arm(80, 124, 66, 140, 70, 156)}${arm(120, 124, 132, 120, 112, 112)}
<g class="q"><circle cx="170" cy="40" r="16" fill="#fff" stroke="#e3e2de" stroke-width="1.5"/><text x="170" y="47" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="20" fill="#ff5f1f">?</text><circle cx="152" cy="62" r="4" fill="#fff" stroke="#e3e2de"/></g>`, thinkCss);

const partyCss = `.cf{animation:cf 2.2s linear infinite}.cf:nth-child(2n){animation-duration:2.8s;animation-delay:-.7s}.cf:nth-child(3n){animation-duration:3.2s;animation-delay:-1.4s}
@keyframes cf{0%{transform:translateY(-20px) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(70px) rotate(220deg);opacity:0}}
.ar{animation:ar 1.2s ease-in-out infinite;transform-origin:100px 124px}@keyframes ar{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}`;
const conf = [[30, 20, '#ff5f1f'], [60, 6, '#0b0b0b'], [150, 12, '#ff9a52'], [176, 26, '#b9b8b4'], [96, 2, '#ff5f1f'], [128, 16, '#0b0b0b']]
  .map(([x, y, c]) => `<rect class="cf" x="${x}" y="${y}" width="6" height="10" rx="1.5" fill="${c}" style="transform-box:fill-box;transform-origin:center"/>`).join('');
const party = svg(`<g>${conf}</g>${tail}${body}${head()}<g class="ar">${arm(80, 124, 58, 104, 52, 74)}${arm(120, 124, 142, 104, 148, 74)}</g>`, partyCss);

const foodCss = `.bw{animation:bw 2.6s ease-in-out infinite}@keyframes bw{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}`;
const food = svg(`${tail}${body}${head()}<g class="bw"><path d="M64 140 Q100 176 136 140 Z" fill="url(#cream)"/><ellipse cx="100" cy="140" rx="36" ry="7" fill="#e9c9a8"/>
<circle cx="88" cy="134" r="8" fill="#ff5f1f"/><circle cx="104" cy="131" r="9" fill="#7fb24a"/><circle cx="116" cy="136" r="7" fill="#ffcf4d"/><circle cx="86" cy="131" r="2.2" fill="#fff" opacity=".5"/>
${arm(80, 124, 66, 132, 66, 142)}${arm(120, 124, 134, 132, 134, 142)}</g>`, foodCss);

const sleepCss = `.z{animation:z 3s ease-in-out infinite}.z2{animation-delay:-1s}.z3{animation-delay:-2s}@keyframes z{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(14px,-26px);opacity:0}}
.br{animation-duration:4.4s}`;
const sleep = svg(`${tail}${body}${head('closed')}${arm(80, 124, 66, 140, 70, 156)}${arm(120, 124, 134, 140, 130, 156)}
<g font-family="Arial,sans-serif" font-weight="700" fill="#0b0b0b"><text class="z" x="150" y="44" font-size="16">z</text><text class="z z2" x="160" y="32" font-size="12">z</text><text class="z z3" x="168" y="22" font-size="9">z</text></g>`, sleepCss);

const out = {'fox.svg': lift, 'fox-lift.svg': lift, 'fox-wave.svg': wave, 'fox-think.svg': think, 'fox-party.svg': party, 'fox-food.svg': food, 'fox-sleep.svg': sleep};
for (const [f, s] of Object.entries(out)) { writeFileSync(new URL(`../assets/img/${f}`, import.meta.url), s); console.log(f, s.length); }
