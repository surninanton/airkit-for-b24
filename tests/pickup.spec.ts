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
  await expect(page.locator('.b24-toast', { hasText: '№19 выдан' })).toBeVisible();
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
  await expect(page.locator('.b24-toast', { hasText: 'чек отправлен на печать' })).toBeVisible();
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
