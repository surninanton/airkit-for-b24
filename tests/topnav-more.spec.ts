import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

type Api = typeof import('../src/js/index');

test('меню раздела: не поместившиеся пункты — в «Ещё ▾» со счётчиками', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B24UI = (window as unknown as { B24UI: Api }).B24UI;
    const host = document.createElement('div');
    host.id = 'ph';
    host.className = 'b24-app b24-app--air';
    host.style.width = '520px';
    document.body.prepend(host);
    (window as unknown as { __clicked: string }).__clicked = '';
    const labels = ['Сделки', 'Счета', 'Компании', 'Контакты', 'Товары', 'Аналитика', 'Роботы', 'Настройки'];
    B24UI.createPageHeader(host, {
      title: 'Сделки',
      menu: labels.map((label, i) => ({ label, href: `#${i}`, active: i === 6, counter: i === 5 ? 3 : i === 7 ? 2 : undefined, onClick: () => { (window as unknown as { __clicked: string }).__clicked = label; } })),
    });
  });
  const nav = page.locator('#ph .b24-page-header__menu');
  const more = nav.locator('.b24-topnav__more');
  await expect(more).toBeVisible();
  // ничего не вылезает за меню
  expect(await nav.evaluate((n) => n.scrollWidth - n.clientWidth)).toBeLessThanOrEqual(1);
  // открытый пункт («Роботы») остаётся на виду, хотя он почти в конце
  await expect(nav.locator('.b24-topnav__item', { hasText: 'Роботы' })).toBeVisible();
  const hiddenCount = await nav.locator('.b24-topnav__item:not(.b24-topnav__more)[hidden]').count();
  expect(hiddenCount).toBeGreaterThan(0);
  // сумма счётчиков спрятанных пунктов — на «Ещё»
  const hiddenSum = await nav.evaluate((n) => Array.from(n.querySelectorAll('.b24-topnav__item:not(.b24-topnav__more)[hidden] .b24-counter')).reduce((a, c) => a + Number(c.textContent), 0));
  if (hiddenSum) await expect(more.locator('.b24-counter')).toHaveText(String(hiddenSum));
  await more.click();
  const menu = page.locator('.b24-topnav-menu:not([hidden])');
  await expect(menu.locator('.b24-menu__item')).toHaveCount(hiddenCount);
  await menu.locator('.b24-menu__item', { hasText: 'Настройки' }).click();
  expect(await page.evaluate(() => (window as unknown as { __clicked: string }).__clicked)).toBe('Настройки');
  // шире — всё помещается, «Ещё» пропадает
  await page.evaluate(() => { document.getElementById('ph')!.style.width = '1200px'; });
  await expect(more).toBeHidden();
  await expect(nav.locator('.b24-topnav__item:not(.b24-topnav__more)[hidden]')).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test('вкладки b24-tabs--glass без --pills: отступы и скругление у пунктов', async ({ page }) => {
  await open(page, '/index.html');
  const res = await page.evaluate(() => {
    const host = document.createElement('div');
    host.className = 'b24-app b24-app--air';
    host.innerHTML = '<div class="b24-tabs b24-tabs--glass" role="tablist"><button class="b24-tabs__item" aria-selected="true">Канбан</button><button class="b24-tabs__item">Список</button></div>';
    document.body.prepend(host);
    const tabs = host.querySelector<HTMLElement>('.b24-tabs')!;
    const item = host.querySelector<HTMLElement>('.b24-tabs__item')!;
    const cs = getComputedStyle(item);
    return { display: getComputedStyle(tabs).display, padL: cs.paddingLeft, radius: cs.borderTopLeftRadius, width: tabs.getBoundingClientRect().width, host: host.getBoundingClientRect().width };
  });
  expect(res.display).toBe('inline-flex');
  expect(res.padL).toBe('10px');
  expect(res.radius).toBe('6px');
  expect(res.width).toBeLessThan(res.host / 2);
});

test('меню в шапке оболочки: активный пункт не помещается рядом с «Ещё» — уходит в меню, «Ещё» не обрезана', async ({ page }) => {
  test.skip(isMobile(page), 'на телефоне меню шапки — отдельной строкой во всю ширину');
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B24UI = (window as unknown as { B24UI: Api }).B24UI;
    const head = document.createElement('header');
    head.id = 'sh';
    head.className = 'b24-shell__header';
    head.style.cssText = 'width:560px;background:#1f4ea8';
    head.innerHTML = '<div style="flex:0 0 40px;height:28px"></div><h1 class="b24-shell__title">Кадры и зарплата</h1>'
      + '<nav class="b24-topnav" data-b24-more>'
      + '<a class="b24-topnav__item" href="#1" aria-current="page">Ведомости</a><a class="b24-topnav__item" href="#2">Сотрудники</a><a class="b24-topnav__item" href="#3">Начисления</a><a class="b24-topnav__item" href="#4">Отчёты</a>'
      + '</nav><div style="flex:0 0 220px;height:28px"></div>';
    document.body.prepend(head);
    B24UI.initTopnavMore(head.querySelector('.b24-topnav')!);
  });
  const nav = page.locator('#sh .b24-topnav');
  const more = nav.locator('.b24-topnav__more');
  await expect(more).toBeVisible();
  const box = await page.evaluate(() => {
    const n = document.querySelector('#sh .b24-topnav')!.getBoundingClientRect();
    const m = document.querySelector('#sh .b24-topnav__more')!.getBoundingClientRect();
    return { navW: n.width, navR: n.right, moreR: m.right, over: document.querySelector('#sh .b24-topnav')!.scrollWidth - document.querySelector('#sh .b24-topnav')!.clientWidth };
  });
  expect(box.navW, 'фикстура: под меню мало места').toBeLessThan(200);
  // «Ещё» целиком в меню, ничего не вылезает
  expect(box.moreR).toBeLessThanOrEqual(box.navR + 1);
  expect(box.over).toBeLessThanOrEqual(1);
  // активный пункт в меню, «Ещё» подсвечена и подписана им
  await expect(nav.locator('.b24-topnav__item[aria-current="page"]')).toBeHidden();
  await expect(more).toHaveClass(/is-active/);
  await expect(more).toHaveText(/Ведомости|Ещё/);
  await more.click();
  await expect(page.locator('.b24-topnav-menu:not([hidden]) .b24-menu__item')).toHaveCount(4);
  await expect(page.locator('.b24-topnav-menu:not([hidden]) .b24-menu__item.is-active')).toHaveText(/Ведомости/);
  expect(errors()).toEqual([]);
});
