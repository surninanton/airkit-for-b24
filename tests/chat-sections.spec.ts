import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('разделы списка чатов', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне список открывается отдельно'); });

  test('«Чаты 2 | Треды 17»: бейджи, переключение, onSectionChange, setSectionCount, 0 — бейдж скрыт', async ({ page }) => {
    await open(page, '/chat.html?sections');
    const bar = page.locator('#chat .b24-chat-sections');
    await expect(bar.getByRole('tab')).toHaveText(['Чаты2', 'Треды17']);
    await expect(bar.getByRole('tab', { name: /Чаты/ })).toHaveAttribute('aria-selected', 'true');
    // бейдж красный, как счётчик непрочитанного
    const bg = await bar.locator('.b24-counter').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bg).not.toBe('rgba(0, 0, 0, 0)');
    await bar.getByRole('tab', { name: /Треды/ }).click();
    await expect(bar.getByRole('tab', { name: /Треды/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#chat .b24-chat-list__item')).toHaveCount(3);
    await expect(page.locator('#chat .b24-chat-list__item').first()).toContainText('Акция на ролл');
    // клавиатура: ← возвращает «Чаты»
    await bar.getByRole('tab', { name: /Треды/ }).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(bar.getByRole('tab', { name: /Чаты/ })).toHaveAttribute('aria-selected', 'true');
    // счётчик: обновить и обнулить
    await page.evaluate(() => (window as any).__list.setSectionCount('threads', 5));
    await expect(bar.getByRole('tab', { name: /Треды/ }).locator('.b24-counter')).toHaveText('5');
    await page.evaluate(() => (window as any).__list.setSectionCount('threads', 0));
    await expect(bar.getByRole('tab', { name: /Треды/ }).locator('.b24-counter')).toHaveCount(0);
    await page.evaluate(() => (window as any).__list.setSectionCount('threads', 120));
    await expect(bar.getByRole('tab', { name: /Треды/ }).locator('.b24-counter')).toHaveText('99+');
  });

  test('без sections переключателя нет', async ({ page }) => {
    await open(page, '/chat.html');
    await expect(page.locator('#chat .b24-chat-sections')).toBeHidden();
  });

  test('строка треда: исходное жирным, «где», последний ответ, до 3 аватарок, @ и счётчик, приглушённый тред', async ({ page }) => {
    await open(page, '/chat.html?sections');
    await page.locator('#chat .b24-chat-sections').getByRole('tab', { name: /Треды/ }).click();
    const rows = page.locator('#chat .b24-chat-list__item.is-thread');
    await expect(rows).toHaveCount(3);
    const r1 = rows.nth(0);
    await expect(r1.locator('.b24-chat-list__root')).toHaveText('Акция на ролл «Филадельфия» до пятницы');
    expect(await r1.locator('.b24-chat-list__root').evaluate((e) => Number(getComputedStyle(e).fontWeight))).toBeGreaterThanOrEqual(600);
    await expect(r1.locator('.b24-chat-list__where')).toHaveText('в «Новости»');
    await expect(r1.locator('.b24-chat-list__preview')).toHaveText('Мария: ок, сделаю');
    await expect(r1.locator('.b24-chat-list__people .b24-avatar')).toHaveCount(3);
    await expect(r1.locator('.b24-chat-list__mention')).toHaveText('@');
    await expect(r1.locator('.b24-counter')).toHaveText('3');
    await expect(r1.locator('.b24-chat-list__time')).toBeVisible();
    // без аватара чата-родителя — значок треда; без @ и участников — их нет; muted
    const r3 = rows.nth(2);
    await expect(r3.locator('.b24-chat-list__threadico')).toHaveCount(1);
    await expect(r3.locator('.b24-chat-list__mention, .b24-chat-list__people')).toHaveCount(0);
    await expect(r3).toHaveClass(/is-muted/);
    await expect(rows.nth(1).locator('.b24-chat-list__mention')).toHaveCount(0);
    // строка обрезается многоточием, не растягивая список
    expect(await page.locator('#chat .b24-chat__list').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    // клик выбирает тред, update меняет счётчик
    await r1.click();
    await expect(r1).toHaveClass(/is-active/);
    await page.evaluate(() => (window as any).__list.update('th1', { thread: { root: 'Акция', unread: 0 } }));
    await expect(page.locator('#chat .b24-chat-list__item[data-id="th1"] .b24-counter')).toHaveCount(0);
  });
});
