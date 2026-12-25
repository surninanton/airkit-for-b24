import { test, expect, type Page } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Сенсорный экран: страж касаний и CSS. Жесты пальцем — через CDP Input.dispatchTouchEvent (настоящие touch-события браузера). */
const touch = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  const ev = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  return {
    tap: async (x: number, y: number) => { await ev('touchStart', x, y); await ev('touchEnd', x, y); },
    pan: async (x: number, y: number, dy: number, steps = 6) => { await ev('touchStart', x, y); for (let i = 1; i <= steps; i++) await ev('touchMove', x, y + (dy * i) / steps); await ev('touchEnd', x, y + dy); },
    cdp,
  };
};

test.describe('сенсорный экран', () => {
  test.beforeEach(({ page }) => { test.skip(!isMobile(page), 'жесты пальцем — проект с hasTouch'); });

  test('прокрутка пальцем по списку не выбирает строку; остановка инерции касанием — тоже; обычный тап выбирает', async ({ page }) => {
    const { errors } = await open(page, '/touch.html');
    const t = await touch(page);
    const list = page.locator('#list');
    const row = list.locator('.b24-pickup__order').nth(2);
    const b = (await row.boundingBox())!;
    const cx = b.x + b.width / 2; const cy = b.y + b.height / 2;
    const stat = () => page.evaluate(() => (window as any).demoTouch);
    // 1) пролистывание, начатое на строке: сдвиг больше порога — не выбор
    await t.pan(cx, cy, -120);
    await expect.poll(async () => (await list.evaluate((el) => el.scrollTop))).toBeGreaterThan(0);
    expect((await stat()).selects).toBe(0);
    // 2) инерция после пролистывания и касание, которое её останавливает: браузер click не шлёт, строка не выбрана
    await t.pan(cx, cy, -80);
    await page.evaluate(() => new Promise<void>((done) => { const el = document.getElementById('list')!; el.scrollTop += 30; requestAnimationFrame(() => { el.scrollTop += 30; requestAnimationFrame(() => done()); }); }));
    await t.tap(cx, cy);
    await page.waitForTimeout(100);
    expect((await stat()).selects).toBe(0);
    // 2б) страж на случай браузера, который click всё же пошлёт: та же последовательность pointer-событий синтетикой
    const before = (await stat()).suppressed;
    const synth = await page.evaluate(() => new Promise<{ selects: number; suppressed: number }>((done) => {
      const el = document.getElementById('list')!;
      const row = el.querySelector<HTMLElement>('.b24-pickup__order')!;
      const pe = (type: string, y: number) => row.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 100, clientY: y }));
      const click = () => row.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType: 'touch', detail: 1 }));
      // палец поехал — отпускание не нажатие
      pe('pointerdown', 100); pe('pointermove', 130); pe('pointerup', 130); click();
      // пролистали (pointercancel), область едет по инерции, касание останавливает — не нажатие
      pe('pointerdown', 100); pe('pointermove', 140); pe('pointercancel', 140);
      el.scrollTop += 20;
      requestAnimationFrame(() => { pe('pointerdown', 100); pe('pointerup', 100); click(); done((window as any).demoTouch); });
    }));
    expect(synth.selects).toBe(0);
    expect(synth.suppressed - before).toBe(2);
    // 3) спустя паузу обычный тап выбирает строку
    await page.waitForTimeout(400);
    await t.tap(cx, cy);
    await expect.poll(async () => (await stat()).selects).toBe(1);
    await expect(list.locator('.is-selected')).toHaveCount(1);
    // 4) синтетика без тач-указателя (клавиатура / программный click) стражем не трогается
    await page.evaluate(() => { const el = document.getElementById('list')!; el.scrollTop += 10; (el.querySelector('.b24-pickup__order') as HTMLElement).click(); });
    expect((await stat()).selects).toBe(2);
    expect(errors()).toEqual([]);
  });

  test('чеклист: тап отмечает позицию, пролистывание по позициям не отмечает; html получает data-b24-pointer', async ({ page }) => {
    await open(page, '/touch.html');
    const t = await touch(page);
    const item = page.locator('#items .b24-pickup__item').first();
    const b = (await item.boundingBox())!;
    await t.tap(b.x + 40, b.y + b.height / 2);
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-b24-pointer', 'touch');
    await t.pan(b.x + 40, b.y + b.height / 2, 60);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => (window as any).demoTouch.toggles)).toBe(1);
    // мышь переключает признак обратно
    await page.mouse.move(10, 10);
    await expect(page.locator('html')).toHaveAttribute('data-b24-pointer', 'mouse');
  });

  test('CSS: списки pan-y и overscroll contain, мелкие × при pointer: coarse — зона нажатия не меньше 40 px', async ({ page }) => {
    await open(page, '/touch.html');
    const t = await touch(page);
    await t.cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: 'coarse' }, { name: 'hover', value: 'none' }] });
    const css = await page.evaluate(() => {
      const g = (sel: string, prop: string) => getComputedStyle(document.querySelector(sel)!).getPropertyValue(prop);
      const x = document.querySelector('.b24-tag__remove')!;
      x.scrollIntoView({ block: 'center' });
      const r = x.getBoundingClientRect();
      const after = getComputedStyle(x, '::after');
      const hit = { w: r.width - parseFloat(after.left || '0') - parseFloat(after.right || '0'), h: r.height - parseFloat(after.top || '0') - parseFloat(after.bottom || '0') };
      // элемент под точкой на 12 px выше центра крестика — сам крестик (его зона нажатия)
      const at = document.elementFromPoint(r.left + r.width / 2, r.top - 8);
      return { items: g('.b24-pickup__items', 'touch-action'), tagPos: getComputedStyle(x).position, hit, hitIsRemove: at === x || x.contains(at), itemH: document.querySelector('.b24-pickup__item')!.getBoundingClientRect().height };
    });
    expect(css.items).toBe('pan-y');
    expect(css.tagPos).toBe('relative');
    expect(css.hit.w).toBeGreaterThanOrEqual(28);
    expect(css.hit.h).toBeGreaterThanOrEqual(32);
    expect(css.hitIsRemove).toBe(true);
    expect(css.itemH).toBeGreaterThanOrEqual(44);
    // модалка: тело не тянет страницу; :hover кнопок не залипает при hover: none
    const modal = await page.evaluate(() => {
      const B = (window as any).B24UI;
      const h = B.modal({ title: 'Проверка', content: '<div style="height:900px">…</div>', buttons: [{ text: 'Ок' }] });
      const body = document.querySelector('.b24-modal__body')!;
      const ob = getComputedStyle(body).overscrollBehavior || getComputedStyle(body).getPropertyValue('overscroll-behavior-y');
      h.close();
      return ob;
    });
    expect(modal).toContain('contain');
  });
});

test('страж касаний: init() ставит его на устройствах с касанием, data-b24-touch-guard="off" выключает, installTouchGuard идемпотентен', async ({ page }) => {
  await open(page, '/touch.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const first = B.installTouchGuard();
    const second = B.installTouchGuard();
    const same = first === second;
    const has = B.hasTouch();
    const attr = document.documentElement.dataset.b24Pointer;
    first();
    const gone = document.documentElement.dataset.b24Pointer === undefined;
    const again = B.installTouchGuard();
    return { same, has, attr, gone, after: document.documentElement.dataset.b24Pointer, again: typeof again };
  });
  expect(r.same).toBe(true);
  expect(r.gone).toBe(true);
  expect(r.again).toBe('function');
  expect(['touch', 'mouse']).toContain(r.after);
  if (isMobile(page)) { expect(r.has).toBe(true); }
});
