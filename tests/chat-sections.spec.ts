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
    await expect(page.locator('#chat .b24-chat-list__item')).toHaveCount(2);
    await expect(page.locator('#chat .b24-chat-list__item').first()).toContainText('Мария Образцова');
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
});
