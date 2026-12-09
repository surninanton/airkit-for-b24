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

test.describe('DataTable: шапка и панель при прокрутке страницы, массовое редактирование', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'проверяем на десктопе');
    await page.setViewportSize({ width: 1280, height: 420 });
    await open(page, '/react.html');
  });

  test('шапка видна при прокрутке страницы, панель отмеченных у низа окна', async ({ page }) => {
    const wrap = page.locator('.b24-table-wrap').first();
    await wrap.locator('tbody tr').first().locator('input[type="checkbox"]').check();
    await expect(page.locator('.b24-grid-actions')).toBeVisible();
    await wrap.scrollIntoViewIfNeeded();
    await page.evaluate(() => { const w = document.querySelector('.b24-table-wrap')!; window.scrollTo(0, w.getBoundingClientRect().top + window.scrollY + 120); });
    const barBottom = await page.evaluate(() => document.querySelector('.b24-shell__header')?.getBoundingClientRect().bottom ?? 0);
    await expect.poll(async () => Math.abs((await wrap.locator('thead th').nth(2).boundingBox())!.y - barBottom)).toBeLessThan(6);
    await expect.poll(async () => { const p = (await page.locator('.b24-grid-actions').boundingBox())!; return Math.abs(p.y + p.height - 420) <= 2; }).toBe(true);
    await noHorizontalScroll(page);
  });

  test('панель как в Б24: Редактировать, «— Действия —», «Для всех»; массовая правка с ошибкой по строке', async ({ page }) => {
    const wrap = page.locator('.b24-table-wrap').first();
    const rows = wrap.locator('tbody tr');
    await rows.nth(0).locator('input[type="checkbox"]').check();
    await rows.nth(1).locator('input[type="checkbox"]').check();
    const bar = page.locator('.b24-grid-actions');
    await expect(bar.getByRole('button', { name: 'Редактировать' })).toBeVisible();
    await expect(bar.getByRole('button', { name: /Действия/ })).toBeVisible();
    await expect(bar.getByText('Для всех')).toBeVisible();
    await bar.getByRole('button', { name: 'Редактировать' }).click();
    const inputs = wrap.locator('td.is-editing input[data-bulk-input]');
    await expect(inputs).toHaveCount(2);
    await expect(bar.getByRole('button', { name: 'Сохранить' })).toBeVisible();
    // Esc отменяет
    await inputs.first().press('Escape');
    await expect(wrap.locator('td.is-editing')).toHaveCount(0);
    // правка: первая строка — ок, вторая — ошибка сервера
    await bar.getByRole('button', { name: 'Редактировать' }).click();
    await inputs.nth(0).fill('1000');
    await inputs.nth(1).fill('20000000');
    await inputs.nth(1).press('Enter');
    await expect(wrap.locator('.b24-cell-error')).toContainText('согласование');
    await expect(wrap.locator('td.is-editing')).toHaveCount(2 /* сумма + ответственный у строки с ошибкой */);
    await inputs.nth(0).fill('5000');
    await bar.getByRole('button', { name: 'Сохранить' }).click();
    await expect(wrap.locator('td.is-editing')).toHaveCount(0);
  });
});

test('DataTable: синхронный throw в onCellEdit показывает текст ошибки и оставляет редактор', async ({ page }) => {
  await open(page, '/react.html');
  const wrap = page.locator('.b24-table-wrap').first();
  const cell = wrap.locator('tbody tr').first().locator('td[data-col="sum"]');
  await cell.dblclick();
  const input = cell.locator('input');
  await input.fill('13');
  await input.press('Enter');
  await expect(cell.locator('.b24-cell-error')).toContainText('синхронный throw');
  await expect(cell.locator('input')).toBeVisible();
});

test('шапка оболочки при прокрутке страницы становится плотной (html.b24-scrolled)', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'десктоп');
  await page.setViewportSize({ width: 1280, height: 420 });
  await open(page, '/react.html');
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect(page.locator('html')).toHaveClass(/b24-scrolled/);
  const bg = await page.locator('.b24-shell__header').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toMatch(/rgba\(\d+, \d+, \d+, 0\.8/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('html')).not.toHaveClass(/b24-scrolled/);
});
