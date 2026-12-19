import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('колонка треда', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне панель — поверх переписки'); });

  test('шапка, исходное сообщение, разделитель «N ответов», лента и поле ответа', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?thread');
    const col = page.locator('#chat-aside .b24-chat-thread-col');
    await expect(col.locator('.b24-chat-thread-col__title')).toHaveText('Тред');
    await expect(col.locator('.b24-chat-thread-col__where')).toHaveText('в «Новости»');
    await expect(col.locator('.b24-chat-thread-col__root .b24-chat-msg')).toHaveCount(1);
    await expect(col.locator('.b24-chat-thread-col__root')).toContainText('Акция на ролл');
    await expect(col.locator('.b24-chat-thread-col__divider')).toHaveText('2 ответа');
    await expect(col.locator('.b24-chat-thread-col__feed > .b24-chat-feed > .b24-chat-feed__list > .b24-chat-msg')).toHaveCount(2);
    // поле ответа работает: ответ попадает в ленту, разделитель считает
    await col.locator('textarea').fill('Спасибо, понял');
    await col.locator('textarea').press('Enter');
    await expect(col.locator('.b24-chat-thread-col__feed > .b24-chat-feed > .b24-chat-feed__list > .b24-chat-msg')).toHaveCount(3);
    await expect(col.locator('.b24-chat-thread-col__divider')).toHaveText('3 ответа');
    // колонка занимает всю высоту панели, лента прокручивается внутри, поле внизу
    const g = await col.evaluate((e) => { const a = e.closest('.b24-chat__aside')!.getBoundingClientRect(), c = e.getBoundingClientRect(), comp = e.querySelector('.b24-chat-thread-col__composer')!.getBoundingClientRect(); return { fill: Math.abs(a.height - c.height) < 2, bottom: Math.abs(a.bottom - comp.bottom) < 2 }; });
    expect(g.fill).toBe(true);
    expect(g.bottom).toBe(true);
  });

  test('колокольчик, «⋯ → Выйти из треда», ×, setCount / setMuted', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?thread');
    const col = page.locator('#chat-aside .b24-chat-thread-col');
    const bell = col.locator('.b24-chat-thread-col__bell');
    await expect(bell).toHaveAttribute('aria-label', 'Отключить уведомления');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await expect(bell).toHaveAttribute('aria-label', 'Включить уведомления');
    await bell.click();
    await expect(bell).toHaveAttribute('aria-pressed', 'false');
    await col.locator('.b24-chat-thread-col__more').click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Выйти из треда' }).click();
    await col.locator('.b24-chat-thread-col__close').click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['mute:true', 'mute:false', 'leave', 'close']);
    await page.evaluate(() => (window as any).__thread.setCount(12));
    await expect(col.locator('.b24-chat-thread-col__divider')).toHaveText('12 ответов');
    await page.evaluate(() => (window as any).__thread.setCount(0));
    await expect(col.locator('.b24-chat-thread-col__divider')).toBeHidden();
    await page.evaluate(() => { const t = (window as any).__thread; t.setWhere(null); });
    await expect(col.locator('.b24-chat-thread-col__where')).toBeHidden();
  });

  test('ширина как у панели: границу можно тянуть; на узком экране — на всю ширину и «назад» вместо ×', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?thread');
    const w0 = await page.locator('#chat-aside').evaluate((e) => Math.round(e.getBoundingClientRect().width));
    const h = (await page.locator('#chat .b24-chat-resize--aside').boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + 200);
    await page.mouse.down(); await page.mouse.move(h.x + h.width / 2 - 70, h.y + 200, { steps: 4 }); await page.mouse.up();
    expect(await page.locator('#chat-aside').evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(w0 + 70);
    await expect(page.locator('.b24-chat-thread-col__back')).toBeHidden();
    await page.setViewportSize({ width: 1000, height: 800 });
    await expect(page.locator('.b24-chat-thread-col__back')).toBeVisible();
    await expect(page.locator('.b24-chat-thread-col__close')).toBeHidden();
    await page.locator('[data-b24-chat-aside]').click();
    await expect(page.locator('#chat')).toHaveClass(/is-aside-open/);
    const r = await page.evaluate(() => { const a = document.getElementById('chat-aside')!.getBoundingClientRect(), c = document.getElementById('chat')!.getBoundingClientRect(); return Math.abs(a.width - c.width) < 2; });
    expect(r).toBe(true);
    await page.locator('.b24-chat-thread-col__back').click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['close']);
  });
});
