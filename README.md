# STREBIVO

Дневник тренировок для разных видов спорта: силовые, бег, плавание, велоспорт, кроссфит и другие.
Запись тренировок и программы тренера, спортивная аналитика, питание и восстановление — в браузере на телефоне
и компьютере, без установки.

**Сайт:** https://likreina.github.io/lia_fit/ · **Демо:** https://likreina.github.io/lia_fit/app/?demo · **Тестовая версия:** https://test.strebivo.com/app/

[![CI](https://github.com/likreina/lia_fit/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/likreina/lia_fit/actions/workflows/ci.yml)
[![Deploy](https://github.com/likreina/lia_fit/actions/workflows/deploy.yml/badge.svg)](https://github.com/likreina/lia_fit/actions/workflows/deploy.yml)

Код открыт, данные дневника закрыты: они лежат либо в файле `data.json` **приватного** репозитория владельца
(синхронизация через GitHub API), либо, после переноса, в аккаунте (Supabase). Личные данные (имя, цикл, здоровье,
БАДы) — только в зашифрованном виде.

## Документация

Полный список с пометками, что действует, а что архив, — [docs/README.md](docs/README.md).

| Для кого | Документ |
|---|---|
| Всем, кто меняет код (люди и ИИ-агенты) | [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md) |
| Что делает продукт | [docs/product/REQUIREMENTS.md](docs/product/REQUIREMENTS.md) |
| Как устроено | [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md), [DATA_MODEL.md](docs/architecture/DATA_MODEL.md) |
| Как считается | [docs/architecture/CALCULATIONS.md](docs/architecture/CALCULATIONS.md) |
| Как выглядит | [DESIGN.md](DESIGN.md) |
| Как проверять и выпускать | [docs/qa/ACCEPTANCE.md](docs/qa/ACCEPTANCE.md), [docs/RELEASE.md](docs/RELEASE.md) |
| Безопасность | [SECURITY.md](SECURITY.md) |
| Что изменилось | [CHANGELOG.md](CHANGELOG.md) |

## Возможности

- **Виды спорта** — выбор при первом входе и переключатель в шапке; экраны показывают только показатели выбранного вида.
- **Тренировки** — живая тренировка с таймером отдыха, смена варианта упражнения и замена, быстрая запись текстом и голосом, формы для отрезков, раундов и удержаний.
- **Справочник упражнений** — семейства и варианты (снаряд, опора, амплитуда, хват, резинка), синонимы старых названий.
- **Программы тренера** — из текста, фото, Excel или PDF; следующая тренировка, календарь, план и факт по каждому подходу, итоги.
- **Аналитика** — прогресс внутри одного варианта упражнения (≈1ПМ по Бжицки, повторы, вес, время, усложнение), рекорды, цели, мышечная нагрузка; темп и дистанция для циклических видов.
- **Питание** — норма калорий и БЖУ, дневник еды, вода, рецепты, реальный расход по тренду веса.
- **Восстановление** — дневник самочувствия (настроение, сон, энергия, мышцы, стресс), особенности здоровья, календарь цикла (по желанию).
- **«Гид» и «Поделиться»** — статьи о расчётах и функциях с поиском; картинки и текст о тренировке, рекорде, неделе и программе.
- **Тело** — вес, замеры, фото «до / после» (только на устройстве).
- Офлайн-режим, светлая и тёмная темы, русский, английский и немецкий, доступность по WCAG 2.2 AA, установка на экран «Домой».

## Разработка

Нужен Node.js 20+.

```bash
npm ci
```

```bash
npm start
```

Лендинг — http://localhost:8080, дневник — http://localhost:8080/app/, демо — http://localhost:8080/app/?demo.
С ключом GitHub дневник читает и пишет **настоящие** данные — для экспериментов используй демо или тестовый профиль.

| Команда | Что делает |
|---|---|
| `npm run build` | Сборка в `dist/` (бандл, версия файлов, сервис-воркер, `version.json`) |
| `npm run lint` | ESLint и Stylelint |
| `npm run test:unit` | Модульные тесты расчётов и моделей |
| `npm run test:coverage` | То же с отчётом о покрытии |
| `npm run test:e2e` | Playwright в Chromium: компьютер и телефон |
| `PW_ALL=1 npm run test:e2e` | Плюс Firefox и WebKit (Safari, iPhone, iPad) |
| `node scripts/i18n-check.mjs` | Проверка словарей |
| `node scripts/prerender.cjs` | Английская и немецкая версии лендинга |

E2E-тесты никогда не обращаются к настоящему GitHub: API подменяется в `tests/e2e/fixtures.js`,
дневник в тестах выдуманный (`tests/fixtures/diary.json`).

## Структура

```
index.html, en/, de/    лендинг (en/ и de/ генерируются)
app/                    дневник
admin/                  правка текстов (docs/ADMIN.md)
supabase/               миграции базы: админка и будущие аккаунты
mobile/                 оболочка Capacitor для iPhone и Android (mobile/README.md)
assets/js/              модули: расчёты (core, session, program, nutrition…), экраны (*-ui), сервисы (github, vault…)
assets/css/             tokens.css, main.css, landing.css
assets/i18n/            словари ru / en / de
scripts/                сборка, сервер, пререндер, проверки
tests/unit, tests/e2e   модульные и браузерные тесты
docs/                   требования, архитектура, расчёты, приёмка, выпуск
```

## Ветки и выпуск

`develop` — тестирование и приёмка, `main` — опубликованная версия. Изменения — только через Pull Request с успешным CI;
слияние в `main` запускает публикацию на GitHub Pages. Подробно — [CONTRIBUTING.md](CONTRIBUTING.md) и [docs/RELEASE.md](docs/RELEASE.md).

## Синхронизация

На каждом устройстве один раз вставь [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new)
в меню «Синхронизация»: доступ только к приватному репозиторию с данными, право **Contents: Read and write**.
Ключ хранится только в этом браузере.

Другой способ — окно «Аккаунт»: дневник один раз переносится из `data.json` в аккаунт, дальше вход по почте и паролю,
без ключа GitHub. Регистрации нет, учётные записи заводит владелец. Личные данные на новом устройстве открываются
кодом восстановления. Формат данных — [DATA_MODEL.md](docs/architecture/DATA_MODEL.md).

## Лицензии сторонних компонентов

ExcelJS (MIT), pdf.js (Apache-2.0), Tesseract.js (Apache-2.0); рецепты — источники в `assets/js/recipe-credits.js`.
