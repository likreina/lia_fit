# Выпуск и откат

## Две версии сайта

| Версия | Ветка | Адрес | Данные |
|---|---|---|---|
| Стабильная | `main` | https://likreina.github.io/lia_fit/ | `data.json` (настоящий дневник) |
| Тестовая | `develop` | https://test.strebivo.com/app/ | `data.json` в отдельном приватном репозитории `lia_fit-qa-data` |

STABLE публикует Deploy на GitHub Pages. TEST публикует Deploy TEST на Cloudflare Pages.
Разные origin изолируют localStorage, IndexedDB, сервис-воркеры и кэш, включая настройки языка и темы.
В TEST используются ключи с префиксом `t:`, отдельный токен `t:lia_tok` и кэш `liat-*`.

Приватный репозиторий `likreina/lia_fit-qa-data` и отдельный fine-grained ключ только к нему (Contents: Read and write)
созданы владельцем. Этот ключ вводится только в тестовой версии; ключ основного дневника туда не вводится
и в чат не передаётся. Без ключа тестовая версия работает на устройстве.

## TEST на отдельном адресе (Cloudflare Pages, #126)

Скрипт перенаправления определяет кэши TEST по `TEST_PREFIX` из `scripts/sw.mjs`. Кэш стабильной версии и посторонние кэши сохраняются.

Deploy TEST публикует ветку `develop` в проект Cloudflare Pages `strebivo-test`
(бесплатный тариф) с адресом **`https://test.strebivo.com/app/`** (запасной — `https://strebivo-test.pages.dev/app/`).
Каждый PR в `develop` получает превью `https://pr-<номер>.strebivo-test.pages.dev/app/`; PR с меткой `test`
публикуется прямо на `test.strebivo.com` — так этап принимают в TEST до слияния (метку держим на одном PR).
Данные тестовой версии — в `lia_fit-qa-data`, со своим ключом. Основная версия остаётся на GitHub Pages.
Каждый прогон «Deploy TEST» сохраняет готовую сборку (лендинг, приложение, ресурсы, `version.json`) артефактом
`STREBIVO-QA-build` на 14 дней: Actions → прогон → Artifacts. Перед сохранением сборка проверяется на ключи и файлы с данными.

Что сделать владельцу один раз:

1. cloudflare.com → My Profile → API Tokens → Create Token → «Create Custom Token» с правами
   Account · Cloudflare Pages · Edit и Zone · DNS · Edit (зона `strebivo.com`). Account ID — на главной
   странице аккаунта справа. Проект `strebivo-test` и DNS-запись `test` workflow создаст сам.
2. GitHub → Settings → Secrets and variables → Actions → New repository secret:
   `CLOUDFLARE_API_TOKEN` и `CLOUDFLARE_ACCOUNT_ID`. В чат ключи не присылать.
3. Если у токена нет права DNS · Edit, в сводке прогона будет подсказка; тогда домен привязывается вручную:
   Workers & Pages → `strebivo-test` → Custom domains → Set up a custom domain → `test.strebivo.com`
   (DNS-запись Cloudflare создаст сам, сертификат — до 15 минут).
4. Проверить TEST, затем Settings → Secrets and variables → Actions → Variables → `TEST_URL` =
   `https://test.strebivo.com/`. После следующей публикации основной версии `/test/` на GitHub Pages
   перестаёт отдавать приложение: там остаётся перенаправление, которое убирает тестовый ключ и кэш
   с общего адреса.
5. На новом адресе ключ к `lia_fit-qa-data` вводится заново (хранилище браузера другое) — тот же
   fine-grained PAT, только для тестового репозитория. Основной ключ дневника туда не вводить.

Без секретов workflow **падает** с ошибкой «TEST не опубликован» (R-11): зелёная проверка без публикации вводила
в заблуждение. Исключение — PR из форка (GitHub не передаёт ему секреты): там публикация пропускается с пояснением.
Ошибка `wrangler` при публикации тоже роняет workflow.

Для превью проверяется адрес публикации PR. Для общего TEST workflow проверяет снаружи `version.json` — по адресу Cloudflare Pages и на
`https://test.strebivo.com/version.json`: поле `commit` должно совпасть с проверенным SHA, иначе прогон красный.
Сверить вручную: `curl -s https://test.strebivo.com/version.json` — `commit` равен первым 7 знакам SHA из сводки прогона.

Доступ: токен Cloudflare — только Pages · Edit и Zone · DNS · Edit на зону `strebivo.com`, без доступа к другим
проектам и зонам. Публикующий шаг идёт в окружении GitHub `test`: в Settings → Environments → `test` можно
ограничить ветки (Deployment branches) и, при желании, включить подтверждение (Required reviewers).

## Порядок выпуска

Рекомендуется сделать проверку CodeQL обязательной для main и develop, если это доступно в правилах защиты GitHub.

1. Рабочая ветка → Pull Request в `develop`. CI: ESLint, Stylelint, модульные тесты, Gitleaks, CodeQL, e2e (Chromium).
2. Приёмка тестовой версии (`https://test.strebivo.com/app/`) по [ACCEPTANCE.md](qa/ACCEPTANCE.md) и ручная проверка на телефоне.
   **Обязательно перед выпуском в `main`:** полный прогон «Браузеры» (Actions → Браузеры → Run workflow,
   поле `ref` — SHA принимаемого коммита `develop`). Все 8 конфигураций (Chromium, Pixel 7, Firefox, WebKit,
   iPhone SE, iPhone 15, iPad, Galaxy) должны пройти; SHA в сводке прогона совпадает с выпускаемым.
   Без зелёного полного прогона на этом коммите выпуск не делается.
   В том же прогоне задача «Визуальные эталоны» снимает 15 экранов (телефон и компьютер, светлая и тёмная темы)
   и сравнивает с эталонами из `tests/e2e/visual.spec.js-snapshots/`. Пока эталонов нет — создаёт их; запуск
   с флажком `baselines` кладёт их коммитом в рабочую ветку, владелец смотрит снимки во вкладке «Files changed»
   PR и утверждает вместе с PR. С флажком `baselines` изменившиеся эталоны пересоздаются — так обновляют их после
   намеренной смены дизайна или обновления браузера (Playwright); разницу владелец смотрит в том же PR.
   Коммит эталонов делает GitHub Actions, а такие коммиты не запускают CI: обязательные для `develop` проверки
   «Тесты» и «Поиск секретов» появятся на PR только после следующего обычного коммита в ветку.
3. Pull Request `develop` → `main`. После слияния workflow «Deploy» собирает `dist/` и публикует на GitHub Pages.
4. Проверить сайт: открывается, номер сборки в «Профиле» совпадает с `version.json`, нет ошибок в консоли.
5. Тег `vX.Y.Z-alpha.N` и GitHub Release с выдержкой из `CHANGELOG.md` — только после приёмки этапа владельцем.

Один релиз на этап. Номер версии — в `package.json`; сборка — хеш входных файлов и коммит (`dist/version.json`).

## Откат

Данные пользователей в приватном репозитории откат кода не затрагивает: формат данных обратно совместим
(см. [DATA_MODEL.md](architecture/DATA_MODEL.md)).

1. Найти последний стабильный выпуск: GitHub Releases или `git log --first-parent main`.
2. Создать ветку `fix/rollback-<версия>` от `main` и откатить слияние выпуска:
   ```bash
   git revert -m 1 <коммит слияния develop → main>
   ```
3. Pull Request в `main` → CI → слияние → Deploy опубликует прежнюю версию.
4. Сервис-воркер увидит новую сборку и обновит сайт у пользователей при следующем открытии
   (не посреди идущей тренировки).
5. Перенести откат в `develop` (слияние `main` → `develop`), завести Issue с меткой `regression` и регрессионным тестом.

Срочный вариант без PR (только владелец): Actions → Deploy → «Run workflow», в поле **stable_ref**
указать тег или SHA стабильного выпуска (например `v0.1.0-alpha.1`). Workflow фиксирует этот коммит
(job «Фиксация коммитов»), прогоняет на нём CI, собирает и сверяет `version.json` с проверенным SHA —
опубликуется именно он, а не текущий `main`. Поле **test_ref** относится только к каталогу GitHub Pages. При заданном TEST_URL там остаётся перенаправление.
Это временная мера: следующий push в `main` снова опубликует `main`, поэтому затем всё равно нужен
revert через PR (шаги 2–5).

Проверка отката на тестовом стенде: Deploy TEST → Run workflow с `ref=<старый SHA>` → открыть `https://test.strebivo.com/version.json`,
поле `commit` должно совпасть с выбранным SHA; данные тестового дневника (`lia_fit-qa-data`) не меняются.

## Какой коммит публикуется

Deploy в начале фиксирует два SHA — стабильный (`main` или `stable_ref`) и для каталога GitHub Pages (`develop` или `test_ref`).
CI проверяет именно их, сборка делается из них же, а шаг «Сверка коммитов» останавливает публикацию,
если в `version.json` оказался другой коммит. Сдвиг веток во время работы workflow артефакт не меняет.

Если выпуск менял формат данных — откат кода делается только вместе с обратной миграцией и её тестом.
