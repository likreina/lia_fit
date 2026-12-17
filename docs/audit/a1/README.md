# Этап A1 · сверка расчётов, производительность, импорт

База: develop `9a40f88`. Ничего не слито и PR не открыт: слияние — только после согласования с владелицей и Codex.
Реальные данные не использовались, STABLE, main, develop, PR №208 и визуальные эталоны не менялись.

## Документы

| Документ | Файл |
|---|---|
| Матрица соответствия расчётов | `01-matrix.md` |
| Реестр дефектов P0–P3 | `02-defects.md` |
| Производительность: замеры, P-1–P-5, эквивалентность кэшей | `03-performance.md` |
| Спецификация исторического импорта (реализация не начата) | `04-import-spec.md` |
| Предложение по методике D09 и D11 (на согласовании) | `05-methodology-d09-d11.md` |

## Ветки

| Ветка | В GitHub | Основа | Что внутри |
|---|---|---|---|
| `claude-duet/analytics-audit` | да | develop | эталон, сверка, генератор и замеры; D01, D07, XLSX-части D02 и D05, P-2 |
| `claude-duet/d03-nd-ambiguity` | да | analytics-audit | D03 (`exercises.js`, `engine/adapter.js`) |
| `claude-duet/d06-muscle-tonnage` | да | analytics-audit | D06 и нераспределённый тоннаж (`muscles.js`, `export.js`) |
| `claude-duet/a1-reporting` | да | analytics-audit + d03 + d06 | D05, D08, D10, предложение D09/D11, документация |
| `claude-duet/p4-date-window` | да | a1-reporting | P-4 (`date-window.js`, `summary.js`, `muscles.js`) |
| `claude-duet/d02-e1-pyramid` | нет, патч | analytics-audit | D02: `core.js`, `app.js` |
| `claude-duet/d04-warmup-tonnage` | нет, патч | analytics-audit | D04: `core.js`, `export.js` |
| `claude-duet/p1-prs-index` | нет, патч | analytics-audit | P-1: `core.js` |
| `claude-duet/p3-groups-cache` | нет, патч | analytics-audit | P-3: `core.js` |
| `claude-duet/a1-combined-check` | нет | p4 + p1 + p3 + d02 + d04 | только для совместной проверки всех изменений |

Ветки, которые меняют `core.js` или `app.js`, в GitHub не отправлены и передаются патчами — до согласования с Codex.
Все ветки есть в `claude-duet-analytics-audit.bundle` (`git clone claude-duet-analytics-audit.bundle`).

## Патчи (`patches/`)

| Патч | Применять к | Что |
|---|---|---|
| `0001`–`0004` | develop | ветка `analytics-audit` по коммитам |
| `0005-d03-nd-ambiguity` | analytics-audit | D03 |
| `0006-d04-warmup-tonnage` | analytics-audit | D04, **`core.js`** — для Codex |
| `0007-d06-muscle-tonnage` | analytics-audit | D06 |
| `0008-d02-e1-pyramid` | analytics-audit | D02, **`core.js`, `app.js`** — для Codex |
| `0009-p1-prs-index` | analytics-audit | P-1, **`core.js`** — для Codex |
| `0010-muscles-ui-unallocated` | d06 | экран «Мышцы»: нераспределённый тоннаж (файл в PR Dot) |
| `0011-d05-overview-muscles-ui-archive` | analytics-audit | экраны «Обзор», «Мышцы» без архива (файлы в PR Dot) |
| `0012-p3-groups-cache` | analytics-audit | P-3, **`core.js`** — для Codex |
| `0013-a1-reporting` | analytics-audit + 0005 + 0007 | D05, D08, D10, D09/D11, документация |
| `0014-p4-date-window` | после 0013 | P-4 |

Патчи 0005–0014 сделаны каждый от своей основы, поэтому их можно рассматривать по отдельности. Вместе подряд
(0005, 0007, 0013, 0014, 0009, 0012, 0008, 0006, 0011, 0010) они конфликтуют только в `tests/unit/a1-reconcile.test.js`
и `02-defects.md`. Для применения всего сразу — `patches/series/`: 17 коммитов поверх `analytics-audit`, конфликты уже
разрешены, `git am patches/series/*.patch` проходит без ошибок; результат проверен тестами (ниже).

## Тесты

| Файл | Что проверяет |
|---|---|
| `tests/unit/a1-reconcile.test.js` | сверка всех разделов с независимым эталоном, тесты D01–D10 |
| `tests/unit/a1-perf.test.js` | прототип индекса рекордов = `prsOf` |
| `tests/unit/a1-p1-prs-index.test.js` | P-1 = исходный алгоритм (8 тестов) |
| `tests/unit/a1-p3-groups-cache.test.js` | P-3 = исходный алгоритм (3 теста) |
| `tests/unit/a1-p4-date-window.test.js` | P-4 = фильтр, разделы не изменились (3 теста) |
| `tests/fixtures/a1/` | эталонный дневник, эталон `oracle.js`, генератор, копии исходных `prsOf` и `groups` |

Результат после `patches/series/` (все изменения вместе): 444 теста, 441 проходят, todo нет. Три файла не запускаются без пакетов
`esbuild`, `postcss`, `stylelint` (`build`, `css-layers`, `v2-style`) — как и на develop. Проверка словарей
`scripts/i18n-check.mjs` — «Словари в порядке». ESLint и e2e не запускались (пакетов нет в окружении).

Запуск:

```
node --test tests/unit/a1-*.test.js
node --expose-gc scripts/perf/a1-bench.mjs 1000,3000,10000
```

Тесты XLSX читают вложенную сборку `assets/vendor/exceljs.min.js`; часть общих тестов требует пакет `exceljs` (`npm ci`).
