import {test, expect} from '../fixtures.js';

for (const [lang, backup, replace, warning, support, secrets] of [
  ['ru','Твои данные','Записи из копии заменят текущие','неотправленные изменения','Если что-то не работает','Не отправляй ключи'],
  ['en','Your data','rather than merging','unsynced changes','If something isn’t working','Never send keys'],
  ['de','Deine Daten','zusammengeführt','nicht synchronisierte Änderungen','Wenn etwas nicht funktioniert','Schick niemals Schlüssel'],
]) {
  test(`COM-12 · «Гид» о данных и безопасном отчёте (${lang})`, async ({page}) => {
    await page.addInitScript(locale=>{
      localStorage.setItem('lia_lang',locale);
      localStorage.setItem('lia_onb','later');
      localStorage.setItem('lia_disc','1');
    },lang);
    await page.goto('/app/#guide?a=10');
    const article=page.locator('#tab-guide article');
    await expect(article.locator('h1')).toHaveText(backup);
    await expect(article).toContainText(replace);
    await expect(article).toContainText(warning);
    await page.goto('/app/#guide?a=39');
    await expect(article.locator('h1')).toHaveText(support);
    await expect(article.locator('.gd-body')).toContainText(secrets);
    await expect(article.locator('.gd-body a')).toHaveCount(0);
  });
}
