import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

type Dock = { element: HTMLElement; isDetached(): boolean; detach(): void; attach(): void; getSize(): { width: number; height: number }; setSize(s: { width: number; height: number }): void; close(): void; isMinimized(): boolean };
type Api = { openChatDock(o: Record<string, unknown>): Dock; getChatDocks(): Dock[] };

test.describe('окно чата: растягивание, «Открепить», перетаскивание', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(isMobile(page), 'на телефоне окно — нижний лист без ручек и открепления');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // без анимации появления — замеры сразу точные
    await open(page, '/index.html');
    await page.evaluate(() => {
      const B = (window as unknown as { B24UI: Api }).B24UI;
      B.getChatDocks().forEach((d) => d.close());
      B.openChatDock({ id: 'free1', name: 'Ксения Лебедева', meta: 'Личные сообщения', feed: { messages: [{ id: 'm1', dir: 'in', text: 'Привет', time: new Date() }] }, composer: { onSend: () => {} }, onExpand: () => {} });
    });
  });

  test('размер по умолчанию — минимальный: меньше не ужать, больше — можно; размер запоминается', async ({ page }) => {
    const dock = page.locator('.b24-chat-dock[data-id="free1"]');
    const before = (await dock.boundingBox())!;
    expect(Math.round(before.width)).toBe(360);
    // тянем за верхний левый угол внутрь — размер не меняется
    const nw = dock.locator('.b24-chat-dock__rs--nw');
    const b = (await nw.boundingBox())!;
    // угол скруглён (overflow: hidden) — нажимаем чуть глубже угла
    await page.mouse.move(b.x + 10, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + 80, b.y + 80, { steps: 4 });
    await page.mouse.up();
    let box = (await dock.boundingBox())!;
    expect(Math.round(box.width)).toBe(Math.round(before.width));
    expect(Math.round(box.height)).toBe(Math.round(before.height));
    // наружу — растёт, нижний правый угол на месте
    await page.mouse.move(b.x + 10, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + 10 - 120, b.y + 10 - 100, { steps: 4 });
    await page.mouse.up();
    box = (await dock.boundingBox())!;
    expect(Math.round(box.width)).toBe(Math.round(before.width) + 120);
    expect(Math.round(box.height)).toBe(Math.round(before.height) + 100);
    expect(Math.round(box.x + box.width)).toBe(Math.round(before.x + before.width));
    expect(Math.round(box.y + box.height)).toBe(Math.round(before.y + before.height));
    // в ряду у окна только верх, левый край и угол
    await expect(dock.locator('.b24-chat-dock__rs--se')).toBeHidden();
    await expect(dock.locator('.b24-chat-dock__rs--n')).toBeAttached();
    // размер запомнился: новое окно открывается таким же
    const w2 = await page.evaluate(() => {
      const B = (window as unknown as { B24UI: Api }).B24UI;
      return B.openChatDock({ id: 'free2', name: 'Второй', feed: { messages: [] } }).getSize();
    });
    expect(w2.width).toBe(Math.round(before.width) + 120);
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('b24-chat-dock')!)).w).toBe(Math.round(before.width) + 120);
    // свёрнутое — полоска 240 как прежде
    await dock.getByRole('button', { name: 'Свернуть' }).click();
    expect(Math.round((await dock.boundingBox())!.width)).toBe(240);
  });

  test('«Открепить»: окно поверх всего, перемещается за шапку, не выходит за экран, прикрепляется обратно', async ({ page }) => {
    const dock = page.locator('.b24-chat-dock[data-id="free1"]');
    const pin = dock.getByRole('button', { name: 'Открепить' });
    await expect(pin).toBeVisible();
    const before = (await dock.boundingBox())!;
    await pin.click();
    await expect(dock).toHaveClass(/is-detached/);
    await expect(dock.getByRole('button', { name: 'Прикрепить' })).toBeVisible();
    // осталось на месте и вышло из ряда
    let box = (await dock.boundingBox())!;
    expect(Math.round(box.x)).toBe(Math.round(before.x));
    expect(Math.round(box.y)).toBe(Math.round(before.y));
    expect(await dock.evaluate((el) => el.parentElement!.classList.contains('b24-chat-docks--free'))).toBe(true);
    expect(await dock.evaluate((el) => parseInt(getComputedStyle(el).zIndex, 10))).toBeGreaterThan(1200);
    // тащим за шапку
    const head = (await dock.locator('.b24-chat-dock__head').boundingBox())!;
    await page.mouse.move(head.x + head.width / 2, head.y + head.height / 2);
    await page.mouse.down();
    await page.mouse.move(head.x + head.width / 2 - 300, head.y + head.height / 2 - 200, { steps: 6 });
    await page.mouse.up();
    box = (await dock.boundingBox())!;
    expect(Math.round(box.x)).toBe(Math.round(before.x) - 300);
    expect(Math.round(box.y)).toBe(Math.round(before.y) - 200);
    // после перетаскивания окно не свернулось
    await expect(dock).not.toHaveClass(/is-minimized/);
    // за экран не уходит
    await page.mouse.move(box.x + 100, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(-500, -500, { steps: 4 });
    await page.mouse.up();
    box = (await dock.boundingBox())!;
    expect(Math.round(box.x)).toBe(0);
    expect(Math.round(box.y)).toBe(0);
    // откреплённое растягивается за правый нижний угол
    const se = (await dock.locator('.b24-chat-dock__rs--se').boundingBox())!;
    await page.mouse.move(se.x + se.width - 10, se.y + se.height - 10);
    await page.mouse.down();
    await page.mouse.move(se.x + se.width - 10 + 100, se.y + se.height - 10 + 60, { steps: 4 });
    await page.mouse.up();
    const grown = (await dock.boundingBox())!;
    expect(Math.round(grown.width)).toBe(Math.round(box.width) + 100);
    expect(Math.round(grown.height)).toBe(Math.round(box.height) + 60);
    // положение и откреплённость запомнены
    const mem = JSON.parse(await page.evaluate(() => localStorage.getItem('b24-chat-dock')!));
    expect(mem.detached).toBe(true);
    expect(mem.x).toBe(0);
    // обратно в ряд
    await dock.getByRole('button', { name: 'Прикрепить' }).click();
    await expect(dock).not.toHaveClass(/is-detached/);
    box = (await dock.boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(800);
    expect(await dock.evaluate((el) => el.parentElement!.classList.contains('b24-chat-docks--free'))).toBe(false);
    await expect(page.locator('.b24-chat-docks--free')).toHaveCount(0);
  });

  test('откреплённость запоминается: следующее окно открывается откреплённым на том же месте, закрытие убирает слой', async ({ page }) => {
    await page.evaluate(() => {
      const B = (window as unknown as { B24UI: Api }).B24UI;
      const d = B.getChatDocks()[0];
      d.detach();
      (d.element as HTMLElement).style.left = '100px'; (d.element as HTMLElement).style.top = '80px';
      localStorage.setItem('b24-chat-dock', JSON.stringify({ detached: true, x: 100, y: 80 }));
      B.openChatDock({ id: 'free3', name: 'Третий', feed: { messages: [] } });
    });
    const d3 = page.locator('.b24-chat-dock[data-id="free3"]');
    await expect(d3).toHaveClass(/is-detached/);
    const box = (await d3.boundingBox())!;
    expect(Math.round(box.x)).toBe(124); // лесенкой от первого
    expect(Math.round(box.y)).toBe(104);
    await page.evaluate(() => (window as unknown as { B24UI: Api }).B24UI.getChatDocks().forEach((d) => d.close()));
    await expect(page.locator('.b24-chat-docks--free, .b24-chat-docks')).toHaveCount(0);
    // remember: false и detachable: false — ни памяти, ни кнопки
    await page.evaluate(() => (window as unknown as { B24UI: Api }).B24UI.openChatDock({ id: 'free4', name: 'Без памяти', feed: { messages: [] }, remember: false, detachable: false, resizable: false }));
    const d4 = page.locator('.b24-chat-dock[data-id="free4"]');
    await expect(d4).not.toHaveClass(/is-detached/);
    await expect(d4.getByRole('button', { name: 'Открепить' })).toHaveCount(0);
    await expect(d4.locator('.b24-chat-dock__rs')).toHaveCount(0);
  });
});
