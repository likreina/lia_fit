# Этап A1 · сверка расчётов, производительность, импорт

Ветка `claude-duet/analytics-audit` от develop `9a40f88`. Слияние — только после согласования с владелицей и Codex.

| Результат | Файл |
|---|---|
| Матрица соответствия расчётов | `01-matrix.md` |
| Реестр дефектов P0–P3 с воспроизведением | `02-defects.md` |
| Отчёт о производительности | `03-performance.md` |
| Спецификация исторического импорта | `04-import-spec.md` |
| Регрессионные тесты | `tests/unit/a1-reconcile.test.js`, `tests/unit/a1-perf.test.js` |
| Эталонный дневник и независимый эталон | `tests/fixtures/a1/reference-diary.js`, `oracle.js` |
| Генератор дневников и замер | `tests/fixtures/a1/synthetic.js`, `scripts/perf/a1-bench.mjs` |
| Прототип индекса рекордов (P-1) | `scripts/perf/prs-index-proposal.mjs` |

Изменённый код приложения: `assets/js/engine/credit.js` (A1-D01), `assets/js/export.js` (A1-D02, D05, D07, P-2),
`docs/architecture/CALCULATIONS.md` (§4, строка про тренажёр). `core.js`, `app.js`, хранение, синхронизация,
восстановление и идентификаторы не тронуты. С PR #209 (Codex) общих файлов нет; `export.js` меняет и #206 —
в других строках, конфликта нет.

Запуск:

```
node --test tests/unit/a1-reconcile.test.js tests/unit/a1-perf.test.js
node --expose-gc scripts/perf/a1-bench.mjs 250,1000,3000
```

Тесты, которые читают XLSX, требуют пакет `exceljs` (`npm ci`); `a1-reconcile` читает вложенную сборку
`assets/vendor/exceljs.min.js` и работает без него.
