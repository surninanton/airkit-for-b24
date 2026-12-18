import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('ширина колонок чата', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне одна колонка'); });

  test('список и правая панель тянутся за границу, двойной клик — сброс, ←/→ с клавиатуры', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html');
    const list = page.locator('#chat .b24-chat__list');
    const aside = page.locator('#chat .b24-chat__aside');
    const w = (l: ReturnType<typeof page.locator>) => l.evaluate((e) => Math.round(e.getBoundingClientRect().width));
    const l0 = await w(list), a0 = await w(aside);
    const lh = page.locator('#chat .b24-chat-resize--list'), ah = page.locator('#chat .b24-chat-resize--aside');
    await expect(lh).toHaveAttribute('role', 'separator');
    // список: вправо шире
    let b = (await lh.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + 200);
    await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 60, b.y + 200, { steps: 4 }); await page.mouse.up();
    expect(await w(list)).toBe(l0 + 60);
    // панель: влево шире
    b = (await ah.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + 200);
    await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 - 80, b.y + 200, { steps: 4 }); await page.mouse.up();
    expect(await w(aside)).toBe(a0 + 80);
    // не уже минимума
    b = (await ah.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + 200);
    await page.mouse.down(); await page.mouse.move(b.x + 900, b.y + 200, { steps: 4 }); await page.mouse.up();
    expect(await w(aside)).toBe(240);
    // клавиатура
    await ah.focus(); await page.keyboard.press('ArrowLeft');
    expect(await w(aside)).toBe(256);
    // запоминается между загрузками
    await page.reload();
    expect(await w(aside)).toBe(256);
    expect(await w(list)).toBe(l0 + 60);
    // двойной клик — по умолчанию
    await page.locator('#chat .b24-chat-resize--list').dblclick();
    await page.locator('#chat .b24-chat-resize--aside').dblclick();
    expect(await w(list)).toBe(l0);
    expect(await w(aside)).toBe(a0);
  });

  test('сохранённая ширина панели не оставляет пустую колонку, когда панель свёрнута (в том числе после перезагрузки)', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await page.addInitScript(() => localStorage.setItem('b24-chat-size:chat', JSON.stringify({ list: null, aside: 420 })));
    await open(page, '/chat.html');
    const gap = () => page.evaluate(() => { const c = document.querySelector('#chat')!.getBoundingClientRect(), m = document.querySelector('#chat .b24-chat__main')!.getBoundingClientRect(); return Math.round(c.right - m.right); });
    expect(await gap()).toBe(420);
    await page.locator('[data-b24-chat-aside]').click();
    await expect(page.locator('#chat')).toHaveClass(/is-aside-collapsed/);
    expect(await gap()).toBe(0);
    await page.locator('[data-b24-chat-aside]').click();
    expect(await gap()).toBe(420);
  });

  test('без id каркаса ширина тоже запоминается (ключ по пути страницы)', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html');
    const key = await page.evaluate(() => {
      const B = (window as any).B24UI;
      const el = document.createElement('div'); el.className = 'b24-chat';
      el.innerHTML = '<div class="b24-chat__list"></div><div class="b24-chat__main"></div><div class="b24-chat__aside"></div>';
      document.body.append(el); B.initChatLayout(el);
      el.querySelector<HTMLElement>('.b24-chat-resize--aside')!.focus();
      el.querySelector<HTMLElement>('.b24-chat-resize--aside')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      return `b24-chat-size:${location.pathname}`;
    });
    expect(await page.evaluate((k) => localStorage.getItem(k), key)).toContain('"aside"');
  });

  test('кнопка правой панели в шапке выглядит как соседние кнопки', async ({ page }) => {
    await open(page, '/chat.html');
    const look = (sel: string) => page.locator(sel).evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.borderTopColor, c.borderTopWidth, c.height, c.borderRadius]; });
    expect(await look('#chat [data-b24-chat-aside]')).toEqual(await look('#chat-close'));
  });

  test('панель свёрнута — границы нет; resizable: false — границ нет вовсе', async ({ page }) => {
    await open(page, '/chat.html?aside');
    await page.locator('[data-b24-chat-aside]').click();
    await expect(page.locator('#chat')).toHaveClass(/is-aside-collapsed/);
    await expect(page.locator('#chat .b24-chat-resize--aside')).toBeHidden();
    await expect(page.locator('#chat .b24-chat-resize--list')).toBeVisible();
    await page.evaluate(() => {
      const B = (window as any).B24UI;
      const el = document.createElement('div'); el.className = 'b24-chat';
      el.innerHTML = '<div class="b24-chat__list"></div><div class="b24-chat__main"></div><div class="b24-chat__aside"></div>';
      document.body.append(el); B.initChatLayout(el, { resizable: false }); el.id = 'x';
    });
    await expect(page.locator('#x .b24-chat-resize')).toHaveCount(0);
  });
});
