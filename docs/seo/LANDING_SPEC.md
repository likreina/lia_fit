# SEO-требования к лендингу UX/UI 2.0 (волна 7, SEO-05)

Для того, кто переделывает лендинг (`index.html`, `assets/css/landing.css`, словари, `scripts/prerender.cjs`).
Дизайн и утверждённые тексты не меняются этим документом: формулировки Title и Description ниже — **предложение**, их утверждает владелец.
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

1. **Ссылки между языками в разметке.** Сейчас язык меняется только через `<select>` со скриптом. Нужны обычные ссылки `<a href="en/" hreflang="en" lang="en">English</a>`
   (выпадающий список можно оставить для вида). Ссылки помогают роботу и посетителю без JavaScript.
2. **Превью для соцсетей на каждом языке.** `og.jpg` один на все языки, с русским текстом и прежним слоганом «Твой спорт. Твои цели. Твой прогресс.».
   Нужны `og.jpg`, `og.en.jpg`, `og.de.jpg` 1200×630 с текущим слоганом и `og:image:alt`.
3. **Шрифт со своего адреса.** Google Fonts задерживает первую отрисовку (≈0,75 с в лабораторном замере) и передаёт адрес посетителя Google
   (в Германии это юридический риск). Inter (SIL OFL) уже лежит в `tests/preview/fonts/`. Подключить `@font-face` с `font-display: swap`,
   `preload` для 400 и 600, только латиница и кириллица. Затрагивает и дневник — делать одной задачей для лендинга и `app/index.html`.
4. **Стабильность вёрстки.** Сейчас CLS 0,001. Прежние 0,09 на компьютере давал автоперевод страницы (исправлено в SEO-04). Новый лендинг не должен менять текст или снимки после загрузки: под снимки и шрифт резервировать место заранее.
5. **Ключевые слова в Title и H1** (H1 — слоган, его не трогаем; ключевая фраза — в подзаголовке и Title).

## Предложение: Title и Description главной (на утверждение владельцу)

Длина Title — до ~60 знаков, Description — 120–160. Бренд в конце, ключевая фраза в начале.

| Язык | Title | Description |
|---|---|---|
| RU | Дневник тренировок, питания и прогресса — STREBIVO | Записывай тренировки, следи за весами, рекордами и мышечной нагрузкой, считай калории и БЖУ. Работает в браузере на телефоне и компьютере. |
| EN | Workout Log & Gym Tracker with Nutrition — STREBIVO | Log sets, reps and weights, track personal records, muscle load, calories and macros. Runs in your browser on phone and desktop, nothing to install. |
| DE | Trainingstagebuch-App für Kraft & Ernährung — STREBIVO | Sätze, Gewichte und Bestleistungen protokollieren, Muskelbelastung und Kalorien im Blick. Läuft im Browser auf Handy und Computer, ohne Installation. |

Текущие формулировки («STREBIVO — тренировки, питание и спортивная аналитика») корректны, но не содержат запросов, которыми ищут продукт
(«дневник тренировок», «workout log», «Trainingstagebuch»). Описание бесплатности не добавлять в Title до решения о цене.

## Новые страницы

Отдельные посадочные страницы (дневник тренировок, калькулятор 1ПМ, программы тренера, дневник питания, аналитика, справочник упражнений, база знаний)
предложены в плане развития и **ждут решения владельца**. Каждая — только о работающей функции, со своим адресом на трёх языках,
canonical, hreflang и правилами из [README.md](README.md#новая-публичная-страница).
