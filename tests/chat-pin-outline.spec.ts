import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('закреплённое сообщение: окантовка цветом закрепа, «для себя» — пунктиром, заливка не меняется, снимается с открепом', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'pin-feed'; host.style.cssText = 'height:420px;width:420px;position:relative';
    document.body.prepend(host);
    const png = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="orange"/></svg>';
    const base = { author: 'Анна', time: new Date(), status: 'sent' };
    (window as any).__pf = B.createChatFeed(host, { messages: [
      { id: 'a', dir: 'in', text: 'Входящее', ...base },
      { id: 'b', dir: 'out', text: 'Своё', ...base },
      { id: 'c', dir: 'note', text: 'Скрытое', ...base },
      { id: 'd', dir: 'in', attachments: [{ type: 'photo', url: png, name: 'p.png' }], ...base },
      { id: 'e', dir: 'in', attachments: [{ type: 'sticker', url: png, label: 'Стикер' }], ...base },
      { id: 'f', dir: 'out', attachments: [{ type: 'voice', url: '', duration: 5 }], ...base },
    ] });
  });
  const msg = (id: string) => page.locator(`#pin-feed .b24-chat-msg[data-id="${id}"]`);
  const bubble = (id: string) => msg(id).locator('.b24-chat-msg__bubble');
  const bg = async (id: string) => bubble(id).evaluate((e) => getComputedStyle(e).backgroundColor);
  const before = { a: await bg('a'), b: await bg('b'), c: await bg('c') };
  await page.evaluate(() => (window as any).__pf.setPinned([
    { id: 'a', color: 'rgb(229, 72, 77)', scope: 'all' }, { id: 'b', color: 'rgb(47, 158, 68)', scope: 'me' },
    { id: 'c', color: 'rgb(30, 100, 220)', scope: 'all' }, { id: 'd', color: 'rgb(229, 72, 77)', scope: 'all' },
    { id: 'e', color: 'rgb(140, 60, 200)', scope: 'all' }, { id: 'f', color: 'rgb(47, 158, 68)', scope: 'me' },
  ]));
  const ol = (id: string) => bubble(id).evaluate((e) => { const c = getComputedStyle(e); return [c.outlineColor, c.outlineStyle, c.outlineWidth]; });
  expect(await ol('a')).toEqual(['rgb(229, 72, 77)', 'solid', '2px']);
  expect(await ol('b')).toEqual(['rgb(47, 158, 68)', 'dashed', '2px']);
  expect(await ol('c')).toEqual(['rgb(30, 100, 220)', 'solid', '2px']);
  expect(await ol('d')).toEqual(['rgb(229, 72, 77)', 'solid', '2px']);
  expect(await ol('f')).toEqual(['rgb(47, 158, 68)', 'dashed', '2px']);
  // мягкое свечение того же цвета
  expect(await bubble('a').evaluate((e) => getComputedStyle(e).boxShadow)).toContain('0px 0px 0px 4px');
  // заливка пузыря та же: свои — голубые, скрытые — жёлтые
  expect(await bg('a')).toBe(before.a);
  expect(await bg('b')).toBe(before.b);
  expect(await bg('c')).toBe(before.c);
  // стикер: окантовка у самой картинки, у пузыря её нет
  expect(await bubble('e').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('none');
  expect(await msg('e').locator('.b24-chat-att--sticker img').evaluate((e) => [getComputedStyle(e).outlineColor, getComputedStyle(e).outlineStyle])).toEqual(['rgb(140, 60, 200)', 'solid']);
  // открепили — окантовки нет
  await page.evaluate(() => (window as any).__pf.setPinned([{ id: 'b', color: 'rgb(47, 158, 68)', scope: 'me' }]));
  await expect(msg('a')).not.toHaveClass(/is-pinned/);
  expect(await bubble('a').evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('none');
  await page.evaluate(() => (window as any).__pf.setPinned(null));
  await expect(page.locator('#pin-feed .b24-chat-msg.is-pinned')).toHaveCount(0);
});
