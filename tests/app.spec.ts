import { test, expect } from '@playwright/test';
import { open, noHorizontalScroll, isMobile } from './helpers';

// Демо компонентов приложения: страница собирается без ошибок, на десктопе без горизонтальной прокрутки
for (const path of ['index.html', 'react.html']) {
  test(`${path}: без ошибок`, async ({ page }) => {
    const { errors } = await open(page, `/${path}`);
    await page.waitForLoadState('networkidle');
    if (!isMobile(page)) await noHorizontalScroll(page);
    expect(errors()).toEqual([]);
  });
}

test('React Combobox creatable: введённое значение доходит до onChange и показывается в поле', async ({ page }) => {
  await open(page, '/react.html');
  await page.getByRole('button', { name: /Создать/ }).first().click();
  const combo = page.locator('.b24-modal .b24-combobox[role="combobox"]').filter({ hasText: /Выберите источник/ });
  await combo.click();
  await page.locator('.b24-dialog__search input, .b24-dialog input[type="search"], .b24-dialog input').first().fill('Своя служба 7');
  await page.locator('.b24-dialog__item', { hasText: 'Своя служба 7' }).first().click();
  await expect(page.locator('.b24-modal .b24-combobox__value', { hasText: 'Своя служба 7' })).toBeVisible();
});
