import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('сводка треда под сообщением', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('«5 ответов · 2 новых · время», аватарки, клик — onOpenThread; count 0 — ничего', async ({ page }) => {
    await open(page, '/chat.html?threads');
    const sum = page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-thread');
    await expect(sum).toHaveCount(1);
    await expect(sum.locator('.b24-chat-thread__text')).toContainText('5 ответов · 2 новых · 18:30');
    await expect(sum.locator('.b24-chat-thread__people .b24-avatar')).toHaveCount(3);
    expect(await sum.locator('.b24-chat-thread__new').evaluate((e) => getComputedStyle(e).color)).not.toBe(await sum.locator('.b24-chat-thread__text').evaluate((e) => getComputedStyle(e).color));
    // сводка под пузырём, а не внутри
    expect(await sum.evaluate((e) => e.previousElementSibling?.classList.contains('b24-chat-msg__bubble'))).toBe(true);
    await sum.click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['open:m2b']);
    // setThread: обновить без перерисовки пузыря, убрать
    const mark = await page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-msg__bubble').evaluate((e) => { (e as any).__keep = 1; return 1; });
    expect(mark).toBe(1);
    await page.evaluate(() => (window as any).__feed.setThread('m2b', { count: 1, lastAt: new Date(2025, 0, 1, 9, 5) }));
    const sum2 = page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-thread');
    await expect(sum2.locator('.b24-chat-thread__text')).toContainText('1 ответ · 09:05');
    expect(await page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-msg__bubble').evaluate((e) => (e as any).__keep)).toBe(1);
    await page.evaluate(() => (window as any).__feed.setThread('m2b', { count: 0 }));
    await expect(page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-thread')).toHaveCount(0);
    await page.evaluate(() => (window as any).__feed.setThread('m2b', { count: 3, unread: 1 }));
    await expect(page.locator('#chat-feed .b24-chat-msg[data-id="m2b"] .b24-chat-thread__text')).toContainText('3 ответа · 1 новый');
    await page.evaluate(() => (window as any).__feed.setThread('m2b', null));
    await expect(page.locator('#chat-feed .b24-chat-thread')).toHaveCount(0);
  });

  test('«Ответить в треде» в меню сообщения рядом с «Ответить»; без onThread пункта нет', async ({ page }) => {
    await open(page, '/chat.html?threads');
    const msg = page.locator('#chat-feed .b24-chat-msg[data-id="m2b"]');
    await msg.locator('.b24-chat-msg__bubble').hover();
    await msg.locator('.b24-chat-msg__tool[aria-label="Ещё"]').click();
    const items = page.locator('.b24-chat-menu__item');
    const labels = await items.allTextContents();
    expect(labels.findIndex((x) => x.includes('Ответить в треде'))).toBe(labels.findIndex((x) => x.trim() === 'Ответить') + 1);
    await items.filter({ hasText: 'Ответить в треде' }).click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['thread:m2b']);
    // без ?threads пункта нет
    await open(page, '/chat.html');
    const m2 = page.locator('#chat-feed .b24-chat-msg.is-in').first();
    await m2.locator('.b24-chat-msg__bubble').hover();
    await m2.locator('.b24-chat-msg__tool[aria-label="Ещё"]').click();
    await expect(page.locator('.b24-chat-menu__item', { hasText: 'Ответить в треде' })).toHaveCount(0);
  });
});
