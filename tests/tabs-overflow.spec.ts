import { test, expect, devices } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Вкладки: по вертикали не прокручиваются (подчёркивание активной не выступает за контейнер), по горизонтали — прокрутка;
 * в композере на телефоне длинные вкладки с многоточием, «Шаблоны ▾» прилипает к правому краю. */

test('вкладки без вертикальной прокрутки, подчёркивание на линии; композер на iPhone: многоточие и прилипшая «Шаблоны ▾»', async ({ page, browser }) => {
  const { errors } = await open(page, '/forms.html');
  const r = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('.b24-tabs')).map((t) => {
    const active = t.querySelector<HTMLElement>('.b24-tabs__item.is-active, .b24-tabs__item[aria-selected="true"]');
    const after = active ? getComputedStyle(active, '::after') : null;
    return { oy: getComputedStyle(t).overflowY, vScroll: t.scrollHeight - t.clientHeight, underline: after ? after.bottom : null, shadow: getComputedStyle(t).boxShadow !== 'none' };
  }));
  expect(r.length).toBeGreaterThan(0);
  for (const t of r) { expect(t.oy).toBe('hidden'); expect(t.vScroll).toBeLessThanOrEqual(0); }
  expect(r.some((t) => t.shadow)).toBe(true);
  expect(errors()).toEqual([]);
  test.skip(isMobile(page), 'эмуляция iPhone — один прогон');
  const ctx = await browser.newContext({ ...devices['iPhone 13'], baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  await p.goto('/forms.html');
  const tabs = p.locator('#demo-composer .b24-tabs');
  await expect(tabs).toBeVisible();
  // добавляем вкладку-шаблон с длинным названием перед «Шаблоны ▾», как в карточке заказа pizzairoll
  await p.evaluate(() => {
    const tabs = document.querySelector('#demo-composer .b24-tabs')!;
    const menu = tabs.querySelector('[data-b24-composer-menu]')!;
    const b = document.createElement('button'); b.className = 'b24-tabs__item'; b.setAttribute('data-b24-composer-tab', 'tpl:1'); b.textContent = 'Компенсация клиенту по рекламации';
    tabs.insertBefore(b, menu);
  });
  const g = await tabs.evaluate((t) => {
    const items = Array.from(t.querySelectorAll<HTMLElement>('.b24-tabs__item'));
    const long = items.find((b) => b.textContent!.startsWith('Компенсация'))!;
    const menu = t.querySelector<HTMLElement>('[data-b24-composer-menu]')!;
    const tr = t.getBoundingClientRect(), mr = menu.getBoundingClientRect();
    return {
      vScroll: t.scrollHeight - t.clientHeight, hScroll: t.scrollWidth > t.clientWidth, scrollLeft: t.scrollLeft,
      longTruncated: long.scrollWidth > long.clientWidth + 1, longOverflow: getComputedStyle(long).textOverflow,
      menuVisible: mr.right <= tr.right + 0.5 && mr.left >= tr.left && mr.width > 40, menuSticky: getComputedStyle(menu).position,
      first: items[0].textContent, firstTruncated: items[0].scrollWidth > items[0].clientWidth + 1,
    };
  });
  expect(g.vScroll).toBeLessThanOrEqual(0);
  expect(g.scrollLeft).toBe(0);
  expect(g.longTruncated).toBe(true); expect(g.longOverflow).toBe('ellipsis');
  expect(g.firstTruncated).toBe(false);          // «Комментарий» целиком
  expect(g.menuSticky).toBe('sticky'); expect(g.menuVisible).toBe(true);   // «Шаблоны ▾» видна без прокрутки
  // меню работает и из прилипшей кнопки
  await p.locator('#demo-composer [data-b24-composer-menu]').click();
  await expect(p.locator('.b24-context-menu')).toBeVisible();
  await ctx.close();
});
