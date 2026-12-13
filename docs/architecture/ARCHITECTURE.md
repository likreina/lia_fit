# Архитектура STREBIVO

Статический сайт без бэкенда: ванильный JavaScript (ES-модули), сборка esbuild в `dist/`, STABLE на GitHub Pages и TEST на Cloudflare Pages.
Данные — в приватном репозитории через GitHub Contents API (см. [DATA_MODEL.md](DATA_MODEL.md)). Виды спорта — реестр с контрактом (см. [SPORTS.md](SPORTS.md)).

## Слои сейчас

| Слой | Файлы | Ответственность |
|---|---|---|
| Запуск и оболочка | `app.js`, `app/index.html` | Состояние, навигация по вкладкам, синхронизация, отрисовка «Сегодня», журнала, прогресса |
| Расчёты (без DOM) | `core.js`, `session.js`, `program.js`, `nutrition.js`, `muscles.js`, `cycle.js`, `summary.js`, `health.js` | Формулы, модели, миграции — покрыты модульными тестами |
| Экраны | `program-ui.js`, `live-ui.js`, `activity-ui.js`, `sport-ui.js`, `wellness-ui.js`, `recipes-ui.js`, `profile-ui.js`, `onboard.js`, `help.js`, `diary-ui.js` | Разметка и обработчики разделов |
| Сервисы | `github.js`, `vault.js`, `profiles.js`, `i18n.js`, `offood.js`, `gymfind.js`, `readers.js` | API, шифрование, профили, перевод, внешние справочники, чтение файлов |
| Справочники | `catalog.js`, `technique.js`, `recipes-db.js`, `machines.js`, `allergens.js` | Упражнения, техника, рецепты, тренажёры |
| Стили | `assets/css/tokens.css`, `main.css`, `landing.css` | Токены, компоненты, лендинг |
| Сборка | `scripts/build.js` | Бандл, версия файлов, сервис-воркер, `version.json` |

Правило: формулы не живут в экранах. Экран вызывает функцию расчётного слоя; если её нет — она добавляется туда с тестом.

## Целевая структура (переход постепенно, без переписывания)

| Каталог | Назначение |
|---|---|
| `src/app/` | Запуск, навигация, состояние |
| `src/domain/` | Бизнес-логика и спортивные расчёты |
| `src/features/` | workouts, programs, progress, nutrition, wellness, profile |
| `src/sports/` | strength, running, swimming, cycling и другие |
| `src/shared/` | Переиспользуемые компоненты интерфейса |
| `src/services/` | API, синхронизация, хранение |
| `src/styles/` | Токены, компоненты, темы |

Переносить модули по одному, с регрессионными тестами; React и другие фреймворки ради архитектуры не вводятся.

## Виды спорта: реестр и контракт модуля

Сейчас реестр — массив `SPORTS` в `session.js` (`id`, название, блоки записи `blocks`, дистанция `dist`, бассейн `pool`,
соответствия Apple Health / Health Connect / FIT). Общая модель тренировки — «сессия» (`fromWorkout`, `fromAct`):
блоки `sets` (подходы), `intervals` (отрезки), `rounds` (раунды), `holds` (удержания).

Контракт спортивного модуля — что должен описать каждый вид, чтобы подключаться без правки ядра:

| Часть | Назначение | Где сейчас |
|---|---|---|
| Schema | Какие блоки и поля у записи | `SPORTS[].blocks`, `session.js` |
| Metrics | Показатели и единицы | `session.js: totals, UNITS` |
| Calculator | Расчёты вида | `session.js`, `core.js` (силовые) |
| Validator | Проверка введённых значений | `session.js: validate` |
| Workout form | Форма записи | `activity-ui.js`, `live-ui.js` (силовые) |
| Dashboard | Карточка вида на «Сегодня» | `sport-ui.js: sportProgressHTML` |
| Progress | Аналитика вида | `sport-ui.js`, `app.js` (силовые) |
| Records | Рекорды | `session.js: sportRecords`, `core.js: prsOf` |
| Program | Структура программы | `program.js` (пока только силовые) |
| Demo | Демоданные | `demo.js` |
| Tests | Контрольные сценарии | `tests/unit/session.test.js`, `tests/e2e/multisport.spec.js` |

Спортивный контекст (выбор вида в шапке, `lia_ctx`) управляет тем, что видно: бегун не видит тоннаж, ≈1ПМ и мышечную
нагрузку, силовые не видят пустых блоков других видов. Помечать блок силовых — класс `str`.

## Сервис-воркер и версии

`scripts/build.js` считает версию сборки из всех входных файлов (assets, HTML, словари, `brand.json`, сам скрипт сборки)
и пишет `dist/version.json` (`version` из `package.json`, `build`, `commit`, `date`). Сервис-воркер кэширует оболочку этой версии,
удаляет только свои старые кэши (`lia-*`) и не активируется посреди идущей тренировки — новая версия включается после неё.

Тестовая версия собирается с `CHANNEL=test` на отдельном домене `test.strebivo.com`: `<html data-channel="test">`, `noindex`, кэш `liat-*`.
`profiles.js` по `data-channel` включает тестовый профиль (репозиторий `lia_fit-qa-data`, все ключи `t:lia_*`, включая ключ GitHub; язык и тема локальны для домена), стабильный
сервис-воркер не перехватывает запросы к `test/`.
