# Сверка открытых Issues с кодом · 19.12.2026

> Архив: рабочая запись на дату документа, не действующее правило. Ветки, номера запусков и статусы внутри могли устареть. Актуальные документы — в [карте документации](../README.md).

База: develop 9701614 + PR #215 (3effccd). Только чтение кода, модульные тесты по файлам.
E2E здесь не запускались: ссылка на e2e означает, что сценарий есть в дереве, а не что он прошёл сейчас.
«Код готов» не означает приёмку: Done и закрытие Issue — после проверки Dot, решения владельца и выкладки в `main` (AGENTS.md, раздел Backlog).

Обозначения: **код** — критерий реализован и покрыт тестом; **частично** — указано, чего нет; **решение** — нужен ответ владельца; **проверка** — ручная или на устройстве.

## U1 #142 · U2 #143

| ID | Состояние | Основание | Чего не хватает |
|---|---|---|---|
| UX-01, TD-03 | код, принято 14.12 | `tokens.css`, `v2/ds.css`, `foundation.spec.js`, `v2-style.test.js` | — |
| UX-02 | код | `v2/shell.js`, `shell.spec.js`, `navigation-regression.spec.js`, `manual-draft-concurrent-tabs.spec.js` | Решение по проверке Dot (#167); жест «назад» на устройствах |
| UX-22 | частично | `onboard.js`, `onboarding-return.spec.js`, `diary-mode.spec.js` | Нет тестов пустых состояний «Прогресс → Общий», «Мышцы», «Замеры», программы; путь «перенос данных» из SPEC связан с SEO-07 (вне сборки) |
| TD-02 | частично | `css-layers.test.js`, новый CSS в `assets/css/v2/` | 40 селекторов заданы и в `main.css`, и в `v2/`; нужен разбор, автопроверки дублей нет |
| UX-03 | частично | `overview-ui.js`, `today-*.spec.js` | Нет состояния Q3 «День отдыха» при явном назначении — нужна отметка в модели программы (решение) |
| UX-04, UX-05, UX-06, UX-19 | код | `live-ui.js`, `v2/journal-*`, `library-ui.js`; `ux04-workout.spec.js`, `journal-*.spec.js`, `exercise-library-families.spec.js` | Приёмка |
| UX-07 | частично | `journal-calendar-empty-date.spec.js`, `ux07-metadata-edit.spec.js` | Нет теста пересчёта итогов на экране после сохранения |
| TR-02 | частично | `live-ui.js` (правка после явного выбора, отмена), `ux04-workout.spec.js` | Правятся только вес и повторы; входят ли вариант, оборудование, резинка, число гантелей — решение |
| TR-03, TR-05 | код | `completed-sets.test.js`, `training-preferences.test.js` | TR-03 в реестре «Предложение» — решение; TR-05: тест не проверяет, что после сброса предлагается общее время |

## U3 #144 · U4 #145

| ID | Состояние | Основание | Чего не хватает |
|---|---|---|---|
| UX-08, UX-09 | код | `program-ui.js`, `program-overview.spec.js`, `program-review-source.spec.js`, `files-final.spec.js` | Приёмка |
| UX-10 | частично | `program.js` `planFact`, `planfact.test.js`, `dot-final.spec.js` | Перевыполнение не выделено: план 3×10, факт 5×12 → «по плану», объём урезан до плана. «Сверх плана» — только для упражнений вне плана. Определение — решение |
| TR-11 | код в объёме U3 | `program-schedule.js` `completeProgramSlot`, `program-schedule.spec.js` | Вход из карточки тренировки отложен (Н10) — решение, закрывает ли это TR-11 |
| UX-11, UX-12, UX-13, UX-15, UX-17, UX-18 | код | `progress-overview-period.spec.js`, `audit4.test.js`, `goal-strength.test.js`, `wellness*.spec.js`, `sport-*-summary.spec.js` | Приёмка; выборочная матрица размеров и языков |
| UX-14 | код после 349293b | `muscles-ui.js`, `muscles.spec.js`, `muscles-legend-i18n.test.js` | Подпись в режиме нагрузки была наполовину русской в EN/DE — исправлено |
| UX-16 | код после 3a41133 | `core.js` `stp`, `steps-ux16.test.js` | — |

## U5 #146 · U6 #147 · T1 #148 · T2 #149 · T3 #150

| ID | Состояние | Основание | Чего не хватает |
|---|---|---|---|
| UX-20 | код | `food-entry.spec.js`, `ux-profile-settings-portion.spec.js`, `food-water.spec.js` | Приёмка |
| UX-21 | частично | `backup-restore.js`, `restore-atomic.spec.js` | Удаление дневника на устройстве (Q16) отложено 19.12; e2e из #178 не перенесены |
| UX-23 | частично | `landing.spec.js`, `seo-landing-contract.spec.js` | Сверка текста лендинга с возможностями и раздел о данных из SPEC |
| UX-24 | не начато | материалы волн 0–2 в `docs/ux-ui-v2/qa/` | Сводная матрица и протокол устройств после выкладки в `main` |
| TR-01 | код | `CALCULATIONS.md` (A1-D06), `muscles.js` `itemMuscleSets`, `a1-boundaries.test.js`, `band.test.js` | Статус в реестре «Решение» устарел |
| TR-04 | код | `summary.js` `goalProgress`, `goal-strength.test.js` | — |
| TR-06, TR-07, TR-09, TR-10, PS-08 | код | `hold-duration.js`, `live-ui.js`, `program-schedule.js`, `sport-schedule.js`; `ux04-keyboard.spec.js`, `program-schedule.spec.js`, `ps08-*.spec.js` | Приёмка |
| TR-08 | код, решение | `ocr-offline.js`, `offline.spec.js` (русский и английский) | Решение по объёму и языкам |

## Мультиспорт #164 · M1 #151 · M2 #152 · M3 #153

| ID | Состояние | Основание | Чего не хватает |
|---|---|---|---|
| SP-01–07, SP-09, SP-11–15 | код | `sport-plan*.js`, `sport-records.js`, `sport-goals.js`, `swim-reference.js`; `sport-plan-editor.spec.js`, `sport-hold-compare.spec.js`, unit SP-xx | Согласование пилота (бег и ходьба или плавание), правил рекордов и ничьей, текстовых целей HIIT и кроссфита — решение |
| SP-08 | частично | `sport-plan-fact.js` | Раунды HIIT, кроссфита и единоборств отмечаются только на устройстве, без сверки с журналом |
| SP-10 | частично | `sport-records-specialized.test.js` | Нет проверки значений на фиксированной серии для ходьбы, HIIT, кроссфита, зимних видов и смешанной тренировки |

## W #154 · H1 #155 · H2 #156 · D1 #157 · S #158 · G #159 · #124 · #173

| ID | Состояние | Основание | Чего не хватает |
|---|---|---|---|
| WL-01 | частично | `recovery-facts.js` (28 дней, 7 отметок, 3 тренировки) | Утверждение методики и описание в CALCULATIONS §9 |
| WL-02, PS-09 | вне сборки | Решение владельца 19.12 (ROADMAP) | — |
| WL-03 | частично | `wellness-mood-restore.spec.js` | Проверка реальных копий — владелец |
| PS-01–06 | код | `overview-ui.js`, `diary-mode.js`, `training-preferences.js`; e2e и unit | QA-01 на реальном QA-хранилище; PS-06 — какие настройки общие |
| PS-07 | код после 3a41133 | `today-summary.js`, `today-ps07.test.js` | — |
| TD-01 #124 | частично | `app.js` 353 строки, `render` и `renderDetail` вынесены | Общий обработчик кликов, дата календаря и черновик, FAB, record/receipt; продолжается в #215 |
| TD-04, TD-08, PM-01, PM-05 | код | `tests/types/`, `project-priority.yml`, `defect-register.mjs` | — |
| TD-05 | частично | #103 дублирует правку из #215 | Закрыть #103 после слияния #215 — решение |
| TD-06 | частично | `docs/qa/DIARY-BENCHMARK.md` | Цель скорости — решение |
| TD-07 | частично | `DATA_MODEL.md` исправлен в этой сборке | Полная сверка документов после UX-24 |
| SEC-01 | частично | Правила main и develop: «Тесты», «Поиск секретов», CodeQL high+ | Проверка блокировки на тестовом PR — решение |
| SEC-02–04, PM-03, PM-06 | решение | — | Периодичность, матрица прав, учебный откат, поля Project, полномочия переходов |
| PM-02, PM-04, PM-07 | частично | `project-policy.mjs`, `release-list.mjs`, `RELEASE_POLICY.md` | Связка с Actions после PM-06; запуск на реальном теге; роли поимённо |
| TD-09 #173 | код в develop | `test-redirect.mjs`, `profiles.js` (`tb:`), `redirect.test.js`, `test-redirect.spec.js`, `pages-legacy-test-paths.test.js` | В `main` страница `/test/` ещё удаляет `t:*` — до выкладки develop → main; очистка кэшей `liat-*` отложена 19.12 |
