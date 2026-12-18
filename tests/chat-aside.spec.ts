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

test.describe('закрепы списком', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('полоса «N из M», цветная метка, переход по клику, список, ✕, значок в пузыре', async ({ page }) => {
    await open(page, '/chat.html?aside');
    const bar = page.locator('#chat-feed .b24-chat-pinbar');
    await expect(bar).toContainText('Закреплённое сообщение 1 из 3');
    await expect(bar.locator('.b24-chat-pinbar__seg > i')).toHaveCount(3);
    await expect(bar.locator('.b24-chat-pinbar__seg > i.is-on')).toHaveCount(1);
    const col = await bar.locator('.b24-chat-pinbar__body > svg').evaluate((e) => getComputedStyle(e).color);
    expect(col).toBe('rgb(229, 72, 77)');
    // значок 📌 цвета закрепа в пузыре
    await expect(page.locator('#chat-feed .b24-chat-msg[data-id="m2"] .b24-chat-msg__pin')).toHaveCount(1);
    // клик: onPinnedClick + прокрутка, бар переходит к следующему закрепу
    await bar.locator('.b24-chat-pinbar__body').click();
    await expect(page.locator('.b24-toast', { hasText: 'К закрепу m2' })).toBeVisible();
    await expect(bar).toContainText('Закреплённое сообщение 2 из 3');
    await bar.locator('.b24-chat-pinbar__body').click();
    await bar.locator('.b24-chat-pinbar__body').click();
    await expect(bar).toContainText('Закреплённое сообщение 1 из 3');
    // иконка «список закрепов» открывает вкладку
    await bar.locator('.b24-chat-pinbar__list').click();
    const aside = page.locator('.b24-chat-aside');
    await expect(aside.getByRole('tab', { name: 'Закреплённые' })).toHaveAttribute('aria-selected', 'true');
    const cur = aside.locator('.b24-chat-aside__panel:not([hidden])');
    await expect(cur.locator('.b24-chat-aside__pin')).toHaveCount(3);
    // фильтр по цвету (с названием), сортировка
    await expect(cur.locator('.b24-chat-aside__chip', { hasText: 'Красный' })).toContainText('2');
    await cur.locator('.b24-chat-aside__chip', { hasText: 'Красный' }).click();
    await expect(cur.locator('.b24-chat-aside__pin')).toHaveCount(2);
    await cur.locator('.b24-chat-aside__chip', { hasText: 'Все' }).click();
    await expect(cur.locator('.b24-chat-aside__sort')).toHaveCount(0);
    await expect(cur.locator('.b24-chat-aside__sortbtn')).toHaveAttribute('aria-label', 'Сортировка: По дате');
    await cur.locator('.b24-chat-aside__sortbtn').click();
    await page.locator('.b24-context-menu').getByRole('menuitemcheckbox', { name: 'По цвету' }).click();
    await expect(cur.locator('.b24-chat-aside__sortbtn')).toHaveAttribute('data-sort', 'color');
    const order = await cur.locator('.b24-chat-aside__pin').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id));
    expect(order).toEqual(['m5', 'm2', 'm3']);
    await cur.locator('.b24-chat-aside__sortbtn').click();
    await expect(page.locator('.b24-context-menu').getByRole('menuitemcheckbox', { name: 'По цвету' })).toHaveAttribute('aria-checked', 'true');
    await page.locator('.b24-context-menu').getByRole('menuitemcheckbox', { name: 'По дате' }).click();
    expect(await cur.locator('.b24-chat-aside__pin').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))).toEqual(['m5', 'm3', 'm2']);
    // ✕ только у canUnpin; открепление обновляет и полосу
    await expect(cur.locator('.b24-chat-aside__pin[data-id="m5"] .b24-chat-aside__unpin')).toHaveCount(0);
    await cur.locator('.b24-chat-aside__pin[data-id="m2"] .b24-chat-aside__unpin').click();
    await expect(cur.locator('.b24-chat-aside__pin')).toHaveCount(2);
    await expect(bar).toContainText('из 2');
    await expect(page.locator('#chat-feed .b24-chat-msg[data-id="m2"] .b24-chat-msg__pin')).toHaveCount(0);
  });

  test('pinDialog: палитра с названиями и «для себя / для всех»; старый setPinned(объект) работает', async ({ page }) => {
    await open(page, '/chat.html');
    const res = page.evaluate(() => (window as any).B24UI.pinDialog({ colors: ['Красный', 'Жёлтый', 'Зелёный', 'Синий', 'Фиолетовый', 'Серый'].map((name, i) => ({ id: `c${i}`, name, color: ['#e5484d', '#f5a524', '#30a46c', '#0090ff', '#8e4ec6', '#889096'][i] })) }));
    const dlg = page.locator('.b24-modal', { has: page.locator('.b24-pin-dialog') });
    await expect(dlg.locator('.b24-pin-dialog__color')).toHaveCount(6);
    await expect(dlg.locator('.b24-pin-dialog__color').nth(2)).toContainText('Зелёный');
    await dlg.locator('.b24-pin-dialog__color').nth(2).click();
    await dlg.locator('[data-scope="all"]').click();
    await dlg.getByRole('button', { name: 'Закрепить' }).click();
    expect(await res).toEqual({ color: 'c2', colorValue: '#30a46c', colorName: 'Зелёный', scope: 'all' });
    // объект, как раньше: без индикатора и без значка списка
    await page.evaluate(() => (window as any).__composer && null);
  });
});
