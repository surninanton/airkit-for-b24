import { test, expect } from '@playwright/test';
import { open } from './helpers';

const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('выдача: фильтр «Выдано» — счётчик, список новых сверху с «выдан HH:MM», карточка с плашкой без кнопок, состав только для чтения', async ({ page }) => {
  const { errors } = await open(page, '/pickup.html');
  const desk = page.locator('#desk');
  const counters = desk.locator('.b24-counter-panel__item');
  // выданные в очереди не показываются, остальные счётчики их не считают
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(6);
  await expect(counters).toHaveCount(4);
  await expect(counters.nth(3)).toContainText('Выдано');
  await expect(counters.nth(3).locator('.b24-counter')).toHaveText('2');
  await expect(counters.nth(3).locator('.b24-counter')).toHaveClass(/b24-counter--gray/);
  await expect(counters.nth(0).locator('.b24-counter')).toHaveText('4');
  // фильтр: только выданные, новые сверху
  await counters.nth(3).click();
  await expect(counters.nth(3)).toHaveClass(/is-active/);
  const rows = desk.locator('.b24-pickup__order');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveAttribute('data-id', 'o18');
  await expect(rows.nth(1)).toHaveAttribute('data-id', 'o15');
  await expect(rows.nth(0)).toHaveClass(/is-issued/);
  await expect(desk.locator('.b24-pickup__sec')).toHaveText('Выдано');
  const issuedAt = await page.evaluate(() => +new Date((window as any).demoPickup.orders.find((o: any) => o.id === 'o18').issuedAt));
  await expect(rows.nth(0).locator('.b24-pickup__wait')).toHaveText(`выдан ${hhmm(issuedAt)}`);
  await expect(rows.nth(0).locator('.b24-pickup__bar')).toHaveCount(0);
  // карточка выданного: плашка вместо кнопок, состав отмечен и не кликается, «Позвонить» есть
  await rows.nth(0).click();
  await expect(desk.locator('.b24-pickup__dno')).toContainText('№18');
  await expect(desk.locator('.b24-pickup__issued')).toHaveText(`Выдан в ${hhmm(issuedAt)}`);
  await expect(desk.locator('[data-issue]')).toHaveCount(0);
  await expect(desk.locator('.b24-pickup__lock')).toHaveCount(0);
  await expect(desk.locator('.b24-pickup__dprog')).toHaveCount(0);
  const item = desk.locator('.b24-pickup__item');
  await expect(item).toHaveCount(1);
  await expect(item).toHaveClass(/is-done/);
  await expect(item).toBeDisabled();
  await expect(desk.getByRole('button', { name: 'Позвонить' })).toHaveCount(1);
  // повторный клик снимает фильтр
  await counters.nth(3).click();
  await expect(counters.nth(3)).not.toHaveClass(/is-active/);
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(6);
  expect(errors()).toEqual([]);
});

test('выдача: поиск находит выданные с пометкой «выдан», единственное совпадение открывает карточку; после выдачи заказ попадает в «Выдано»', async ({ page }) => {
  const { errors } = await open(page, '/pickup.html');
  const desk = page.locator('#desk');
  const search = desk.locator('.b24-pickup__search');
  // по 4 цифрам телефона выданного — секция «Найдено среди выданных», карточка открылась сама
  await search.fill('4455');
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(1);
  await expect(desk.locator('.b24-pickup__sec')).toHaveText('Найдено среди выданных');
  await expect(desk.locator('.b24-pickup__order')).toHaveClass(/is-issued/);
  await expect(desk.locator('.b24-pickup__order .b24-pickup__wait')).toContainText('выдан');
  await expect(desk.locator('.b24-pickup__dno')).toContainText('№15');
  await expect(desk.locator('.b24-pickup__issued')).toContainText('Выдан в');
  // по имени — и очередь, и выданные; Enter открывает первое совпадение из очереди
  await search.fill('Т');
  await expect(desk.locator('.b24-pickup__sec')).toContainText(['Просрочено', 'Скоро будут готовы', 'Найдено среди выданных']);
  await expect(desk.locator('.b24-pickup__order.is-issued')).toHaveCount(1);
  await search.press('Enter');
  await expect(desk.locator('.b24-pickup__dno')).toContainText('№17');
  // с фильтром «Выдано» поиск только среди выданных
  await search.press('Escape');
  await desk.locator('.b24-counter-panel__item').nth(3).click();
  await search.fill('Т');
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(1);
  await expect(desk.locator('.b24-pickup__order')).toHaveAttribute('data-id', 'o18');
  await search.fill('zzz');
  await expect(desk.locator('.b24-pickup__empty')).toHaveText('Ничего не найдено');
  await search.press('Escape');
  await desk.locator('.b24-counter-panel__item').nth(3).click();
  // выдача: заказ уходит из очереди и появляется в «Выдано» с временем
  await search.fill('2401');
  for (const it of await desk.locator('.b24-pickup__item').all()) await it.click();
  await desk.locator('[data-issue="plain"]').click();
  await page.locator('.b24-result').click();
  await expect(page.locator('.b24-result')).toHaveCount(0);
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(5);
  const issued = desk.locator('.b24-counter-panel__item').nth(3);
  await expect(issued.locator('.b24-counter')).toHaveText('3');
  await issued.click();
  await expect(desk.locator('.b24-pickup__order').first()).toHaveAttribute('data-id', 'o19');
  await expect(desk.locator('.b24-pickup__order').first().locator('.b24-pickup__wait')).toHaveText(/^выдан \d\d:\d\d$/);
  expect(errors()).toEqual([]);
});

test('выдача: без выданных счётчик «Выдано» серый и выключен; setOrders с issued обновляет; пустой фильтр', async ({ page }) => {
  await open(page, '/pickup.html');
  await page.evaluate(() => {
    const host = document.createElement('div'); host.id = 'x-desk'; document.body.append(host);
    const w = window as any;
    w.__d = w.B24UI.createPickupDesk(host, { orders: [{ id: 'a', no: 1, name: 'Пётр Ильин', readyAt: Date.now(), items: [{ name: 'Пицца', done: true }] }] });
  });
  const d = page.locator('#x-desk');
  const issued = d.locator('.b24-counter-panel__item').nth(3);
  await expect(issued).toHaveClass(/is-zero/);
  await expect(issued).toBeDisabled();
  await page.evaluate(() => (window as any).__d.setOrders([
    { id: 'a', no: 1, name: 'Пётр Ильин', readyAt: Date.now(), items: [{ name: 'Пицца', done: true }] },
    { id: 'b', no: 2, name: 'Анна Беляева', issued: true, issuedAt: new Date(2025, 0, 1, 9, 5), items: [{ name: 'Ролл' }] },
    { id: 'c', no: 3, name: 'Олег Рябов', issued: true },
  ]));
  await expect(issued.locator('.b24-counter')).toHaveText('2');
  await expect(d.locator('.b24-pickup__order')).toHaveCount(1);
  await issued.click();
  // без issuedAt — просто «выдан», сортируется последним
  await expect(d.locator('.b24-pickup__order .b24-pickup__wait')).toHaveText(['выдан 09:05', 'выдан']);
  await d.locator('.b24-pickup__order[data-id="c"]').click();
  await expect(d.locator('.b24-pickup__issued')).toHaveText('Выдан');
  await page.evaluate(() => (window as any).__d.setOrders([{ id: 'a', no: 1, name: 'Пётр Ильин', readyAt: Date.now(), items: [{ name: 'Пицца', done: true }] }]));
  await expect(d.locator('.b24-pickup__empty')).toHaveText('Выданных заказов нет');
  await expect(d.locator('.b24-pickup__hint')).toHaveCount(1);
});
