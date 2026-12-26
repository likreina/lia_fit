# Документация STREBIVO

Карта всех документов. Новый файл в `docs/` добавляй сюда: это проверяет `tests/unit/docs-links.test.js`.
Начать стоит с [README](../README.md) и [правил разработки](../AGENTS.md). Внешний вид — [DESIGN.md](../DESIGN.md),
история изменений — [CHANGELOG.md](../CHANGELOG.md), ветки — [CONTRIBUTING.md](../CONTRIBUTING.md), безопасность — [SECURITY.md](../SECURITY.md).

## Действующие

| Раздел | Документы |
|---|---|
| Продукт | [Требования](product/REQUIREMENTS.md) |
| Устройство | [Архитектура](architecture/ARCHITECTURE.md) · [Модель данных](architecture/DATA_MODEL.md) · [Расчёты](architecture/CALCULATIONS.md) · [Расчётное ядро](architecture/ENGINE.md) · [Виды спорта](architecture/SPORTS.md) |
| Проверка и выпуск | [Выпуск и откат](RELEASE.md) · [Критерии приёмки](qa/ACCEPTANCE.md) · [Браузерная матрица](qa/BROWSER-CI.md) |
| Админка | [Правка текстов](ADMIN.md) |
| Поиск и переезд | [SEO](seo/README.md) · [Переезд на strebivo.com](seo/MIGRATION.md) · [Требования к лендингу](seo/LANDING_SPEC.md) · [Шрифт и карточки](seo/LOCAL_FONT.md) · [Чек-лист запуска](seo/LAUNCH_CHECKLIST.md) |
| Экраны | [ТЗ UX/UI 2.0](ux-ui-v2/SPEC.md) · [Порядок поставки](ux-ui-v2/README.md) |

## Планы (очередь на 25.12.2026)

[Дорожная карта](product/ROADMAP.md) · [Backlog](product/BACKLOG.md)

## Справочные материалы по отдельным задачам

- Нагрузка: [правила и проверки A1.1](management/A11_LOAD_MATRIX.md), [контрольные примеры плана v9](qa/PLAN-V9-CONTROLS.md).
- Большой дневник: [замеры](qa/DIARY-BENCHMARK.md).
- Очистка дневника на устройстве (включается только на strebivo.com, решение 25.12): [барьер записи](management/Q16_WRITER_BARRIER.md), [модель журнала](qa/Q16_JOURNAL_MODEL.md), [хранилища](qa/Q16_STORE_INVENTORY.md).
- Ведение задач: [подготовка решения и выпуска](management/RELEASE_POLICY.md), [синхронизация приоритета](qa/PROJECT-PRIORITY.md).
- Ранний SEO-аудит: [SEO-01](seo/AUDIT.md).

## Архив

Записи на конкретную дату. Правилами не являются.

- Аудит расчётов A1 (17.12): [обзор](audit/a1/README.md) · [соответствие](audit/a1/01-matrix.md) · [дефекты](audit/a1/02-defects.md) · [производительность](audit/a1/03-performance.md) · [импорт](audit/a1/04-import-spec.md) · [методика](audit/a1/05-methodology-d09-d11.md) · [остаток](audit/a1/06-remaining.md)
- Стабилизация №207: [передача Dot](management/DOT_HANDOFF_207.md) · [передача Codex](management/STREBIVO_CODEX_HANDOFF.md) · [архивные SHA](management/STREBIVO_ARCHIVE_REFS.md) · [расхождения снимков](management/UX2_VISUAL_REVIEW.md) · [повторная проверка](management/qa207/README.md) · [B02, U07, U08](management/qa207/393778f/README.md)
- Сверка Issues с кодом: [19.12](management/RECONCILIATION_2026-12-19.md)
- Приёмка волн UX/UI 2.0: [Dot](ux-ui-v2/qa/dot/README.md) · [каркас](ux-ui-v2/qa/shell/README.md) · [«Сегодня»](ux-ui-v2/qa/today/README.md) · [PR №166](ux-ui-v2/qa/verification.md)
