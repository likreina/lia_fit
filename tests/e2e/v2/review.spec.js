import {test,expect} from '@playwright/test';

async function contrast(button) {
  return button.evaluate(el => {
    function luminance(rgb) {
      const [r,g,b] = rgb.match(/\d+/g).map(n => {
        const c = n / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return .2126*r + .7152*g + .0722*b;
    }
    const style = getComputedStyle(el);
    const fg = luminance(style.color), bg = luminance(style.backgroundColor);
    return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
  });
}

test('D1 · контраст основной кнопки, включая удержание', async ({page}) => {
  for (const theme of ['light','dark']) {
    await page.goto('/test/ui/?theme='+theme);
    const button = page.locator('#check');
    await expect(button).toHaveCSS('background-color','rgb(214, 45, 32)');
    expect(await contrast(button)).toBeGreaterThanOrEqual(4.5);
    await button.focus();
    expect(await contrast(button)).toBeGreaterThanOrEqual(4.5);
    await button.hover();
    expect(await contrast(button)).toBeGreaterThanOrEqual(4.5);
    await page.mouse.down();
    try {
      await expect(page.locator('#check:active')).toHaveCount(1);
      await expect(button).toHaveCSS('background-color','rgb(184, 36, 26)');
      expect(await contrast(button)).toBeGreaterThanOrEqual(4.5);
    } finally {
      await page.mouse.up();
    }
    await expect(button).toHaveCSS('background-color','rgb(214, 45, 32)');
  }
});

test('D2 · локаль, оба разделителя и дробное приращение', async ({page}) => {
  await page.goto('/test/ui/');
  const weight = page.locator('#weight');
  const plus = page.locator('[data-step="2.5"]');
  await plus.click();
  for (const lang of ['ru','en','de']) {
    const sep = lang === 'en' ? '.' : ',';
    await page.locator('button[lang='+lang+']').click();
    await expect(weight).toHaveValue('42'+sep+'5');
    for (const raw of ['42.5','42,5']) {
      await weight.fill(raw);
      await page.locator('#reps').fill('8');
      await expect(weight).toHaveValue('42'+sep+'5');
      await page.locator('#check').click();
      await expect(page.locator('#result')).toHaveClass('notice ok');
      await plus.click();
      await expect(weight).toHaveValue('45');
      await page.locator('[data-step="-2.5"]').click();
      await expect(weight).toHaveValue('42'+sep+'5');
    }
  }
  await weight.fill('0,2');
  await plus.evaluate(el => { el.dataset.step = '0.1'; });
  for (let i=0;i<3;i++) await page.locator('[data-step="0.1"]').click();
  await expect(weight).toHaveValue('0,5');
});

test('D3 · ноль, отсутствие записей, неполная неделя и отсутствие цели', async ({page}) => {
  await page.goto('/test/ui/');
  const result = page.locator('#metric');
  for (const [lang,empty,few] of [['ru','нет записей','часть недели'],['en','no diary entries','part of the week'],['de','keine Einträge','teilweise geladen']]) {
    await page.locator('button[lang='+lang+']').click();
    await page.locator('[data-label=zero]').click();
    await expect(result.locator('.stat')).toHaveText('0');
    await expect(result.locator('.ring')).toHaveCount(1);
    for (const [state,reason] of [['none',empty],['few',few]]) {
      await page.locator('[data-label='+state+']').click();
      await expect(result.locator('.stat')).toHaveText('—');
      await expect(result).toContainText(reason);
      await expect(result.locator('.ring')).toHaveCount(0);
    }
    await page.locator('[data-label=noGoal]').click();
    await expect(result.locator('.stat')).toHaveText('3');
    await expect(result.locator('.ring')).toHaveCount(0);
    await expect(result.getByRole('button')).toBeVisible();
  }
});

test('D4 · выпадающее меню, окно по центру и нижний лист', async ({page}) => {
  await page.goto('/test/ui/');
  for (const [width,height] of [[1280,800],[320,568]]) {
    await page.setViewportSize({width,height});
    // Дождаться обработки смены компоновки, которая закрывает ранее открытое меню.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const trigger = page.locator('.icon:visible');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu');
    if (width >= 1024) {
      await expect(menu).toBeVisible();
      const pos = await trigger.boundingBox(), box = await menu.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(pos.y+pos.height);
      expect(Math.abs(box.x+box.width-pos.x-pos.width)).toBeLessThan(2);
      await expect(menu.getByRole('menuitem').first()).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(menu.getByRole('menuitem').last()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
    }
    await expect(menu).toBeHidden();
    const dialog = page.locator('#help');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button')).toBeFocused();
    const rect = await dialog.boundingBox();
    expect(Math.abs(rect.x+rect.width/2-width/2)).toBeLessThan(2);
    const offset = width >= 1024 ? rect.y+rect.height/2-height/2 : rect.y+rect.height-height;
    expect(Math.abs(offset)).toBeLessThan(2);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});
