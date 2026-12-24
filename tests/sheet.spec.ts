import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

const swipeDown = (sel: string, from: number, to: number, steps = 4) => ({ sel, from, to, steps });

async function touchDrag(page: import('@playwright/test').Page, d: ReturnType<typeof swipeDown>, startEl?: string) {
  await page.evaluate(({ sel, from, to, steps, startEl }) => {
    const panel = document.querySelector<HTMLElement>(sel)!;
    const target = startEl ? panel.querySelector<HTMLElement>(startEl)! : panel;
    const r = target.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const mk = (type: string, y: number) => {
      const touch = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y });
      target.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [touch], changedTouches: [touch], bubbles: true, cancelable: true }));
    };
    mk('touchstart', from);
    for (let i = 1; i <= steps; i++) mk('touchmove', from + ((to - from) * i) / steps);
    mk('touchend', to);
  }, { ...d, startEl });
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
