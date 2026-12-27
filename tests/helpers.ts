import { expect, type Locator, type Page } from '@playwright/test';

/** Нативный <select> под полем кита: getByLabel находит и select, и поле кита — берём именно select (selectOption / toHaveValue работают) */
export const nativeSelect = (scope: Locator | Page, label: string) => scope.getByLabel(label, { exact: true }).and(scope.locator('select'));
/** Поле кита, стоящее за нативным select */
export const comboOf = (select: Locator) => select.locator('xpath=following-sibling::*[1]');
/** Выбрать пункт в поле кита как пользователь: открыть поле и кликнуть пункт списка */
export async function pick(page: Page, select: Locator, value: string | { label: string }) {
  const text = typeof value === 'string' ? (await select.locator(`option[value="${value}"]`).textContent())?.trim() ?? value : value.label;
  await comboOf(select).click();
  const dialog = page.locator('.b24-dialog').last();
  await dialog.locator('.b24-dialog__item', { has: page.locator('.b24-dialog__item-title', { hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first().click();
}

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1280) <= 960;

/** Открывает демо и собирает ошибки страницы — тест упадёт, если они были. */
export async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(path);
  await page.waitForFunction(() => document.readyState === 'complete' && (!!(window as unknown as { B24UI?: unknown }).B24UI || !!document.querySelector('.b24-root')));
  return { errors: () => errors };
}

export async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, 'горизонтальная прокрутка').toBeLessThanOrEqual(0);
}

/** Открыть демо с «замороженными» часами (Date.now и new Date): для тестов, где группы и подписи зависят от времени суток.
 *  По умолчанию — вторник 10 марта 2026, 12:00 (пояс страницы — из playwright.config). Таймеры не трогаются. */
export async function openAt(page: Page, path: string, at: string | Date = '2026-03-10T12:00:00') {
  await page.clock.setFixedTime(new Date(at));
  return open(page, path);
}
