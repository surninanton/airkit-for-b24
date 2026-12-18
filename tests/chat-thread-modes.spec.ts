import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('колонка треда: плоский корень и режимы показа', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('корень плоско: аватар, имя и время в строку, без пузыря и даты; «Перейти к сообщению»; без ответов нет разделителя', async ({ page }) => {
    await open(page, '/chat.html?thread');
    const root = page.locator('.b24-chat-thread-col__root');
    await expect(root.locator('.b24-chat-date')).toHaveCount(0);
    await expect(root.locator('.b24-chat-msg.is-flat > .b24-avatar')).toHaveCount(1);
    const head = root.locator('.b24-chat-msg__flathead');
    await expect(head.locator('.b24-chat-msg__author')).toHaveText('Мария Образцова');
    await expect(head.locator('time')).toBeVisible();
    const bg = await root.locator('.b24-chat-msg__bubble').evaluate((e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, sh: c.boxShadow, pad: c.paddingLeft }; });
    expect(bg).toEqual({ bg: 'rgba(0, 0, 0, 0)', sh: 'none', pad: '0px' });
    await expect(root.locator('.b24-chat-msg__meta')).toHaveCount(0);
    const jump = head.locator('.b24-chat-thread-col__jump');
    await expect(jump).toHaveAttribute('aria-label', 'Перейти к сообщению');
    await jump.click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['jump:root']);
    await page.evaluate(() => (window as any).__thread.setCount(0));
    await expect(page.locator('.b24-chat-thread-col__divider')).toBeHidden();
    await page.evaluate(() => (window as any).__thread.setRoot({ id: 'root', dir: 'in', author: 'Мария Образцова', time: new Date(), text: 'Новый текст' }));
    await expect(head.locator('.b24-chat-thread-col__jump')).toHaveCount(1);
  });

  test('slider: панель поверх переписки, список слева доступен, Esc и затемнение — onClose, ширина тянется', async ({ page }) => {
    await open(page, '/chat.html?thread=slider');
    const slider = page.locator('.b24-chat-thread-slider');
    await expect(slider.locator('.b24-chat-thread-col')).toBeVisible();
    await expect(slider).toHaveClass(/is-open/);
    await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished.catch(() => null))));
    const g = await page.evaluate(() => {
      const s = document.querySelector('.b24-chat-thread-slider')!.getBoundingClientRect(), p = document.querySelector('.b24-chat-thread-slider__panel')!.getBoundingClientRect(), l = document.querySelector('.b24-chat__list')!.getBoundingClientRect(), c = document.getElementById('chat')!.getBoundingClientRect();
      return { leftOfList: Math.abs(s.left - l.right) < 2, panelRight: Math.abs(p.right - c.right) < 2, w: Math.round(p.width), max: Math.round(Math.min(640, s.width * 0.6)) };
    });
    expect(g.leftOfList).toBe(true);
    expect(g.panelRight).toBe(true);
    expect(Math.abs(g.w - g.max)).toBeLessThan(3);
    // список слева кликабелен
    expect(await page.evaluate(() => { const l = document.querySelector('.b24-chat__list .b24-chat-list__item')!.getBoundingClientRect(); return document.elementFromPoint(l.left + 20, l.top + 20)?.closest('.b24-chat-list__item') != null; })).toBe(true);
    await page.mouse.click(g.max > 0 ? (await slider.boundingBox())!.x + 20 : 0, 300);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['close', 'close']);
    // тянуть за левый край
    const grip = page.locator('.b24-chat-thread-slider__grip');
    const b = (await grip.boundingBox())!;
    await page.mouse.move(b.x + 4, b.y + 200);
    await page.mouse.down();
    await page.mouse.move(b.x - 80, b.y + 200, { steps: 5 });
    await page.mouse.up();
    const w2 = await page.locator('.b24-chat-thread-slider__panel').evaluate((e) => Math.round(e.getBoundingClientRect().width));
    expect(w2).toBeGreaterThan(g.w + 60);
    await page.evaluate(() => (window as any).__thread.destroy());
    await expect(slider).toHaveCount(0);
  });

  test('main: тред вместо переписки в основной колонке, × нет, destroy возвращает диалог', async ({ page }) => {
    await open(page, '/chat.html?thread=main');
    const col = page.locator('#chat-main > .b24-chat-thread-col');
    await expect(col).toBeVisible();
    await expect(col.locator('.b24-chat-thread-col__close')).toBeHidden();
    await expect(page.locator('#chat-main .b24-chat__head')).toBeHidden();
    const g = await page.evaluate(() => { const m = document.getElementById('chat-main')!.getBoundingClientRect(), c = document.querySelector('#chat-main > .b24-chat-thread-col')!.getBoundingClientRect(), comp = document.querySelector('.b24-chat-thread-col__composer')!.getBoundingClientRect(); return { fill: Math.abs(m.height - c.height) < 2 && Math.abs(m.width - c.width) < 2, bottom: Math.abs(m.bottom - comp.bottom) < 2 }; });
    expect(g).toEqual({ fill: true, bottom: true });
    await page.evaluate(() => (window as any).__thread.destroy());
    await expect(page.locator('#chat-main .b24-chat__head')).toBeVisible();
  });
});
