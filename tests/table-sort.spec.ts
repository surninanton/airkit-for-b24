import { test, expect } from '@playwright/test';
import { open } from './helpers';

/** Сортировка таблиц: деньги и единицы — число, даты и время — дата, пустые в конец при любом направлении. */
test('data-b24-sortable: «1 990 ₽» после «615 ₽», даты dd.mm HH:MM по времени, время HH:MM, пустые всегда в конце; sortKey экспортирован', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.innerHTML = `<div class="b24-table-wrap"><table id="ts" class="b24-table" data-b24-sortable>
      <thead><tr><th aria-sort="none">Сумма</th><th aria-sort="none">Дата</th><th aria-sort="none">Время</th><th aria-sort="none" data-sort-empty="natural">Статус</th></tr></thead>
      <tbody>
        <tr data-id="a"><td>1 990 ₽</td><td>15.11 18:27</td><td>18:27</td><td>Готов</td></tr>
        <tr data-id="b"><td>615 ₽</td><td>09.12</td><td>9:05</td><td>—</td></tr>
        <tr data-id="c"><td>—</td><td></td><td>—</td><td>В пути</td></tr>
        <tr data-id="d"><td>12 350,50 ₽</td><td>01.01.2025 23:59</td><td>00:10</td><td>Готов</td></tr>
        <tr data-id="e"><td>-5%</td><td>2025-06-01T08:00</td><td>12:00:30</td><td></td></tr>
      </tbody></table></div>`;
    document.querySelector('.b24-page-header')!.after(box);
    (window as any).B24UI.init(box);
  });
  const t = page.locator('#ts');
  const ids = () => t.locator('tbody tr').evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset.id));
  const th = (i: number) => t.locator('thead th').nth(i);

  await th(0).click();   // ↑: -5% · 615 · 1 990 · 12 350,50 · пусто
  expect(await ids()).toEqual(['e', 'b', 'a', 'd', 'c']);
  await th(0).click();   // ↓: 12 350,50 · 1 990 · 615 · -5% · пусто (пустые всё равно в конце)
  expect(await ids()).toEqual(['d', 'a', 'b', 'e', 'c']);

  await th(1).click();   // даты ↑: 01.01.2025 · 2025-06-01 · 15.11 (тек. год) · 09.12 (тек. год) · пусто
  expect(await ids()).toEqual(['d', 'e', 'a', 'b', 'c']);
  await th(1).click();
  expect(await ids()).toEqual(['b', 'a', 'e', 'd', 'c']);

  await th(2).click();   // время ↑: 00:10 · 9:05 · 12:00:30 · 18:27 · пусто
  expect(await ids()).toEqual(['d', 'b', 'e', 'a', 'c']);

  await th(3).click();   // текст, data-sort-empty="natural": пустые — наименьшие, идут первыми при ↑
  expect(await ids()).toEqual(['b', 'e', 'c', 'd', 'a']);   // равные ключи — в прежнем порядке (сортировка стабильна)
  await th(3).click();   // ↓: Готов · Готов · В пути · пусто · пусто
  expect(await ids()).toEqual(['d', 'a', 'c', 'b', 'e']);

  const keys = await page.evaluate(() => {
    const k = (window as any).B24UI.sortKey as (s: string) => { kind: number; num: number };
    return [k('1 990 ₽'), k('от 100 000'), k('99+'), k('v2.1.3').kind, k('+7 912 000-00-00').kind, k('12,5 ч').num, k('09:05').num, k('').kind];
  });
  expect(keys[0]).toEqual({ kind: 0, num: 1990, text: '1 990 ₽' });
  expect(keys[1].num).toBe(100000);
  expect(keys[2].num).toBe(99);
  expect(keys[3]).toBe(2);
  expect(keys[4]).toBe(2);
  expect(keys[5]).toBe(12.5);
  expect(keys[6]).toBe(9 * 3600 + 5 * 60);
  expect(keys[7]).toBe(3);
  expect(errors()).toEqual([]);
});
