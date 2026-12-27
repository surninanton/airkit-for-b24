import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test('React <Filter>: «Добавить поле» чекбоксами, nullable «Не заполнено», ⚙ настройка пресетов', async ({ page }) => {
  test.skip(isMobile(page), 'десктопный попап фильтра');
  await open(page, '/react.html');
  await page.locator('.b24-page-header .b24-filter__icon[aria-label="Открыть фильтр"]').click();
  const popup = page.locator('.b24-filter-popup');
  await expect(popup).toBeVisible();
  const before = await popup.locator('.b24-filter-popup__field').count();
  // список полей
  await popup.getByRole('button', { name: 'Добавить поле' }).click();
  const fp = page.locator('.b24-filter-fields');
  await expect(fp).toBeVisible();
  const items = fp.locator('.b24-filter-fields__item');
  expect(await items.count()).toBeGreaterThan(before);
  const off = items.filter({ has: page.locator('input:not(:checked)') }).first();
  const label = (await off.textContent())!.trim();
  await off.locator('input').check();
  await expect(popup.locator('.b24-filter-popup__field', { hasText: label })).toBeVisible();
  await expect(fp).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fp).toBeHidden();
  await expect(popup).toBeVisible();
  // × справа от контрола скрывает поле одним кликом
  const added = popup.locator('.b24-filter-popup__field', { hasText: label });
  await added.locator('.b24-filter-popup__control > .b24-filter-popup__remove').click();
  await expect(added).toHaveCount(0);
  await expect(popup).toBeVisible();
  // nullable: «Не заполнено» у комментария
  const comment = popup.locator('.b24-filter-popup__field', { hasText: 'Комментарий' });
  if (!(await comment.count())) {
    await popup.getByRole('button', { name: 'Добавить поле' }).click();
    await items.filter({ hasText: 'Комментарий' }).locator('input').check();
    await page.keyboard.press('Escape');
  }
  await comment.locator('select.b24-filter-popup__mode').selectOption('empty');
  await expect(comment.locator('input.b24-input')).toHaveCount(0);
  await popup.getByRole('button', { name: /Найти/ }).click();
  const chip = page.locator('.b24-page-header .b24-filter__chip', { hasText: 'Комментарий: не заполнено' });
  await expect(chip).toHaveCount(1);
  // в узкой строке шапки чип мог уйти в «ещё N» — тогда виден он
  if (await chip.isHidden()) await expect(page.locator('.b24-page-header .b24-filter__chip--more')).toBeVisible();
  // ⚙ настройка пресетов
  await page.locator('.b24-page-header .b24-filter__icon[aria-label="Открыть фильтр"]').click();
  await popup.getByRole('button', { name: 'Настроить фильтры' }).click();
  await expect(popup).toHaveClass(/is-editing/);
  const rows = popup.locator('.b24-filter-popup__preset');
  const n = await rows.count();
  expect(n).toBeGreaterThan(1);
  await rows.nth(n - 1).locator('.b24-filter-popup__grip').focus();
  await page.keyboard.press('ArrowUp');
  const movedName = (await rows.nth(n - 2).locator('.b24-filter-popup__preset-name').textContent())!;
  await rows.nth(n - 2).getByRole('button', { name: /Закрепить/ }).click();
  await expect(rows.nth(n - 2)).toHaveClass(/is-pinned/);
  await popup.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(popup).not.toHaveClass(/is-editing/);
  await expect(rows.nth(n - 2)).toContainText(movedName);
  await expect(rows.nth(n - 2).locator(':scope > svg')).toHaveCount(2);   // 📌 закреплён + ★ избранный («Крупные» в демо — favorite)
});
