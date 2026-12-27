import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

const swipeDown = (sel: string, from: number, to: number, steps = 4) => ({ sel, from, to, steps });

/* синтетические касания; в WebKit нет конструктора Touch и списки — только TouchList: document.createTouch / createTouchList */
const touchFactory = `(target) => (type, x, y) => {
  let touch, list, empty;
  try { touch = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y }); list = [touch]; empty = []; }
  catch { touch = document.createTouch(window, target, 1, x, y, x, y); list = document.createTouchList(touch); empty = document.createTouchList(); }
  return target.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? empty : list, changedTouches: list, bubbles: true, cancelable: true }));
}`;

async function touchDrag(page: import('@playwright/test').Page, d: ReturnType<typeof swipeDown>, startEl?: string) {
  await page.evaluate(({ sel, from, to, steps, startEl, factory }) => {
    const panel = document.querySelector<HTMLElement>(sel)!;
    const target = startEl ? panel.querySelector<HTMLElement>(startEl)! : panel;
    const r = target.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const fire = (0, eval)(factory)(target) as (type: string, x: number, y: number) => boolean;
    fire('touchstart', x, from);
    for (let i = 1; i <= steps; i++) fire('touchmove', x, from + ((to - from) * i) / steps);
    fire('touchend', x, to);
  }, { ...d, startEl, factory: touchFactory });
}

/* путь пальца от верха элемента (смещения [dx, dy]): был ли отменён (preventDefault) каждый touchmove и состояние шторки перед отпусканием */
async function touchPath(page: import('@playwright/test').Page, sel: string, points: [number, number][]) {
  return page.evaluate(({ sel, points, factory }) => {
    const target = document.querySelector<HTMLElement>(sel)!;
    const r = target.getBoundingClientRect();
    const x0 = r.left + r.width / 2; const y0 = r.top + Math.min(r.height / 2, 40);
    const fire = (0, eval)(factory)(target) as (type: string, x: number, y: number) => boolean;
    fire('touchstart', x0 + points[0][0], y0 + points[0][1]);
    const prevented = points.slice(1).map(([dx, dy]) => !fire('touchmove', x0 + dx, y0 + dy));
    const panel = target.closest<HTMLElement>('.b24-sidepanel')!;
    const dragging = panel.classList.contains('is-dragging'); const transform = panel.style.transform;
    const [dx, dy] = points[points.length - 1]; fire('touchend', x0 + dx, y0 + dy);
    return { prevented, dragging, transform };
  }, { sel, points, factory: touchFactory });
}

test.describe('шторка снизу на телефоне', () => {
  test('openSidePanel: снизу во всю ширину, скругление, ручка, высота по содержимому до safe-area, крестик в шапке, подложка/Esc/свайп/«назад» закрывают, вложенная поверх', async ({ page }) => {
    test.skip(!isMobile(page), 'только телефон');
    const { errors } = await open(page, '/mobile.html');
    const vp = page.viewportSize()!;
    // короткая — по содержимому
    await page.locator('#demo-sheet-short').click();
    const sheet = page.locator('.b24-sidepanel');
    await expect(sheet).toHaveClass(/b24-sidepanel--sheet/);
    await expect(page.locator('.b24-sidepanel-overlay')).toHaveClass(/is-sheet/);
    await expect(sheet.locator(':scope > .b24-sidepanel__grabber')).toBeVisible();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);   // после выезда
    const g1 = await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return { l: r.left, w: r.width, h: r.height, radius: s.borderTopLeftRadius, osb: s.overscrollBehaviorY || s.overscrollBehavior }; });
    expect(g1.l).toBe(0); expect(Math.round(g1.w)).toBe(vp.width);
    expect(g1.h).toBeLessThan(300);               // по содержимому
    expect(g1.radius).toBe('16px');
    expect(g1.osb).toBe('contain');
    // крестик внутри шапки справа
    const close = sheet.locator(':scope > .b24-sidepanel__close');
    const cb = (await close.boundingBox())!; const sb = (await sheet.boundingBox())!;
    expect(cb.x + cb.width).toBeLessThanOrEqual(sb.x + sb.width - 8);
    expect(cb.y - sb.y).toBeLessThan(20);
    await close.click();
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // длинная — до верха минус 8px, прокрутка внутри тела, шапка на месте
    await page.locator('#demo-sheet').click();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
    const g2 = await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); const b = el.querySelector('.b24-sidepanel__body')!; return { top: Math.round(r.top), scrollable: b.scrollHeight > b.clientHeight, lock: document.body.classList.contains('b24-scroll-lock') }; });
    expect(g2.top).toBe(8);
    expect(g2.scrollable).toBe(true);
    expect(g2.lock).toBe(true);
    const headTop = async () => (await sheet.locator('.b24-sidepanel__header').boundingBox())!.y;
    const ht = await headTop();
    await sheet.locator('.b24-sidepanel__body').evaluate((el) => { el.scrollTop = 400; });
    expect(await headTop()).toBe(ht);
    // свайп вниз за содержимое, прокрученное не к верху — не закрывает
    await touchDrag(page, swipeDown('.b24-sidepanel', 300, 600), '.b24-sidepanel__body');
    await expect(sheet).toHaveCount(1);
    // за ручку — закрывает
    await touchDrag(page, swipeDown('.b24-sidepanel', 12, 260), '.b24-sidepanel__grabber');
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // за содержимое у верха — закрывает
    await page.locator('#demo-sheet').click();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
    await touchDrag(page, swipeDown('.b24-sidepanel', 200, 500), '.b24-sidepanel__body');
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // маленький свайп — возвращается
    await page.locator('#demo-sheet').click();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
    await touchDrag(page, swipeDown('.b24-sidepanel', 12, 30, 2), '.b24-sidepanel__grabber');   // меньше 24px — не флик, возвращается
    await expect(sheet).toHaveCount(1);
    await expect.poll(() => sheet.evaluate((el) => el.style.transform)).toBe('');
    // тап по подложке
    await page.locator('.b24-sidepanel-overlay').click({ position: { x: vp.width / 2, y: 3 } });
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // Esc
    await page.locator('#demo-sheet').click();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // системный «назад»: запись в истории; закрытие крестиком её убирает
    await page.locator('#demo-sheet').click();
    await expect(sheet).toBeVisible();
    expect(await page.evaluate(() => typeof (history.state as { b24Sheet?: string } | null)?.b24Sheet)).toBe('string');   // своя запись в истории
    await page.goBack();
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    expect(await page.evaluate(() => location.pathname.endsWith('/mobile.html'))).toBe(true);
    await page.locator('#demo-sheet').click();
    await expect(sheet).toBeVisible();
    await page.locator('.b24-sidepanel > .b24-sidepanel__close').click();
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (history.state as { b24Sheet?: string } | null)?.b24Sheet ?? null)).toBeNull();
    // вложенная шторка поверх первой, «назад» закрывает только её
    await page.locator('#demo-sheet').click();
    await expect(sheet).toBeVisible();
    await page.locator('#demo-sheet-nested').click();
    const sheets = page.locator('.b24-sidepanel');
    await expect(sheets).toHaveCount(2);
    const z = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.b24-sidepanel-overlay')).map((o) => parseInt(getComputedStyle(o).zIndex, 10)));
    expect(z[1]).toBeGreaterThan(z[0]);
    await expect(sheets.nth(1)).toHaveClass(/b24-sidepanel--sheet/);
    await sheets.nth(1).locator('.b24-sidepanel__back').click();
    await expect(sheets).toHaveCount(1);
    await page.goBack();
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // sheet: false — справа, как на десктопе
    await page.locator('#demo-side').click();
    await expect(sheet).not.toHaveClass(/b24-sidepanel--sheet/);
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().right))).toBe(vp.width);
    const side = await sheet.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, w: r.width }; });
    expect(side.top).toBe(0); expect(side.w).toBeLessThan(vp.width);
    await page.keyboard.press('Escape');
    expect(errors()).toEqual([]);
  });

  test('iOS: экранная клавиатура — подвал шторки прижат к низу видимой области без просвета, подложка и фон подвала до низа экрана', async ({ page }) => {
    test.skip(!isMobile(page), 'только телефон');
    const { errors } = await open(page, '/mobile.html');
    const vp = page.viewportSize()!;
    const KB = 300;
    // подменяем visualViewport: видимая область на 300px ниже экрана (клавиатура), layout viewport прежний
    await page.evaluate((KB) => {
      const w = window as any; const ls: Array<() => void> = [];
      w.__vv = { offsetTop: 0, offsetLeft: 0, width: innerWidth, height: innerHeight - KB, scale: 1, addEventListener: (_: string, f: () => void) => ls.push(f), removeEventListener: () => {}, __fire: () => ls.forEach((f) => f()) };
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: w.__vv });
      const tpl = (html: string) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
      w.B24UI.openSidePanel({ title: 'Клавиатура', content: tpl('<div style="height:1400px">длинное содержимое</div>'), footer: tpl('<button type="button" class="b24-btn b24-btn--primary">Поставить</button><button type="button" class="b24-btn b24-btn--plain">Отмена</button>') });
    }, KB);
    const sheet = page.locator('.b24-sidepanel');
    const footer = sheet.locator('.b24-sidepanel__footer');
    await expect(footer.getByRole('button', { name: 'Поставить' })).toBeVisible();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);   // шторка доехала
    const geo = () => page.evaluate(() => {
      const o = document.querySelector<HTMLElement>('.b24-sidepanel-overlay')!, s = document.querySelector<HTMLElement>('.b24-sidepanel')!;
      const f = s.querySelector<HTMLElement>('.b24-sidepanel__footer')!, b = f.querySelector<HTMLElement>('button')!, body = s.querySelector<HTMLElement>('.b24-sidepanel__body')!;
      const R = (el: Element) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
      return { gap: o.style.getPropertyValue('--b24-vv-gap'), overlay: R(o), sheet: R(s), footer: R(f), button: R(b), body: R(body), footerBg: getComputedStyle(f).backgroundColor };
    });
    let g = await geo();
    expect(g.gap).toBe(`${KB}px`);
    expect(g.overlay).toEqual({ top: 0, bottom: vp.height });          // подложка до низа экрана — страница под клавиатурой не видна
    expect(g.sheet.bottom).toBe(vp.height);                            // шторка до низа экрана…
    expect(g.footer.bottom).toBe(vp.height);                           // …и подвал своим фоном до низа (под клавиатурой), без просвета
    expect(g.button.bottom).toBeLessThanOrEqual(vp.height - KB - 8);   // кнопки — над клавиатурой
    expect(g.button.bottom).toBeGreaterThan(vp.height - KB - 60);
    expect(g.body.bottom).toBeLessThanOrEqual(g.button.top);           // содержимое над подвалом, не под ним
    expect(g.footerBg).not.toBe('rgba(0, 0, 0, 0)');
    // клавиатура закрылась: видимая область снова весь экран — отступа нет
    await page.evaluate(() => { const w = window as any; w.__vv.height = innerHeight; w.__vv.__fire(); });
    g = await geo();
    expect(g.gap).toBe('0px');
    expect(g.button.bottom).toBeGreaterThan(vp.height - 60);
    expect(g.footer.bottom).toBe(vp.height);
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    expect(errors()).toEqual([]);
  });

  test('iOS: палец вверх и вбок по содержимому у верха не глушится (своя прокрутка, вложенные .b24-tabs), жест берётся только при явном движении вниз; без touch-action на шторке; оверлей по visualViewport', async ({ page }) => {
    test.skip(!isMobile(page), 'только телефон');
    const { errors } = await open(page, '/mobile.html');
    const vp = page.viewportSize()!;
    await page.locator('#demo-sheet').click();
    const sheet = page.locator('.b24-sidepanel');
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
    // touch-action: на шторке, содержимом и вкладках — auto (WebKit пересекает touch-action по всем предкам), на ручке и шапке — none
    expect(await page.evaluate(() => ['.b24-sidepanel', '.b24-sidepanel__body', '.b24-sidepanel .b24-tabs', '.b24-sidepanel__grabber', '.b24-sidepanel__header'].map((s) => getComputedStyle(document.querySelector(s)!).touchAction))).toEqual(['auto', 'auto', 'auto', 'none', 'none']);
    expect(await page.evaluate(() => { const t = document.querySelector<HTMLElement>('.b24-sidepanel .b24-tabs')!; return t.scrollWidth > t.clientWidth; })).toBe(true);
    // оверлей — по видимой области (visualViewport): на телефоне без панели браузера совпадает с экраном
    expect(await page.evaluate(() => { const o = document.querySelector<HTMLElement>('.b24-sidepanel-overlay')!; const r = o.getBoundingClientRect(); return [o.style.height, r.top, r.height]; })).toEqual([`${vp.height}px`, 0, vp.height]);
    const body = '.b24-sidepanel__body';
    // содержимое у верха, палец вверх (прокрутка вниз) — ни один touchmove не отменён, шторка не тянется
    const idle = { prevented: [false, false, false], dragging: false, transform: '' };
    expect(await touchPath(page, body, [[0, 0], [0, -8], [0, -60], [0, -120]])).toEqual(idle);
    // вбок по вкладкам (с лёгким уходом вниз) — не отменён: горизонтальная прокрутка вкладок
    expect(await touchPath(page, '.b24-sidepanel .b24-tabs', [[0, 0], [-10, 2], [-60, 6], [-120, 12]])).toEqual(idle);
    // дрожание: чуть вниз, потом вверх — жест не захвачен
    expect(await touchPath(page, body, [[0, 0], [1, 2], [0, -30], [0, -80]])).toEqual(idle);
    await expect(sheet).toHaveCount(1);
    expect(await sheet.evaluate((el) => el.style.transform)).toBe('');
    // явно вниз — захват со второго движения: отменяется, панель едет за пальцем, отпустили — закрылась
    const drag = await touchPath(page, body, [[0, 0], [2, 3], [4, 40], [4, 80]]);
    expect(drag.prevented).toEqual([false, true, true]);
    expect(drag.dragging).toBe(true);
    expect(drag.transform).toMatch(/^translateY\(\d+px\)$/);
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    // содержимое прокручено не к верху — жест его, даже вниз
    await page.locator('#demo-sheet').click();
    await expect.poll(() => sheet.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
    await page.locator(body).evaluate((el) => { el.scrollTop = 200; });
    expect(await touchPath(page, body, [[0, 0], [0, 20], [0, 80], [0, 160]])).toEqual(idle);
    await expect(sheet).toHaveCount(1);
    // оверлей после закрытия — без инлайновых размеров (снято при закрытии)
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    expect(errors()).toEqual([]);
  });

  test('React <SidePanel>: на телефоне шторка с ручкой, свайп закрывает; на десктопе справа без ручки', async ({ page }) => {
    const { errors } = await open(page, '/react.html');
    await page.locator('.b24-datagrid tbody tr').first().locator('a').first().click();
    const panel = page.locator('.b24-sidepanel');
    await expect(panel).toBeVisible();
    if (isMobile(page)) {
      await expect(panel).toHaveClass(/b24-sidepanel--sheet/);
      await expect(panel.locator(':scope > .b24-sidepanel__grabber')).toBeVisible();
      const vp = page.viewportSize()!;
      await expect.poll(() => panel.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(vp.height);
      expect(await panel.evaluate((el) => el.getBoundingClientRect().left)).toBe(0);
      await touchDrag(page, swipeDown('.b24-sidepanel', 12, 300), '.b24-sidepanel__header');
      await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
    } else {
      await expect(panel).not.toHaveClass(/b24-sidepanel--sheet/);
      await expect(panel.locator('.b24-sidepanel__grabber')).toHaveCount(0);
      await page.keyboard.press('Escape');
    }
    expect(errors()).toEqual([]);
  });
});
