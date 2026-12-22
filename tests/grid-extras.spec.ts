import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Грид: tfoot, пустое ☰, подписи пунктов на строку, th[data-width], selectable, раскрываемые строки */

type W = Window & { B24UI: any };

const TABLE = `
<thead><tr>
  <th class="b24-table__cell-check"><label class="b24-check"><input type="checkbox" data-b24-check-all></label></th>
  <th data-key="name">Имя</th><th data-key="sum" data-width="120">Сумма</th><th data-key="note">Заметка</th>
</tr></thead>
<tbody>
  <tr data-id="1"><td class="b24-table__cell-check"><label class="b24-check"><input type="checkbox"></label></td><td>Анна Выдумкина</td><td>100</td><td>а</td></tr>
  <tr data-id="1-1" data-parent="1"><td></td><td>Шаг 1</td><td>40</td><td></td></tr>
  <tr data-id="1-2" data-parent="1" data-expanded><td></td><td>Шаг 2</td><td>60</td><td></td></tr>
  <tr data-id="1-2-1" data-parent="1-2"><td></td><td>Подшаг</td><td>60</td><td></td></tr>
  <tr data-id="2" data-actions=""><td class="b24-table__cell-check"><label class="b24-check"><input type="checkbox"></label></td><td>Пётр Тестов</td><td>50</td><td>б</td></tr>
  <tr data-id="3" data-action-labels='{"edit":"Задать"}' data-action-icons='{"edit":"check"}'><td class="b24-table__cell-check"><label class="b24-check"><input type="checkbox"></label></td><td>Иван Примеров</td><td>70</td><td>в</td></tr>
</tbody>
<tfoot>
  <tr><td></td><td>Итого</td><td>220</td><td></td></tr>
  <tr><td></td><td colspan="2">Всего строк: 3</td><td>x</td></tr>
</tfoot>`;

async function mount(page: import('@playwright/test').Page, opts: Record<string, unknown> = {}, html = TABLE) {
  return page.evaluate(([opts, html]) => {
    const B = (window as unknown as W).B24UI;
    document.getElementById('gx-host')?.remove();
    const host = document.createElement('div');
    host.id = 'gx-host';
    host.className = 'b24-table-wrap';
    host.style.cssText = `position:fixed;top:8px;left:${innerWidth < 960 ? 8 : 320}px;width:${Math.min(700, innerWidth - 16)}px;z-index:5000;background:#fff;overflow:auto`;
    host.innerHTML = `<table class="b24-table">${html}</table>`;
    document.body.append(host);
    const actions: string[] = [];
    const g = B.initGrid(host.querySelector('table'), {
      rowActions: [{ id: 'edit', label: (row: HTMLElement) => (row.dataset.id === '1' ? 'Изменить (ф)' : 'Изменить'), icon: 'edit' }, { id: 'del', label: 'Удалить', danger: true }],
      onRowAction: (a: string, id: string) => actions.push(`${a}:${id}`),
      ...opts,
    });
    (window as any).__gx = { g, actions };
    return true;
  }, [opts, html] as const);
}

test('грид: tfoot размечается как строки — служебные ячейки, data-col, скрытие, порядок, colspan у «Итого»', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const r = await page.evaluate(() => {
    const host = document.getElementById('gx-host')!;
    const foot = host.querySelectorAll<HTMLTableRowElement>('tfoot tr');
    const cols = (tr: Element) => [...tr.children].map((c) => (c as HTMLElement).dataset.col ?? (c as HTMLElement).dataset.cols ?? (c.className.includes('cell-menu') ? '☰' : '-'));
    return { head: cols(host.querySelector('thead tr')!), f0: cols(foot[0]), f1: cols(foot[1]), menuBtn: foot[0].querySelectorAll('.b24-table__row-menu').length, span: (foot[1].cells[2] as HTMLTableCellElement).colSpan };
  });
  expect(r.head).toEqual(['-', '☰', 'name', 'sum', 'note']);
  expect(r.f0).toEqual(['-', '☰', 'name', 'sum', 'note']);
  expect(r.f1).toEqual(['-', '☰', 'name,sum', 'note']);
  expect(r.menuBtn).toBe(0);
  expect(r.span).toBe(2);
  // скрыли «Сумма»: ячейка итога скрыта, colspan «Всего строк» уменьшился; порядок — note перед name
  const r2 = await page.evaluate(() => {
    const { g } = (window as any).__gx;
    g.setState({ hidden: ['sum'], order: ['note', 'name', 'sum'] });
    const host = document.getElementById('gx-host')!;
    const foot = host.querySelectorAll<HTMLTableRowElement>('tfoot tr');
    const visible = (tr: Element) => [...tr.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => (c as HTMLElement).dataset.col ?? (c as HTMLElement).dataset.cols ?? '·');
    return { f0: visible(foot[0]), span: (foot[1].cells[2] as HTMLTableCellElement).colSpan, body: visible(host.querySelector('tbody tr')!) };
  });
  expect(r2.f0).toEqual(['·', '·', 'note', 'name']);
  expect(r2.span).toBe(1);
  expect(r2.body).toEqual(['·', '·', 'note', 'name']);
  expect(errors()).toEqual([]);
});

test('грид: tr[data-actions=""] — без кнопки ☰; подпись и значок пункта по строке (функция и data-action-labels/icons)', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const host = page.locator('#gx-host');
  await expect(host.locator('tr[data-id="2"] .b24-table__cell-menu')).toHaveCount(1);
  await expect(host.locator('tr[data-id="2"] .b24-table__row-menu')).toHaveCount(0);
  await host.locator('tr[data-id="1"] .b24-table__row-menu').click();
  const menu = page.locator('.b24-popup:visible .b24-menu[role="menu"]');
  await expect(menu.locator('.b24-menu__item')).toHaveText(['Изменить (ф)', 'Удалить']);
  await page.keyboard.press('Escape');
  await host.locator('tr[data-id="3"] .b24-table__row-menu').click();
  await expect(menu.locator('.b24-menu__item').first()).toHaveText('Задать');
  const iconOk = await menu.locator('.b24-menu__item').first().evaluate((el) => el.querySelector('svg')?.outerHTML !== document.querySelector('#gx-host tr[data-id="3"] .b24-table__row-menu svg')?.outerHTML);
  expect(iconOk).toBe(true);
  await menu.locator('.b24-menu__item').first().click();
  expect(await page.evaluate(() => (window as any).__gx.actions)).toEqual(['edit:3']);
  expect(errors()).toEqual([]);
});

test('грид: th[data-width] — начальная ширина в авто-раскладке, сброс возвращает к ней; selectable: false прячет «Отмечено»', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page, { id: 'gx-w', pagination: { page: 1, pageSize: 20 }, total: 3 });
  const w = () => page.locator('#gx-host th[data-key="sum"]').evaluate((el) => Math.round(el.getBoundingClientRect().width));
  // на телефоне контейнеру тесно — грид остаётся в авто-раскладке, data-width не применяется
  if (!isMobile(page)) {
    expect(await w()).toBe(120);
    await page.evaluate(() => { const { g } = (window as any).__gx; g.setState({ widths: { sum: 200 } }); });
    expect(await w()).toBe(200);
    await page.evaluate(() => (window as any).__gx.g.reset());
    expect(await w()).toBe(120);
  } else {
    await expect(page.locator('#gx-host table')).not.toHaveClass(/b24-datagrid--fixed/);
  }
  const panel = page.locator('#gx-host + .b24-grid-more + .b24-grid-panel');
  await expect(panel.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 0 / 3');
  await page.evaluate(() => (window as any).B24UI.clearGridState('gx-w'));
  // без чекбоксов — «Отмечено» не показывается, «Всего» остаётся
  await mount(page, { pagination: { page: 1, pageSize: 20 }, total: 3 }, TABLE.replace(/<label class="b24-check">.*?<\/label>/g, ''));
  await expect(panel.locator('.b24-grid-panel__selected')).toBeHidden();
  await expect(panel.locator('.b24-grid-panel__total')).toHaveText('Всего: 3');
  await mount(page, { selectable: false, pagination: { page: 1, pageSize: 20 }, total: 3 });
  await expect(panel.locator('.b24-grid-panel__selected')).toBeHidden();
  expect(errors()).toEqual([]);
});

test('грид: раскрываемые строки — дочерние tr[data-parent] скрыты, ▸ у родителя, вложенность, toggleRow и событие', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const host = page.locator('#gx-host');
  const parent = host.locator('tr[data-id="1"]');
  await expect(parent).toHaveAttribute('aria-expanded', 'false');
  await expect(parent.locator('td[data-col="name"] > .b24-table__expand')).toHaveCount(1);
  await expect(host.locator('tr[data-id="1-1"]')).toBeHidden();
  await expect(host.locator('tr[data-id="1-1"] .b24-table__row-menu')).toHaveCount(0);
  // «Отмечено: n / m» считает только верхний уровень
  await expect(host.locator('tr[data-id="1-2"]')).toHaveAttribute('aria-expanded', 'true');
  await page.evaluate(() => { (window as any).__toggles = []; document.querySelector('#gx-host table')!.addEventListener('b24:row-toggle', (e: any) => (window as any).__toggles.push([e.detail.id, e.detail.expanded])); });
  await parent.locator('.b24-table__expand').click();
  await expect(parent).toHaveAttribute('aria-expanded', 'true');
  await expect(host.locator('tr[data-id="1-1"]')).toBeVisible();
  await expect(host.locator('tr[data-id="1-2-1"]')).toBeVisible(); // 1-2 был раскрыт разметкой (data-expanded)
  const pad = await host.locator('tr[data-id="1-2-1"] td.b24-table__tree-cell').evaluate((el) => parseInt(getComputedStyle(el).paddingLeft));
  const pad1 = await host.locator('tr[data-id="1-1"] td.b24-table__tree-cell').evaluate((el) => parseInt(getComputedStyle(el).paddingLeft));
  expect(pad).toBeGreaterThan(pad1);
  await parent.locator('.b24-table__expand').click();
  await expect(host.locator('tr[data-id="1-2-1"]')).toBeHidden();
  await expect(host.locator('tr[data-id="1-2"]')).toHaveAttribute('aria-expanded', 'false'); // внуки свернулись
  await page.evaluate(() => (window as any).__gx.g.toggleRow('1', true));
  await expect(host.locator('tr[data-id="1-1"]')).toBeVisible();
  await expect(host.locator('tr[data-id="1-2-1"]')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__toggles)).toEqual([['1', true], ['1', false], ['1', true]]);
  // ▸ переезжает в первый видимый столбец после перестановки
  await page.evaluate(() => (window as any).__gx.g.setState({ order: ['sum', 'name', 'note'] }));
  await expect(parent.locator('td[data-col="sum"] > .b24-table__expand')).toHaveCount(1);
  await expect(host.locator('tr[data-id="1-1"] td[data-col="sum"]')).toHaveClass(/b24-table__tree-cell/);
  expect(errors()).toEqual([]);
});

test('грид: демо — tfoot «Итого» под своим столбцом, дочерние строки сделки и сортировка держит их за родителем', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const t = page.locator('table[data-b24-grid="demo-deals"]');
  await t.scrollIntoViewIfNeeded();
  const r = await t.evaluate((table) => {
    const th = table.querySelector<HTMLElement>('th[data-key="sum"]')!.getBoundingClientRect();
    const td = table.querySelector<HTMLElement>('tfoot td[data-col="sum"]')!.getBoundingClientRect();
    return { same: Math.abs(th.left - td.left) < 1 && Math.abs(th.width - td.width) < 1, text: table.querySelector('tfoot td[data-col="sum"]')!.textContent, created: Math.round(table.querySelector('th[data-key="created"]')!.getBoundingClientRect().width) };
  });
  expect(r.same).toBe(true);
  expect(r.text).toBe('1 440 000 ₽');
  if (!isMobile(page)) expect(r.created).toBe(150);
  await expect(t.locator('tr[data-id="101-1"]')).toBeHidden();
  await t.locator('tr[data-id="101"] .b24-table__expand').click();
  await expect(t.locator('tr[data-id="101-1"]')).toBeVisible();
  // сортировка по сумме: дети остаются под 101 (на телефоне заголовок под закреплённым столбцом — кликаем программно)
  if (isMobile(page)) await t.locator('th[data-key="sum"]').evaluate((el) => (el as HTMLElement).click()); else await t.locator('th[data-key="sum"]').click();
  const order = await t.evaluate((table) => [...table.querySelectorAll('tbody tr')].map((r) => (r as HTMLElement).dataset.id));
  const i = order.indexOf('101');
  expect(order.slice(i, i + 3)).toEqual(['101', '101-1', '101-2']);
  expect(errors()).toEqual([]);
});
