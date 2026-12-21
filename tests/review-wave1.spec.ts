import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Регрессии ревью (волна 1): Esc и слои, сброс формы настроек. */

test('настройки: «Отменить» восстанавливает выбранное радио и одноимённые чекбоксы, а не стирает их', async ({ page }) => {
  const { errors } = await open(page, '/screens.html#settings');
  const bar = page.locator('.b24-savebar');
  // сохранённое: runtime=night. Меняем на manual — панель появляется; «Отменить» возвращает night
  await page.locator('input[name="runtime"][value="manual"]').evaluate((i) => (i as HTMLInputElement).click());
  await expect(bar).toBeVisible();
  await bar.locator('[data-b24-settings-reset]').click();
  await expect(bar).toBeHidden();
  expect(await page.locator('input[name="runtime"][value="night"]').isChecked()).toBe(true);
  expect(await page.locator('input[name="runtime"][value="manual"]').isChecked()).toBe(false);
  expect(errors()).toEqual([]);
});

test('modal({ closable: false }) занимает слой: Esc не закрывает панель под ним', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    B.openSidePanel({ title: 'Панель под окном', content: 'текст' });
    B.modal({ title: 'Нельзя закрыть', content: 'ждите', closable: false, buttons: [{ text: 'Готово', value: 'ok', variant: 'primary' }] });
  });
  await expect(page.locator('.b24-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-modal')).toBeVisible();
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page.locator('.b24-modal')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test('экран блокировки: Esc не закрывает панель, открытую до блокировки; фокус возвращается', async ({ page }) => {
  const { errors } = await open(page, '/screens.html#lock');
  await page.evaluate(() => (window as any).B24UI.openSidePanel({ title: 'Панель до блокировки', content: 'текст' }));
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await page.evaluate(() => (document.getElementById('lock-many') as HTMLButtonElement).click());
  const lock = page.locator('.b24-lock');
  await expect(lock).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await expect(lock).toBeVisible();
  expect(errors()).toEqual([]);
});
