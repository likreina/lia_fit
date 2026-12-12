# Как вносить изменения

Сначала прочитай [AGENTS.md](AGENTS.md).

## Ветки

| Ветка | Назначение |
|---|---|
| `main` | Стабильная версия, публикуется на сайт |
| `develop` | Версия для тестирования и приёмки |
| `feature/*` | Новые функции |
| `fix/*` | Исправление конкретных дефектов |
| `qa/*` | Новые тесты и сценарии QA-агента |
| `claude/*` | Рабочие ветки Claude Code |

Изменения попадают в `develop` и `main` только через Pull Request с успешным CI. Прямой push и force push в эти ветки запрещены.
QA-агент создаёт Issues, отчёты и PR с тестами, но не публикует продукт.

## Pull Request

- Заполни шаблон: что изменено и почему, затронутые модули, влияние на данные, проверки, скриншоты до/после, план отката.
- Один PR — одна задача или один этап; не смешивай рефакторинг, дизайн и модель данных.
- Регрессионный тест на каждый исправленный дефект.

## Метки Issues

| Категория | Метки |
|---|---|
| Тип | `bug`, `feature`, `refactor`, `documentation`, `test` |
| Приоритет | `P0`, `P1`, `P2`, `P3` |
| Направление | `frontend`, `backend`, `architecture`, `security` |
| Раздел | `training`, `programs`, `nutrition`, `progress`, `landing` |
| Устройство | `ios`, `android`, `desktop`, `tablet` |
| Проверка | `needs-qa`, `regression`, `needs-owner-review` |

## Проверки перед PR

```bash
npm run lint
npm run typecheck
npm run test:unit
node scripts/i18n-check.mjs
npm run test:e2e
```
