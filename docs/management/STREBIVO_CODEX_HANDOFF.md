# STREBIVO · Передача Codex — 16 декабря 2026, Минск

## Передача Claude Duet · [Draft #207](https://github.com/likreina/lia_fit/pull/207)

Сравнение regression/spec.test.mjs из strebivo-audit.zip на d555652 и кандидате с F1/F3 дало одинаковый статус каждого из 20 тестов. PASS R6 и R14. FAIL R1–R5, R7–R13, R15–R19 (18 тестов). Это исходный уровень для Claude, не допуск к выпуску.

- core.js совпадает с develop. В report.js добавлен параметр footer, в program-report-copy.js — тексты отчёта. Согласовать изменения этих интерфейсов перед интеграцией.
- live-ui.js обновляет шаг веса без пересоздания формы. В app.js изменены синхронизация и восстановление ID. Не переносить старые версии модулей целиком.
- github.js дочитывает Git Blob по SHA из Contents, проверяет размер и SHA. large-diary.js хранит большой подтверждённый снимок в IndexedDB, незавершённые операции остаются локально. Тесты не доказывают предел PUT GitHub. Проверка на живом QA ещё нужна.
- backup-ids.js резервирует явные ID и разделяет совпадения по дате без миграции существующих данных. Утраченные записи не восстанавливает. Полная замена пока опасна, проверять только на искусственных данных.
- Локально 10/10 tests/unit/large-diary.test.js, 6/6 Chromium desktop/mobile (F1, F3 и шаг веса). Для ручной проверки отключить сеть после загрузки большого дневника, изменить запись, перезагрузить, вернуть сеть и сверить обе записи на втором клиенте. У двух тренировок за дату из старой копии изменить вес первой, удалить её и проверить вторую после перезапуска.

## Единая сборка UX/UI 2.0 · 16 декабря

Кандидат `codex/ux2-candidate` от `develop d555652`. Только изолированный TEST с искусственными записями. Владелец интеграции — Codex. Dot проводит независимую приёмку по назначению. До решения владельца выпуск и слияния остановлены.

- Один маршрутизатор и история навигации в `assets/js/v2/shell.js` из линии №167 → №174. Из №188 взяты сводные UI-модули, из актуального №174 сохранены фокус, доступность, поведение при сворачивании и цели нажатия. Объединены №180–187 и №191, учтены проверки из архива 416691d. CI, зависимости и эталоны взяты из develop.
- Журнал и черновики — №196/202, №198, №199/204. Архив №204 дополнительно защищает повтор из журнала и «Записать формой». Справочник использует защиту варианта из v2. Архив №188 проверен по дереву, подпись 11+ уже в сводной версии.
- Программы — №189/192, №195 и локализация №184/206. У истории вариантов единая видимая подпись №195. Период и представления прогресса — №193/201/203. Питание, замеры и добавки — №182/190/200.
- Claude Duet ведёт диагностику логики и производительности отдельно. Модули core.js, session.js, nutrition.js и program.js сохранены из develop. Изменения представления, фильтрации, отчётов и редактора проверять на точной версии кандидата. Не публиковать параллельную реализацию. Передавать воспроизведения без данных владельца.
- P0 №176/178 заблокирован. Обе ветки исключены. Прежнее восстановление develop остаётся опасным. Не выбирать файлы для замены дневника. Допуск требует атомарной записи снимка с очередью, контроля старых клиентов и сверки несинхронизированных правок. №171, №194 и служебные обновления идут отдельно. Ручные QA-01–06 и визуальное согласование остаются открытыми.

### Ручная приёмка

Открыть изолированное превью в чистом профиле через `/app/?demo`. Не вводить ключи. Сверить SHA в version.json. Проверить 320 и 390 px, планшет и компьютер в светлой и тёмной темах. Для каждой ошибки записать маршрут, язык, ширину, шаги и обезличенный снимок.

1. Открыть «Сегодня», план и активную тренировку. Переключить режим, свернуть, перейти в питание и вернуться. Сверить подходы и таймер.
2. Выбрать месяц и период журнала. Из карточки вернуться назад. Проверить фильтр и прокрутку. Проверить повтор, добавление из справочника и форму дня с незавершённым вводом на локальном TEST с заглушкой.
3. В программах проверить следующий день, раскрытие истории и локализацию отчёта. На искусственной таблице изменить неделю, отменить, остаться, затем выйти без сохранения. План не должен создаваться.
4. В прогрессе сменить период, спорт и зал. Проверить подпись рабочего веса для 11+ повторов. В питании открыть недавние продукты, замеры и добавки. Проверить отмену, Esc и возврат фокуса.
5. Сценарии записи и конфликта выполнять только на синтетике с заглушкой. Не считать демо доказательством синхронизации.



Это снимок состояния проекта, не решение о слиянии. Разработка Dot остановлена. Служебная ветка не является базой для продукта. Базы на момент инвентаризации: `develop d555652617004a927d2ee2cdd07635ecfc52392e`, `main 5ededd72758fb159e8ff2b3fa0d53b74f58cae57`.

[Актуализированный backlog](../product/BACKLOG.md) · [Последний рабочий журнал Dot](AGENT_TASKS.md) · [Живой список PR GitHub](https://github.com/likreina/lia_fit/pulls) · [Сохранённые деревья и локальные SHA](STREBIVO_ARCHIVE_REFS.md)

## Открытые продуктовые PR

Head и base относятся к моменту передачи; Draft не означает готовность. Список ниже включает открытые PR UX/SEO и связанный тестовый dependency update с номерами ≥167; полный список, включая старые Dependabot, на странице GitHub.

| PR | Заголовок | Head SHA | Ветка | Base | Статус |
|---|---|---|---|---|---|
| [#206](https://github.com/likreina/lia_fit/pull/206) | UX‑10: локализация отчёта программы без зависимости от каркаса | `9ae99103c30f484364c9c85b8f410531c408c404` | `dot/ux10-program-copy-standalone` | `develop` | Draft |
| [#204](https://github.com/likreina/lia_fit/pull/204) | Справочник · защита незавершённого черновика тренировки | `4f830ad56bf94d3b679187f2325ffc315ade2700` | `dot/ux19-protect-draft-from-library` | `dot/ux-v2-integrated-preview` | Draft |
| [#203](https://github.com/likreina/lia_fit/pull/203) | UX-12 · Силовые: данные выбранного зала и сортировка | `616f562639329dcddc68233af610cfd635bc5075` | `dot/ux12-strength-sorting-and-conditions` | `dot/ux11-shared-progress-period` | Draft |
| [#202](https://github.com/likreina/lia_fit/pull/202) | UX-06 · Пустой календарь и названия тренировок | `dfb27ffcaec6f82b9df7ab6d98e12a3c6fc35a17` | `dot/ux06-calendar-archive-guidance` | `dot/ux05-mobile-period-sheet` | Draft |
| [#201](https://github.com/likreina/lia_fit/pull/201) | UX-18 · Карточка бега по архиву 05 | `91c8f4fb6e3d3daf94432c1e9fe9e7f3ea3decea` | `dot/ux18-running-period-summary` | `dot/ux11-shared-progress-period` | Draft |
| [#200](https://github.com/likreina/lia_fit/pull/200) | Профиль · лист добавок по архиву 06 | `ab1cd08c44f349ad610cf9c319b2ed10580867e7` | `dot/profile06-supplement-sheet` | `dot/wellness-ux15-17-20` | Draft |
| [#199](https://github.com/likreina/lia_fit/pull/199) | UX-19 · Поиск упражнений по семействам и синонимам | `d27e7438257ec53239f53d9d58f9f01366f7e001` | `dot/ux19-exercise-family-search` | `dot/ux-v2-integrated-preview` | Draft |
| [#198](https://github.com/likreina/lia_fit/pull/198) | UX-07 · Не терять данные при правке даты или заметки | `bdba4eeb2c39f9ad21a78bd5e7cf30fa6d0e136f` | `dot/ux07-preserve-workout-edits` | `dot/ux-v2-integrated-preview` | Draft |
| [#196](https://github.com/likreina/lia_fit/pull/196) | UX-05 · Период журнала в мобильном нижнем листе | `436401ab5028583f2f5aab055d8909420d324dfb` | `dot/ux05-mobile-period-sheet` | `dot/ux-v2-integrated-preview` | Draft |
| [#195](https://github.com/likreina/lia_fit/pull/195) | UX-10 · Доступная история вариантов в отчёте | `39afcacf60d7e01848782472d196e2726999a290` | `dot/ux10-variant-disclosure` | `dot/ux-v2-integrated-preview` | Draft |
| [#194](https://github.com/likreina/lia_fit/pull/194) | Bump @playwright/test from 1.65.2 to 1.66.0 in the dev group | `df5a8ca914ab59fd9071ac390b116a7ad9a86e67` | `dependabot/npm_and_yarn/develop/dev-8f1c4a548e` | `develop` | Открыт |
| [#193](https://github.com/likreina/lia_fit/pull/193) | UX‑11: единый период и фильтр спорта в «Прогрессе» | `31ebe97c5cf2a429940c11f0e044418029cc4b52` | `dot/ux11-shared-progress-period` | `dot/ux-v2-integrated-preview` | Draft |
| [#192](https://github.com/likreina/lia_fit/pull/192) | UX‑09: Сопоставление источника и редактируемой программы | `3b7c976c092f46a058075c104c2c8b050573f9a9` | `dot/ux09-import-review-source` | `dot/ux08-program-overview` | Draft |
| [#191](https://github.com/likreina/lia_fit/pull/191) | UX/UI: планшетная навигация, карточка недели и позиция журнала | `705cea2564dbc17f14e78dd04cb5726160f00279` | `dot/ux-v2-preview-polish` | `dot/ux-v2-integrated-preview` | Draft |
| [#190](https://github.com/likreina/lia_fit/pull/190) | UX‑20: Недавние, Мои и Рецепты при вводе еды | `078aed1544efe70bf99bec631196fd6b934fed82` | `dot/ux20-offline-food-chooser` | `dot/wellness-ux15-17-20` | Draft |
| [#189](https://github.com/likreina/lia_fit/pull/189) | UX‑08: Следующая тренировка и сводка программы по архиву | `1fbc7b46ab2637c3175feadc525ec6266e199a0c` | `dot/ux08-program-overview` | `dot/ux03-today-plan-sheet` | Draft |
| [#188](https://github.com/likreina/lia_fit/pull/188) | UX/UI 2.0: сводная сборка для изолированного TEST-превью | `024065f584a6c3a1a28e3c5c4f13dd28d57cd9fa` | `dot/ux-v2-integrated-preview` | `develop` | Draft |
| [#187](https://github.com/likreina/lia_fit/pull/187) | UX‑03: Лист плана тренера с экрана «Сегодня» | `dd9fdafe4eefc9cc7ea47ae2d0b12bbad7bfd8fb` | `dot/ux03-today-plan-sheet` | `dot/ux04-active-workout-archive` | Draft |
| [#186](https://github.com/likreina/lia_fit/pull/186) | UX‑07: Карточка тренировки по архиву UX/UI 2.0 | `99baabdcaac245cb11cba66416d4f9781f08e2fa` | `dot/ux07-journal-workout-detail` | `dot/ux05-06-journal-calendar` | Draft |
| [#185](https://github.com/likreina/lia_fit/pull/185) | UX‑02: Синхронизация больше не сдвигает кнопку под пальцем | `e8b5766a4c16639a15b1ec83b721e5a6f3b7e7c5` | `dot/ux02-mobile-sync-anchor` | `dot/ux-v2-integration` | Draft |
| [#184](https://github.com/likreina/lia_fit/pull/184) | UX‑10: Локализация итогов программы на экране, в PDF и XLSX | `0c2466bdc365af8fe8bfaf621491057a37c36878` | `dot/ux10-program-report-l10n` | `dot/ux-v2-integration` | Draft |
| [#183](https://github.com/likreina/lia_fit/pull/183) | UX‑04: Активная тренировка по архиву UX/UI 2.0 | `67a07e5415f2eb55594445ba63032dc03c0aab45` | `dot/ux04-active-workout-archive` | `dot/ux-v2-integration` | Draft |
| [#182](https://github.com/likreina/lia_fit/pull/182) | UX-15/17/20 · Питание, замеры и восстановление в приложении | `eefbd11153c72208abcdb918059853bc4fe692b6` | `dot/wellness-ux15-17-20` | `dot/ux-v2-integration` | Draft |
| [#181](https://github.com/likreina/lia_fit/pull/181) | UX-05/06 · Рабочий календарь в журнале тренировок | `33bfed7783dff71a2cea5326c83e68784a6cc2f4` | `dot/ux05-06-journal-calendar` | `dot/ux-v2-integration` | Draft |
| [#180](https://github.com/likreina/lia_fit/pull/180) | UX-02/03 · Пакет визуальных исправлений по архиву | `4fe9498fa02f0b48203d1965b49e75e76dbff555` | `dot/ux02-03-archive-visual-batch` | `dot/ux-v2-integration` | Draft |
| [#178](https://github.com/likreina/lia_fit/pull/178) | UX-21 · Проверить все разделы копии до замены дневника | `7e4c64c533e8bb0c40ac87072bffe25d5bd0cc7c` | `dot/ux21-program-backup-contract` | `codex/ux21-restore-preview` | Draft |
| [#176](https://github.com/likreina/lia_fit/pull/176) | UX-21 · подтверждение замены дневника из копии (#146) | `df52d744c04aa3e82838df90073aa6d6d8e04fbf` | `codex/ux21-restore-preview` | `develop` | Draft |
| [#174](https://github.com/likreina/lia_fit/pull/174) | UX/UI 2.0 · Интеграция UX-02 и UX-03 | `604d6bc24c6a1d981068d4b5d2c972dd6ff7a0db` | `dot/ux-v2-integration` | `develop` | Draft |
| [#171](https://github.com/likreina/lia_fit/pull/171) | SEO-04 · Техническая основа индексации | `dbd764c617f42d64a559348c96a456fa9e9b9f34` | `claude/seo-foundation` | `develop` | Draft |
| [#167](https://github.com/likreina/lia_fit/pull/167) | UX-02 · Каркас приложения и маршрутизация — волна 1 | `ebf26ffef6c4c8f40f1dae72f59a9cebe1d281ec` | `codex/ux-v2-shell` | `develop` | Открыт |

## Очерёдность передачи

1. **Независимые:** №206 (локализация отчёта) имеет базу `develop`, не ждёт №174. Запустить штатную матрицу/Visual с точным SHA и сверить результат; не принимать SKIP за PASS. №171 независим, но сравнение с утверждённым футером 320/390/768 px не закрыто. №172 уже слит и менял только план, миграцию не выполнять по этому реестру. №177, №179, №197 уже в `develop`; №175 закрыт без слияния по решению владельца. №205 уже в `main`, не выпускать снова.
2. **Основной каркас:** №167 и №174 частично пересекаются. Выбрать один владеющий PR, перенести лишь отсутствующие принятые изменения и не сливать оба вслепую. Для №174 проверить prospective merge tree с актуальным `develop`: обычный CI и Visual остаются красными; локальные поправки архивированы. №180 и №185 зависят от ветки №174: проверить, что их изменения уже включены, прежде чем сливать. Эталоны не обновлять без решения владельца.
3. **Волны от каркаса:** №174 → №181 → №186; №174 → №183 → №187 → №189 → №192; №174 → №182 → №190/200; №174 → №184, но локализация частично перенесена в независимый №206; после выпуска не дублировать общие строки. Это зависимости GitHub base, а не указание сливать каждый PR.
4. **№188 — сводное превью, не второй независимый каркас:** после решения по №174 согласовать состав №188 с фактическим `develop` и не повторять уже вошедшие изменения. От ветки №188 зависят №191, №193, №195, №196, №198, №199, №204; далее №196 → №202 и №193 → №201/203. Локальная защита черновика №204 от `develop` уже проверена на трёх входах; оригинальный №204 содержит зависимости v2, не менять его базу вслепую. Подпись 11+ повторов уже есть в опубликованном №188 — отдельный порт не дублировать в этой ветке.
5. **Восстановление:** №176 → №178 остаются NO-GO до единой атомарной записи снимка и очереди, исключения старых пишущих клиентов и безопасной сверки несинхронизированных данных. Не заменять архитектурный допуск PASS изолированного прототипа. R-13 с реальным QA-хранилищем — отдельно, на двух чистых профилях только с разрешённым доступом.
6. Обновления зависимостей вести отдельно от UX-релиза. Включить уже принятое тестовое окружение №179; полный прогон только на зафиксированном интегрированном SHA. Не ослаблять тесты или эталоны.

## Тесты, дефекты и незавершённые работы

| Область | Подтверждение | Ограничение |
|---|---|---|
| №205 / релиз | [CI](https://github.com/likreina/lia_fit/actions/runs/49738605660), [публикация](https://github.com/likreina/lia_fit/actions/runs/49738605691), `main 5ededd72758fb159e8ff2b3fa0d53b74f58cae57`, build `e6b29d93e0` | Выпуск уже состоялся, физические устройства не проверялись в этом цикле |
| №206 / локализация | [CI](https://github.com/likreina/lia_fit/actions/runs/49744643364), [Deploy TEST](https://github.com/likreina/lia_fit/actions/runs/49744643417), [версия](https://pr-206.strebivo-test.pages.dev/version.json), `9ae9910 / 12107a4d46` | [Матрица/Visual](https://github.com/likreina/lia_fit/actions/runs/49744643197) SKIPPED; локальные Chromium 3/3 и WPE 3/3 с отдельным окном готовности, Firefox не открыл профиль. Стандартный запуск: workflow [«Браузеры»](https://github.com/likreina/lia_fit/actions/workflows/browsers.yml) → ветка `dot/browser-ci-infrastructure` → `ref=9ae99103c30f484364c9c85b8f410531c408c404`. Запуск требует Actions write; в рамках передачи не выполнялся |
| №174 / каркас | [Матрица и Visual](https://github.com/likreina/lia_fit/actions/runs/49671903940), [CI prospective merge](https://github.com/likreina/lia_fit/actions/runs/49671903974), [отменённая публикация TEST](https://github.com/likreina/lia_fit/actions/runs/49671904001) | Все 8 функциональных профилей на head прошли, Visual 80 FAIL / 4 PASS, обычный CI prospective merge FAIL. Локально 7 регрессий CI прошли после уточнения сценариев без удаления 409/офлайн/дублей; 7 целевых проверок фокуса/длинных названий на head прошли. Расхождение эталона не равнозначно подтверждённому дефекту. Точный официальный ZIP Visual недоступен в текущем сеансе |
| №176/178 / восстановление | [CI №176](https://github.com/likreina/lia_fit/actions/runs/49375532179), [протокол](https://github.com/likreina/lia_fit/blob/df52d744c04aa3e82838df90073aa6d6d8e04fbf/docs/ux-ui-v2/qa/restore/README.md) | P0: прерывание может оставить частично записанный дневник, старый клиент не исключён. Отдельно: 8/8 браузерных проверок атомарного прототипа, 2/2 карантинного снимка и 13 синтетических сверок операций. Это не интеграция, не реальная синхронизация и не разрешение на включение |
| №204 / черновик | Пакет `e3ac6e0 → 31b0f66`: 42 проверки Chrome/WebKit для справочника и журнала и 4 целевых для кнопки «Записать формой» на «Сегодня», нулевая внешняя запись на защищённых путях | Локальные проверки не заменяют CI/приёмку; не охватывают все возможные писатели или все экранные формы |
| №188 / подпись силы | `583809b`: 8/8 Chromium и WebKit, 11+ повторов — рабочий вес, не ≈1ПМ; существующий №188 уже содержит исправление и собственный тест маршрута v2 | В сводном PR остаются отдельные результаты Recovery и Visual; порт отдельно от этих изменений |
| №171 и R-13 | [№171](https://github.com/likreina/lia_fit/pull/171), [№138 и проверки данных](https://github.com/likreina/lia_fit/pull/138) | №171: целевая адаптивность PASS, утверждённого эталона футера нет. R-13: реальное QA-хранилище и два чистых профиля не подтверждены |

## CodeQL

- [Реестр CodeQL](https://github.com/likreina/lia_fit/security/code-scanning) и [история workflow](https://github.com/likreina/lia_fit/actions/workflows/github-code-scanning/codeql). Просмотр индивидуальных предупреждений зависит от прав. Не считать публично невидимое предупреждение закрытым.
- [№176, CodeQL на df52d74](https://github.com/likreina/lia_fit/runs/151960006827): отчёт проверенного SHA указывает PASS, новых предупреждений нет. Для №206 на точном SHA подтверждены обычный CI и job «Поиск секретов»; отдельный CodeQL PASS не подтверждён. По №179/197 предыдущие замечания отмечены закрытыми в отчётах по этим PR, не переносить статус на новые SHA. Подробности потенциальных уязвимостей в открытом репозитории не публикуются.

## Согласованные требования и прототипы

- [Требования UX/UI 2.0](https://github.com/likreina/lia_fit/blob/d555652617004a927d2ee2cdd07635ecfc52392e/docs/ux-ui-v2/SPEC.md) · [Порядок приёмки и реализации](https://github.com/likreina/lia_fit/blob/d555652617004a927d2ee2cdd07635ecfc52392e/docs/ux-ui-v2/README.md) · [Шесть утверждённых HTML-прототипов](https://github.com/likreina/lia_fit/tree/d555652617004a927d2ee2cdd07635ecfc52392e/docs/ux-ui-v2/prototypes).
- [Требования продукта](https://github.com/likreina/lia_fit/blob/d555652617004a927d2ee2cdd07635ecfc52392e/docs/product/REQUIREMENTS.md) · [ROADMAP](https://github.com/likreina/lia_fit/blob/d555652617004a927d2ee2cdd07635ecfc52392e/docs/product/ROADMAP.md). Утверждённые требования и эталоны не менялись.

## Остановка

Доступные Dot-запуски STREBIVO выключены; текущая разработка и Test/production deployments не запускались. Пять внутренних сабагентов закончили свои задания. Остановка независимых сессий Claude/Codex или процессов, не принадлежащих этому Dot, не подтверждена и не входила в доступные полномочия. Не закрывались Issues и PR.
