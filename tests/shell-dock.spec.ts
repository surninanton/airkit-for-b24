import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('AppShell: меню раздела при прокрутке', () => {
  test('меню прилипает в шапку, поиск сворачивается в лупу, текст не теряется', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'на телефоне меню схлопывается в «Ещё»');
    await open(page, '/react.html?dock');
    const head = page.locator('.b24-shell__header');
    await expect(page.locator('.b24-page-header__menu')).toBeVisible();
    await expect(page.locator('.b24-shell__dock-menu')).toHaveCount(0);
    await expect(page.locator('.b24-shell__search-toggle')).toHaveCount(0);
    await page.locator('.b24-shell__search input').fill('гайка');

    await page.evaluate(() => window.scrollTo(0, 600));
    const dock = head.locator('.b24-shell__dock-menu');
    await expect(dock).toBeVisible();
    await expect(dock.locator('[aria-current="page"]')).toHaveText('Остатки');
    await expect(page.locator('.b24-page-header__menu.is-docked')).toHaveCSS('visibility', 'hidden');
    const toggle = head.locator('.b24-shell__search-toggle');
    await expect(toggle).toBeVisible();
    await expect(page.locator('.b24-shell__search-field')).toBeHidden();

    // клик по пункту в шапке работает
    await dock.getByText('Документы').click();
    await expect(dock.locator('[aria-current="page"]')).toHaveText('Документы');

    // лупа раскрывает поле поверх меню, текст сохранён; Esc сворачивает
    await toggle.click();
    const input = page.locator('.b24-shell__search input');
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('гайка');
    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
    // клик мимо
    await toggle.click();
    await expect(input).toBeVisible();
    await page.mouse.click(700, 500);
    await expect(input).toBeHidden();

    // вверху всё как прежде
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(head.locator('.b24-shell__dock-menu')).toHaveCount(0);
    await expect(page.locator('.b24-shell__search-toggle')).toHaveCount(0);
    await expect(input).toBeVisible();
    await expect(input).toHaveValue('гайка');
    await expect(page.locator('.b24-page-header__menu')).toBeVisible();
  });

  test('на узком экране пункты не помещаются — «Ещё»', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 800 });
    await open(page, '/react.html?dock');
    await page.evaluate(() => window.scrollTo(0, 600));
    const dock = page.locator('.b24-shell__dock-menu');
    await expect(dock).toBeVisible();
    await expect(dock.locator('.b24-topnav__more')).toBeVisible();
  });

  test('широкая шапка: все пункты в ряд без «Ещё», поле поиска не перекрывает заголовок и кнопки', async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'только десктоп');
    await page.setViewportSize({ width: 1400, height: 560 });
    await open(page, '/react.html?dock');
    await page.evaluate(() => window.scrollTo(0, 400));
    const dock = page.locator('.b24-shell__dock-menu');
    await expect(dock).toBeVisible();
    await expect(dock.locator('.b24-topnav__item:not(.b24-topnav__more):not([hidden])')).toHaveCount(6);
    await expect(dock.locator('.b24-topnav__more')).toBeHidden();
    const left = await dock.evaluate((el) => el.getBoundingClientRect().left);
    const tl = await page.locator('.b24-shell__search-toggle').evaluate((el) => el.getBoundingClientRect().right);
    expect(left - tl).toBeLessThan(24);

    await page.locator('.b24-shell__search-toggle').click();
    await expect(page.locator('.b24-shell__title')).toBeVisible();
    await expect(page.locator('.b24-shell__header .b24-vendor, .b24-shell__header [data-b24-vendor]').first()).toBeVisible();
    const f = await page.locator('.b24-shell__search-field').boundingBox();
    const v = await page.locator('.b24-shell__header .b24-btn[aria-label="Замок"]').boundingBox();
    expect(f!.x + f!.width).toBeLessThan(v!.x);
    await expect(dock).toBeHidden();
  });
});
