import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('закреплённое сообщение: тонкая полоса слева цветом закрепа, me/all одинаково, заливка не меняется, снимается с открепом', async ({ page }) => {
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
  // полоса слева (3px, приглушённая), без рамки и свечения по периметру; для всех и для себя — одинаково
  const sh = (id: string) => bubble(id).evaluate((e) => ({ shadow: getComputedStyle(e).boxShadow, outline: getComputedStyle(e).outlineStyle }));
  for (const id of ['a', 'b', 'c', 'd', 'f']) {
    const r = await sh(id);
    expect(r.outline, id).toBe('none');
    expect(r.shadow, id).toContain('inset');
    expect(r.shadow, id).toContain('3px 0px 0px 0px');
    expect(r.shadow, id).not.toContain('4px');
  }
  expect((await sh('a')).shadow.split('inset').pop()).toEqual((await sh('d')).shadow.split('inset').pop());
  const stripe = await page.evaluate(() => { const e = document.querySelector('#pin-feed .b24-chat-msg[data-id="a"] .b24-chat-msg__bubble')!; const c = document.createElement('i'); c.style.color = 'color-mix(in srgb, rgb(229, 72, 77) 60%, transparent)'; document.body.append(c); const v = getComputedStyle(c).color; c.remove(); return [v, getComputedStyle(e).boxShadow]; });
  expect(stripe[1]).toContain(stripe[0]);
  // заливка пузыря та же: свои — голубые, скрытые — жёлтые
  expect(await bg('a')).toBe(before.a);
  expect(await bg('b')).toBe(before.b);
  expect(await bg('c')).toBe(before.c);
  // стикер без пузыря — полоса слева от картинки
  expect(await msg('e').locator('.b24-chat-att--sticker').evaluate((e) => [getComputedStyle(e).borderLeftWidth, getComputedStyle(e).borderLeftStyle])).toEqual(['3px', 'solid']);
  expect(await bubble('e').evaluate((e) => getComputedStyle(e).boxShadow)).toBe('none');
  // открепили — окантовки нет
  await page.evaluate(() => (window as any).__pf.setPinned([{ id: 'b', color: 'rgb(47, 158, 68)', scope: 'me' }]));
  await expect(msg('a')).not.toHaveClass(/is-pinned/);
  expect(await bubble('a').evaluate((e) => getComputedStyle(e).boxShadow)).not.toContain('inset');
  await page.evaluate(() => (window as any).__pf.setPinned(null));
  await expect(page.locator('#pin-feed .b24-chat-msg.is-pinned')).toHaveCount(0);
});
