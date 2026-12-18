import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('«Избранное»: строка с закладкой вместо аватара, всегда первая; «В избранное» в меню сообщения', async ({ page }, info) => {
  await open(page, '/chat.html?saved');
  const items = page.locator('#chat-list .b24-chat-list__item');
  await expect(items.first()).toHaveClass(/is-saved/);
  await expect(items.first()).toContainText('Избранное');
  await expect(items.first().locator('.b24-chat-list__saved svg')).toHaveCount(1);
  await expect(items.first().locator('img')).toHaveCount(0);
  // в демо «Избранное» добавлено последним, но стоит первым; порядок остальных прежний
  const names = await items.locator('.b24-chat-list__name').allTextContents();
  expect(names[0]).toBe('Избранное');
  expect(names[1]).toBe('Мария Образцова');
  // setItems с saved не первым — снова первым
  await page.evaluate(() => {
    const host = document.createElement('div'); host.id = 'x-list'; document.body.append(host);
    (window as any).B24UI.createChatList(host, { items: [{ id: 'a', name: 'Анна' }, { id: 'b', name: 'Борис' }, { id: 'f', name: 'Избранное', saved: true }] });
  });
  expect(await page.locator('#x-list .b24-chat-list__name').allTextContents()).toEqual(['Избранное', 'Анна', 'Борис']);
  if (info.project.name === 'mobile') return;
  // меню сообщения
  const msg = page.locator('#chat-feed .b24-chat-msg[data-id="m2"]');
  await msg.scrollIntoViewIfNeeded();
  await msg.hover();
  await msg.locator('.b24-chat-msg__tool[aria-label="Ещё"]').click();
  await page.getByRole('menuitem', { name: 'В избранное' }).click();
  await expect(page.locator('.b24-toast', { hasText: 'В избранное: m2' })).toBeVisible();
});
