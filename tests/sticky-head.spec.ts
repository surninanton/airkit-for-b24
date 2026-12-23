import { test, expect } from '@playwright/test';
import { open } from './helpers';

/** Липкая шапка таблиц при прокрутке страницы: грид (initGrid / data-b24-grid) и простые .b24-table-wrap > table.b24-table. */
test.describe('липкая шапка таблиц', () => {
  // без emulateMedia({ reducedMotion }): при нём base.css даёт всем элементам transition-duration 1ms, и замер попадает внутрь перехода
  /** в демо index.html нет оболочки — ставим закреплённую шапку, как в приложении на .b24-shell */
  const addShellHeader = (page: import('@playwright/test').Page) => page.evaluate(() => {
    const bar = document.createElement('div');
    bar.className = 'b24-shell__header';
    bar.style.cssText = 'position:sticky;top:0;height:56px;z-index:10;background:#fff';
    document.body.prepend(bar);
  });

  const headerBottom = (page: import('@playwright/test').Page) =>
    page.evaluate(() => Math.round(document.querySelector('.b24-shell__header')!.getBoundingClientRect().bottom));

  test('грид из демо: шапка встаёт под шапку оболочки, закреплённый столбец и панель не ломаются', async ({ page }) => {
    const { errors } = await open(page, '/index.html');
    await addShellHeader(page);
    const wrap = page.locator('table[data-b24-grid="demo-deals"]').locator('xpath=..');
    const table = page.locator('table[data-b24-grid="demo-deals"]');
    // прокручиваем окно так, чтобы верх таблицы ушёл на 120px выше низа шапки оболочки
    await table.evaluate((t) => {
      const bar = document.querySelector('.b24-shell__header')!.getBoundingClientRect().bottom;
      window.scrollBy(0, t.getBoundingClientRect().top - bar + 120);
    });
    await expect(wrap).toHaveClass(/is-head-float/);
    const bar = await headerBottom(page);
    const topOf = (sel: string) => table.evaluate((t, sel) => t.querySelector(sel)!.getBoundingClientRect().top, sel);
    await expect.poll(async () => Math.abs((await topOf('thead th')) - bar)).toBeLessThanOrEqual(2);
    // закреплённый столбец тоже на месте, выше ячеек tbody
    await expect.poll(async () => Math.abs((await topOf('thead th.b24-col-pinned')) - bar)).toBeLessThanOrEqual(2);
    const z = await table.evaluate((t) => [
      parseInt(getComputedStyle(t.querySelector('thead th:not(.b24-col-pinned)')!).zIndex),
      parseInt(getComputedStyle(t.querySelector('thead th.b24-col-pinned')!).zIndex),
      parseInt(getComputedStyle(t.querySelector('tbody td.b24-col-pinned')!).zIndex),
    ]);
    expect(z[0]).toBeGreaterThan(z[2]);
    expect(z[1]).toBeGreaterThan(z[0]);
    // назад к началу — шапка отпускается
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(wrap).not.toHaveClass(/is-head-float/);
    expect(errors()).toEqual([]);
  });

  test('простая таблица .b24-table-wrap > table.b24-table липнет сама при init(); data-sticky-head="false" — нет; B24UI.enableStickyHead экспортирован', async ({ page }) => {
    const { errors } = await open(page, '/index.html');
    await addShellHeader(page);
    await page.evaluate(() => {
      const rows = Array.from({ length: 40 }, (_, i) => `<tr><td>Строка ${i + 1}</td><td>${(i + 1) * 100}</td></tr>`).join('');
      const mk = (id: string, attr = '') => `<div class="b24-table-wrap" id="${id}" ${attr}><table class="b24-table"><thead><tr><th>Название</th><th>Сумма</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      const box = document.createElement('div');
      box.id = 'sticky-box';
      box.innerHTML = mk('plain') + mk('off', 'data-sticky-head="false"');
      document.querySelector('.b24-page-header')!.after(box);
      (window as unknown as { B24UI: { init(root: ParentNode): void } }).B24UI.init(box);
    });
    expect(await page.evaluate(() => typeof (window as unknown as { B24UI: Record<string, unknown> }).B24UI.enableStickyHead)).toBe('function');
    const plain = page.locator('#plain');
    await plain.evaluate((w) => {
      const bar = document.querySelector('.b24-shell__header')!.getBoundingClientRect().bottom;
      window.scrollBy(0, w.getBoundingClientRect().top - bar + 300);
    });
    await expect(plain).toHaveClass(/is-head-float/);
    const bar = await headerBottom(page);
    await expect.poll(() => plain.evaluate((w, bar) => Math.abs(w.querySelector('thead th')!.getBoundingClientRect().top - bar), bar)).toBeLessThanOrEqual(2);
    // вторая таблица с data-sticky-head="false": прокручиваем к ней — класса нет
    const off = page.locator('#off');
    await off.evaluate((w) => {
      const bar = document.querySelector('.b24-shell__header')!.getBoundingClientRect().bottom;
      window.scrollBy(0, w.getBoundingClientRect().top - bar + 300);
    });
    await expect(off).not.toHaveClass(/is-head-float/);
    expect(errors()).toEqual([]);
  });

  test('initGrid({ stickyHead: false }) не включает липкую шапку; повторный initGrid не дублирует', async ({ page }) => {
    const { errors } = await open(page, '/index.html');
    await addShellHeader(page);
    const r = await page.evaluate(() => {
      const table = document.querySelector<HTMLTableElement>('table[data-b24-grid="demo-deals"]')!;
      const wrap = table.parentElement!;
      const B24UI = (window as unknown as { B24UI: { initGrid(t: HTMLTableElement, o: Record<string, unknown>): { destroy(): void } } }).B24UI;
      B24UI.initGrid(table, { id: 'demo-deals', stickyHead: false });
      const bar = document.querySelector('.b24-shell__header')!.getBoundingClientRect().bottom;
      window.scrollBy(0, table.getBoundingClientRect().top - bar + 120);
      return new Promise<{ off: boolean }>((res) => requestAnimationFrame(() => requestAnimationFrame(() => res({ off: wrap.classList.contains('is-head-float') }))));
    });
    expect(r.off).toBe(false);
    expect(errors()).toEqual([]);
  });
});
