import {test, expect, openProfileActions} from '../fixtures.js';

for (const [lang, backup, replace, warning, support, secrets] of [
  ['ru','Резервная копия и удаление данных','Записи из копии заменят текущие','неотправленные изменения','Если что-то не работает','Не отправляй ключи'],
  ['en','Backups and deleting data','rather than merging','unsynced changes','If something isn’t working','Do not send tokens'],
  ['de','Sicherung und Datenlöschung','nicht zusammengeführt','nicht synchronisierter Änderungen','Wenn etwas nicht funktioniert','Sende keine Tokens'],
]) {
  test(`COM-12 · справка о данных и безопасном отчёте (${lang})`, async ({page}) => {
    await page.addInitScript(locale=>{
      localStorage.setItem('lia_lang',locale);
      localStorage.setItem('lia_onb','later');
      localStorage.setItem('lia_disc','1');
    },lang);
    await page.goto('/app/#profile');
    await expect(page.locator('#tab-profile')).toBeVisible();
    await openProfileActions(page);
    await page.locator('#helpopen').click();
    await expect(page.locator('#helpv')).toBeVisible();
    await page.locator('#h-backup summary').click();
    await expect(page.locator('#h-backup[open] summary b')).toHaveText(backup);
    await expect(page.locator('#h-backup[open] li').last()).toContainText(replace);
    await expect(page.locator('#h-backup[open] .note')).toContainText(warning);
    await page.locator('#h-support summary').click();
    await expect(page.locator('#h-support[open] summary b')).toHaveText(support);
    await expect(page.locator('#h-support[open] .note')).toContainText(secrets);
    await expect(page.locator('#h-support a')).toHaveCount(0);
  });
}
