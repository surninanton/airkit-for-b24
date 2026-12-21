import { test, expect } from '@playwright/test';
import { open } from './helpers';

const calls = (page) => page.evaluate(() => (window as any).__nset_calls as string[]);

test('настройки уведомлений: из «•••» центра; таблица тип × канал, группы, заблокированные и «скоро», «Не беспокоить», тихие часы, Сохранить', async ({ page }, info) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => (window as any).__openBell());
  await page.locator('.b24-notify-panel .b24-notify__more').click();
  await page.getByRole('menuitem', { name: 'Настройки уведомлений' }).click();
  const panel = page.locator('.b24-nset-panel');
  await expect(panel.locator('.b24-sidepanel__title')).toHaveText('Настройки уведомлений');
  await expect(panel.locator('.b24-nset__group')).toHaveText(['Чаты', 'Задачи', 'Касса и заказы']);
  await expect(panel.locator('.b24-nset__row')).toHaveCount(7);
  const cell = (type: string, ch: string) => panel.locator(`input[data-type="${type}"][data-channel="${ch}"]`);
  await expect(cell('msg', 'center')).toBeChecked();
  await expect(cell('msg', 'telegram')).not.toBeChecked();
  // заблокированная ячейка с подсказкой
  await expect(cell('important', 'center')).toBeDisabled();
  await expect(cell('important', 'center')).toBeChecked();
  await expect(panel.locator('tr[data-type="important"] td[data-channel="center"]')).toHaveAttribute('title', /всегда приходят в центр/);
  // канал «скоро» выключен целиком
  await expect(cell('msg', 'app')).toBeDisabled();
  await expect(cell('msg', 'app')).not.toBeChecked();
  if (info.project.name === 'mobile') {
    await expect(panel.locator('thead')).toBeHidden();
    await expect(panel.locator('tr[data-type="msg"] td[data-channel="app"]')).toHaveAttribute('data-label', 'В приложении · скоро');
  } else {
    await expect(panel.locator('thead th[data-channel="app"] .b24-nset__soon')).toHaveText('скоро');
    await expect(panel.locator('thead th').first()).toHaveCSS('position', 'sticky');
  }
  // переключатель — onChange
  await panel.locator('tr[data-type="msg"] td[data-channel="telegram"] .b24-switch').click();
  await expect(cell('msg', 'telegram')).toBeChecked();
  expect(await calls(page)).toContain('change:msg:telegram:true');
  // «Не беспокоить» приглушает звук и всплывающие
  await panel.locator('label:has([data-nset="dnd"])').click();
  expect(await calls(page)).toContain('dnd:true');
  await expect(panel.locator('td[data-channel="sound"]').first()).toHaveClass(/is-muted/);
  await expect(panel.locator('td[data-channel="center"]').first()).not.toHaveClass(/is-muted/);
  // тихие часы
  await panel.locator('label:has([data-nset="quiet"])').click();
  expect(await calls(page)).toContain('quiet:true:22:00-08:00');
  // Сохранить — состояние уходит в onSave, слайдер закрывается
  await panel.locator('[data-nset="save"]').click();
  await expect(panel).toHaveCount(0);
  expect(await calls(page)).toContain('save');
  // при повторном открытии — сохранённые значения
  await page.evaluate(() => (window as any).__openNotifySettings());
  await expect(page.locator('.b24-nset-panel input[data-type="msg"][data-channel="telegram"]')).toBeChecked();
  await expect(page.locator('.b24-nset-panel [data-nset="dnd"]')).toBeChecked();
  expect(errors()).toEqual([]);
});

test('настройки уведомлений: автосохранение без onSave — «Закрыть»; Отмена не сохраняет', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => (window as any).__openNotifySettings());
  let panel = page.locator('.b24-nset-panel');
  await panel.locator('tr[data-type="order"] td[data-channel="sound"] .b24-switch').click();
  await panel.locator('[data-nset="cancel"]').click();
  await expect(panel).toHaveCount(0);
  await page.evaluate(() => (window as any).__openNotifySettings());
  await expect(page.locator('.b24-nset-panel input[data-type="order"][data-channel="sound"]')).toBeChecked();
  await page.locator('.b24-nset-panel [data-nset="cancel"]').click();
  await expect(panel).toHaveCount(0);
  await page.evaluate(() => (window as any).__openNotifySettings('auto'));
  panel = page.locator('.b24-nset-panel');
  await expect(panel.locator('[data-nset="save"]')).toHaveCount(0);
  await panel.locator('tr[data-type="cash"] td[data-channel="popup"] .b24-switch').click();
  expect(await calls(page)).toContain('change:cash:popup:true');
  await panel.locator('[data-nset="close"]').click();
  await expect(panel).toHaveCount(0);
  expect(errors()).toEqual([]);
});
