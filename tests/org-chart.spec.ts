import { test, expect, type Page } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Структура компании (createOrgChart): владельцы, дерево карточек, сворачивание, поиск, меню, клавиатура,
 * перетаскивание в режиме правки, масштаб, PNG; на телефоне — аккордеон. */

const card = (page: Page, id: string) => page.locator(`.b24-org-node[data-id="${id}"]`);
const logText = (page: Page) => page.evaluate(() => (window as any).__orgLog() as string);

test.describe('схема на широком экране', () => {
  test.beforeEach(({ page }) => { test.skip(isMobile(page), 'на телефоне — аккордеон'); });

  test('владельцы, карточки, сворачивание веток, «Свернуть всё / Развернуть всё»', async ({ page }) => {
    const { errors } = await open(page, '/org.html');
    const org = page.locator('#org .b24-org');
    await expect(org.locator('.b24-org-owner')).toHaveCount(4);
    await expect(org.locator('.b24-org-node')).toHaveCount(9);   // «Роллы» свёрнуты — «Ночная смена роллов» не видна
    await expect(card(page, 'site1')).toHaveClass(/b24-org-node--site/);
    await expect(card(page, 'orders')).toHaveClass(/is-me/);
    await expect(card(page, 'orders').locator('.b24-org-node__tag')).toHaveText('Ваше подразделение');
    await expect(card(page, 'orders').locator('.b24-org-pill')).toContainText(['на смене 10', 'всего 40', 'зам.: Елена У.']);
    await expect(card(page, 'cc').locator('.b24-org-node__ft')).toHaveText('нет подразделений');
    await expect(card(page, 'cc').locator('.b24-org-node__ft')).toBeDisabled();
    // свёрнутая ветка: «+» под карточкой, подвал «1 подразделение»
    const rollsItem = page.locator('.b24-org__item[data-id="rolls"]');
    await expect(rollsItem.locator('.b24-org__plus')).toBeVisible();
    await expect(rollsItem).toHaveAttribute('aria-expanded', 'false');
    await rollsItem.locator('.b24-org__plus').click();
    await expect(card(page, 'rolls-night')).toBeVisible();
    await expect(page.locator('.b24-org__item[data-id="rolls"] .b24-org__plus')).toHaveCount(0);
    expect(await logText(page)).toBe('Развернули: Роллы');
    // подвал сворачивает обратно
    await card(page, 'rolls').locator('.b24-org-node__ft').click();
    await expect(card(page, 'rolls-night')).toHaveCount(0);
    // свернуть всё → только корень; подпись кнопки меняется
    const all = org.locator('.b24-org__all');
    await expect(all).toHaveText('Свернуть всё');
    await all.click();
    await expect(org.locator('.b24-org-node')).toHaveCount(1);
    await expect(all).toHaveText('Развернуть всё');
    await all.click();
    await expect(org.locator('.b24-org-node')).toHaveCount(10);
    // соединители: у корня нет линии сверху, у детей есть
    const lines = await page.evaluate(() => {
      const d = (sel: string, p: string) => getComputedStyle(document.querySelector(sel)!, p);
      return { rootBefore: d('.b24-org__tree > .b24-org__item', '::before').display, groupLine: d('.b24-org__item[data-id="site1"] > .b24-org__group', '::before').borderLeftWidth, childTop: d('.b24-org__item[data-id="orders"]', '::after').borderTopWidth };
    });
    expect(lines.rootBefore).toBe('none');
    expect(lines.groupLine).toBe('2px');
    expect(lines.childTop).toBe('2px');
    expect(errors()).toEqual([]);
  });

  test('клик по карточке — onOpen; меню «···» из options.menu; владелец — onOwner и кнопки', async ({ page }) => {
    await open(page, '/org.html');
    await card(page, 'pizza').locator('.b24-org-node__title').click();
    expect(await logText(page)).toBe('Открыть карточку: Пицца');
    await card(page, 'pizza').locator('.b24-org-node__more').click();
    const menu = page.locator('.b24-context-menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem')).toContainText(['Назначить руководителя', 'Добавить подразделение', 'Переименовать', 'Удалить']);
    await menu.getByRole('menuitem', { name: 'Назначить руководителя' }).click();
    expect(await logText(page)).toBe('Назначить руководителя: Пицца');
    await expect(menu).toBeHidden();
    // правая кнопка тоже открывает меню
    await card(page, 'prod').click({ button: 'right' });
    await expect(page.locator('.b24-context-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    // владельцы
    await page.locator('.b24-org-owner[data-owner="o2"] .b24-org-owner__act[aria-label="Написать"]').click();
    expect(await logText(page)).toBe('Написать: Антон Сетевой');
    await page.locator('.b24-org-owner[data-owner="o3"] .b24-org-owner__name').click();
    expect(await logText(page)).toBe('Владелец: Роза Производственная');
  });

  test('поиск подсвечивает и раскрывает ветку, focus(id) ведёт к узлу, страница не прыгает при открытии', async ({ page }) => {
    await open(page, '/org.html');
    const org = page.locator('#org .b24-org');
    const search = org.locator('.b24-org__search');
    await search.fill('ночная');
    await expect(card(page, 'rolls-night')).toHaveClass(/is-match/);   // ветка «Роллы» раскрылась
    await expect(org.locator('.b24-org__search-count')).toHaveText('Найдено: 1');
    await expect(org).toHaveClass(/is-searching/);
    await expect(card(page, 'rolls-night')).toBeInViewport();
    await search.fill('нет такого');
    await expect(org.locator('.b24-org__search-count')).toHaveText('Ничего не найдено');
    await search.press('Escape');
    await expect(search).toHaveValue('');
    await expect(org).not.toHaveClass(/is-searching/);
    // по имени руководителя
    expect(await page.evaluate(() => (window as any).__org.search('Сабина'))).toBe(1);
    await expect(card(page, 'pizza')).toHaveClass(/is-match/);
    await page.evaluate(() => (window as any).__org.search(''));
    // focus(): раскрывает путь и ставит фокус на карточку
    await page.evaluate(() => { (window as any).__org.collapseAll(); (window as any).__org.focus('couriers'); });
    await expect(card(page, 'couriers')).toBeFocused();
    await expect(card(page, 'couriers')).toBeInViewport();
  });

  test('клавиатура: ↑/↓ по карточкам, ←/→ свернуть/развернуть, Enter — открыть, Shift+F10 — меню', async ({ page }) => {
    await open(page, '/org.html');
    await expect(card(page, 'site1')).toHaveAttribute('tabindex', '0');
    await card(page, 'site1').focus();
    await page.keyboard.press('ArrowDown');
    await expect(card(page, 'orders')).toBeFocused();
    await page.keyboard.press('ArrowLeft');   // свернуть «Обработку заказов»
    await expect(card(page, 'admins')).toHaveCount(0);
    await expect(card(page, 'orders')).toBeFocused();
    expect(await logText(page)).toBe('Свернули: Обработка заказов');
    await page.keyboard.press('ArrowRight');  // развернуть
    await expect(card(page, 'admins')).toBeVisible();
    await page.keyboard.press('ArrowRight');  // к первому ребёнку
    await expect(card(page, 'admins')).toBeFocused();
    await page.keyboard.press('ArrowLeft');   // свернуть админов
    await page.keyboard.press('ArrowLeft');   // уже свёрнуто → к родителю
    await expect(card(page, 'orders')).toBeFocused();
    await page.keyboard.press('Enter');
    expect(await logText(page)).toBe('Открыть карточку: Обработка заказов');
    await page.keyboard.press('Shift+F10');
    await expect(page.locator('.b24-context-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-context-menu')).toBeHidden();
    await expect(card(page, 'orders')).toBeFocused();
    await page.keyboard.press('End');
    await expect(card(page, 'rolls')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(card(page, 'site1')).toBeFocused();
    // aria-tree
    await expect(page.locator('.b24-org__tree')).toHaveAttribute('role', 'tree');
    await expect(page.locator('.b24-org__item[data-id="site1"]')).toHaveAttribute('aria-expanded', 'true');
  });

  test('режим правки: ручка видна, узел переносится под другую карточку — onMove(nodeId, newParentId)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 1200 });   // вся схема в окне: источник и цель видны одновременно
    await open(page, '/org.html');
    await expect(card(page, 'pack').locator('.b24-org-node__grip')).toBeHidden();
    await page.locator('#org-edit').click();
    await expect(page.locator('#org .b24-org')).toHaveClass(/is-editable/);
    const grip = card(page, 'pack').locator('.b24-org-node__grip');
    await expect(grip).toBeVisible();
    const g = (await grip.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + 30, g.y + 30, { steps: 4 });
    await expect(page.locator('.b24-org-node.is-drag-ghost')).toBeVisible();
    await expect(card(page, 'pack')).toHaveClass(/is-drag-source/);
    // над собственным родителем — нельзя
    const parent = (await card(page, 'admins').boundingBox())!;
    await page.mouse.move(parent.x + parent.width / 2, parent.y + 20, { steps: 6 });
    await expect(card(page, 'admins')).toHaveClass(/is-drop-denied/);
    // под «Обработку заказов» (левая часть схемы — целиком в окне при 1280px)
    const target = (await card(page, 'orders').boundingBox())!;
    await page.mouse.move(target.x + target.width / 2, target.y + 20, { steps: 6 });
    await expect(card(page, 'orders')).toHaveClass(/is-drop-target/);
    await page.mouse.up();
    expect(await logText(page)).toBe('Перенос: «Упаковка» → «Обработка заказов»');
    // демо возвращает true — перенос применён локально
    await expect(page.locator('.b24-org__item[data-id="orders"] > .b24-org__group > .b24-org__item[data-id="pack"]')).toHaveCount(1);
    await expect(page.locator('.b24-org-node.is-drag-ghost')).toHaveCount(0);
    // Esc во время перетаскивания — отмена
    const g2 = (await card(page, 'cc').locator('.b24-org-node__grip').boundingBox())!;
    await page.mouse.move(g2.x + 5, g2.y + 5); await page.mouse.down(); await page.mouse.move(g2.x + 40, g2.y + 40, { steps: 4 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.b24-org-node.is-drag-ghost')).toHaveCount(0);
    await expect(page.locator('.b24-org__item[data-id="admins"] > .b24-org__group > .b24-org__item[data-id="cc"]')).toHaveCount(1);
    // выход из режима правки
    await page.locator('#org-edit').click();
    await expect(card(page, 'cc').locator('.b24-org-node__grip')).toBeHidden();
  });

  test('масштаб: кнопки и колёсико; полотно панорамируется мышью; PNG отдаёт картинку', async ({ page }) => {
    await open(page, '/org.html');
    const org = page.locator('#org .b24-org');
    const value = org.locator('.b24-org__zoom-value');
    await expect(value).toHaveText('100%');
    await org.getByRole('button', { name: 'Уменьшить' }).click();
    await expect(value).toHaveText('90%');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.b24-org__scene')!).transform)).toMatch(/matrix\(0\.9/);
    await value.click();
    await expect(value).toHaveText('100%');
    const canvas = org.locator('.b24-org__canvas');
    const c = (await canvas.boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + 30);
    await page.mouse.wheel(0, -100);
    await expect(value).toHaveText('110%');
    expect(await page.evaluate(() => (window as any).__org.getZoom())).toBeCloseTo(1.1, 5);
    // панорамирование за пустое место
    const before = await canvas.evaluate((el) => el.scrollLeft);
    await page.mouse.move(c.x + 40, c.y + 30);
    await page.mouse.down();
    await page.mouse.move(c.x + 140, c.y + 30, { steps: 5 });
    await page.mouse.up();
    const after = await canvas.evaluate((el) => el.scrollLeft);
    expect(after).toBeLessThan(before);
    // экспорт
    const size = await page.evaluate(async () => { const b = await (window as any).__org.exportPng(); return b ? b.size : 0; });
    expect(size).toBeGreaterThan(2000);
  });

  test('узкое окно: карточки не сжимаются и не налезают друг на друга — дерево шире полотна и прокручивается', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await open(page, '/org.html');
    await page.evaluate(() => (window as any).__org.expandAll());
    await expect(page.locator('.b24-org-node')).toHaveCount(10);
    const m = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('.b24-org-node')).map((n) => ({ id: n.dataset.id!, r: n.getBoundingClientRect() }));
      const overlaps: string[] = [];
      for (const a of nodes) for (const b of nodes) {
        if (a.id >= b.id) continue;
        if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) overlaps.push(`${a.id}×${b.id}`);
      }
      // карточка целиком внутри своего li (li не сжался)
      const shrunk = Array.from(document.querySelectorAll<HTMLElement>('.b24-org__item')).filter((li) => {
        const c = li.querySelector('.b24-org-node')!.getBoundingClientRect(); const l = li.getBoundingClientRect();
        return c.left < l.left - 1 || c.right > l.right + 1;
      }).map((li) => li.dataset.id);
      const canvas = document.querySelector<HTMLElement>('.b24-org__canvas')!;
      const scene = document.querySelector<HTMLElement>('.b24-org__scene')!;
      const widths = nodes.map((n) => Math.round(n.r.width));
      return { overlaps, shrunk, canvasW: canvas.clientWidth, scrollW: canvas.scrollWidth, sceneW: scene.getBoundingClientRect().width, widths };
    });
    expect(m.overlaps).toEqual([]);
    expect(m.shrunk).toEqual([]);
    expect(new Set(m.widths).size).toBe(1);                  // все карточки одной ширины — ни одна не сжата
    expect(m.scrollW).toBeGreaterThan(m.canvasW + 200);       // пять карточек в ряд не помещаются в 1000px — полотно прокручивается
    expect(m.sceneW).toBeGreaterThanOrEqual(m.scrollW - 1);
  });

  test('setData перерисовывает; destroy убирает всё', async ({ page }) => {
    await open(page, '/org.html');
    await page.evaluate(() => (window as any).__org.setData([{ id: 'x', title: 'Один', children: [{ id: 'y', title: 'Два' }] }], []));
    await expect(page.locator('#org .b24-org-node')).toHaveCount(2);
    await expect(page.locator('#org .b24-org__owners')).toBeHidden();
    await page.evaluate(() => (window as any).__org.destroy());
    await expect(page.locator('#org .b24-org')).toHaveCount(0);
  });
});

test('на телефоне — аккордеон «подразделение → люди», владельцы сверху, поиск работает', async ({ page }) => {
  test.skip(!isMobile(page), 'мобильная раскладка');
  const { errors } = await open(page, '/org.html');
  const org = page.locator('#org .b24-org');
  await expect(org).toHaveClass(/b24-org--mobile/);
  await expect(org.locator('.b24-org__canvas')).toBeHidden();
  await expect(org.locator('.b24-org-owner')).toHaveCount(4);
  await expect(org.locator('.b24-org__zoom')).toBeHidden();
  await expect(org.locator('.b24-org__search')).toBeVisible();
  const acc = (id: string) => page.locator(`.b24-org-acc[data-id="${id}"]`);
  await expect(acc('couriers').locator('.b24-org-acc__person')).toHaveCount(3);   // люди подразделения
  await expect(acc('admins').locator('> .b24-org-acc__body > .b24-org-acc__person').first()).toContainText('Елена Управляева');
  await expect(acc('rolls-night')).toHaveCount(0);   // «Роллы» свёрнуты
  await acc('rolls').locator('> .b24-org-acc__sum .b24-org-acc__toggle').click();
  await expect(acc('rolls-night')).toBeVisible();
  await acc('orders').locator('> .b24-org-acc__sum .b24-org-acc__toggle').click();
  await expect(acc('admins')).toHaveCount(0);
  await acc('pizza').locator('> .b24-org-acc__sum .b24-org-acc__title').click();
  expect(await logText(page)).toBe('Открыть карточку: Пицца');
  await org.locator('.b24-org__search').fill('курьер');
  await expect(acc('couriers')).toHaveClass(/is-match/);
  await expect(acc('admins')).toBeVisible();   // путь раскрылся
  await acc('couriers').locator('> .b24-org-acc__sum .b24-org-node__more').click();
  await expect(page.locator('.b24-context-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(errors()).toEqual([]);
});
