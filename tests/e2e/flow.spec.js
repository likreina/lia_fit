import {reportPdf} from './pdf-report.js';
import {test, expect, withToken, DATA} from './fixtures.js';
import {chooseWorkoutExercise,showWorkoutTable,openWorkoutExerciseMenu,confirmLiveWorkout,openWorkoutVariant} from './v2/ux04-test-tools.js';
import ExcelJS from 'exceljs';
import {readFileSync} from 'node:fs';

// R-13: сквозные сценарии контрольной приёмки — одним проходом через интерфейс, как у человека:
// импорт программы → тренировка по ней → смена варианта посреди упражнения → синхронизация →
// отчёт на экране, в PDF и Excel; самочувствие без цикла; работа без сети и повторный вход.
const lastDate = DATA.workouts.map(w => w.date).sort().pop();
const day = new Date(new Date(lastDate + 'T10:00:00').getTime() + 864e5);
const iso = day.toISOString().slice(0, 10);

test('R-13: импорт → программа → запись → смена варианта → синхронизация → отчёт на экране, в PDF и Excel', async ({page, repo, errors}) => {
  repo.data.profile = {wgoal: 3, pseed: 2};
  await withToken(page);
  await page.clock.setFixedTime(day);
  await page.goto('/app/#program');
  // 1. импорт: программа из сообщения тренера
  await page.locator('#pg_text').fill('День 1\nБолгарские выпады без степа 3*10\nЖим ногами 3*12');
  await page.locator('#pg_textgo').click();
  await expect(page.locator('#pgv')).toBeVisible();
  await page.locator('#pgform [type=submit]').click();
  await expect.poll(() => repo.data.profile.programs?.length).toBe(1);
  const prog = () => repo.data.profile.programs[0];
  expect(prog().days[0].items.map(i => i.src)).toEqual(['Болгарские выпады без степа', 'Жим ногами']);
  // 2. тренировка по программе
  await page.locator('[data-pgo]').first().click();
  await expect(page.locator('#lv')).toBeVisible();
  const ex=await showWorkoutTable(page);
  await expect(ex.locator('h3')).toContainText('Болгарские');
  // два подхода как назначено, затем — смена варианта: «со степа» для оставшихся
  await ex.locator('[data-ok="0"]').click();
  await ex.locator('[data-ok="1"]').click();
  await openWorkoutVariant(ex);
  await ex.locator('[data-cond="st"][data-cv="1"]').click();
  await expect(page.locator('#lv_say')).toContainText('Прошлые остались без изменений');
  const ex2 = page.locator('#lv_list .lvx').nth(1);
  await expect(ex2.locator('h3')).toContainText('Болгарские');
  await ex2.locator('[data-ok="0"]').click();
  // второе упражнение — целиком
  const ex3=await chooseWorkoutExercise(page,2);
  await openWorkoutExerciseMenu(ex3);
  await ex3.locator('[data-all]').click();
  await confirmLiveWorkout(page);
  await expect(page.locator('#lv')).toBeHidden();
  // 3. синхронизация: тренировка ушла в репозиторий, у записей одна строка плана (pi), условия сохранены
  await expect.poll(() => repo.data.workouts.find(w => w.date === iso)).toBeTruthy();
  const saved = repo.data.workouts.find(w => w.date === iso);
  const bul = saved.items.filter(i => /Болгарские/.test(i.ex));
  expect(bul.length).toBe(2);
  expect(bul[0].pi).toBe(bul[1].pi);
  expect(bul.map(i => i.st ?? 0)).toEqual([0, 1]);
  await expect.poll(() => prog().done?.length).toBe(1);
  // 4. отчёт на экране: строка «с отклонением» — тренер просил без степа
  await page.goto('/app/#program');
  await page.locator('#pg_body [data-pgtab="res"]').click();
  const pf = page.locator('#tab-program .pfl').first();
  await expect(pf).toContainText('не выполнено условие тренера: степ');
  // PDF — тот же отчёт, скачивается файлом с названием отчёта
  const pdf = await reportPdf(page, page.locator('#tab-program [data-ppdf]:visible').first());
  expect(pdf.name).toMatch(/итоги.*«.*»\.pdf$/i);
  expect(pdf.text).toContain('Болгарские выпады');
  expect(pdf.text).toContain('Результаты упражнений');
  expect(pdf.text).toMatch(/Стр\. 1 из \d+/);
  // Excel — лист «Итоги программ» с теми же строками
  await page.goto('/app/#journal');
  await page.locator('#tab-journal .jhead .xmore summary').click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#exp2').click()]);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(readFileSync(await dl.path()));
  const ps = wb.getWorksheet('Итоги программ');
  expect(ps).toBeTruthy();
  const cells = [];
  ps.eachRow(r => cells.push(r.values.join(' | ')));
  expect(cells.some(t => /Болгарские выпады/.test(t))).toBe(true);
  expect(cells.some(t => /Жим ногами/.test(t))).toBe(true);
});

test('R-13: самочувствие без цикла, работа без сети и повторный вход', async ({page, repo, errors}) => {
  // профиль без цикла (мужской) — самочувствие всё равно сохраняется и видно
  repo.data.profile = {wgoal: 3, pseed: 2, sex: 'm'};
  await withToken(page);
  await page.goto('/app/');
  const mood = page.locator('.wmood [data-wmood]').nth(1);
  await mood.click();
  await expect(page.locator('[data-today-mood]')).toHaveText('хорошо');
  await expect.poll(() => repo.puts.length).toBeGreaterThan(0);
  await page.goto('/app/#profile');
  await expect(page.locator('#subw a', {hasText: 'Цикл'})).toHaveCount(0);
  // без сети: GitHub недоступен — запись остаётся на устройстве и видна после перезагрузки
  repo.status = 500;
  await page.goto('/app/');
  await expect(page.locator('#st')).toContainText('GitHub недоступен');
  await expect(page.locator('[data-today-mood]')).toHaveText('хорошо');
  // сеть вернулась, повторный вход (ключ введён заново) — данные на месте
  repo.status = null;
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/token|tok/i.test(k)) localStorage.removeItem(k); });
  await withToken(page);
  await page.goto('/app/');
  await expect(page.locator('#st')).not.toContainText('GitHub недоступен');
  await expect(page.locator('[data-today-mood]')).toHaveText('хорошо');
});
