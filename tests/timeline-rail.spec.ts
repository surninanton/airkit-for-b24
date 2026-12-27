import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Рельса ленты — отрезками между значками: выше первого значка и ниже последнего её нет,
 * разделитель-«пилюля» до первого события — без линии, между событиями — с линией. */

const seg = (sel: string, pseudo: '::before' | '::after') => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); return el ? getComputedStyle(el, ${JSON.stringify(pseudo)}).display : 'none-el'; })()`;

test('лента: рельса от первого значка до последнего, без хвостов сверху и снизу', async ({ page }) => {
  const { errors } = await open(page, '/forms.html');
  const tl = page.locator('#demo-timeline');
  await expect(tl).toBeVisible();
  const r = await page.evaluate(() => {
    const tl = document.getElementById('demo-timeline')!;
    const kids = Array.from(tl.children) as HTMLElement[];
    const items = kids.filter((k) => k.classList.contains('b24-timeline__item'));
    const dividers = kids.filter((k) => k.classList.contains('b24-timeline__divider'));
    const d = (el: Element, p: string) => getComputedStyle(el, p).display;
    const first = items[0], last = items[items.length - 1];
    const firstIcon = first.querySelector('.b24-timeline__icon')!.getBoundingClientRect();
    const lastIcon = last.querySelector('.b24-timeline__icon')!.getBoundingClientRect();
    // верх верхнего отрезка у первого события с рельсой — центр его значка; низ нижнего у последнего — центр значка
    const firstRailTop = first.getBoundingClientRect().top + 23;
    const lastRailBottom = last.getBoundingClientRect().top + 23;
    return {
      n: items.length,
      firstUp: d(first, '::before'), firstDown: d(first, '::after'),
      lastUp: d(last, '::before'), lastDown: d(last, '::after'),
      midUp: items.length > 2 ? d(items[1], '::before') : 'n/a', midDown: items.length > 2 ? d(items[1], '::after') : 'n/a',
      // разделитель до первого события — без линии, разделитель между событиями — с линией
      leadDivider: dividers[0] && kids.indexOf(dividers[0]) < kids.indexOf(first) ? d(dividers[0], '::before') : 'n/a',
      midDivider: dividers.find((x) => kids.indexOf(x) > kids.indexOf(first) && kids.indexOf(x) < kids.indexOf(last)) ? d(dividers.find((x) => kids.indexOf(x) > kids.indexOf(first) && kids.indexOf(x) < kids.indexOf(last))!, '::before') : 'n/a',
      firstCentered: Math.abs(firstIcon.top + firstIcon.height / 2 - firstRailTop) < 1,
      lastCentered: Math.abs(lastIcon.top + lastIcon.height / 2 - lastRailBottom) < 1,
    };
  });
  expect(r.n).toBeGreaterThanOrEqual(3);
  expect(r.firstUp).toBe('none'); expect(r.firstDown).toBe('block');
  expect(r.lastUp).toBe('block'); expect(r.lastDown).toBe('none');
  expect(r.midUp).toBe('block'); expect(r.midDown).toBe('block');
  expect(r.leadDivider).toBe('none');
  expect(r.midDivider).toBe('block');
  expect(r.firstCentered).toBe(true); expect(r.lastCentered).toBe(true);
  expect(errors()).toEqual([]);
});

test('лента в карточке: композер со значком — начало рельсы, последнее событие — конец; одно событие — без рельсы', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  const tl = page.locator('#order-timeline');
  await expect(tl).toBeVisible();
  expect(await page.evaluate(seg('#order-timeline .b24-timeline__composer', '::before'))).toBe('none');
  expect(await page.evaluate(seg('#order-timeline .b24-timeline__composer', '::after'))).toBe('block');
  expect(await page.evaluate(seg('#order-timeline .b24-timeline__item:last-of-type', '::after'))).toBe('none');
  // одно событие без соседей — ни одного отрезка
  const single = await page.evaluate(() => {
    const host = document.createElement('div'); host.className = 'b24-timeline b24-timeline--light';
    host.innerHTML = '<div class="b24-timeline__divider"><span>Сегодня</span></div><div class="b24-timeline__item"><span class="b24-timeline__icon"></span><div class="b24-timeline__card">x</div></div><div class="b24-timeline__divider"><span>Вчера</span></div>';
    document.body.append(host);
    const d = (el: Element, p: string) => getComputedStyle(el, p).display;
    const item = host.querySelector('.b24-timeline__item')!;
    const r = [d(item, '::before'), d(item, '::after'), ...Array.from(host.querySelectorAll('.b24-timeline__divider')).map((x) => d(x, '::before'))];
    host.remove();
    return r;
  });
  expect(single).toEqual(['none', 'none', 'none', 'none']);
});
