import { expect, type Page } from '@playwright/test';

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
