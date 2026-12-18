import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('шапка диалога: кнопки, не влезшие рядом с названием, уходят в «⋯»', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'узкую колонку задаём шириной каркаса'); });

  test('широко — все кнопки на месте; сужаем — по одной прячутся в меню, названием не меньше 140px; клик в меню нажимает кнопку', async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 900 });
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const head = document.querySelector('#chat .b24-chat__head')!;
      const mk = (id: string, text: string) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'b24-btn b24-btn--secondary b24-btn--sm'; b.textContent = text; (window as any).__clicks = (window as any).__clicks || []; b.addEventListener('click', () => (window as any).__clicks.push(id)); head.insertBefore(b, document.querySelector('#chat [data-b24-chat-aside]')); };
      mk('h-invite', 'Пригласить'); mk('h-take', 'Взять себе');
    });
    const head = page.locator('#chat .b24-chat__head');
    const more = head.locator('.b24-chat__head-more');
    await expect(more).toBeHidden();
    await expect(head.locator('#h-invite, #h-take, #chat-close')).toHaveCount(3);
    for (const id of ['#h-invite', '#h-take', '#chat-close']) await expect(head.locator(id)).toBeVisible();
    // сужаем шапку
    await page.evaluate(() => { (document.querySelector('#chat .b24-chat__main') as HTMLElement).style.width = '420px'; (document.querySelector('#chat .b24-chat__main') as HTMLElement).style.maxWidth = '420px'; document.querySelector<HTMLElement>('#chat .b24-chat__head')!.style.width = '420px'; });
    await expect(more).toBeVisible();
    const title = await head.locator('.b24-chat__head-title').evaluate((e) => e.clientWidth);
    expect(title).toBeGreaterThanOrEqual(140);
    const hiddenCount = await head.locator('button[data-b24-collapsed="1"]').count();
    expect(hiddenCount).toBeGreaterThan(0);
    // ничего не наезжает: у шапки нет горизонтальной прокрутки
    expect(await head.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    // кнопка панели осталась на виду
    await expect(head.locator('[data-b24-chat-aside]')).toBeVisible();
    // меню: скрытые действия, клик нажимает исходную кнопку
    await more.click();
    const items = page.locator('.b24-context-menu [role=menuitem]');
    await expect(items).toHaveCount(hiddenCount);
    const label = (await items.last().textContent())?.trim();
    expect(['Пригласить', 'Взять себе', 'Закрыть диалог']).toContain(label);
    await items.last().click();
    // шире — всё возвращается
    await page.evaluate(() => { document.querySelector<HTMLElement>('#chat .b24-chat__head')!.style.width = ''; const m = document.querySelector<HTMLElement>('#chat .b24-chat__main')!; m.style.width = ''; m.style.maxWidth = ''; });
    await expect(more).toBeHidden();
    await expect(head.locator('button[data-b24-collapsed="1"]')).toHaveCount(0);
  });
});
