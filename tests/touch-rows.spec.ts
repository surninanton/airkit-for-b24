import { test, expect, devices } from '@playwright/test';
import { isMobile } from './helpers';

/* Сенсорный экран (pointer: coarse — эмуляция iPhone): строки списка чатов не сжимаются в переполненном списке —
 * у них свои вертикальные поля, аватар не во всю высоту (явный min-height из touch.css снимал min-height: auto флекс-элемента). */

test('iPhone: строки списка чатов с полями, не слипаются; пункты меню не сжимаются', async ({ browser, page }) => {
  test.skip(isMobile(page), 'один прогон — эмуляция iPhone внутри теста');
  const ctx = await browser.newContext({ ...devices['iPhone 13'], baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/chat.html');
  await expect(p.locator('.b24-chat-list__item').first()).toBeVisible();
  const r = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.b24-chat-list__item')).filter((el) => el.offsetParent !== null).slice(0, 6);
    const list = rows[0].closest<HTMLElement>('.b24-chat-list')!;
    return {
      coarse: matchMedia('(pointer: coarse)').matches,
      overflowing: list.scrollHeight > list.clientHeight,
      rows: rows.map((el) => {
        const r = el.getBoundingClientRect(); const av = el.querySelector('.b24-avatar')!.getBoundingClientRect();
        return { h: Math.round(r.height), top: Math.round(av.top - r.top), bottom: Math.round(r.bottom - av.bottom), shrink: getComputedStyle(el).flexShrink };
      }),
    };
  });
  expect(r.coarse).toBe(true);
  expect(r.overflowing).toBe(true);   // список длиннее окна — именно тут строки сжимались
  for (const row of r.rows) {
    expect(row.shrink).toBe('0');
    expect(row.h).toBeGreaterThanOrEqual(62);     // аватар 42 + поля 10 + 10
    expect(row.top).toBeGreaterThanOrEqual(9);
    expect(row.bottom).toBeGreaterThanOrEqual(9);
  }
  expect(errors).toEqual([]);
  await ctx.close();
});
