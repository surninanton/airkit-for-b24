import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Композер ленты: вкладка-меню [data-b24-composer-menu] — режим поля не меняет, шлёт b24:composer-menu, приложение открывает меню */

test('композер: «Шаблоны ▾» открывает меню, активная вкладка и подсказка поля не меняются', async ({ page }) => {
  const { errors } = await open(page, '/forms.html');
  const composer = page.locator('#demo-composer');
  await composer.scrollIntoViewIfNeeded();
  await page.evaluate(() => { document.getElementById('demo-composer')!.addEventListener('b24:composer-menu', (e) => { (window as any).__menu = { ...(e as CustomEvent).detail, button: (e as CustomEvent).detail.button.textContent }; }); });
  await composer.getByRole('button', { name: 'Шаблоны ▾' }).click();
  expect(await page.evaluate(() => (window as any).__menu)).toEqual({ menu: 'templates', button: 'Шаблоны ▾', tab: 'comment' });
  // активная вкладка и placeholder прежние, кнопка меню не стала активной
  await expect(composer.locator('[data-b24-composer-tab="comment"]')).toHaveAttribute('aria-selected', 'true');
  await expect(composer.getByRole('button', { name: 'Шаблоны ▾' })).not.toHaveClass(/is-active/);
  await expect(composer.locator('.b24-composer__input')).toHaveAttribute('placeholder', 'Оставьте комментарий');
  // демо открывает контекстное меню со списком шаблонов
  const menu = page.locator('.b24-context-menu');
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitem', { name: 'Компенсация клиенту' }).click();
  await expect(page.locator('.b24-toast')).toContainText('Шаблон: Компенсация клиенту');
  await expect(menu).toHaveCount(0);
  expect(errors()).toEqual([]);
});
