# SEO-требования к лендингу UX/UI 2.0 (волна 7, SEO-05)

Для того, кто переделывает лендинг (`index.html`, `assets/css/landing.css`, словари, `scripts/prerender.cjs`).
Дизайн и утверждённые тексты не меняются этим документом. Title и Description ниже **утверждены владельцем 14.12.2026**; H1 — по решению Q17 из [ТЗ UX/UI 2.0](../ux-ui-v2/SPEC.md).
Механизмы — [README.md](README.md), проблемы — [AUDIT.md](AUDIT.md).

## Обязательно сохранить

| Что | Проверка |
|---|---|
| `<html lang="ru" data-static-lang="ru">` в `index.html`; `en/`, `de/` — только через `node scripts/prerender.cjs` | `tests/e2e/landing.spec.js` |
| Один H1 на страницу; H2 — разделы, H3 — карточки внутри разделов; порядок без пропусков | axe, ручная проверка |
| Основной текст и FAQ — в исходном HTML (не строятся скриптом); раскрытие — `<details>` | `curl` без JavaScript |
| В `<head>`: Title, Description, canonical, 4 hreflang (ru, en, de, x-default), `og:*`, `twitter:card`, один JSON-LD `@graph` | `tests/unit/seo.test.js` |
| JSON-LD: Organization, WebSite, WebPage, WebApplication. Без `offers`, `aggregateRating`, `review`, числа пользователей — пока нет утверждённых данных (`brand.json` → `pricing: null`) | `tests/unit/seo.test.js` |
| Картинки: `width`/`height`, WebP, `alt` по смыслу на языке страницы; первая картинка — `fetchpriority="high"`, остальные — `loading="lazy"` | Lighthouse |
| Ссылки — `<a href>` с понятным текстом; кнопки «Попробовать» и «Демоверсия» ведут в `app/` (noindex) | — |
| Никаких перенаправлений по языку браузера или стране | SEO-A1 |

## Улучшить в новом лендинге

1. **Ссылки между языками в разметке.** Сделано в SEO-04: в подвале «Русский · English · Deutsch» — обычные `<a href>` с `hreflang`, `lang` и `translate="no"`,
   текущая версия — `aria-current="page"`, адреса на `en/`, `de/` переписывает `scripts/prerender.cjs` (`data-lang-link`). В новом лендинге сохранить ссылки
   в разметке (место — по дизайну) и проверку `landing.spec.js` «ссылки между языками». Сохранённый язык не должен перенаправлять с явно открытой версии.
2. **Превью для соцсетей на каждом языке.** `og.jpg` один на все языки, с русским текстом и прежним слоганом «Твой спорт. Твои цели. Твой прогресс.».
   Нужны `og.jpg`, `og.en.jpg`, `og.de.jpg` 1200×630 с текущим слоганом и `og:image:alt`.
3. **Шрифт со своего адреса.** Google Fonts задерживает первую отрисовку (≈0,75 с в лабораторном замере) и передаёт адрес посетителя Google
   (в Германии это юридический риск). Inter (SIL OFL) уже лежит в `tests/preview/fonts/`. Подключить `@font-face` с `font-display: swap`,
   `preload` для 400 и 600, только латиница и кириллица. Затрагивает и дневник — делать одной задачей для лендинга и `app/index.html`.
4. **Стабильность вёрстки.** Сейчас CLS 0,001. Прежние 0,09 на компьютере давал автоперевод страницы (исправлено в SEO-04). Новый лендинг не должен менять текст или снимки после загрузки: под снимки и шрифт резервировать место заранее.
5. **H1 по Q17.** RU: «Тренировки, питание и восстановление — в одном дневнике». Ключевая фраза «дневник тренировок» — в Title и подзаголовке.

## Title, Description и H1 главной — утверждено 14.12.2026

| Язык | Title | Description |
|---|---|---|
| RU | Дневник тренировок, питания и прогресса — STREBIVO | Веди дневник тренировок, отслеживай рабочие веса, рекорды и нагрузку на мышцы. Записывай питание и замеры тела. На телефоне и компьютере. |
| EN | Workout Log, Nutrition & Progress Tracker — STREBIVO | Log your workouts, track weights, personal records and muscle load. Monitor nutrition and body measurements in your browser, on any device. |
| DE | Trainingstagebuch für Training und Ernährung – STREBIVO | Dokumentiere dein Training, Gewichte und Bestleistungen. Behalte Muskelbelastung, Ernährung und Körpermaße im Blick – direkt im Browser. |

Длина: Title 50–55 знаков, Description 136–139 — в пределах, которые поисковики показывают без обрезки.

**H1** (Q17, принят 13.12): RU — «Тренировки, питание и восстановление — в одном дневнике». EN и DE — перевод через словари, как остальной лендинг.
Предложение для словарей (на утверждение владельцу вместе с переводами волны 7): EN — «Workouts, nutrition and recovery — in one log»,
DE — «Training, Ernährung und Regeneration – in einem Tagebuch».

**Сверка с ТЗ.** Title, Description и H1 называют только работающие функции (дневник, веса и рекорды, нагрузка на мышцы, питание, замеры тела).
Нет цены, рейтингов и числа пользователей — как в Q17 и решениях владельца. «Прогресс» в Title и «восстановление» в H1 не противоречат друг другу:
оба раздела есть в дневнике.

**Как внедрить.** Title и Description — в `<head>` `index.html`, `og:title`, `og:description`, `twitter:*`.
EN и DE получаются из словарей: новые русские строки добавить в `assets/i18n/en.txt` и `de.txt` с утверждёнными переводами дословно,
затем `node scripts/prerender.cjs`. Тест `landing.spec.js` сверяет пререндер с живым переводом. JSON-LD `WebPage.name` пререндер берёт из Title сам.

## Новые страницы

Владелец включил в Backlog (14.12.2026), реализация — **после волны 7**, не раньше:
первая очередь — дневник тренировок, калькулятор 1ПМ, программы тренера, аналитика тренировок, дневник питания (SEO-09);
вторая — вопросы и ответы, публичный справочник упражнений, база знаний, дополнительные спортивные калькуляторы (SEO-12).
Калькулятор 1ПМ считает по методике приложения ([CALCULATIONS.md](../architecture/CALCULATIONS.md)), без альтернативных формул.
Страницы отдельных видов спорта — только после появления их специализированных функций. Каждая — только о работающей функции, со своим адресом на трёх языках,
canonical, hreflang и правилами из [README.md](README.md#новая-публичная-страница).
