import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('поиск в диалоге: фишки реакций с количеством, фильтр включается и снимается, подсветка и «Сбросить»', async ({ page }) => {
  await open(page, '/chat.html');
  const bar = page.locator('#dlg-search');
  await expect(bar.locator('.b24-chat-search__chip')).toHaveText(['👍5', '❤️3', '😂2']);
  await expect(bar.locator('.b24-chat-search__state')).toBeHidden();
  await bar.locator('[data-emoji="😂"]').click();
  await expect(page.locator('#dlg-search-log')).toHaveText('Фильтр по реакции 😂');
  await expect(bar.locator('[data-emoji="😂"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(bar.locator('.b24-chat-search__chip.is-on')).toHaveCount(1);
  await expect(bar.locator('.b24-chat-search__state')).toContainText('Фильтр: 😂');
  // другая реакция заменяет выбранную
  await bar.locator('[data-emoji="👍"]').click();
  await expect(bar.locator('.b24-chat-search__state')).toContainText('Фильтр: 👍');
  // повторный клик снимает
  await bar.locator('[data-emoji="👍"]').click();
  await expect(page.locator('#dlg-search-log')).toHaveText('Фильтр снят');
  await expect(bar.locator('.b24-chat-search__state')).toBeHidden();
  // «Сбросить»
  await bar.locator('[data-emoji="❤️"]').click();
  await bar.getByRole('button', { name: 'Сбросить' }).click();
  await expect(page.locator('#dlg-search-log')).toHaveText('Фильтр снят');
  // счётчики обновляются из выдачи; выбранной реакции нет в списке — фишка остаётся с 0
  await bar.locator('[data-emoji="😂"]').click();
  await page.evaluate(() => (window as any).__search.setReactionFilters([{ emoji: '👍', count: 1 }]));
  await expect(bar.locator('.b24-chat-search__chip')).toHaveText(['👍1', '😂0']);
  await expect(bar.locator('[data-emoji="😂"]')).toHaveAttribute('aria-pressed', 'true');
  // из кода, без колбэка
  await page.evaluate(() => (window as any).__search.setReactionFilter(null));
  await expect(bar.locator('.b24-chat-search__chip.is-on')).toHaveCount(0);
});

test('поиск в диалоге: строка с очисткой и Esc, onSearch с задержкой и по Enter', async ({ page }) => {
  await open(page, '/chat.html');
  const bar = page.locator('#dlg-search');
  const log = page.locator('#dlg-search-log');
  await bar.locator('input').fill('адрес');
  await expect(log).toHaveText('Поиск: «адрес»');
  await bar.locator('input').fill('курьер');
  await bar.locator('input').press('Enter');
  await expect(log).toHaveText('Поиск: «курьер»');
  await bar.locator('input').press('Escape');
  await expect(log).toHaveText('Поиск: «»');
  await expect(bar.locator('input')).toHaveValue('');
  await bar.locator('input').fill('x');
  await bar.locator('.b24-chat-search__clear').click();
  await expect(bar.locator('input')).toHaveValue('');
  // только фишки, без своей строки
  const noInput = await page.evaluate(() => {
    const host = document.createElement('div'); document.body.append(host);
    const s = (window as any).B24UI.createChatSearchBar(host, { input: false, reactions: [{ emoji: '🔥', count: 1 }] });
    return s.element.querySelectorAll('input').length;
  });
  expect(noInput).toBe(0);
});
