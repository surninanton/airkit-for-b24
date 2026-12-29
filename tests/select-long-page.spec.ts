import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* select.b24-select (авто-замена на поле кита) на длинной странице: клик по полю не прокручивает страницу
 * (список добавляется в конец body и до позиционирования лежал внизу документа — scrollIntoView активного
 * пункта уводил страницу в самый низ, а список рисовался у верхнего края), список стоит под полем. */

const setup = async (page: import('@playwright/test').Page) => {
  await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    // таблица прав доступа: много строк, в каждой ячейке select кита; страница длинная, без прокрутки окна при открытии
    const host = document.createElement('div');
    host.id = 'lp';
    host.style.cssText = 'padding:12px';
    host.innerHTML = `<table class="b24-table"><tbody>${Array.from({ length: 40 }, (_, r) =>
      `<tr>${Array.from({ length: 4 }, (_, c) =>
        `<td><select class="b24-select b24-select--sm" aria-label="r${r}c${c}"><option value="">нет</option><option value="read" ${r === 0 ? 'selected' : ''}>доступ</option><option value="full">полный</option></select></td>`).join('')}</tr>`).join('')}</tbody></table>`;
    document.body.prepend(host);
    host.querySelectorAll('select').forEach((s) => B.enhanceSelect(s));
    // документ заведомо длиннее окна
    const spacer = document.createElement('div'); spacer.style.height = '4000px'; document.body.append(spacer);
    window.scrollTo(0, 0);
  });
};

test('клик по select кита на длинной странице не прокручивает страницу, список под полем', async ({ page }) => {
  await setup(page);
  const sel = page.locator('#lp select[aria-label="r0c0"]');
  const combo = sel.locator('xpath=following-sibling::*[1]');
  await expect(combo).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBe(0);
  await combo.click();
  const dialog = page.locator('.b24-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.b24-dialog__item.is-active')).toHaveCount(1);
  // страница на месте
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // список под полем
  const cb = (await combo.boundingBox())!;
  const db = (await dialog.boundingBox())!;
  expect(db.y).toBeGreaterThanOrEqual(cb.y + cb.height);
  expect(db.y).toBeLessThan(cb.y + cb.height + 20);
  expect(Math.abs(db.x - cb.x)).toBeLessThan(2);
  // выбор работает (клик после анимации появления: иначе Playwright сам подкручивает страницу к пункту)
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await dialog.locator('.b24-dialog__item', { hasText: 'полный' }).click();
  await expect(sel).toHaveValue('full');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('select кита в прокрученной странице: страница не дёргается, список у поля', async ({ page }) => {
  await setup(page);
  const sel = page.locator('#lp select[aria-label="r30c2"]');
  const combo = sel.locator('xpath=following-sibling::*[1]');
  await combo.scrollIntoViewIfNeeded();
  const y0 = await page.evaluate(() => window.scrollY);
  expect(y0).toBeGreaterThan(0);
  await combo.click();
  const dialog = page.locator('.b24-dialog');
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(y0);
  const cb = (await combo.boundingBox())!;
  const db = (await dialog.boundingBox())!;
  // под полем или над ним (если снизу не хватило места), но вплотную к полю
  const near = (db.y >= cb.y + cb.height && db.y < cb.y + cb.height + 20) || (db.y + db.height <= cb.y && db.y + db.height > cb.y - 20);
  expect(near).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
