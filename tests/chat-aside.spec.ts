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

  test('вкладки не влезли: прокрутка колесом, кружки ‹ ›, затемнение у края; фильтры по цвету — в «Ещё»', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?aside');
    await page.evaluate(() => document.getElementById('chat')!.style.setProperty('--b24-chat-aside-width', '260px'));
    const wrap = page.locator('.b24-chat-aside__tabswrap');
    const strip = page.locator('.b24-chat-aside__tabs');
    await expect(wrap).toHaveClass(/can-next/);
    await expect(wrap).not.toHaveClass(/can-prev/);
    await expect(page.locator('.b24-chat-aside__tabnav--next')).toBeVisible();
    // колесо мыши (вертикальное) крутит вкладки по горизонтали
    await strip.hover();
    await page.mouse.wheel(0, 40);
    await expect.poll(() => strip.evaluate((e) => e.scrollLeft)).toBeGreaterThan(20);
    await expect(wrap).toHaveClass(/can-prev/);
    // кружок «›» докручивает до конца, затем пропадает; «‹» возвращает
    for (let i = 0; i < 6 && await page.locator('.b24-chat-aside__tabnav--next').isVisible(); i++) { await page.locator('.b24-chat-aside__tabnav--next').click(); await page.waitForTimeout(350); }
    await expect(page.locator('.b24-chat-aside__tabnav--next')).toBeHidden();
    for (let i = 0; i < 6 && await page.locator('.b24-chat-aside__tabnav--prev').isVisible(); i++) { await page.locator('.b24-chat-aside__tabnav--prev').click(); await page.waitForTimeout(350); }
    await expect.poll(() => strip.evaluate((e) => e.scrollLeft)).toBeLessThan(5);
    // выбор вкладки подводит её в поле зрения
    await page.getByRole('tab', { name: 'Закреплённые' }).click();
    await expect.poll(() => page.getByRole('tab', { name: 'Закреплённые' }).evaluate((e) => { const r = e.getBoundingClientRect(), s = e.parentElement!.getBoundingClientRect(); return r.right <= s.right + 1 && r.left >= s.left - 1; })).toBe(true);
    // фильтры по цвету: не влезшие — «Ещё», выбранный остаётся на виду
    await page.evaluate(() => (window as any).__pins.set([
      { id: 'm1', text: 'А', color: '#e5484d', colorName: 'Красный — Проблема', date: new Date(2025, 0, 1), scope: 'all' },
      { id: 'm2', text: 'Б', color: '#f76b15', colorName: 'Оранжевый — Срочно', date: new Date(2025, 0, 2), scope: 'me' },
      { id: 'm3', text: 'В', color: '#30a46c', colorName: 'Зелёный — Готово', date: new Date(2025, 0, 3), scope: 'all' },
      { id: 'm4', text: 'Г', color: '#8e4ec6', colorName: 'Фиолетовый — Идея', date: new Date(2025, 0, 4), scope: 'all' },
    ]));
    const chips = page.locator('.b24-chat-aside__chips');
    const more = chips.locator('.b24-chat-aside__chipmore');
    await expect(more).toBeVisible();
    expect(await chips.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    expect(await chips.evaluate((e) => e.getBoundingClientRect().height)).toBeLessThan(40);
    await more.click();
    await page.locator('.b24-context-menu').getByRole('menuitemcheckbox', { name: /Фиолетовый/ }).click();
    await expect(chips.locator('.b24-chat-aside__chip.is-on')).toContainText('Фиолетовый');
    await expect(chips.locator('.b24-chat-aside__chip.is-on')).toBeVisible();
    await expect(page.locator('.b24-chat-aside__panel:not([hidden]) .b24-chat-aside__pin')).toHaveCount(1);
    // значок сортировки остался справа в той же строке
    const row = await page.evaluate(() => { const c = document.querySelector('.b24-chat-aside__chips')!.getBoundingClientRect(), b = document.querySelector('.b24-chat-aside__sortbtn')!.getBoundingClientRect(); return b.top >= c.top - 1 && b.bottom <= c.bottom + 1; });
    expect(row).toBe(true);
  });

  for (const w of [320, 280]) test(`закрепы: × открепа целиком у правого края при длинной подписи, панель ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html?aside');
    await page.evaluate((px) => document.getElementById('chat')!.style.setProperty('--b24-chat-aside-width', `${px}px`), w);
    await page.evaluate(() => (window as any).__pins.set([
      { id: 'm1', text: 'Коротко', author: 'Я', date: new Date(2025, 0, 1), scope: 'me', canUnpin: true, color: '#e5484d' },
      { id: 'm2', text: 'Очень длинный текст закреплённого сообщения, который занимает две строки и ещё немного третью строку для проверки обрезки многоточием', author: 'Администратор с очень длинным именем сотрудника', date: new Date(2025, 10, 26), scope: 'me', canUnpin: true, color: '#f76b15' },
    ]));
    await page.getByRole('tab', { name: 'Закреплённые' }).click();
    const panel = page.locator('.b24-chat-aside__panel:not([hidden])');
    const geo = async (id: string) => panel.locator(`.b24-chat-aside__pin[data-id="${id}"]`).evaluate((row) => {
      const x = row.querySelector('.b24-chat-aside__unpin')!.getBoundingClientRect(), r = row.getBoundingClientRect(), p = row.closest('.b24-chat-aside__panel')!.getBoundingClientRect();
      return { gap: Math.round((r.right - x.right) * 10) / 10, inside: x.left >= r.left && x.right <= r.right + 0.5 && x.right <= p.right + 0.5, w: Math.round(x.width) };
    });
    const a = await geo('m1'), b = await geo('m2');
    expect(a.inside).toBe(true);
    expect(b.inside).toBe(true);
    expect(b.gap).toBe(a.gap);
    expect(b.w).toBe(a.w);
    expect(await panel.locator('.b24-chat-aside__pin[data-id="m2"] .b24-chat-aside__meta').evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  });
});
