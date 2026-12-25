# STREBIVO · Дорожная карта

> Текущая очередь — от 25.12.2026. Разделы после неё отражают состояние на 19.12.2026. С 22.12.2026 внешний вид переносится по новым макетам Figma; что уже сделано — в [CHANGELOG.md](../../CHANGELOG.md).

## Текущая очередь · 25.12.2026

После разбора открыто 12 Issues. Эта очередь заменяет порядок этапов ниже.

| Очередь | Issue | Что это |
|---|---|---|
| 1 | [#253](https://github.com/likreina/lia_fit/issues/253) · P0 | Тренировка в зале по программе записывается без сбоев, прогресс понятен |
| 2 | [#147](https://github.com/likreina/lia_fit/issues/147) · P1 | Приёмка нового дизайна (UX/UI) |
| 3 | [#146](https://github.com/likreina/lia_fit/issues/146) и [#170](https://github.com/likreina/lia_fit/issues/170) · P1 | Стирание данных с устройства и переезд на strebivo.com |
| 4 | [#161](https://github.com/likreina/lia_fit/issues/161) · P0 | Аккаунты и данные: вход по аккаунтам после переезда, он привязан к адресу |
| Позже | [#168](https://github.com/likreina/lia_fit/issues/168), [#158](https://github.com/likreina/lia_fit/issues/158), [#157](https://github.com/likreina/lia_fit/issues/157), [#124](https://github.com/likreina/lia_fit/issues/124); коммерческие [#160](https://github.com/likreina/lia_fit/issues/160), [#162](https://github.com/likreina/lia_fit/issues/162) | Поиск, безопасность, сопровождение, рефакторинг, коммерческий этап |

Ручные проверки на устройствах не считаются пройденными: они остаются в [#141](https://github.com/likreina/lia_fit/issues/141) и [#147](https://github.com/likreina/lia_fit/issues/147).

**A1.1.** Отдельный кандидат TEST: [критерии веса, истории и мобильных экранов](BACKLOG.md#a11--веса-история-и-мобильный-интерфейс). STABLE только после приёмки владельцем.


**Планирование · 13 декабря 2026**
[Полный реестр и критерии](BACKLOG.md) · [GitHub Issues](https://github.com/likreina/lia_fit/issues) · [Релиз](https://github.com/likreina/lia_fit/releases/tag/v0.1.0-alpha.1)

## Решение владельца

Ручные проверки выпуска собраны в [№141](https://github.com/likreina/lia_fit/issues/141). Следующий основной этап — [UX/UI 2.0](https://github.com/likreina/lia_fit/issues/163). После него запланировано обсуждение [мультиспортивных программ](https://github.com/likreina/lia_fit/issues/164). ТЗ UX/UI 2.0 от 13.12 утверждено. База после [№165](https://github.com/likreina/lia_fit/pull/165) — `6c36bf1`. Даты и объём спринтов пока не определены. Платные сервисы и коммерческий контур остаются отложенными.

### Исходная версия

- Владелец продукта принял [90df24d](https://github.com/likreina/lia_fit/commit/90df24d1c85dd2e14487b7b7682ce2e696c5949a) в [№138](https://github.com/likreina/lia_fit/pull/138). Синхронизация истории [№140](https://github.com/likreina/lia_fit/pull/140) сохранила дерево файлов. [TEST](https://test.strebivo.com/app/) — 631c1e8. Выпуск через [№139](https://github.com/likreina/lia_fit/pull/139) на [STABLE](https://likreina.github.io/lia_fit/app/) — 1de3aa2, build 0502b2b537. Этапы 1А.2 и 1В выпущены для личного использования.
- [Браузеры](https://github.com/likreina/lia_fit/actions/runs/49115130868) · [CI релизного PR](https://github.com/likreina/lia_fit/actions/runs/49115134643) · [Deploy TEST](https://github.com/likreina/lia_fit/actions/runs/49115149630) · [Deploy STABLE](https://github.com/likreina/lia_fit/actions/runs/49116331188). Откат и состав выпуска зафиксированы в описании Release.
- Статус выпуска не меняет открытые результаты ручной приёмки. Риск потери данных или смешения каналов всегда рассматривается как P0.

## Последовательность и условия перехода

| Очередь | Состав и зависимость | Чем завершается |
|---|---|---|
| 0 · Контроль выпуска | QA-01 и незавершённая часть QA-06 первыми. QA-02–04 на устройствах, QA-05 при доступном обновлении TEST. Параллельно можно уточнять дизайн. | Протокол по каждой платформе. Неисполненные проверки остаются открытыми. Для инцидента указан ответственный и решение владельца продукта. |
| 1 · UX/UI 2.0 | Поставки 0–8 по [плану](../ux-ui-v2/README.md). Разработка — Codex. Группы U1–U6 сохраняют исходные ID и могут охватывать несколько поставок. | U6 объединяет проверенные экраны. Тесты, темы, языки, доступность и адаптация проверены на каждой поставке. Dot сверяет, Владелец продукта принимает. |
| 1 · Связанные решения | T1–T3, W, H1 и H2 уточнять по мере проектирования затронутых экранов. В UX входит только согласованное. Отдельная методика или синхронизация не должна задерживать утверждение визуальных требований. | У каждого предложения решение, связь с экраном и критерий. Для новых форматов сначала обратная совместимость, тест миграции и восстановление. |
| 2 · Мультиспортивность | После UX/UI и согласования пилота — M1. Вертикальный сценарий от плана бега и ходьбы до результата, затем плавание. M2 и M3 расширять по спорту, используя существующий реестр. | Один контракт, сохранность старых силовых планов, импорт и отчёт для утверждённых дисциплин. Таблица возможностей и тексты обновлены. |
| Постоянно · сопровождение | S, D1 и G планировать отдельно по риску. Сначала контроль доступов, проверок, восстановления и ролей. Автоматизации следуют за правилами переходов. | Доказательства контрольных процедур и проверка запретов. Нет незаметного расширения продуктового объёма. |
| Позднее · коммерческий этап | Только после отдельного разрешения. B1 → B2 → B3. Сначала бизнес-модель и права, затем аккаунты, данные, правовые основания, испытания, поддержка и решение о бете. | Отдельное решение владельца продукта по запуску. Даже P0 внутри COM не запускает этот этап сейчас. |

## Карта эпиков

Группы ниже задают границы ответственности и собирают подзадачи из разных разделов. Это **22 группы планирования**, из них одна ручная приёмка, и группа SEO, добавленная 14 декабря 2026. Каждый исходный ID расположен один раз. Связи между группами отражены в критериях Backlog. Для TD-01 используется существующая карточка №124. Остальные пункты D1 ведутся в №157. Два родительских эпика объединяют девять дочерних Issues. Остальные группы ведутся самостоятельными списками.

| Код | Эпик или контрольный список | Подзадачи | Всего |
|---|---|---|---|
| [QA](https://github.com/likreina/lia_fit/issues/141) | Приёмка выпуска | [QA-01](https://github.com/likreina/lia_fit/issues/141), [QA-02](https://github.com/likreina/lia_fit/issues/141), [QA-03](https://github.com/likreina/lia_fit/issues/141), [QA-04](https://github.com/likreina/lia_fit/issues/141), [QA-05](https://github.com/likreina/lia_fit/issues/141), [QA-06](https://github.com/likreina/lia_fit/issues/141) | 6 |
| [U1](https://github.com/likreina/lia_fit/issues/142) | Основа интерфейса | [UX-01](https://github.com/likreina/lia_fit/issues/142), [UX-02](https://github.com/likreina/lia_fit/issues/142), [UX-22](https://github.com/likreina/lia_fit/issues/142), [TD-02](https://github.com/likreina/lia_fit/issues/142), [TD-03](https://github.com/likreina/lia_fit/issues/142) | 5 |
| [U2](https://github.com/likreina/lia_fit/issues/143) | Сегодня и тренировка | [UX-03](https://github.com/likreina/lia_fit/issues/143), [UX-04](https://github.com/likreina/lia_fit/issues/143), [UX-05](https://github.com/likreina/lia_fit/issues/143), [UX-06](https://github.com/likreina/lia_fit/issues/143), [UX-07](https://github.com/likreina/lia_fit/issues/143), [UX-19](https://github.com/likreina/lia_fit/issues/143), [TR-02](https://github.com/likreina/lia_fit/issues/143), [TR-03](https://github.com/likreina/lia_fit/issues/143), [TR-05](https://github.com/likreina/lia_fit/issues/143) | 9 |
| [U3](https://github.com/likreina/lia_fit/issues/144) | Программы и отчёты | [UX-08](https://github.com/likreina/lia_fit/issues/144), [UX-09](https://github.com/likreina/lia_fit/issues/144), [UX-10](https://github.com/likreina/lia_fit/issues/144), [TR-11](https://github.com/likreina/lia_fit/issues/144) | 4 |
| [U4](https://github.com/likreina/lia_fit/issues/145) | Прогресс и восстановление | [UX-11](https://github.com/likreina/lia_fit/issues/145), [UX-12](https://github.com/likreina/lia_fit/issues/145), [UX-13](https://github.com/likreina/lia_fit/issues/145), [UX-14](https://github.com/likreina/lia_fit/issues/145), [UX-15](https://github.com/likreina/lia_fit/issues/145), [UX-16](https://github.com/likreina/lia_fit/issues/145), [UX-17](https://github.com/likreina/lia_fit/issues/145), [UX-18](https://github.com/likreina/lia_fit/issues/145) | 8 |
| [U5](https://github.com/likreina/lia_fit/issues/146) | Питание, профиль и лендинг | [UX-20](https://github.com/likreina/lia_fit/issues/146), [UX-21](https://github.com/likreina/lia_fit/issues/146), [UX-23](https://github.com/likreina/lia_fit/issues/146) | 3 |
| [U6](https://github.com/likreina/lia_fit/issues/147) | Приёмка UX/UI | [UX-24](https://github.com/likreina/lia_fit/issues/147) | 1 |
| [T1](https://github.com/likreina/lia_fit/issues/148) | Правила нагрузки и целей | [TR-01](https://github.com/likreina/lia_fit/issues/148), [TR-04](https://github.com/likreina/lia_fit/issues/148) | 2 |
| [T2](https://github.com/likreina/lia_fit/issues/149) | Ввод и автономность | [TR-06](https://github.com/likreina/lia_fit/issues/149), [TR-07](https://github.com/likreina/lia_fit/issues/149), [TR-08](https://github.com/likreina/lia_fit/issues/149) | 3 |
| [T3](https://github.com/likreina/lia_fit/issues/150) | Расписание и календарь | [TR-09](https://github.com/likreina/lia_fit/issues/150), [TR-10](https://github.com/likreina/lia_fit/issues/150), [PS-08](https://github.com/likreina/lia_fit/issues/150) | 3 |
| [M1](https://github.com/likreina/lia_fit/issues/151) | Контракт и пилот | [SP-01](https://github.com/likreina/lia_fit/issues/151), [SP-02](https://github.com/likreina/lia_fit/issues/151), [SP-03](https://github.com/likreina/lia_fit/issues/151), [SP-08](https://github.com/likreina/lia_fit/issues/151) | 4 |
| [M2](https://github.com/likreina/lia_fit/issues/152) | Следующие виды спорта | [SP-04](https://github.com/likreina/lia_fit/issues/152), [SP-05](https://github.com/likreina/lia_fit/issues/152), [SP-06](https://github.com/likreina/lia_fit/issues/152), [SP-07](https://github.com/likreina/lia_fit/issues/152) | 4 |
| [M3](https://github.com/likreina/lia_fit/issues/153) | Аналитика и обмен | [SP-09](https://github.com/likreina/lia_fit/issues/153), [SP-10](https://github.com/likreina/lia_fit/issues/153), [SP-11](https://github.com/likreina/lia_fit/issues/153), [SP-12](https://github.com/likreina/lia_fit/issues/153), [SP-13](https://github.com/likreina/lia_fit/issues/153), [SP-14](https://github.com/likreina/lia_fit/issues/153), [SP-15](https://github.com/likreina/lia_fit/issues/153) | 7 |
| [W](https://github.com/likreina/lia_fit/issues/154) | Методология восстановления | [WL-01](https://github.com/likreina/lia_fit/issues/154), [WL-02](https://github.com/likreina/lia_fit/issues/154), [WL-03](https://github.com/likreina/lia_fit/issues/154) | 3 |
| [H1](https://github.com/likreina/lia_fit/issues/155) | Режимы и предпочтения | [PS-01](https://github.com/likreina/lia_fit/issues/155), [PS-02](https://github.com/likreina/lia_fit/issues/155), [PS-07](https://github.com/likreina/lia_fit/issues/155), [PS-09](https://github.com/likreina/lia_fit/issues/155) | 4 |
| [H2](https://github.com/likreina/lia_fit/issues/156) | Синхронизация настроек | [PS-03](https://github.com/likreina/lia_fit/issues/156), [PS-04](https://github.com/likreina/lia_fit/issues/156), [PS-05](https://github.com/likreina/lia_fit/issues/156), [PS-06](https://github.com/likreina/lia_fit/issues/156) | 4 |
| [D1](https://github.com/likreina/lia_fit/issues/157) | Сопровождение | [TD-01](https://github.com/likreina/lia_fit/issues/124), [TD-04](https://github.com/likreina/lia_fit/issues/157), [TD-05](https://github.com/likreina/lia_fit/issues/157), [TD-06](https://github.com/likreina/lia_fit/issues/157), [TD-07](https://github.com/likreina/lia_fit/issues/157), [TD-08](https://github.com/likreina/lia_fit/issues/157) | 6 |
| [S](https://github.com/likreina/lia_fit/issues/158) | Безопасность | [SEC-01](https://github.com/likreina/lia_fit/issues/158), [SEC-02](https://github.com/likreina/lia_fit/issues/158), [SEC-03](https://github.com/likreina/lia_fit/issues/158), [SEC-04](https://github.com/likreina/lia_fit/issues/158) | 4 |
| [G](https://github.com/likreina/lia_fit/issues/159) | Управление работой | [PM-01](https://github.com/likreina/lia_fit/issues/159), [PM-02](https://github.com/likreina/lia_fit/issues/159), [PM-03](https://github.com/likreina/lia_fit/issues/159), [PM-04](https://github.com/likreina/lia_fit/issues/159), [PM-05](https://github.com/likreina/lia_fit/issues/159), [PM-06](https://github.com/likreina/lia_fit/issues/159), [PM-07](https://github.com/likreina/lia_fit/issues/159) | 7 |
| [B1](https://github.com/likreina/lia_fit/issues/160) | Продукт и права | [COM-01](https://github.com/likreina/lia_fit/issues/160), [COM-02](https://github.com/likreina/lia_fit/issues/160), [COM-08](https://github.com/likreina/lia_fit/issues/160), [COM-13](https://github.com/likreina/lia_fit/issues/160) | 4 |
| [B2](https://github.com/likreina/lia_fit/issues/161) | Аккаунты и данные | [COM-03](https://github.com/likreina/lia_fit/issues/161), [COM-04](https://github.com/likreina/lia_fit/issues/161), [COM-05](https://github.com/likreina/lia_fit/issues/161), [COM-06](https://github.com/likreina/lia_fit/issues/161), [COM-07](https://github.com/likreina/lia_fit/issues/161) | 5 |
| [B3](https://github.com/likreina/lia_fit/issues/162) | Проверка и запуск | [COM-09](https://github.com/likreina/lia_fit/issues/162), [COM-10](https://github.com/likreina/lia_fit/issues/162), [COM-11](https://github.com/likreina/lia_fit/issues/162), [COM-12](https://github.com/likreina/lia_fit/issues/162), [COM-14](https://github.com/likreina/lia_fit/issues/162) | 5 |
| [SEO](https://github.com/likreina/lia_fit/issues/168) | Поисковая видимость | [SEO-01](https://github.com/likreina/lia_fit/issues/168), [SEO-02](https://github.com/likreina/lia_fit/issues/168), [SEO-03](https://github.com/likreina/lia_fit/issues/168), [SEO-04](https://github.com/likreina/lia_fit/issues/169), [SEO-05](https://github.com/likreina/lia_fit/issues/168), [SEO-06](https://github.com/likreina/lia_fit/issues/168), [SEO-07](https://github.com/likreina/lia_fit/issues/170), [SEO-08](https://github.com/likreina/lia_fit/issues/168), [SEO-09](https://github.com/likreina/lia_fit/issues/168), [SEO-10](https://github.com/likreina/lia_fit/issues/168), [SEO-11](https://github.com/likreina/lia_fit/issues/168), [SEO-12](https://github.com/likreina/lia_fit/issues/168) | 12 |


## UX/UI 2.0 · реализация

14.12.2026 · [Фундамент принят, PR №166 в develop](../ux-ui-v2/README.md). UX-01 и TD-03 выполнены, TD-02 продолжается при переносе экранов. В работе [UX-02](https://github.com/likreina/lia_fit/issues/142), вариант А и единая история переходов. UX-22 остаётся в волне 7.

[ТЗ](../ux-ui-v2/SPEC.md) задаёт решения Q1–Q17. Н1–4, Н6–8 и Н11 приняты. Н5, Н9–10 и Н12–16 отложены. Справочник с Н11 поставляется в волне 6, онбординг в волне 7. Номера групп ниже не задают очерёдность.

1. **U1.** Дизайн-система, навигация, онбординг и пустые состояния. Совместно проверить правила токенов, CSS и границу с TD-01.
2. **U2.** «Сегодня», режимы тренировки, журнал, карточка, редактирование задним числом и справочник. Таймер TR-05 остаётся в UX-04.
3. **U3.** Программы, проверка импорта и отчёты. Существующую привязку сохранить. Расписание Н9 и вход из карточки Н10 (TR-11) отложены.
4. **U4.** Прогресс, сила, цели, нагрузка, замеры, шаги, самочувствие и другие виды спорта. Правило синонимов TR-04 уточняется отдельно.
5. **U5.** Питание, вода, профиль и лендинг.
6. **U6.** Независимая проверка всей матрицы после U1–U5. На каждой поставке уже проверены темы, RU/EN/DE, мобильная компоновка, клавиатура, доступность и регрессии.

Обязательные связи между целыми карточками отмечены в GitHub как зависимости. Если нужен только один пункт другого эпика, зависимость указана у конкретного ID в Backlog. Статусы читаются на [доске](https://github.com/users/likreina/projects/1), при недоступности доски ход работы фиксируется в Issues.

## Сверка завершённого выпуска

Реализация принята владельцем в объёме 1А.2 и 1В. Для №115 и №118 отдельно ведутся незавершённые ручные проверки в [№141](https://github.com/likreina/lia_fit/issues/141). Закрытие Issue не подтверждает ручной PASS. №124 остаётся открытым для проверки оставшейся логики экранов.

| Issue | Состояние при сверке | Основание и связь с дальнейшими работами |
|---|---|---|
| [№109](https://github.com/likreina/lia_fit/issues/109) | Закрыт | Приняты исправления двойного веса, сравнения вариантов и плана/факта. TR-01 относится к отдельной методике. |
| [№110](https://github.com/likreina/lia_fit/issues/110) | Закрыт | Семейства, варианты и параметры есть. TR-04 уточняет конкретный потребитель данных — цели. |
| [№111](https://github.com/likreina/lia_fit/issues/111) | Закрыт | Смена варианта, замена и возврат в план приняты. Эргономика TR-02 и TR-03 остаётся в U2. |
| [№112](https://github.com/likreina/lia_fit/issues/112) | Закрыт | ID, требования тренера, отчёты и проверки импорта приняты. Камера — QA-04, расписание — T3. |
| [№113](https://github.com/likreina/lia_fit/issues/113) | Закрыт | Независимое самочувствие и настроение 4 приняты. WL-03 отдельно про старые копии. |
| [№114](https://github.com/likreina/lia_fit/issues/114) | Закрыт | Тексты лендинга приняты. UX-23 охватывает будущий дизайн. |
| [№115](https://github.com/likreina/lia_fit/issues/115) | Закрыт | TEST на отдельном origin. R-13 перенесён в QA-01. Без реального прогона не ставить PASS. |
| [№116](https://github.com/likreina/lia_fit/issues/116) | Закрыт | Публикация по закреплённым SHA и инструкция stable_ref есть. Учебный откат — SEC-04. |
| [№117](https://github.com/likreina/lia_fit/issues/117) | Закрыт | Восемь профилей и визуальные проверки выполнены на 631c1e8. Физические устройства ведутся отдельно. |
| [№118](https://github.com/likreina/lia_fit/issues/118) | Закрыт | Механизм и автоматические проверки приняты. Физический сценарий перенесён в QA-05. |
| [№119](https://github.com/likreina/lia_fit/issues/119) | Закрыт | Владелец продукта подтвердил исправление 11 High. Контроль предупреждений и правил веток — SEC-01/02. |
| [№120](https://github.com/likreina/lia_fit/issues/120) | Закрыт | Старые CSS-переопределения устранены. Токены и дальнейшая дедупликация — U1. |
| [№121](https://github.com/likreina/lia_fit/issues/121) | Закрыт | Эталоны приняты для внутреннего выпуска. UX-24 ведёт новые изменения отдельно. |
| [№122](https://github.com/likreina/lia_fit/issues/122) | Закрыт | Обновления [№107](https://github.com/likreina/lia_fit/pull/107) перенесены через [№108](https://github.com/likreina/lia_fit/pull/108). В package.json уже есть Stylelint 18, PDF.js 6, Tesseract 7 и TypeScript 7. Для Actions есть TD-05. |
| [№123](https://github.com/likreina/lia_fit/issues/123) | Закрыт | Защита загрузки повреждённой записи и регрессия damaged.spec.js реализованы. |
| [№124](https://github.com/likreina/lia_fit/issues/124) | Открыт · TD-01 | В [№128](https://github.com/likreina/lia_fit/pull/128) выделены модули. Согласовать остаток render, renderDetail и окон с UX-02. Остаток ведётся здесь. |
| [№125](https://github.com/likreina/lia_fit/issues/125) | Закрыт | Контракт Sport Registry существует. Программные строки новых типов вести в SP-01 после согласования. |
| [№126](https://github.com/likreina/lia_fit/issues/126) | Закрыт | TEST на отдельном origin, перенаправление старого пути подтверждено. Правка устаревшего текста — TD-07. |
| [№127](https://github.com/likreina/lia_fit/issues/127) | Закрыт | Тег и GitHub Release созданы на 1de3aa2. Ограничения опубликованы. |

**Открытые PR отдельно.** [№102](https://github.com/likreina/lia_fit/pull/102), [№103](https://github.com/likreina/lia_fit/pull/103), [№104](https://github.com/likreina/lia_fit/pull/104), [№105](https://github.com/likreina/lia_fit/pull/105) — открытые обновления Actions. [№106](https://github.com/likreina/lia_fit/pull/106) закрыт без отдельного слияния; в локальном кандидате закреплён `upload-pages-artifact` v5. Проверить результирующий набор по TD-05, без дублирования Issues. [№10](https://github.com/likreina/lia_fit/pull/10) закрыт без слияния по TD-08; 21st MCP не подключаем. [№107](https://github.com/likreina/lia_fit/pull/107) закрыт без слияния. [№130](https://github.com/likreina/lia_fit/pull/130)–[№137](https://github.com/likreina/lia_fit/pull/137) включены в [№138](https://github.com/likreina/lia_fit/pull/138) и закрыты без отдельного слияния.

## Открытые решения

- Решения владельца от 19.12.2026: PS-08 входит в объём, несколько слотов одной даты независимы; «Сегодня» первой показывает ближайшую невыполненную тренировку по времени. WL-02, PS-09 и SEO-07 не входят в текущую сборку. Действующие шкалы и адрес не меняются.
- Из технической сборки отдельно отложены две операции: очистка выбранного дневника на устройстве (Q16, [№146](https://github.com/likreina/lia_fit/issues/146)) и удаление старых кэшей и регистрации TEST ([№173](https://github.com/likreina/lia_fit/issues/173)). Оба старых пути TEST сняты с публикации по решению владельца; прямой адрес и изоляция TEST остаются в объёме; остальные условия проверки и выкладки не меняются.
- Физические устройства проверяются после согласованной выкладки в `main`, сначала в режиме просмотра без перезаписи дневника. До выкладки сохраняются функциональные проверки и браузерная матрица.
- Существующие согласованные правила нагрузки и сравнения не заменяются; пороги Q4 проверяются отдельно как пороги отображения.
- Согласовать пилот мультиспорта и общую схему синхронизации параметров. До автоматизации переходов утвердить полномочия и правила PM-06.
- SEO, решено 14.12.2026: домен strebivo.com, счётчики не подключаются, страницы SEO-09 и SEO-12 — после волны 7. Открыто: план переноса данных и дата переезда (SEO-07, [№170](https://github.com/likreina/lia_fit/issues/170)), подключение Search Console и Вебмастера (SEO-06), [№168](https://github.com/likreina/lia_fit/issues/168).
- Коммерческие решения отложены. Отдельное разрешение потребуется до подключения платных услуг или привлечения участников.
