import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test.describe('выезжающее меню оболочки на телефоне', () => {
  test('подложка над контентом до верха нижней панели, тап по ней и Esc закрывают, страница не прокручивается, меню прокручивается само, справа при --drawer-right; «Ещё» подсвечена и закрывает повторно, другая вкладка закрывает', async ({ page }) => {
    test.skip(!isMobile(page), 'только телефон');
    const { errors } = await open(page, '/mobile.html');
    const shell = page.locator('#shell');
    const aside = shell.locator('.b24-shell__sidebar');
    const backdrop = page.locator('.b24-shell__backdrop');
    await expect(backdrop).toHaveCount(0);
    // «Ещё» нижней панели ставит is-menu-open — наблюдатель кита добавляет подложку и блокирует прокрутку
    await page.locator('.b24-tabbar__item[data-id="more"]').click();
    await expect(shell).toHaveClass(/is-menu-open/);
    await expect(backdrop).toBeVisible();
    const vp = page.viewportSize()!;
    await expect.poll(() => aside.evaluate((el) => Math.round(el.getBoundingClientRect().right))).toBe(vp.width);   // дождаться конца выезда
    const g = await page.evaluate(() => {
      const b = document.querySelector('.b24-shell__backdrop')!.getBoundingClientRect();
      const a = document.querySelector('.b24-shell__sidebar')!.getBoundingClientRect();
      const bar = document.querySelector('.b24-tabbar')!.getBoundingClientRect();
      const z = (el: Element) => parseInt(getComputedStyle(el).zIndex, 10);
      const cs = getComputedStyle(document.querySelector('.b24-shell__sidebar')!);
      return { b: { x: b.left, y: b.top, w: b.width, h: b.height }, a: { l: a.left, r: a.right, t: a.top, bot: a.bottom }, barTop: bar.top, zb: z(document.querySelector('.b24-shell__backdrop')!), za: z(document.querySelector('.b24-shell__sidebar')!), lock: document.body.classList.contains('b24-scroll-lock'), oy: cs.overflowY, osb: cs.overscrollBehaviorY || cs.overscrollBehavior, scrollable: document.querySelector('.b24-shell__sidebar')!.scrollHeight > document.querySelector('.b24-shell__sidebar')!.clientHeight };
    });
    // с нижней панелью вкладок меню и подложка заканчиваются у её верхнего края — панель видна и работает
    expect(g.b).toEqual({ x: 0, y: 0, w: vp.width, h: g.barTop });
    expect(g.za).toBeGreaterThan(g.zb);       // меню над подложкой
    expect(Math.round(g.a.r)).toBe(vp.width);  // --drawer-right: панель у правого края
    expect(g.a.t).toBe(0);
    expect(Math.round(g.a.bot)).toBe(Math.round(g.barTop));
    // «Ещё» (action: 'menu') подсвечена, активная вкладка приглушена
    const more = page.locator('.b24-tabbar__item[data-id="more"]');
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.b24-tabbar')).toHaveClass(/is-menu-open/);
    const colors = await page.evaluate(() => ({ more: getComputedStyle(document.querySelector('.b24-tabbar__item[data-id="more"]')!).color, active: getComputedStyle(document.querySelector('.b24-tabbar__item.is-active')!).color }));
    expect(colors.more).toBe('rgb(255, 255, 255)');
    expect(colors.active).not.toBe('rgb(255, 255, 255)');
    // повторный тап по «Ещё» закрывает
    await more.click();
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.b24-tabbar')).not.toHaveClass(/is-menu-open/);
    // тап по другой вкладке при открытом меню — закрыть и перейти
    await more.click();
    await expect(backdrop).toBeVisible();
    await page.locator('.b24-tabbar__item[data-id="schedule"]').click();
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await expect(page.locator('.b24-tabbar__item[data-id="schedule"]')).toHaveClass(/is-active/);
    await expect(page.locator('.b24-page-header__title')).toHaveText('График');
    await more.click();
    await expect(backdrop).toBeVisible();
    expect(g.lock).toBe(true);
    expect(g.oy).toBe('auto');
    expect(g.osb).toBe('contain');
    expect(g.scrollable).toBe(true);
    // прокрутка меню колёсиком идёт в панель, страница стоит
    const pageY = await page.evaluate(() => window.scrollY);
    await aside.hover();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => aside.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageY);
    // тап по подложке закрывает; подложка и блокировка сняты
    await backdrop.click({ position: { x: 20, y: 300 } });
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await expect(backdrop).toHaveCount(0);
    expect(await page.evaluate(() => document.body.classList.contains('b24-scroll-lock'))).toBe(false);
    // Esc
    await page.locator('.b24-tabbar__item[data-id="more"]').click();
    await expect(backdrop).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(shell).not.toHaveClass(/is-menu-open/);
    // ссылка меню закрывает
    await page.locator('.b24-tabbar__item[data-id="more"]').click();
    await aside.locator('a[href="#tasks"]').click();
    await expect(shell).not.toHaveClass(/is-menu-open/);
    // свайп панели к правому краю (палец)
    await page.locator('.b24-tabbar__item[data-id="more"]').click();
    await expect(backdrop).toBeVisible();
    await aside.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const ev = (type: string, x: number, t: number) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: r.top + 200, bubbles: true }));
      ev('pointerdown', r.left + 40, 0);
      ev('pointermove', r.left + 70, 0);
      ev('pointermove', r.left + 130, 0);
      ev('pointerup', r.left + 130, 0);
    });
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await expect(aside).toHaveAttribute('style', '');
    expect(errors()).toEqual([]);
  });

  test('React <AppShell drawer="right">: «Ещё» открывает, подложка закрывает, состояние синхронно — открывается снова', async ({ page }) => {
    test.skip(!isMobile(page), 'только телефон');
    const { errors } = await open(page, '/react.html');
    const shell = page.locator('.b24-shell');
    const more = page.locator('.b24-tabbar__item', { hasText: 'Ещё' });
    await more.click();
    await expect(shell).toHaveClass(/is-menu-open/);
    await expect(page.locator('.b24-shell__backdrop')).toBeVisible();
    await expect.poll(() => shell.locator('.b24-shell__sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().right))).toBe(page.viewportSize()!.width);   // справа, после выезда
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await page.locator('.b24-shell__backdrop').click({ position: { x: 20, y: 300 } });
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await expect(page.locator('.b24-shell__backdrop')).toHaveCount(0);
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await more.click();
    await expect(shell).toHaveClass(/is-menu-open/);
    await more.click();   // повторный тап закрывает (состояние <AppShell> синхронно)
    await expect(shell).not.toHaveClass(/is-menu-open/);
    await more.click();
    await expect(shell).toHaveClass(/is-menu-open/);
    await page.keyboard.press('Escape');
    await expect(shell).not.toHaveClass(/is-menu-open/);
    expect(errors()).toEqual([]);
  });

  test('на десктопе подложки нет, сайдбар слева в сетке', async ({ page }) => {
    test.skip(isMobile(page), 'десктоп');
    await open(page, '/mobile.html');
    await expect(page.locator('.b24-shell__backdrop')).toHaveCount(0);
    const g = await page.locator('.b24-shell__sidebar').evaluate((el) => ({ pos: getComputedStyle(el).position, left: el.getBoundingClientRect().left - el.closest('.b24-shell')!.getBoundingClientRect().left }));
    expect(g.pos).toBe('sticky');
    expect(g.left).toBe(0);
  });
});
