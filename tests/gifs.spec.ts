import { test, expect } from '@playwright/test';
import { open } from './helpers';

const setup = async (page: import('@playwright/test').Page) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const w = window as any;
    w.__calls = []; w.__gif = [];
    const img = (c: string) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 30; const g = cv.getContext('2d')!; g.fillStyle = c; g.fillRect(0, 0, 40, 30); return cv.toDataURL('image/png'); };
    const host = document.createElement('div'); host.id = 'gg-comp'; host.style.cssText = 'position:fixed;left:clamp(10px, calc(100vw - 1020px), 260px);top:10px;width:min(420px, calc(100vw - 20px));z-index:1;background:#fff';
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
    const fh = document.createElement('div'); fh.id = 'gg-feed'; fh.style.cssText = 'position:fixed;left:700px;top:10px;width:400px;height:300px;z-index:9000;background:#fff';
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

test('GIF с подписью (attach): плашка над полем, фокус, отправка с текстом и без, ctx.gif, замена, ×, Esc, setGif/getGif, правка; в ленте пузырь с текстом и «GIF · текст» в ответе', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const w = window as any; w.__sent = [];
    const img = (c: string) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 30; const g = cv.getContext('2d')!; g.fillStyle = c; g.fillRect(0, 0, 40, 30); return cv.toDataURL('image/png'); };
    const host = document.createElement('div'); host.id = 'ga-comp'; host.style.cssText = 'position:fixed;left:clamp(10px, calc(100vw - 1020px), 260px);top:10px;width:min(420px, calc(100vw - 20px));z-index:1;background:#fff';
    document.body.append(host);
    w.__gacomp = B.createChatComposer(host, {
      emoji: true, onSend: (text: string, ctx: any) => { w.__sent.push([text, ctx.gif ? ctx.gif.id : null, ctx.attachments.length]); },
      gifs: { attach: true, search: async () => ({ items: [{ id: 'x1', preview: '', poster: img('#f90'), width: 200, height: 150, label: 'ура' }, { id: 'x2', preview: '', poster: img('#09f'), width: 200, height: 150, label: 'ок' }], hasNext: false }), onGif: () => w.__sent.push('onGif') },
    });
    const fh = document.createElement('div'); fh.id = 'ga-feed'; fh.style.cssText = 'position:fixed;left:700px;top:10px;width:400px;height:300px;z-index:1;background:#fff';
    document.body.append(fh);
    B.createChatFeed(fh, { messages: [
      { id: 'c1', dir: 'out', time: new Date(), text: 'Поздравляю!', attachments: [{ type: 'gif', url: '', poster: img('#09f'), width: 320, height: 180, label: 'ура' }] },
      { id: 'c2', dir: 'in', time: new Date(), text: 'спасибо', replyTo: { id: 'c1', author: 'Елена', text: 'Поздравляю!', attachment: 'gif' } },
    ] });
  });
  const comp = page.locator('#ga-comp');
  const input = comp.locator('.b24-chat-composer__input');
  const send = comp.locator('.b24-chat-composer__send');
  await expect(send).toBeDisabled();
  await comp.locator('.b24-chat-composer__emoji').click();
  await page.locator('.b24-emoji__mode', { hasText: 'GIF' }).click();
  await page.locator('.b24-emoji__gif[data-gif="x1"]').click();
  await expect(page.locator('.b24-emoji')).toHaveCount(0);
  const bar = comp.locator('.b24-chat-composer__gif-bar');
  await expect(bar).toBeVisible();
  await expect(bar.locator('.b24-chat-composer__reply-text')).toHaveText('ура');
  await expect(bar.locator('img')).toHaveCount(1); // preview пустой — кадр
  await expect(input).toBeFocused();
  await expect(send).toBeEnabled();
  expect(await page.evaluate(() => (window as any).__gacomp.getGif().id)).toBe('x1');
  // повторный выбор заменяет
  await comp.locator('.b24-chat-composer__emoji').click();
  await page.locator('.b24-emoji__gif[data-gif="x2"]').click();
  await expect(bar.locator('.b24-chat-composer__reply-text')).toHaveText('ок');
  // отправка с текстом: один onSend с gif и текстом, плашка снимается
  await input.fill('Поздравляю!');
  await page.keyboard.press('Enter');
  await expect(bar).toBeHidden();
  await expect(input).toHaveValue('');
  expect(await page.evaluate(() => (window as any).__sent)).toEqual([['Поздравляю!', 'x2', 0]]);
  // без текста — уходит одна GIF; Esc в пустом поле убирает; ×
  await page.evaluate(() => (window as any).__gacomp.setGif({ id: 'x3', preview: '', width: 100, height: 100, label: 'три' }));
  await expect(bar).toBeVisible();
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  expect(await page.evaluate(() => (window as any).__gacomp.getGif())).toBeNull();
  await page.evaluate(() => (window as any).__gacomp.setGif({ id: 'x4', preview: '', width: 100, height: 100 }));
  await bar.getByRole('button', { name: 'Убрать GIF' }).click();
  await expect(bar).toBeHidden();
  await page.evaluate(() => (window as any).__gacomp.setGif({ id: 'x5', preview: '', width: 100, height: 100 }));
  await send.click();
  expect(await page.evaluate(() => (window as any).__sent.at(-1))).toEqual(['', 'x5', 0]);
  // правка прячет GIF
  await page.evaluate(() => { const c = (window as any).__gacomp; c.setGif({ id: 'x6', preview: '', width: 100, height: 100 }); c.startEdit({ id: 'm1', text: 'старый' }); });
  await expect(bar).toBeHidden();
  expect(await page.evaluate(() => (window as any).__gacomp.getGif())).toBeNull();
  await page.evaluate(() => (window as any).__gacomp.cancelEdit());
  // лента: gif с текстом — пузырь, GIF сверху, текст под; превью ответа «GIF · текст»
  const msg = page.locator('#ga-feed [data-id="c1"]');
  await expect(msg).not.toHaveClass(/is-sticker/);
  await expect(msg.locator('.b24-chat-msg__text')).toHaveText('Поздравляю!');
  const order = await msg.locator('.b24-chat-msg__bubble').evaluate((b) => { const a = b.querySelector('.b24-chat-att--gif')!.getBoundingClientRect(); const tx = b.querySelector('.b24-chat-msg__text')!.getBoundingClientRect(); return tx.top >= a.bottom; });
  expect(order).toBe(true);
  await expect(page.locator('#ga-feed [data-id="c2"] .b24-chat-msg__reply-text')).toHaveText('GIF · Поздравляю!');
  expect(errors()).toEqual([]);
});
