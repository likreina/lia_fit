import {test, expect} from '../fixtures.js';

async function openPast(page) {
  await page.locator('#jpast').evaluate(button => button.click());
  const picker = page.locator('#spk_past');
  await expect(picker.or(page.locator('#ov.on')).first()).toBeVisible();
  if (await picker.isVisible()) await picker.click();
  await expect(page.locator('#ov')).toBeVisible();
}

test('without a program the past workout keeps only the list', async ({page, repo, errors}) => {
  repo.data.profile.programs = [];
  await page.goto('/app/#journal');
  await openPast(page);
  await expect(page.locator('#fprog')).toBeHidden();
  await expect(page.locator('label:has(#fc)')).toContainText('Заполнить как в тренировке');
});

for (const [theme, width] of [['light', 320], ['dark', 1440]]) {
  test(`the switch fills the program day and restores the form, ${theme} ${width}`, async ({page}) => {
    await page.emulateMedia({colorScheme: theme});
    await page.setViewportSize({width, height: 800});
    await page.goto('/app/?demo#journal');
    await openPast(page);
    await expect(page.locator('#fprog')).toContainText(/Неделя \d+ · .+ — упражнения и план/);
    await expect(page.locator('#rows .row')).toHaveCount(1);
    await page.locator('#fpg').click();
    await expect(page.locator('#rows .row')).toHaveCount(4);
    await expect(page.locator('#rows .row .fs').first()).toHaveValue(/[1-9]/);
    await expect(page.locator('label:has(#fc)')).toContainText('Или из прошлой тренировки');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#fpg').click();
    await expect(page.locator('#rows .row')).toHaveCount(1);
  });
}
