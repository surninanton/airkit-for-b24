import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('видео-файл в ленте чата', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('превью с длительностью, нативный плеер по клику, пропорции, processing без плеера', async ({ page }) => {
    await open(page, '/chat.html');
    const v1 = page.locator('.b24-chat-att--vfile').first();
    await v1.scrollIntoViewIfNeeded();
    await expect(v1.locator('.b24-chat-att__play')).toBeVisible();
    await expect(v1.locator('.b24-chat-att__dur')).toHaveText('0:02');
    await expect(v1.locator('img')).toHaveAttribute('src', /clip\.jpg/);
    await v1.locator('.b24-chat-att__poster').click();
    const vid = v1.locator('video');
    await expect(vid).toHaveAttribute('controls', '');
    await expect(vid).toHaveAttribute('playsinline', '');
    await expect(vid).toHaveAttribute('preload', 'metadata');
    // вертикальное: ширина по пропорции, высота не больше 320
    const portrait = page.locator('.b24-chat-att--vfile').nth(1);
    await portrait.scrollIntoViewIfNeeded();
    const box = (await portrait.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(321);
    expect(Math.abs(box.width / box.height - 180 / 320)).toBeLessThan(0.03);
    // processing: плашка без плеера
    const proc = page.locator('.b24-chat-att--vfile.is-processing');
    await proc.scrollIntoViewIfNeeded();
    await expect(proc).toContainText('Видео обрабатывается…');
    await expect(proc.locator('video, .b24-chat-att__poster')).toHaveCount(0);
  });

  test('«развернуть» — лайтбокс; фото и видео листаются вместе; чип видео в composer', async ({ page }) => {
    await open(page, '/chat.html');
    const first = page.locator('.b24-chat-att--vfile').first();
    await first.scrollIntoViewIfNeeded();
    await first.hover();
    await first.locator('.b24-chat-att__expand').click();
    const lb = page.locator('.b24-lightbox');
    await expect(lb.locator('video.b24-lightbox__video')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-lightbox')).toHaveCount(0);
    // фото + видео в одном лайтбоксе
    const res = await page.evaluate(() => {
      const B = (window as any).B24UI;
      const host = document.createElement('div'); document.body.append(host);
      const feed = B.createChatFeed(host, { lightbox: true, messages: [
        { id: 'p', dir: 'in', time: new Date(), attachments: [{ type: 'photo', url: 'media/clip.jpg', width: 320, height: 180 }] },
        { id: 'v', dir: 'in', time: new Date(), attachments: [{ type: 'video', src: 'media/clip.webm', width: 320, height: 180 }] },
      ] });
      host.querySelector<HTMLElement>('.b24-chat-att--photo')!.click();
      return !!feed;
    });
    expect(res).toBe(true);
    await expect(page.locator('.b24-lightbox img.b24-lightbox__img')).toBeVisible();
    await expect(page.locator('.b24-lightbox__counter')).toHaveText('1 из 2');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.b24-lightbox video.b24-lightbox__video')).toBeVisible();
    await expect(page.locator('.b24-lightbox img.b24-lightbox__img')).toBeHidden();
    await page.keyboard.press('Escape');
    // чип видео-файла: иконка видео по mime
    const icon = await page.evaluate(() => {
      const B = (window as any).B24UI;
      const host = document.createElement('div'); document.body.append(host);
      const c = B.createChatComposer(host, { onSend: () => true });
      c.addAttachment({ id: 'x1', name: 'ролик.mov', mime: 'video/quicktime', size: 5e6, progress: 0.4 });
      c.addAttachment({ id: 'x2', name: 'doc.pdf', size: 100 });
      return [...host.querySelectorAll('.b24-chat-attchip__icon')].map((e) => e.innerHTML);
    });
    expect(icon[0]).not.toBe(icon[1]);
    await expect(page.locator('.b24-chat-attchip').first().locator('[role=progressbar]')).toHaveAttribute('aria-valuenow', '40');
  });
});

test('ширина видео: горизонтальное — на весь пузырь, одно без текста — как альбом (400), вертикальное — по высоте, внешний плеер так же', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'десктопная раскладка ленты');
  await open(page, '/chat.html');
  const res = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.style.cssText = 'width:700px'; document.body.append(host);
    const long = 'Длинная подпись к ролику, чтобы пузырь стал широким и было видно пустое место справа от плеера. '.repeat(2);
    B.createChatFeed(host, { messages: [
      { id: 'a', dir: 'in', time: new Date(), text: long, attachments: [{ type: 'video', src: 'media/clip.webm', width: 1920, height: 1080 }] },
      { id: 'b', dir: 'in', time: new Date(), attachments: [{ type: 'video', src: 'media/clip.webm', width: 1920, height: 1080 }] },
      { id: 'c', dir: 'in', time: new Date(), attachments: [{ type: 'video', src: 'media/clip.webm', width: 180, height: 320 }] },
      { id: 'd', dir: 'in', time: new Date(), text: 'ок', attachments: [{ type: 'video', src: 'media/clip.webm', width: 1920, height: 1080 }] },
      { id: 'e', dir: 'in', time: new Date(), text: long, attachments: [{ type: 'video', player: 'https://vk.com/video_ext.php?oid=1&id=2', thumb: 'media/clip.jpg', width: 1280, height: 720 }] },
      { id: 'f', dir: 'in', time: new Date(), text: long, attachments: [{ type: 'video', url: 'https://example.com/v.mp4', thumb: 'media/clip.jpg' }] },
      { id: 'g', dir: 'in', time: new Date(), attachments: [{ type: 'photo', url: 'media/clip.jpg', width: 320, height: 180 }, { type: 'photo', url: 'media/clip.jpg', width: 320, height: 180 }] },
    ] });
    const m = (id: string) => {
      const msg = host.querySelector(`.b24-chat-msg[data-id="${id}"]`)!;
      const bEl = msg.querySelector<HTMLElement>('.b24-chat-msg__bubble')!;
      const bubble = bEl.getBoundingClientRect();
      const cs = getComputedStyle(bEl);
      // «вся ширина» = контент пузыря плюс заход на поля по 6px с каждой стороны (как у фото и альбома)
      const full = Math.round(bubble.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 12);
      const att = (msg.querySelector('.b24-chat-att--video, .b24-chat-album') as HTMLElement).getBoundingClientRect();
      return { bubble: Math.round(bubble.width), full, w: Math.round(att.width), h: Math.round(att.height), over: Math.round(att.right - bubble.right), cls: msg.querySelector('.b24-chat-att--video, .b24-chat-album')!.className };
    };
    return { a: m('a'), b: m('b'), c: m('c'), d: m('d'), e: m('e'), f: m('f'), g: m('g') };
  });
  // широкий пузырь: плеер во всю ширину (с заходом на поля −6px), пропорция 16:9
  expect(res.a.bubble).toBeGreaterThan(400);
  expect(res.a.w).toBe(res.a.full);
  expect(Math.abs(res.a.w / res.a.h - 16 / 9)).toBeLessThan(0.03);
  expect(res.a.over).toBeLessThanOrEqual(0);
  // одно видео без текста — ширина как у фото-альбома
  expect(res.b.cls).toContain('is-solo');
  expect(res.b.w).toBe(res.g.w);
  expect(res.b.w).toBe(400);
  // вертикальное — по высоте 320
  expect(res.c.cls).toContain('is-portrait');
  expect(res.c.h).toBeLessThanOrEqual(321);
  expect(Math.abs(res.c.w / res.c.h - 180 / 320)).toBeLessThan(0.03);
  // короткий текст: плеер не уже прежних 320 и не вылезает из пузыря
  expect(res.d.w).toBe(320);
  expect(res.d.over).toBeLessThanOrEqual(0);
  // в окне чата у правого края (пузырь ≤ 310px) — плеер не вылезает
  const dock = await page.evaluate(() => {
    const B = (window as any).B24UI;
    B.getChatDocks().forEach((d: any) => d.close());
    const d = B.openChatDock({ id: 'vd', name: 'Видео', feed: { messages: [
      { id: 'a', dir: 'in', time: new Date(), text: 'ок', attachments: [{ type: 'video', src: 'media/clip.webm', width: 1920, height: 1080 }] },
      { id: 'b', dir: 'in', time: new Date(), attachments: [{ type: 'video', src: 'media/clip.webm', width: 1920, height: 1080 }] },
    ] } });
    const r = (id: string) => { const msg = d.element.querySelector(`.b24-chat-msg[data-id="${id}"]`); const b = msg.querySelector('.b24-chat-msg__bubble').getBoundingClientRect(); const v = msg.querySelector('.b24-chat-att--video').getBoundingClientRect(); return { w: Math.round(v.width), over: Math.round(v.right - b.right), feedOver: Math.round(v.right - d.element.getBoundingClientRect().right) }; };
    const out = { a: r('a'), b: r('b') };
    d.close();
    return out;
  });
  expect(dock.a.w).toBeGreaterThanOrEqual(240);
  expect(dock.a.over).toBeLessThanOrEqual(0);
  expect(dock.b.over).toBeLessThanOrEqual(0);
  expect(dock.b.feedOver).toBeLessThan(0);
  // внешний плеер и ссылка — так же на весь пузырь
  expect(res.e.w).toBe(res.e.full);
  expect(res.f.w).toBe(res.f.full);
});
