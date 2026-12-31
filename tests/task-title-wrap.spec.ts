import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Название задачи в формах — одна строка по смыслу, но длинное переносится и поле растёт по содержимому
 * (заявка pizzairoll: однострочный input обрезал длинное название). Enter не вставляет перенос, переносы из буфера — пробелы. */

const LONG = 'Проверить и переоформить все накладные по поставке овощей за декабрь, сверить с актами приёмки и отправить скан в бухгалтерию до конца смены';

test('openTaskForm: длинное название переносится, поле растёт; Enter не делает перенос, вставка с переносами — в одну строку', async ({ page }) => {
  await open(page, '/tasks.html');
  await page.evaluate((title) => { void (window as any).B24UI.openTaskForm({ value: { title } }); }, LONG);   // промис — до закрытия формы
  const form = page.locator('.b24-taskform');
  const title = form.getByPlaceholder('Название задачи');
  await expect(title).toBeVisible();
  expect(await title.evaluate((el) => el.tagName)).toBe('TEXTAREA');
  await expect(title).toHaveValue(LONG);
  await expect(title).toHaveAttribute('maxlength', '255');
  const tall = await title.evaluate((el) => ({ h: el.clientHeight, sh: el.scrollHeight, line: parseFloat(getComputedStyle(el).lineHeight) }));
  expect(tall.h).toBeGreaterThan(tall.line * 1.8);          // минимум две строки
  expect(tall.sh).toBeLessThanOrEqual(tall.h + 1);           // без внутренней прокрутки
  // короткое — одна строка
  await title.fill('Коротко');
  const short = await title.evaluate((el) => el.clientHeight);
  expect(short).toBeLessThan(tall.line * 1.8);
  // Enter — не перенос (в слайдере — фокус в описание)
  await title.press('End');
  await title.press('Enter');
  await expect(title).toHaveValue('Коротко');
  await expect(form.locator('.b24-taskform__desc')).toBeFocused();
  // вставка с переносами строк — пробелы
  await title.focus();
  await title.evaluate((el: HTMLTextAreaElement) => { el.value = 'Первая\nвторая\r\n  третья'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(title).toHaveValue('Первая вторая третья');
  await page.keyboard.press('Escape');
});

test('taskForm и templateEditor: название — поле кита в одну строку, при длинном тексте растёт', async ({ page }) => {
  await open(page, '/tasks.html');
  await page.evaluate(() => { (window as any).__p = (window as any).B24UI.taskForm({ shift: [], value: { title: 'Отвезти документы' } }); });
  const title = page.locator('.b24-modal .b24-taskform__title-in');
  await expect(title).toBeVisible();
  expect(await title.evaluate((el) => el.tagName)).toBe('TEXTAREA');
  const one = await title.evaluate((el) => el.getBoundingClientRect().height);
  const inputH = await page.locator('.b24-modal .b24-textarea').first().evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--_h')) || 0);
  if (inputH) expect(Math.round(one)).toBe(Math.round(inputH));   // как обычный .b24-input
  await title.fill(LONG);
  const many = await title.evaluate((el) => ({ h: el.getBoundingClientRect().height, sh: el.scrollHeight, ch: el.clientHeight }));
  expect(many.h).toBeGreaterThan(one + 12);   // хотя бы на строку выше
  expect(many.sh).toBeLessThanOrEqual(many.ch + 1);
  await title.press('Enter');
  await expect(title).toHaveValue(LONG);
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-modal')).toHaveCount(0);
  // редактор шаблона — то же поле
  await page.evaluate(() => { (window as any).__t = (window as any).B24UI.templateEditor({ shift: [], value: { name: 'Шаблон', title: 'Принять поставку' } }); });
  const tTitle = page.locator('.b24-modal .b24-taskform__title-in');
  await expect(tTitle).toBeVisible();
  await expect(tTitle).toHaveValue('Принять поставку');
  await page.keyboard.press('Escape');
});

test('quickTaskForm: название — textarea, Enter по-прежнему создаёт задачу', async ({ page }) => {
  await open(page, '/chat.html?tasks');
  await page.locator('#chat-list').getByRole('tab', { name: /Задачи/ }).click();
  await page.locator('#task-quick').click();
  const form = page.locator('.b24-quicktask');
  const title = form.getByPlaceholder('Название задачи');
  await expect(title).toBeFocused();
  expect(await title.evaluate((el) => el.tagName)).toBe('TEXTAREA');
  await title.fill(LONG);
  const m = await title.evaluate((el) => ({ h: el.clientHeight, sh: el.scrollHeight, line: parseFloat(getComputedStyle(el).lineHeight) }));
  expect(m.h).toBeGreaterThan(m.line * 1.8);
  expect(m.sh).toBeLessThanOrEqual(m.h + 1);
  await title.press('Enter');
  await expect(form).toHaveCount(0);   // Enter = «Создать»
});
