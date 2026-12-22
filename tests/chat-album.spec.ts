import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Коллаж (альбом): 2+ фото или видео с превью подряд в одном сообщении ленты чата */

const px = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function mount(page: import('@playwright/test').Page, msgs: unknown[], opts: Record<string, unknown> = {}, width = 720) {
  return page.evaluate(([msgs, opts, width]) => {
    const B = (window as any).B24UI;
    document.querySelectorAll('#album-host').forEach((e) => e.remove());
    const host = document.createElement('div');
    host.id = 'album-host';
    const narrow = innerWidth < 960;
    host.style.cssText = `position:fixed;top:8px;left:${narrow ? 8 : 320}px;width:${Math.min(width, innerWidth - 16)}px;z-index:5000;background:#fff`;
    document.body.append(host);
    (window as any).__albumCalls = [];
    B.createChatFeed(host, { messages: msgs, ...opts, ...(opts.onPhotoClick ? { onPhotoClick: (a: unknown, m: { id: string }) => (window as any).__albumCalls.push([a, m.id]) } : {}) });
    return host.querySelectorAll('.b24-chat-album').length;
  }, [msgs, opts, width] as const);
}

const photos = (n: number, extra: Record<string, unknown> = {}) => Array.from({ length: n }, (_, i) => ({ type: 'photo', url: px, name: `Фото ${i + 1}.jpg`, ...extra }));

test('коллаж: 5 фото — ряды 2+3 шириной пузыря; одиночное фото и photoGrid: false — без коллажа', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const albums = await mount(page, [
    { id: 'a', dir: 'in', time: new Date(), attachments: photos(5), text: 'Пять фото' },
    { id: 'b', dir: 'in', time: new Date(), attachments: photos(1) },
  ]);
  expect(albums).toBe(1);
  const album = page.locator('#album-host .b24-chat-album');
  await expect(album.locator('.b24-chat-album__tile')).toHaveCount(5);
  await expect(album).toHaveAttribute('aria-label', 'Альбом: 5 фото');
  const spans = await album.locator('.b24-chat-album__tile').evaluateAll((els) => els.map((e) => (e as HTMLElement).style.gridColumn));
  expect(spans).toEqual(['span 3', 'span 3', 'span 2', 'span 2', 'span 2']);
  await expect(album.locator('.b24-chat-album__tile').first()).toHaveAttribute('aria-label', 'Фото 1.jpg, 1 из 5');
  // ширина альбома — не шире пузыря; плитки ряда одной высоты, два ряда
  const box = await album.boundingBox();
  const bubble = await page.locator('#album-host .b24-chat-msg__bubble').first().boundingBox();
  expect(box!.width).toBeLessThanOrEqual(bubble!.width + 1);
  expect(box!.width).toBeGreaterThan(300);
  const tops = await album.locator('.b24-chat-album__tile').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(2);
  // одиночное фото — как раньше
  await expect(page.locator('#album-host .b24-chat-msg[data-id="b"] .b24-chat-att--photo')).toHaveCount(1);
  await expect(page.locator('#album-host .b24-chat-msg[data-id="b"] .b24-chat-album')).toHaveCount(0);
  // выключено
  expect(await mount(page, [{ id: 'a', dir: 'in', time: new Date(), attachments: photos(4) }], { photoGrid: false })).toBe(0);
  await expect(page.locator('#album-host .b24-chat-att--photo')).toHaveCount(4);
  expect(errors()).toEqual([]);
});

test('коллаж: 2 — в ряд, 3 — большое и два, 4 — 2×2; 12 фото — 9 плиток и «+3»; файл между фото разрывает альбом', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const px = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    const photos = (n: number) => Array.from({ length: n }, () => ({ type: 'photo', url: px }));
    B.createChatFeed(host, { messages: [
      { id: 'p2', dir: 'in', time: new Date(), attachments: photos(2) },
      { id: 'p3', dir: 'in', time: new Date(), attachments: photos(3) },
      { id: 'p4', dir: 'in', time: new Date(), attachments: photos(4) },
      { id: 'p12', dir: 'in', time: new Date(), attachments: photos(12) },
      { id: 'mix', dir: 'in', time: new Date(), attachments: [...photos(2), { type: 'file', url: '#', name: 'a.pdf' }, ...photos(1), { type: 'video', poster: px, src: 'x.mp4', duration: 61 }, ...photos(1)] },
    ] });
    const q = (id: string, sel: string) => host.querySelectorAll(`.b24-chat-msg[data-id="${id}"] ${sel}`);
    const spans = (id: string) => [...q(id, '.b24-chat-album__tile')].map((e) => (e as HTMLElement).style.gridColumn);
    return {
      p2: spans('p2'), p3: { cls: q('p3', '.b24-chat-album')[0].className, tiles: q('p3', '.b24-chat-album__tile').length, spans: spans('p3') },
      p4: spans('p4'),
      p12: { tiles: q('p12', '.b24-chat-album__tile').length, more: q('p12', '.b24-chat-album__more')[0]?.textContent, moreOnLast: q('p12', '.b24-chat-album__tile:last-child .b24-chat-album__more').length, label: q('p12', '.b24-chat-album')[0].getAttribute('aria-label') },
      mix: { albums: q('mix', '.b24-chat-album').length, singles: q('mix', ':scope > .b24-chat-msg__atts > .b24-chat-att--photo').length, files: q('mix', '.b24-chat-att--file').length, videoTile: q('mix', '.b24-chat-album__tile.is-video .b24-chat-att__dur')[0]?.textContent, order: [...q('mix', '.b24-chat-msg__atts > *')].map((e) => e.className.split(' ')[0]) },
    };
  });
  expect(r.p2).toEqual(['span 3', 'span 3']);
  expect(r.p3.cls).toContain('b24-chat-album--3');
  expect(r.p3.tiles).toBe(3);
  expect(r.p3.spans).toEqual(['', '', '']);
  expect(r.p4).toEqual(['span 3', 'span 3', 'span 3', 'span 3']);
  expect(r.p12).toEqual({ tiles: 9, more: '+3', moreOnLast: 1, label: 'Альбом: 12 фото' });
  expect(r.mix.albums).toBe(2);
  expect(r.mix.singles).toBe(0);
  expect(r.mix.files).toBe(1);
  expect(r.mix.videoTile).toBe('1:01');
  expect(r.mix.order).toEqual(['b24-chat-album', 'b24-chat-att', 'b24-chat-album']);
  expect(errors()).toEqual([]);
});

test('коллаж: клик по плитке — onPhotoClick с этим вложением; без него с lightbox: true — лайтбокс с нужного фото; в узкой колонке не шире контейнера', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page, [{ id: 'a', dir: 'in', time: new Date(), attachments: photos(3) }], { onPhotoClick: true });
  await page.locator('#album-host .b24-chat-album__tile').nth(2).click();
  const calls = await page.evaluate(() => (window as any).__albumCalls);
  expect(calls).toEqual([[{ type: 'photo', url: px, name: 'Фото 3.jpg' }, 'a']]);
  // встроенный лайтбокс: все фото ленты, начиная с нажатого
  await mount(page, [
    { id: 'z', dir: 'in', time: new Date(), attachments: photos(1) },
    { id: 'a', dir: 'in', time: new Date(), attachments: photos(5) },
  ], { lightbox: true });
  await page.locator('#album-host .b24-chat-album__tile').nth(3).click();
  await expect(page.locator('.b24-lightbox__counter')).toHaveText('5 из 6');
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-lightbox')).toHaveCount(0);
  // мини-чат ~360px: альбом вписывается в контейнер
  await mount(page, [{ id: 'a', dir: 'in', time: new Date(), attachments: photos(5) }], {}, 360);
  const album = page.locator('#album-host .b24-chat-album');
  const w = await album.evaluate((el) => ({ album: el.getBoundingClientRect().right, bubble: el.closest('.b24-chat-msg__bubble')!.getBoundingClientRect().right, msg: el.closest('.b24-chat-msg')!.getBoundingClientRect().right, feed: el.closest('.b24-chat-feed')!.getBoundingClientRect().right, width: el.getBoundingClientRect().width }));
  expect(w.album).toBeLessThanOrEqual(w.bubble);
  expect(w.msg).toBeLessThanOrEqual(w.feed);
  expect(w.width).toBeGreaterThan(200);
  expect(errors()).toEqual([]);
});
