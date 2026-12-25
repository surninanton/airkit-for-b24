import { test, expect } from '@playwright/test';
import { open } from './helpers';

const setup = async (page: import('@playwright/test').Page) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const w = window as any;
    w.__calls = []; w.__gif = [];
    const img = (c: string) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 30; const g = cv.getContext('2d')!; g.fillStyle = c; g.fillRect(0, 0, 40, 30); return cv.toDataURL('image/png'); };
    const host = document.createElement('div'); host.id = 'gg-comp'; host.style.cssText = 'position:fixed;left:max(10px, calc(100vw - 440px));top:10px;width:min(420px, calc(100vw - 20px));z-index:1;background:#fff';
    document.body.append(host);
    B.createChatComposer(host, {
      emoji: true, onSend: () => {},
      gifs: {
        credit: 'Powered by KLIPY', chips: ['спасибо', 'котик'],
        search: async (q: string, page: number) => {
          w.__calls.push([q, page]);
          await new Promise((r) => setTimeout(r, 50));
          if (q === 'ошибка') throw new Error('x');
          const n = q === 'zzz' ? 0 : 8;
          return { items: Array.from({ length: n }, (_, i) => { const k = (page - 1) * n + i; return { id: `${q || 'top'}-${k}`, preview: '', poster: img('#f90'), width: 200, height: [150, 260, 120, 200][k % 4], label: `${q || 'top'} ${k}` }; }), hasNext: page < 2 };
        },
        onGif: (g: unknown) => w.__gif.push(g),
      },
    });
    const fh = document.createElement('div'); fh.id = 'gg-feed'; fh.style.cssText = 'position:fixed;left:450px;top:10px;width:400px;height:300px;z-index:9000;background:#fff';
    document.body.append(fh);
    w.__gfeed = B.createChatFeed(fh, { messages: [
      { id: 'g1', dir: 'in', time: new Date(), attachments: [{ type: 'gif', url: '', poster: img('#09f'), width: 320, height: 180, label: 'ура' }] },
      { id: 'g2', dir: 'out', time: new Date(), text: 'см. выше', replyTo: { id: 'g1', author: 'Мария', attachment: 'gif' } },
    ] });
  });
  return errors;
};

test('GIF: режим в панели, популярные, чипы, поиск с задержкой, подгрузка, пусто, ошибка и повтор, выбор, недавние, клавиатура', async ({ page }) => {
  const errors = await setup(page);
  await page.locator('#gg-comp .b24-chat-composer__emoji').click();
  const panel = page.locator('.b24-emoji');
  await expect(panel.locator('.b24-emoji__mode')).toHaveText(['Эмодзи', 'GIF']);
  await panel.locator('.b24-emoji__mode', { hasText: 'GIF' }).click();
  const gifs = panel.locator('.b24-emoji__gif[data-gif]');
  await expect(gifs).toHaveCount(8);
  expect(await page.evaluate(() => (window as any).__calls)).toEqual([['', 1]]);
  await expect(panel.locator('.b24-emoji__credit')).toHaveText('Powered by KLIPY');
  await expect(panel.locator('.b24-emoji__chip')).toHaveText(['спасибо', 'котик']);
  // две колонки, видео без звука, зациклено, inline, кадр
  expect(await panel.locator('.b24-emoji__gifcol').evaluateAll((cs) => cs.map((c) => c.querySelectorAll('[data-gif]').length))).toEqual([4, 4]);
  const v = gifs.first().locator('video');
  await expect(v).toHaveAttribute('loop', '');
  await expect(v).toHaveAttribute('playsinline', '');
  await expect(v).toHaveAttribute('preload', 'none');
  expect(await v.evaluate((el: HTMLVideoElement) => el.muted && !!el.poster)).toBe(true);
  // чип подставляет запрос
  await panel.locator('.b24-emoji__chip', { hasText: 'котик' }).click();
  await expect(panel.locator('.b24-emoji__pane--gifs .b24-emoji__search')).toHaveValue('котик');
  await expect(panel.locator('.b24-emoji__chip', { hasText: 'котик' })).toHaveClass(/is-active/);
  await expect(gifs.first()).toHaveAttribute('data-gif', 'котик-0');
  // ввод с задержкой: один вызов на слово
  await panel.locator('.b24-emoji__pane--gifs .b24-emoji__search').fill('ура');
  await page.waitForTimeout(500);
  await expect(gifs.first()).toHaveAttribute('data-gif', 'ура-0');
  expect(await page.evaluate(() => (window as any).__calls.filter((c: any) => c[0] === 'ура').length)).toBe(1);
  // бесконечная прокрутка: page 2 добавляется, дальше нет
  const grid = panel.locator('.b24-emoji__gifs');
  await grid.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(gifs).toHaveCount(16);
  await grid.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as any).__calls.filter((c: any) => c[0] === 'ура'))).toEqual([['ура', 1], ['ура', 2]]);
  // пусто и ошибка с повтором
  await panel.locator('.b24-emoji__pane--gifs .b24-emoji__search').fill('zzz');
  await expect(panel.locator('.b24-emoji__gifnote .b24-emoji__empty')).toHaveText('Ничего не нашлось');
  await expect(gifs).toHaveCount(0);
  await panel.locator('.b24-emoji__pane--gifs .b24-emoji__search').fill('ошибка');
  await expect(panel.locator('.b24-emoji__gifnote')).toContainText('Не удалось загрузить');
  await page.evaluate(() => { (window as any).__fixed = true; });
  await panel.locator('.b24-emoji__gifnote').getByRole('button', { name: 'Повторить' }).click();
  await expect(panel.locator('.b24-emoji__gifnote')).toContainText('Не удалось загрузить'); // тот же запрос снова падает
  // клавиатура: ↓ из поиска — первая GIF, → соседняя колонка, Enter — выбор; панель закрывается, недавние записаны
  await panel.locator('.b24-emoji__pane--gifs .b24-emoji__search').fill('привет');
  await expect(gifs).toHaveCount(8);
  await panel.locator('.b24-emoji__pane--gifs .b24-emoji__search').press('ArrowDown');
  await expect(gifs.first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(panel.locator('.b24-emoji__gifcol').nth(1).locator('[data-gif]').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(panel).toHaveCount(0);
  const picked = await page.evaluate(() => (window as any).__gif.map((g: any) => g.id));
  expect(picked).toEqual(['привет-3']);
  // снова: режим GIF запомнен, чип «Недавние» первый, в нём один
  await page.locator('#gg-comp .b24-chat-composer__emoji').click();
  await expect(page.locator('.b24-emoji__mode.is-active')).toHaveText('GIF');
  await expect(page.locator('.b24-emoji__chip').first()).toHaveAttribute('data-chip', '@recent');
  await page.locator('.b24-emoji__chip').first().click();
  await expect(page.locator('.b24-emoji__gif[data-gif]')).toHaveCount(1);
  await expect(page.locator('.b24-emoji__gif[data-gif]')).toHaveAttribute('data-gif', 'привет-3');
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.removeItem('b24-emoji-tab'));
  expect(errors()).toEqual([]);
});

test('GIF в ленте: без пузыря, пропорции до 260 px, плашка, видео без звука, ▶ на паузе, «GIF» в превью ответа; reduced-motion — кадр', async ({ page }) => {
  const errors = await setup(page);
  const msg = page.locator('#gg-feed [data-id="g1"]');
  await expect(msg).toHaveClass(/is-sticker/);
  await expect(msg).toHaveClass(/is-gif/);
  const att = msg.locator('.b24-chat-att--gif');
  await expect(att.locator('.b24-chat-att__gif-badge')).toHaveText('GIF');
  await expect(att).toHaveAttribute('aria-label', 'GIF: ура');
  const box = await att.boundingBox();
  expect(Math.round(box!.width)).toBe(260);
  expect(Math.abs(box!.width / box!.height - 320 / 180)).toBeLessThan(0.05);
  const v = att.locator('video');
  await expect(v).toHaveAttribute('loop', '');
  await expect(v).toHaveAttribute('playsinline', '');
  expect(await v.evaluate((el: HTMLVideoElement) => el.muted)).toBe(true);
  await expect(att.locator('.b24-chat-att__gifplay')).toBeVisible();
  await expect(page.locator('#gg-feed [data-id="g2"] .b24-chat-msg__reply')).toContainText('GIF');
  expect(errors()).toEqual([]);
});

test('GIF: prefers-reduced-motion — в панели и в ленте кадр без автозапуска', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page);
  await expect(page.locator('#gg-feed .b24-chat-att--gif')).toHaveClass(/is-static/);
  await page.locator('#gg-comp .b24-chat-composer__emoji').click();
  await page.locator('.b24-emoji__mode', { hasText: 'GIF' }).click();
  const v = page.locator('.b24-emoji__gif[data-gif]').first().locator('video');
  await expect(v).toHaveCount(1);
  expect(await v.evaluate((el: HTMLVideoElement) => el.getAttribute('src'))).toBeNull();
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.removeItem('b24-emoji-tab'));
});
