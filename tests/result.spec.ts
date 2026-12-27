import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('результат операции: иконка с анимацией, заголовок и подзаголовок, прогресс автозакрытия, закрытие по таймеру, клику, Esc, Enter и кнопке', async ({ page }) => {
  const { errors } = await open(page, '/overlays.html');
  const dlg = page.locator('.b24-result');
  // успех с анимацией и автозакрытием
  await page.locator('#result-ok').click();
  await expect(dlg).toHaveClass(/b24-result--success/);
  await expect(dlg).toHaveAttribute('role', 'alertdialog');
  await expect(dlg.locator('.b24-result__title')).toHaveText('Оплата успешна');
  await expect(dlg.locator('.b24-result__subtitle')).toHaveText('2 490 ₽ · Заказ №9061');
  await expect(dlg.locator('.b24-result-icon')).toHaveClass(/b24-result-icon--success/);
  await expect(dlg.locator('.b24-result-icon')).toHaveClass(/is-animated/);
  await expect(dlg.locator('.b24-result-icon__mark')).toHaveCount(1);
  expect(await dlg.locator('.b24-result__progress > i').evaluate((el) => getComputedStyle(el).animationDuration)).toBe('3s');
  // кольцо и знак дорисованы к концу анимации
  await page.waitForTimeout(1100);
  const drawn = await dlg.locator('.b24-result-icon').evaluate((el) => ({
    ring: getComputedStyle(el.querySelector('.b24-result-icon__ring')!).strokeDashoffset,
    mark: getComputedStyle(el.querySelector('.b24-result-icon__mark')!).strokeDashoffset,
  }));
  expect(drawn).toEqual({ ring: '0px', mark: '0px' });
  // клик по окну закрывает раньше таймера, причина user
  await dlg.click();
  await expect(dlg).toHaveCount(0);
  await expect(page.locator('.b24-toast')).toContainText('Закрыто: user');
  // ошибка без автозакрытия, с кнопками: крестик из двух штрихов, прогресса нет, Esc закрывает
  await page.locator('#result-err').click();
  await expect(dlg).toHaveClass(/b24-result--error/);
  await expect(dlg.locator('.b24-result-icon__mark')).toHaveCount(2);
  await expect(dlg.locator('.b24-result__progress')).toHaveCount(0);
  await expect(dlg.locator('.b24-result__actions .b24-btn')).toHaveText(['Повторить', 'Отмена']);
  await expect(dlg.locator('.b24-result__actions .b24-btn').first()).toBeFocused();
  await page.waitForTimeout(400);
  await expect(dlg).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  // кнопка с промисом: загрузка, затем закрытие с причиной action
  const reason = page.evaluate(() => (window as any).B24UI.showResult({ type: 'warning', title: 'Чек не напечатан', autoClose: 0, actions: [{ text: 'Повторить', onClick: () => new Promise((r) => setTimeout(r, 300)) }] }).result);
  await expect(dlg).toHaveClass(/b24-result--warning/);
  await dlg.getByRole('button', { name: 'Повторить' }).click();
  await expect(dlg.getByRole('button', { name: 'Повторить' })).toHaveClass(/is-loading/);
  expect(await reason).toBe('action');
  await expect(dlg).toHaveCount(0);
  // таймер и Enter, стекло, thenable
  const t = await page.evaluate(() => (window as any).B24UI.showResult({ title: 'Готово', autoClose: 400 }).then((r: string) => r));
  expect(t).toBe('timeout');
  const enter = page.evaluate(() => (window as any).B24UI.showResult({ title: 'Готово', glass: true, autoClose: 0 }).result);
  await expect(dlg).toHaveClass(/b24-result--glass/);
  await expect(dlg).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await enter).toBe('user');
  // dismissible: false — клик и Esc не закрывают, close() — причина api
  const api = page.evaluate(() => { const h = (window as any).B24UI.showResult({ title: 'Ждите', autoClose: 0, dismissible: false }); (window as any).__res = h; return h.result; });
  await expect(dlg).toHaveCount(1);
  await dlg.click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await expect(dlg).toHaveCount(1);
  await page.evaluate(() => (window as any).__res.close());
  expect(await api).toBe('api');
  // статичные иконки
  await expect(page.locator('#result-static .b24-result-icon')).toHaveCount(3);
  await expect(page.locator('#result-static .b24-result-icon').first()).not.toHaveClass(/is-animated/);
  expect(await page.locator('#result-static .b24-result-icon').first().evaluate((el) => el.getBoundingClientRect().width)).toBe(28);
  expect(errors()).toEqual([]);
});

test('результат операции: prefers-reduced-motion — знак без анимации', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/overlays.html');
  await page.locator('#result-ok').click();
  const icon = page.locator('.b24-result .b24-result-icon');
  await expect(icon).not.toHaveClass(/is-animated/);
  expect(await icon.evaluate((el) => getComputedStyle(el.querySelector('.b24-result-icon__mark')!).strokeDashoffset)).toBe('0px');
});
