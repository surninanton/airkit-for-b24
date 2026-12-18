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
