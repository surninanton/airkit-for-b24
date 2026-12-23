import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

const z = (el: Element) => parseInt(getComputedStyle(el as HTMLElement).zIndex, 10) || 0;

test('слайдер и окна чата: слайдер от края панели мессенджера, окно чата поверх слайдера и рабочее, слайдер не закрывается', async ({ page }) => {
  test.skip(isMobile(page), 'на телефоне панели мессенджера нет');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { errors } = await open(page, '/chat.html');
  // откреплённое окно открыто заранее
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    B.getChatDocks().forEach((d: any) => d.close());
    const d = B.openChatDock({ id: 'pre', name: 'Заранее', feed: { messages: [{ id: 'm', dir: 'in', text: 'Адрес: ул. Строителей, 12', time: new Date() }] }, composer: { onSend: () => {} } });
    d.detach();
    d.element.style.left = '200px'; d.element.style.top = '100px';
    localStorage.removeItem('b24-chat-dock'); // следующее окно — обычное, в ряду
  });
  const pre = page.locator('.b24-chat-dock[data-id="pre"]');
  // слайдер
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div');
    host.innerHTML = '<label>Комментарий <input id="sp-input" class="b24-input"></label>';
    (window as any).__sp = B.openSidePanel({ title: 'Карточка заказа', width: 700, content: host });
  });
  const overlay = page.locator('.b24-sidepanel-overlay');
  await expect(overlay).toBeVisible();
  // A: подложка кончается у левого края панели мессенджера
  const geo = () => page.evaluate(() => ({ overlayRight: Math.round(document.querySelector('.b24-sidepanel-overlay')!.getBoundingClientRect().right), barLeft: Math.round(document.querySelector('.b24-im-bar')!.getBoundingClientRect().left), panelRight: Math.round(document.querySelector('.b24-sidepanel')!.getBoundingClientRect().right) }));
  await expect.poll(async () => { const g = await geo(); return g.panelRight === g.barLeft && g.overlayRight === g.barLeft; }, { message: 'слайдер и подложка кончаются у левого края панели' }).toBe(true);
  // C: уже открытое откреплённое окно — над подложкой
  expect(await page.evaluate(() => {
    const zz = (s: string) => parseInt(getComputedStyle(document.querySelector(s)!).zIndex, 10) || 0;
    return zz('.b24-chat-dock[data-id="pre"]') > zz('.b24-sidepanel-overlay');
  })).toBe(true);
  // B: клик по аватару в панели открывает окно чата, слайдер остаётся
  await page.locator('.b24-im-bar__item').nth(1).click();
  const dock = page.locator('.b24-chat-dock:not(.is-detached)').first();
  await expect(dock).toBeVisible();
  await expect(overlay).toBeVisible();
  expect(await page.evaluate(() => {
    const zz = (el: Element) => parseInt(getComputedStyle(el as HTMLElement).zIndex, 10) || 0;
    return zz(document.querySelector('.b24-chat-docks:not(.b24-chat-docks--free)')!) > zz(document.querySelector('.b24-sidepanel-overlay')!);
  })).toBe(true);
  // D: прикреплённое окно не под панелью мессенджера и не под слайдером — кликабельно
  const hit = await dock.locator('.b24-chat-dock__head').evaluate((h) => { const r = h.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.b24-chat-dock') === h.closest('.b24-chat-dock'); });
  expect(hit).toBe(true);
  // C: печатаем в окне чата — фокус остаётся, слайдер не закрывается
  const input = dock.locator('.b24-chat-composer__input');
  await input.click();
  await page.keyboard.type('Строителей 12');
  await expect(input).toHaveValue(/Строителей 12/);
  await expect(overlay).toBeVisible();
  // выделить и скопировать текст из ленты откреплённого окна
  const sel = await pre.locator('.b24-chat-msg__text').first().evaluate((t) => { const r = document.createRange(); r.selectNodeContents(t); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); return s.toString(); });
  expect(sel).toContain('Строителей');
  // Esc в окне чата сворачивает его, слайдер остаётся
  await input.focus();
  await page.keyboard.press('Escape');
  await expect(dock).toHaveClass(/is-minimized/);
  await expect(overlay).toBeVisible();
  // обратно в поле слайдера
  await page.locator('#sp-input').click();
  await page.keyboard.type('ул. Строителей, 12');
  await expect(page.locator('#sp-input')).toHaveValue('ул. Строителей, 12');
  // клик по панели мессенджера (не по аватару) слайдер не закрывает
  await page.locator('.b24-im-bar').click({ position: { x: 32, y: 300 } });
  await expect(overlay).toBeVisible();
  // крестик закрывает
  await page.locator('.b24-sidepanel__close').click();
  await expect(overlay).toHaveCount(0);
  // без панели мессенджера — подложка во весь экран
  await page.evaluate(() => { document.querySelector('.b24-im-bar')!.remove(); document.documentElement.classList.remove('b24-has-im-bar'); (window as any).B24UI.openSidePanel({ title: 'Без панели', content: document.createElement('div') }); });
  expect(await page.evaluate(() => Math.round(document.querySelector('.b24-sidepanel-overlay')!.getBoundingClientRect().right))).toBe(1280);
  expect(errors()).toEqual([]);
});
