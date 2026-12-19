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
    const jump = page.locator('.b24-chat-thread-col__strip .b24-chat-thread-col__jump');
    await expect(jump).toHaveAttribute('aria-label', 'Перейти к сообщению');
    await jump.click();
    expect(await page.evaluate(() => (window as any).__threadCalls)).toEqual(['jump:root']);
    await page.evaluate(() => (window as any).__thread.setCount(0));
    await expect(page.locator('.b24-chat-thread-col__divider')).toBeHidden();
    await page.evaluate(() => (window as any).__thread.setRoot({ id: 'root', dir: 'in', author: 'Мария Образцова', time: new Date(), text: 'Новый текст' }));
    await expect(page.locator('.b24-chat-thread-col__strip .b24-chat-thread-col__jump')).toHaveCount(1);
    await expect(page.locator('.b24-chat-thread-col__strip-txt')).toHaveText('Новый текст');
  });

  test('полоса «Исходное сообщение»: значок вложения, корень — первый в ленте и прокручивается с ней, клик — к корню; без горизонтального скролла', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?thread');
    const col = page.locator('#chat-aside .b24-chat-thread-col');
    const strip = col.locator('.b24-chat-thread-col__strip');
    await expect(strip.locator('.b24-chat-pinbar__title')).toHaveText('Исходное сообщение · Мария Образцова');
    await page.evaluate(() => (window as any).__thread.setRoot({ id: 'root', dir: 'in', author: 'Мария Образцова', time: new Date(), text: 'Длинный '.repeat(80), attachments: [{ type: 'video', url: 'https://example.com/v', width: 1920, height: 1080 }] }));
    await expect(strip.locator('.b24-chat-thread-col__strip-msg > svg')).toHaveCount(1);
    await page.evaluate(() => (window as any).__thread.setRoot({ id: 'root', dir: 'in', author: 'Мария Образцова', time: new Date(), attachments: [{ type: 'photo', url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }] }));
    await expect(strip.locator('.b24-chat-thread-col__strip-txt')).toHaveText('Фото');
    await page.evaluate(() => (window as any).__thread.setRoot({ id: 'root', dir: 'in', author: 'Мария Образцова', time: new Date(), text: 'Длинный текст '.repeat(60), attachments: [{ type: 'video', url: 'https://example.com/v', width: 1920, height: 1080 }] }));
    const g = await col.evaluate((e) => {
      const f = e.querySelector<HTMLElement>('.b24-chat-thread-col__feed .b24-chat-feed')!, r = e.querySelector<HTMLElement>('.b24-chat-thread-col__root')!;
      return { first: f.querySelector('.b24-chat-thread-col__root') === Array.from(f.children).find((c) => c.matches('.b24-chat-thread-col__root')), noH: r.scrollWidth <= r.clientWidth + 1, noHFeed: f.scrollWidth <= f.clientWidth + 1, order: (r.compareDocumentPosition(f.querySelector('.b24-chat-thread-col__divider')!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0, stripAbove: strip(e) };
      function strip(x: Element) { return x.querySelector('.b24-chat-thread-col__strip')!.getBoundingClientRect().bottom <= x.querySelector('.b24-chat-thread-col__feed')!.getBoundingClientRect().top + 1; }
    });
    expect(g).toEqual({ first: true, noH: true, noHFeed: true, order: true, stripAbove: true });
    await col.locator('.b24-chat-thread-col__feed > .b24-chat-feed').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await strip.locator('.b24-chat-thread-col__strip-body').click();
    await expect.poll(() => col.locator('.b24-chat-thread-col__feed > .b24-chat-feed').evaluate((e) => e.scrollTop)).toBe(0);
    await expect(col.locator('.b24-chat-thread-col__root .b24-chat-msg')).toHaveClass(/is-flash/);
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
