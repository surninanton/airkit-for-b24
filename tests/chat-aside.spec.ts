import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('правая панель диалога', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('кнопка «показать/скрыть панель», onAsideToggle, начальное состояние', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const w = window as any;
      w.__tg = [];
      const el = document.createElement('div');
      el.className = 'b24-chat'; el.id = 'x-chat'; el.style.height = '300px';
      el.innerHTML = '<div class="b24-chat__list"></div><div class="b24-chat__main"><div class="b24-chat__head"><button type="button" class="b24-btn b24-btn--plain b24-btn--icon" data-b24-chat-aside aria-label="Панель"></button></div></div><aside class="b24-chat__aside">панель</aside>';
      document.body.append(el);
      w.__lay = w.B24UI.initChatLayout(el, { asideOpen: false, onAsideToggle: (o: boolean) => w.__tg.push(o) });
    });
    const el = page.locator('#x-chat');
    const btn = el.locator('[data-b24-chat-aside]');
    await expect(btn.locator('svg')).toHaveCount(1);
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await expect(el.locator('.b24-chat__aside')).toBeHidden();
    await btn.click();
    await expect(el.locator('.b24-chat__aside')).toBeVisible();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
    await btn.click();
    await expect(el.locator('.b24-chat__aside')).toBeHidden();
    expect(await page.evaluate(() => (window as any).__tg)).toEqual([true, false]);
    // на широком экране грид схлопывается: переписка занимает освободившееся место
    const w1 = await el.locator('.b24-chat__main').evaluate((e) => e.getBoundingClientRect().width);
    await page.evaluate(() => (window as any).__lay.toggleAside(true));
    const w2 = await el.locator('.b24-chat__main').evaluate((e) => e.getBoundingClientRect().width);
    expect(w1).toBeGreaterThan(w2 + 200);
  });

  test('вкладки: участники, медиа плиткой 3 в ряд, лайтбокс, файлы, ссылки, голосовые, порционная подгрузка', async ({ page }) => {
    await open(page, '/chat.html?aside');
    const aside = page.locator('.b24-chat-aside');
    const cur = aside.locator('.b24-chat-aside__panel:not([hidden])');
    await expect(aside.locator('.b24-chat-aside__tab')).toHaveText(['Участники', 'Медиа', 'Файлы', 'Ссылки', 'Голосовые', 'Закреплённые']);
    await expect(cur.locator('.b24-user')).toBeVisible();
    await aside.getByRole('tab', { name: 'Медиа' }).click();
    const tiles = aside.locator('.b24-chat-aside__tile');
    await expect(tiles).toHaveCount(12);
    const xs = await tiles.evaluateAll((els) => els.slice(0, 6).map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(xs).size).toBe(3);
    await expect(aside.locator('.b24-chat-aside__tile.is-video .b24-chat-aside__dur').first()).toBeVisible();
    // подгрузка при прокрутке
    await aside.locator('.b24-chat-aside__body').evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(tiles).toHaveCount(24);
    // лайтбокс: фото и видео листаются
    await tiles.first().click();
    await expect(page.locator('.b24-lightbox img.b24-lightbox__img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-lightbox')).toHaveCount(0);
    await aside.getByRole('tab', { name: 'Файлы' }).click();
    await expect(cur.locator('.b24-chat-aside__row').first()).toContainText('Счёт-1.pdf');
    await expect(cur.locator('.b24-chat-aside__row').first()).toContainText('Мария Образцова');
    await cur.locator('.b24-chat-aside__row').first().click();
    await expect(page.locator('.b24-toast', { hasText: 'К сообщению a1 (files)' })).toBeVisible();
    await aside.getByRole('tab', { name: 'Ссылки' }).click();
    await expect(cur.locator('.b24-chat-aside__row').first()).toContainText('example.com');
    await aside.getByRole('tab', { name: 'Голосовые' }).click();
    await expect(cur.locator('.b24-chat-aside__voice').first().locator('.b24-chat-aside__player *').first()).toBeVisible();
  });

  test('пусто — b24-empty; ошибка загрузки — «Повторить»', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const B = (window as any).B24UI;
      const host = document.createElement('div'); host.id = 'x-aside'; host.style.height = '300px'; document.body.append(host);
      let fail = true;
      B.createChatAside(host, { tabs: ['files', 'links'], onLoad: async (tab: string) => { if (tab === 'files') return { items: [], next: null }; if (fail) { fail = false; throw new Error('x'); } return { items: [{ id: 'l1', url: 'https://a.ru/x' }], next: null }; } });
    });
    const a = page.locator('#x-aside');
    await expect(a.locator('.b24-empty')).toContainText('Файлов пока нет');
    await a.getByRole('tab', { name: 'Ссылки' }).click();
    await expect(a.getByText('Не удалось загрузить')).toBeVisible();
    await a.getByRole('button', { name: 'Повторить' }).click();
    await expect(a.locator('.b24-chat-aside__row')).toHaveCount(1);
  });
});
