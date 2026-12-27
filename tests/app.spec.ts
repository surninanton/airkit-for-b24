import { test, expect } from '@playwright/test';
import { open, noHorizontalScroll, isMobile, nativeSelect } from './helpers';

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
  // длинный список со свободным вводом — подсказка при вводе: печатаем прямо в поле
  const combo = page.locator('.b24-modal .b24-combobox').filter({ has: page.locator('input[placeholder="Выберите источник"]') });
  await combo.click();
  await combo.locator('input').fill('Своя служба 7');
  await page.locator('.b24-dialog__item', { hasText: 'Своя служба 7' }).first().click();
  await expect(combo.locator('input')).toHaveValue('Своя служба 7');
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

test.describe('DataTable: действия с уточнением в панели, размер страницы', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'десктоп');
    await page.setViewportSize({ width: 1500, height: 800 });
    await open(page, '/react.html');
  });
  const rows = (page: import('@playwright/test').Page) => page.locator('.b24-table-wrap').first().locator('tbody tr');

  test('«Изменить сумму»: поля появляются в панели, «Применить» неактивна, пока не заполнено, действие — только по ней', async ({ page }) => {
    await rows(page).nth(0).locator('input[type="checkbox"]').check();
    const bar = page.locator('.b24-grid-actions');
    const sumCell = rows(page).nth(0).locator('td[data-col="sum"]');
    const before = (await sumCell.textContent())!;
    await bar.getByRole('button', { name: /Действия/ }).click();
    await page.getByRole('menuitem', { name: 'Изменить сумму' }).click();
    const apply = bar.getByRole('button', { name: 'Применить' });
    await expect(apply).toBeDisabled();
    await expect(bar.getByRole('radiogroup')).toHaveCount(2);
    await bar.getByText('₽', { exact: true }).click();
    await bar.getByLabel('amount').fill('10');
    await expect(apply).toBeEnabled();
    expect(await sumCell.textContent()).toBe(before); // до «Применить» ничего не меняется
    await apply.click();
    await expect(bar.getByRole('button', { name: 'Применить' })).toHaveCount(0);
    expect(await sumCell.textContent()).not.toBe(before);
  });

  test('зависимые поля: тип значения зависит от выбранного поля, смена сбрасывает значение', async ({ page }) => {
    await rows(page).nth(0).locator('input[type="checkbox"]').check();
    const bar = page.locator('.b24-grid-actions');
    await bar.getByRole('button', { name: /Действия/ }).click();
    await page.getByRole('menuitem', { name: 'Параметры сделки' }).click();
    const apply = bar.getByRole('button', { name: 'Применить' });
    await nativeSelect(bar, 'Поле').selectOption('owner');
    await expect(bar.locator('select').nth(1)).toBeVisible();
    await bar.locator('select').nth(1).selectOption({ index: 2 });
    await expect(apply).toBeEnabled();
    await nativeSelect(bar, 'Поле').selectOption('closed');
    await expect(bar.getByRole('radiogroup')).toBeVisible();
    await expect(apply).toBeDisabled(); // значение сброшено, поле обязательное
    await bar.getByText('Да', { exact: true }).click();
    await expect(apply).toBeEnabled();
  });

  test('«Показывать по» и пагинация — в нижней панели; размер страницы запоминается', async ({ page }) => {
    const bar = page.locator('.b24-grid-actions');
    await expect(bar).toBeVisible(); // панель видна и без отметки
    await expect(rows(page)).toHaveCount(10);
    await nativeSelect(bar, 'Показывать по').selectOption('20');
    await expect(rows(page)).toHaveCount(20);
    await expect(bar.locator('.b24-pagination')).toBeVisible();
    await page.reload();
    await expect(rows(page)).toHaveCount(20);
    await expect(nativeSelect(bar, 'Показывать по')).toHaveValue('20');
  });
});
