import { test, expect } from '@playwright/test';
import { open, noHorizontalScroll } from './helpers';

test('выдача: поиск по цифрам телефона, проверка состава, две кнопки, заказ уходит из очереди', async ({ page }) => {
  const { errors } = await open(page, '/pickup.html');
  const desk = page.locator('#desk');
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(6);
  // поиск по последним цифрам телефона: один заказ — открывается сам
  await desk.locator('.b24-pickup__search').fill('2401');
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(1);
  await expect(desk.locator('.b24-pickup__dno')).toContainText('№19');
  // пока состав не отмечен, выдать нельзя
  await expect(desk.locator('[data-issue="plain"]')).toBeDisabled();
  await expect(desk.locator('[data-issue="print"]')).toBeDisabled();
  for (const it of await desk.locator('.b24-pickup__item').all()) await it.click();
  await expect(desk.locator('[data-issue="plain"]')).toBeEnabled();
  // чек уже пробит — «Напечатать ФЧ и выдать» недоступна
  await expect(desk.locator('[data-issue="print"]')).toBeDisabled();
  await desk.locator('[data-issue="plain"]').click();
  // после выдачи — окно результата с галочкой (showResult), закрывается само
  await expect(page.locator('.b24-result--success .b24-result__title')).toHaveText('Заказ №19 выдан');
  await page.locator('.b24-result').click();
  await expect(page.locator('.b24-result')).toHaveCount(0);
  await expect(desk.locator('.b24-pickup__order')).toHaveCount(5);
  expect(errors()).toEqual([]);
});

test('выдача: заказ с оплатой на месте — две кнопки, печать ФЧ; готовящийся заказ выдать нельзя', async ({ page }) => {
  await open(page, '/pickup.html');
  const desk = page.locator('#desk');
  await desk.locator('.b24-pickup__search').fill('22');
  await expect(desk.locator('.b24-pickup__dno')).toContainText('№22');
  await expect(desk.locator('.b24-pickup__pay')).toContainText('К оплате');
  for (const it of await desk.locator('.b24-pickup__item').all()) await it.click();
  await expect(desk.locator('[data-issue="print"]')).toBeEnabled();
  await desk.locator('[data-issue="print"]').click();
  await expect(page.locator('.b24-result__subtitle')).toHaveText('Чек отправлен на печать');
  await page.keyboard.press('Enter');
  await expect(page.locator('.b24-result')).toHaveCount(0);
  // готовящийся
  await desk.locator('.b24-pickup__search').fill('24');
  await expect(desk.locator('[data-issue="plain"]')).toBeDisabled();
  await expect(desk.locator('.b24-pickup__lock')).toContainText('ещё готовится');
});

test('экран очереди: прогресс растёт от кухни, готовый заказ переходит вправо и подсвечивается', async ({ page }) => {
  await open(page, '/pickup.html');
  const q = page.locator('#queue');
  await expect(q.locator('.b24-queue__stage.is-cook')).toContainText('Готовится');
  await expect(q.locator('.b24-queue__stage.is-ready')).toContainText('Готов — заберите');
  const w = () => q.locator('.b24-queue__card[data-id="o24"] .b24-queue__bar > i').evaluate((e) => parseFloat((e as HTMLElement).style.width));
  const before = await w();
  await page.click('#cook');
  expect(await w()).toBeGreaterThan(before);
  await page.click('#cook'); await page.click('#cook');
  await expect(q.locator('.b24-queue__col').nth(1).locator('.b24-queue__card[data-id="o24"].is-new')).toHaveCount(1);
  // на экране только имя, без фамилии и телефона
  await expect(q.locator('.b24-queue__card[data-id="o24"]')).not.toContainText('Гилязов');
  await noHorizontalScroll(page);
});

test('экран очереди: логотип бренда у заказа и подсказка внизу', async ({ page }) => {
  await open(page, '/pickup.html');
  const q = page.locator('#queue');
  await expect(q.locator('.b24-queue__card[data-id="o24"] .b24-queue__brand')).toHaveCount(1);
  await expect(q.locator('.b24-queue__card[data-id="o22"] .b24-queue__brand')).toHaveAttribute('title', 'MB');
  await expect(q.locator('.b24-queue__bubble')).toContainText('Пицца остывает');
  await expect(q.locator('.b24-queue__mascot')).toBeVisible();
});

const mkDesk = (page: import('@playwright/test').Page, opts = '{}') => page.evaluate((src) => {
  const host = document.createElement('div'); host.id = 'x-desk'; document.body.append(host);
  const min = (n: number) => Date.now() - n * 60000;
  const items = (n: number, done: boolean) => Array.from({ length: n }, (_, i) => ({ name: `Позиция ${i + 1}`, done }));
  const orders = [
    { id: 'a', no: 101, name: 'Пётр Ильин', total: 900, accent: 'rgb(30, 140, 70)', readyAt: min(60), items: items(2, true) },
    { id: 'b', no: 102, name: 'Анна Беляева', total: 500, accent: 'rgb(20, 90, 200)', dueAt: min(12), eta: 5, items: items(2, false) },
    { id: 'c', no: 103, name: 'Олег Рябов', total: 300, readyAt: min(60), items: items(1, true) },
  ];
  const calls: unknown[] = [];
  const o = new Function('calls', `return (${src})`)(calls);
  (window as unknown as { __calls: unknown[] }).__calls = calls;
  (window as unknown as { B24UI: { createPickupDesk: (h: HTMLElement, o: unknown) => unknown } }).B24UI.createPickupDesk(host, { orders, ...o });
}, opts);

test('выдача: accent красит полосу, просрочка — бейджем, красный не используется', async ({ page }) => {
  await open(page, '/pickup.html');
  await mkDesk(page);
  const d = page.locator('#x-desk');
  const a = d.locator('.b24-pickup__order[data-id="a"]');
  expect(await a.evaluate((e) => getComputedStyle(e).borderLeftColor)).toBe('rgb(30, 140, 70)');
  await expect(a.locator('.b24-pickup__overdue')).toHaveText('просрочен 15 мин');
  const b = d.locator('.b24-pickup__order[data-id="b"]');
  expect(await b.evaluate((e) => getComputedStyle(e).borderLeftColor)).toBe('rgb(20, 90, 200)');
  await expect(b.locator('.b24-pickup__overdue')).toHaveText('просрочен 12 мин');
  // без accent — как раньше: красная полоса, без бейджа
  const c = d.locator('.b24-pickup__order[data-id="c"]');
  await expect(c.locator('.b24-pickup__overdue')).toHaveCount(0);
  expect(await c.evaluate((e) => getComputedStyle(e).borderLeftColor)).not.toBe('rgb(30, 140, 70)');
  // счётчик «Просрочено» остался
  await expect(d.locator('.b24-pickup__counters')).toContainText('Просрочено');
});

test('выдача: issueCooking, beforeIssue, onIssue → false, issueLabels', async ({ page }) => {
  await open(page, '/pickup.html');
  await mkDesk(page, `{ issueCooking: true, issueLabels: (o) => o.id === 'b' ? { print: 'Принять оплату и выдать', hidePrint: o.no === 999 } : o.id === 'c' ? { hidePrint: true } : {},
    beforeIssue: async (o, op) => { calls.push(['before', o.id, op.cooking, op.print]); return calls.filter((c) => c[0] === 'before').length > 1; },
    onIssue: (o, op) => { calls.push(['issue', o.id, op.cooking]); return calls.filter((c) => c[0] === 'issue').length > 1 ? undefined : false; } }`);
  const d = page.locator('#x-desk');
  await d.locator('.b24-pickup__order[data-id="b"]').click();
  // готовящийся: позиции кликабельны, выдать нельзя, пока состав не отмечен; подпись «Готовится: 0 из 2» — не блокировка
  await expect(d.locator('.b24-pickup__dprog')).toContainText('Готовится: 0 из 2');
  await expect(d.locator('[data-issue="plain"]')).toBeDisabled();
  await expect(d.locator('.b24-pickup__lock')).not.toContainText('ещё готовится');
  for (const it of await d.locator('.b24-pickup__item').all()) await it.click();
  await expect(d.locator('[data-issue="print"]')).toHaveText('Принять оплату и выдать');
  await expect(d.locator('[data-issue="plain"]')).toBeEnabled();
  // beforeIssue вернул false: onIssue не вызван, кнопки снова активны
  await d.locator('[data-issue="plain"]').click();
  await expect(d.locator('[data-issue="plain"]')).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { __calls: unknown[][] }).__calls.map((c) => c[0]))).toEqual(['before']);
  // onIssue вернул false: заказ остаётся, ошибок нет
  await d.locator('[data-issue="plain"]').click();
  await expect(d.locator('[data-issue="plain"]')).toBeEnabled();
  await expect(d.locator('.b24-pickup__order[data-id="b"]')).toHaveCount(1);
  // третий раз — уходит; cooking = true
  await d.locator('[data-issue="plain"]').click();
  await expect(d.locator('.b24-pickup__order[data-id="b"]')).toHaveCount(0);
  const calls = await page.evaluate(() => (window as unknown as { __calls: unknown[][] }).__calls);
  expect(calls.at(-1)).toEqual(['issue', 'b', true]);
  // hidePrint
  await d.locator('.b24-pickup__order[data-id="c"]').click();
  await expect(d.locator('[data-issue="print"]')).toHaveCount(0);
});
