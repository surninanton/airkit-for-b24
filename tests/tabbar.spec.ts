import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test('createTabBar: фиксирована снизу, 56px + safe-area, пункты поровну, активный и счётчик, «Ещё» не становится активной, отступ оболочке', async ({ page }) => {
  const { errors } = await open(page, '/mobile.html');
  const bar = page.locator('.b24-tabbar');
  await expect(bar).toBeVisible();
  await expect(bar).toHaveAttribute('aria-label', 'Разделы');
  const items = bar.locator('.b24-tabbar__item');
  await expect(items).toHaveText(['3Чаты', 'График', '1Задачи', 'Ещё']);
  const vp = page.viewportSize()!;
  const m = await bar.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const cells = Array.from(el.querySelectorAll<HTMLElement>('.b24-tabbar__item')).map((i) => Math.round(i.getBoundingClientRect().width));
    return { pos: s.position, top: r.top, bottom: r.bottom, left: r.left, width: r.width, height: r.height, cells, blur: s.backdropFilter || (s as unknown as Record<string, string>).webkitBackdropFilter };
  });
  expect(m.pos).toBe('fixed');
  expect(Math.round(m.bottom)).toBe(vp.height);
  expect(m.left).toBe(0);
  expect(Math.round(m.width)).toBe(vp.width);
  expect(m.height).toBeGreaterThanOrEqual(56);
  expect(Math.max(...m.cells) - Math.min(...m.cells)).toBeLessThanOrEqual(1);   // поровну
  expect(m.blur).toContain('blur');
  // активный: aria-current, значок над подписью, счётчик в углу значка
  const chats = items.nth(0);
  await expect(chats).toHaveClass(/is-active/);
  await expect(chats).toHaveAttribute('aria-current', 'page');
  const geo = await chats.evaluate((el) => {
    const i = el.querySelector('.b24-tabbar__icon')!.getBoundingClientRect();
    const l = el.querySelector('.b24-tabbar__label')!.getBoundingClientRect();
    const c = el.querySelector('.b24-tabbar__counter')!.getBoundingClientRect();
    return { iconAboveLabel: i.bottom <= l.top + 1, labelH: l.height, counterRight: c.left > i.left + i.width / 2, counterTop: c.top < i.top + 2, fs: getComputedStyle(el.querySelector('.b24-tabbar__label')!).fontSize };
  });
  expect(geo.iconAboveLabel).toBe(true);
  // «пилюля» под значком активной вкладки ~56×30 с заливкой; у неактивной прозрачная
  const pill = await page.evaluate(() => {
    const box = (sel: string) => { const el = document.querySelector<HTMLElement>(sel)!.querySelector<HTMLElement>('.b24-tabbar__icon')!; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), bg: s.backgroundColor, radius: s.borderRadius }; };
    return { on: box('.b24-tabbar__item.is-active'), off: box('.b24-tabbar__item:not(.is-active)') };
  });
  expect(pill.on.w).toBe(56); expect(pill.on.h).toBe(30);
  expect(pill.on.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(pill.on.radius).toBe('15px');
  expect(pill.off.bg).toBe('rgba(0, 0, 0, 0)');
  expect(geo.counterRight).toBe(true);
  expect(geo.counterTop).toBe(true);
  expect(parseFloat(geo.fs)).toBeGreaterThanOrEqual(10);
  expect(parseFloat(geo.fs)).toBeLessThanOrEqual(11);
  // отметки на странице и отступ оболочке
  await expect(page.locator('html')).toHaveClass(/b24-has-tabbar/);
  await expect(page.locator('#shell')).toHaveClass(/b24-shell--tabbar/);
  const pad = await page.locator('#shell').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  expect(pad).toBeGreaterThanOrEqual(56);
  // последний блок страницы виден целиком над панелью
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const last = await page.locator('#demo-last').evaluate((el) => el.getBoundingClientRect().bottom);
  expect(last).toBeLessThanOrEqual(m.top + 1);
  // переключение: onSelect, активный меняется; «Ещё» (action) — срабатывает, активной не становится
  await items.nth(1).click();
  await expect(items.nth(1)).toHaveClass(/is-active/);
  await expect(chats).not.toHaveClass(/is-active/);
  await expect(page.locator('.b24-page-header__title')).toHaveText('График');
  await items.nth(3).click();
  await expect(items.nth(3)).not.toHaveClass(/is-active/);
  await expect(items.nth(1)).toHaveClass(/is-active/);
  expect(await page.evaluate(() => (window as any).__tabbar_calls)).toEqual(['schedule', 'more']);
  if (isMobile(page)) await expect(page.locator('#shell')).toHaveClass(/is-menu-open/);
  await page.evaluate(() => document.getElementById('shell')!.classList.remove('is-menu-open'));
  // setCounter / setActive
  await page.evaluate(() => { const b = (window as any).__tabbar; b.setCounter('chats', 120); b.setCounter('tasks', 0); b.setActive('tasks'); });
  await expect(chats.locator('.b24-tabbar__counter')).toHaveText('99+');
  await expect(items.nth(2).locator('.b24-tabbar__counter')).toHaveCount(0);
  await expect(items.nth(2)).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => (window as any).__tabbar.getActive())).toBe('tasks');
  // тост — над панелью
  await page.locator('#demo-toast').click();
  const toast = page.locator('.b24-toast').first();
  await expect(toast).toBeVisible();
  const tb = await toast.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(tb).toBeLessThanOrEqual(m.top);
  // светлая подложка: активный — primary
  await page.locator('#demo-light').click();
  await expect(page.locator('.b24-tabbar')).toHaveCount(1);
  await expect(page.locator('.b24-tabbar')).toHaveClass(/b24-tabbar--light/);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.b24-tabbar__item.is-active .b24-tabbar__icon')!).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  const colors = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.b24-tabbar__item.is-active')!;
    const primary = getComputedStyle(document.documentElement).getPropertyValue('--b24-color-primary').trim();
    const probe = document.createElement('span'); probe.style.color = primary; document.body.append(probe);
    const want = getComputedStyle(probe).color; probe.remove();
    return { got: getComputedStyle(el).color, want };
  });
  expect(colors.got).toBe(colors.want);
  // сплошной графит: непрозрачный фон без размытия
  await page.locator('#demo-light').click();
  await expect(page.locator('.b24-tabbar')).toHaveClass(/b24-tabbar--solid/);
  const solid = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('.b24-tabbar')!); return { bg: s.backgroundColor, blur: s.backdropFilter || (s as unknown as Record<string, string>).webkitBackdropFilter }; });
  expect(solid.bg).toMatch(/^rgb\(/);   // без альфы — непрозрачный
  expect(solid.blur).toBe('none');
  // destroy снимает отметки
  await page.evaluate(() => (window as any).__tabbar.destroy());
  await expect(page.locator('.b24-tabbar')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/b24-has-tabbar/);
  await expect(page.locator('#shell')).not.toHaveClass(/b24-shell--tabbar/);
  expect(errors()).toEqual([]);
});

test('разметка .b24-tabbar с сервера: init() оживляет — активный по aria-current, клик по кнопке переключает и шлёт b24:tabbar-select, ссылка остаётся ссылкой', async ({ page }) => {
  const { errors } = await open(page, '/mobile.html');
  await page.evaluate(() => (window as any).__tabbar.destroy());
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', `<nav class="b24-tabbar b24-tabbar--light" id="srv">
      <a class="b24-tabbar__item" data-id="deliveries" href="#deliveries"><span class="b24-tabbar__icon">${(window as any).B24UI.icon?.('mapPin', { size: 24 }) ?? ''}</span><span class="b24-tabbar__label">Доставки</span></a>
      <button type="button" class="b24-tabbar__item" data-id="chats" aria-current="page"><span class="b24-tabbar__icon"><span class="b24-counter b24-tabbar__counter">2</span></span><span class="b24-tabbar__label">Чаты</span></button>
      <button type="button" class="b24-tabbar__item" data-id="more" data-action><span class="b24-tabbar__icon"></span><span class="b24-tabbar__label">Ещё</span></button>
    </nav>`);
    (window as any).__sel = [];
    document.getElementById('srv')!.addEventListener('b24:tabbar-select', (e) => (window as any).__sel.push((e as CustomEvent).detail.id));
    (window as any).B24UI.init(document.body);
  });
  const bar = page.locator('#srv');
  await expect(bar).toHaveAttribute('data-b24-ready', '1');
  await expect(bar).toHaveAttribute('aria-label', 'Разделы');
  await expect(page.locator('html')).toHaveClass(/b24-has-tabbar/);
  await expect(bar.locator('[data-id="chats"]')).toHaveClass(/is-active/);
  await bar.locator('[data-id="more"]').click();
  await expect(bar.locator('[data-id="more"]')).not.toHaveClass(/is-active/);
  await expect(bar.locator('[data-id="chats"]')).toHaveClass(/is-active/);
  await bar.locator('[data-id="deliveries"]').click();
  await expect(bar.locator('[data-id="deliveries"]')).toHaveClass(/is-active/);
  await expect(bar.locator('[data-id="deliveries"]')).toHaveAttribute('aria-current', 'page');
  await expect(bar.locator('[data-id="chats"]')).not.toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => location.hash)).toBe('#deliveries');
  expect(await page.evaluate(() => (window as any).__sel)).toEqual(['more', 'deliveries']);
  // handle через getAuto
  await page.evaluate(() => { const B = (window as any).B24UI; const h = B.getAuto(document.getElementById('srv')); h.setCounter('deliveries', 7); });
  await expect(bar.locator('[data-id="deliveries"] .b24-tabbar__counter')).toHaveText('7');
  expect(errors()).toEqual([]);
});

test('React <TabBar mobileOnly>: на телефоне панель снизу с отступом оболочке, на десктопе скрыта и отступа нет', async ({ page }) => {
  const { errors } = await open(page, '/react.html');
  const bar = page.locator('.b24-tabbar');
  await expect(bar).toHaveCount(1);
  await expect(page.locator('html')).toHaveClass(/b24-has-tabbar/);
  const pad = () => page.locator('.b24-shell').evaluate((el) => parseFloat(getComputedStyle(el).paddingBottom));
  if (isMobile(page)) {
    await expect(bar).toBeVisible();
    expect(await pad()).toBeGreaterThanOrEqual(56);
    await expect(bar.locator('.b24-tabbar__item.is-active')).toHaveText(/CRM/);
    await bar.locator('.b24-tabbar__item', { hasText: 'Задачи' }).click();
    await expect(bar.locator('.b24-tabbar__item.is-active')).toHaveText(/Задачи/);
    await expect(page.locator('.b24-shell__main')).toContainText('Раздел «tasks»');
    await bar.locator('.b24-tabbar__item', { hasText: 'Ещё' }).click();
    await expect(page.locator('.b24-shell')).toHaveClass(/is-menu-open/);
    await expect(bar.locator('.b24-tabbar__item.is-active')).toHaveText(/Задачи/);
  } else {
    await expect(bar).toBeHidden();
    expect(await pad()).toBe(0);
  }
  expect(errors()).toEqual([]);
});
