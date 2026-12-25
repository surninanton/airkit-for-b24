import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Регрессии ревью (волна 1): Esc и слои, сброс формы настроек. */

test('настройки: «Отменить» восстанавливает выбранное радио и одноимённые чекбоксы, а не стирает их', async ({ page }) => {
  const { errors } = await open(page, '/screens.html#settings');
  const bar = page.locator('.b24-savebar');
  // сохранённое: runtime=night. Меняем на manual — панель появляется; «Отменить» возвращает night
  await page.locator('input[name="runtime"][value="manual"]').evaluate((i) => (i as HTMLInputElement).click());
  await expect(bar).toBeVisible();
  await bar.locator('[data-b24-settings-reset]').click();
  await expect(bar).toBeHidden();
  expect(await page.locator('input[name="runtime"][value="night"]').isChecked()).toBe(true);
  expect(await page.locator('input[name="runtime"][value="manual"]').isChecked()).toBe(false);
  expect(errors()).toEqual([]);
});

test('modal({ closable: false }) занимает слой: Esc не закрывает панель под ним', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    B.openSidePanel({ title: 'Панель под окном', content: 'текст' });
    B.modal({ title: 'Нельзя закрыть', content: 'ждите', closable: false, buttons: [{ text: 'Готово', value: 'ok', variant: 'primary' }] });
  });
  await expect(page.locator('.b24-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-modal')).toBeVisible();
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page.locator('.b24-modal')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-sidepanel')).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test('экран блокировки: Esc не закрывает панель, открытую до блокировки; фокус возвращается', async ({ page }) => {
  const { errors } = await open(page, '/screens.html#lock');
  await page.evaluate(() => (window as any).B24UI.openSidePanel({ title: 'Панель до блокировки', content: 'текст' }));
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await page.evaluate(() => (document.getElementById('lock-many') as HTMLButtonElement).click());
  const lock = page.locator('.b24-lock');
  await expect(lock).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-sidepanel')).toBeVisible();
  await expect(lock).toBeVisible();
  expect(errors()).toEqual([]);
});

test('планировщик: pointercancel и Esc отменяют выделение — окно новой встречи не открывается', async ({ page }) => {
  const { errors } = await open(page, '/scheduler.html');
  const sch = page.locator('.b24-scheduler');
  await sch.locator('.b24-segmented label', { hasText: 'День' }).click();
  const track = page.locator('.b24-scheduler__row[data-resource="u06"] .b24-scheduler__track');
  // к началу дня: там дорожка свободна, а прокрутка «к текущему времени» зависит от часа запуска
  await page.locator('.b24-scheduler__viewport').evaluate((el) => { el.scrollLeft = 0; });
  const tb = (await track.boundingBox())!;
  const vp = (await page.locator('.b24-scheduler__viewport').boundingBox())!;
  const y = tb.y + tb.height / 2;
  const busy = await page.locator('.b24-scheduler__row[data-resource="u06"] .b24-scheduler__event').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
  // свободный отрезок дорожки в видимой части вьюпорта (справа от колонки сотрудников); на телефоне окно узкое — отрезок короче
  const resW = await sch.evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--_res-w')) || 240);
  const drag = vp.width > 600 ? 120 : 50;
  const left = Math.max(tb.x, vp.x + resW) + 10;
  const limit = vp.x + vp.width - drag - 20;
  let x0 = left;
  while (busy.some(([a, b]) => x0 < b + 4 && x0 + drag + 20 > a - 4) && x0 < limit) x0 += 10;
  expect(x0, `нет свободного места на дорожке: ${JSON.stringify({ busy, left, limit })}`).toBeLessThanOrEqual(limit);
  // 1) pointercancel (браузер перехватил жест под скролл)
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + drag, y, { steps: 6 });
  await expect(page.locator('.b24-scheduler__selection')).toHaveCount(1);
  await track.evaluate((el) => el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })));
  await page.mouse.up();
  await expect(page.locator('.b24-scheduler__selection')).toHaveCount(0);
  await expect(page.locator('.b24-modal:visible')).toHaveCount(0);
  // 2) Esc во время выделения
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + drag, y, { steps: 6 });
  await expect(page.locator('.b24-scheduler__selection')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.b24-scheduler__selection')).toHaveCount(0);
  await expect(page.locator('.b24-modal:visible')).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test('safeHref: javascript: и data: не попадают в href; creditHtml и chart.format экранируются', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const out: Record<string, unknown> = {};
    out.js = B.safeHref('javascript:alert(1)');
    out.data = B.safeHref('data:text/html,hi');
    out.http = B.safeHref('https://example.com/a?b=1');
    out.rel = B.safeHref('/path#x');
    out.mail = B.safeHref('mailto:a@b.c');
    out.credit = B.creditHtml('<img src=x onerror=alert(1)>');
    const host = document.createElement('div'); document.body.append(host);
    B.createChart(host, { type: 'donut', labels: ['a'], series: [{ name: 's', data: [1] }], format: () => '<i>x</i>', legend: true });
    out.chartHasItalic = !!host.querySelector('i');
    out.chartText = host.textContent?.includes('<i>x</i>');
    host.remove();
    return out;
  });
  expect(r.js).toBe('');
  expect(r.data).toBe('');
  expect(r.http).toBe('https://example.com/a?b=1');
  expect(r.rel).toBe('/path#x');
  expect(r.mail).toBe('mailto:a@b.c');
  expect(String(r.credit)).not.toContain('<img');
  expect(r.chartHasItalic).toBe(false);
  expect(r.chartText).toBe(true);
  expect(errors()).toEqual([]);
});
