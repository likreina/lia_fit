// Пороги покрытия (D-09): расчёты, программы и миграции — 95 % строк, синхронизация и сессии — 90 %,
// прочая бизнес-логика — 80 %. Модули интерфейса (*-ui.js, app.js) проверяются e2e и сюда не входят.
// Пороги вводятся постепенно: модуль ниже ориентира получает текущий уровень как нижнюю границу (BASE)
// и поднимается вместе с новыми тестами. Читает coverage/lcov.info (node --test, репортёр lcov).
import {readFileSync} from 'node:fs';

const TARGET = {
  'core.js': 95, 'program.js': 95, 'exercises.js': 95, 'live-core.js': 95, 'wellness.js': 95,
  'session.js': 90, 'sw.mjs': 90,
  'muscles.js': 80, 'nutrition.js': 80, 'cycle.js': 80, 'diary.js': 80, 'export.js': 80, 'summary.js': 80, 'quick.js': 80,
  'machines.js': 80, 'health.js': 80, 'technique.js': 80, 'recipes-db.js': 80, 'allergens.js': 80,
};
// временные нижние границы (ниже ориентира) — с объяснением
const BASE = {
  'vault.js': 35, // шифрование через WebCrypto — проверяется в e2e (storage.spec.js)
};
const lcov = readFileSync('coverage/lcov.info', 'utf8');
const files = {};
for (const rec of lcov.split('end_of_record')) {
  const sf = rec.match(/^SF:(.+)$/m); if (!sf) continue;
  const lf = +(rec.match(/^LF:(\d+)$/m)?.[1] || 0), lh = +(rec.match(/^LH:(\d+)$/m)?.[1] || 0);
  files[sf[1].split('/').pop()] = lf ? (lh / lf) * 100 : 100;
}
let bad = 0;
const rows = [];
for (const [f, min] of Object.entries({...TARGET, ...BASE})) {
  if (!(f in files)) continue;
  const v = files[f], ok = v + 1e-9 >= min;
  rows.push(`${ok ? '✓' : '✗'} ${f.padEnd(16)} ${v.toFixed(1).padStart(6)} %  (порог ${min} %)`);
  if (!ok) bad++;
}
console.log(rows.join('\n'));
if (bad) { console.error(`\nПокрытие ниже порога: ${bad}`); process.exit(1); }
console.log('\nПороги покрытия выполнены');
