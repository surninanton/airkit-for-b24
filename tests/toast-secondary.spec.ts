import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('toast: вторая кнопка', () => {
  test('меню «Отложить»: пункт → reason snooze, onClick пункта; keepOpen оставляет тост; таймер не закрывает тост при открытом меню', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const w = window as any; w.__tc = [];
      w.B24UI.toast('Заказ ждёт', { duration: 1500, dedupe: false, action: { label: 'Касса', onClick: () => w.__tc.push('action') }, secondaryAction: { label: 'Отложить', icon: 'clock', menu: [{ label: 'На 1 час', onClick: () => w.__tc.push('1h') }, { label: 'Ещё', keepOpen: true, onClick: () => w.__tc.push('keep') }, { label: 'На 3 часа', onClick: () => w.__tc.push('3h') }] }, onClose: (r: string) => w.__tc.push(`close:${r}`) });
    });
    const toast = page.locator('.b24-toast', { hasText: 'Заказ ждёт' });
    const btn = toast.locator('.b24-toast__action--secondary');
    await expect(btn).toContainText('Отложить');
    // порядок: действие, затем вторая кнопка
    expect(await toast.locator('.b24-toast__action').allTextContents()).toEqual(['Касса', 'Отложить']);
    await btn.click();
    const menu = page.locator('.b24-context-menu');
    await expect(menu.getByRole('menuitem')).toHaveText(['На 1 час', 'Ещё', 'На 3 часа']);
    await page.waitForTimeout(2000); // дольше duration: с открытым меню тост живёт
    await expect(toast).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Ещё' }).click();
    await expect(toast).toBeVisible();
    await btn.click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'На 3 часа' }).click();
    await expect(toast).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__tc)).toEqual(['keep', '3h', 'close:snooze']);
  });

  test('без меню: onClick, reason action2', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => { const w = window as any; w.__tc = []; w.B24UI.toast('Тест 2', { duration: 0, secondaryAction: { label: 'Позже', onClick: () => w.__tc.push('later') }, onClose: (r: string) => w.__tc.push(r) }); });
    await page.locator('.b24-toast', { hasText: 'Тест 2' }).locator('.b24-toast__action--secondary').click();
    await expect(page.locator('.b24-toast', { hasText: 'Тест 2' })).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__tc)).toEqual(['later', 'action2']);
  });
});

test('две кнопки — отдельной строкой под текстом, × справа вверху, текст не сжимается', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => { (window as any).B24UI.toast('Проблема с печатью чеков. Зона «Кухня»: ждут больше 2 мин: 2', { type: 'warning', duration: 0, position: 'top-right', action: { label: 'Касса', onClick() {} }, secondaryAction: { label: 'Отложить', icon: 'clock', menu: [{ label: 'На 1 час' }] } }); });
  const toast = page.locator('.b24-toast', { hasText: 'Проблема с печатью' });
  await expect(toast).toHaveClass(/b24-toast--stacked/);
  const g = await toast.evaluate((e) => {
    const r = (s: string) => e.querySelector(s)!.getBoundingClientRect();
    const t = r('.b24-toast__text'), a = r('.b24-toast__actions'), c = r('.b24-toast__close'), w = e.getBoundingClientRect();
    return { textW: t.width, below: a.top >= t.bottom - 1, closeTop: Math.abs(c.top - t.top) < 8, closeRight: w.right - c.right < 16, leftAligned: Math.abs(a.left + 8 - t.left) < 2 || a.left <= t.left, width: w.width };
  });
  expect(g.textW).toBeGreaterThan(180);
  expect(g).toMatchObject({ below: true, closeTop: true, closeRight: true });
  expect(g.width).toBeLessThanOrEqual(440);
});

test('одна кнопка и широкий тост — в строку, как раньше', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => { (window as any).B24UI.toast('Удалено', { duration: 0, action: { label: 'Отменить', onClick() {} } }); });
  await expect(page.locator('.b24-toast', { hasText: 'Удалено' })).not.toHaveClass(/stacked/);
});
