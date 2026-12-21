import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test('задачи в ленте: плашка (срочная / обычная), исполнитель, должность и «Взял», срок, прогресс, onTaskOpen, feed.update', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  if (isMobile(page)) await page.locator('.b24-chat-list__item').first().click();
  const urgent = page.locator('.b24-chat-msg[data-id="task-m1"] .b24-task-card');
  await expect(urgent).toHaveClass(/is-urgent/);
  await expect(urgent).toHaveClass(/is-overdue/);
  await expect(urgent).toContainText('Срочная задача');
  await expect(urgent).toContainText('Исполнитель: Иван Примеров');
  await expect(urgent.locator('.b24-task-card__deadline')).toContainText('сегодня');
  await expect(urgent.locator('.b24-task-card__deadline')).toContainText('просрочена');
  await expect(urgent.locator('.b24-task-status')).toHaveText('В работе');
  await expect(urgent.locator('.b24-task-progress')).toContainText('2 из 5');
  // под плашкой — сводка треда
  await expect(page.locator('.b24-chat-msg[data-id="task-m1"] .b24-chat-thread')).toBeVisible();
  const normal = page.locator('.b24-chat-msg[data-id="task-m2"] .b24-task-card');
  await expect(normal).not.toHaveClass(/is-urgent/);
  await expect(normal).toContainText('Должность: Повар · Взял: Пётр Тестов');
  await urgent.click();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['open:t1']);
  // обновление: взяли и выполнили пункт
  await page.evaluate(() => (window as any).__feed.update('task-m2', { attachments: [{ type: 'task', ...(window as any).__tasks[1], status: 'progress', progress: { done: 4, total: 6 } }] }));
  await expect(normal.locator('.b24-task-status')).toHaveText('В работе');
  await expect(page.locator('.b24-chat-msg[data-id="task-m2"] .b24-task-progress')).toContainText('4 из 6');
  expect(errors()).toEqual([]);
});

test('раздел «Задачи» в списке: группы, свёрнутые «Выполненные», строки, фильтр-чипы, «Новая задача ▾»', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await list.getByRole('tab', { name: /Задачи/ }).click();
  const groups = list.locator('.b24-chat-list__group');
  await expect(groups).toHaveText([/Просрочено\s*1/, /Сегодня\s*1/, /Позже\s*1/, /Без срока\s*1/, /Выполненные\s*1/]);
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toBeHidden();
  await groups.last().click();
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toBeVisible();
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toHaveClass(/is-closed/);
  const t1 = list.locator('.b24-chat-list__item[data-id="t1"]');
  await expect(t1).toHaveClass(/is-urgent/);
  await expect(t1.locator('.b24-chat-list__deadline')).toHaveClass(/is-overdue/);
  await expect(t1).toContainText('2/5');
  await expect(t1).toContainText('В работе');
  await expect(list.locator('.b24-chat-list__item[data-id="t2"]')).toContainText('Повар · Взял: Пётр Тестов');
  await expect(list.locator('.b24-chat-list__item[data-id="t3"] .b24-chat-list__deadline')).toHaveText('завтра');
  // чипы и создание
  await list.getByRole('radio', { name: 'Смена' }).click();
  await expect(list.getByRole('radio', { name: 'Смена' })).toHaveAttribute('aria-checked', 'true');
  await list.getByRole('button', { name: 'Новая задача' }).click();
  await list.getByRole('button', { name: 'Варианты создания' }).click();
  await page.getByRole('menuitem', { name: 'Из шаблона…' }).click();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['filter:shift', 'create', 'template']);
  // в «Чатах» панели задач нет
  await list.getByRole('tab', { name: /Чаты/ }).click();
  await expect(list.locator('.b24-task-bar')).toBeHidden();
  expect(errors()).toEqual([]);
});

test('taskListItems: порядок групп, срочные первыми; formatTaskDeadline', async ({ page }) => {
  await open(page, '/chat.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const now = new Date(2026, 11, 21, 12, 0);
    const at = (d: number, hh: number) => new Date(2026, 11, d, hh, 0).getTime();
    const rows = B.taskListItems([
      { id: 'a', title: 'a', status: 'new', deadline: at(21, 18) },
      { id: 'b', title: 'b', status: 'new', urgent: true, deadline: at(21, 19) },
      { id: 'c', title: 'c', status: 'done', deadline: at(20, 10) },
      { id: 'd', title: 'd', status: 'progress', deadline: at(21, 10) },
      { id: 'e', title: 'e', status: 'new' },
      { id: 'f', title: 'f', status: 'new', deadline: at(24, 10) },
    ], { now });
    return { rows: rows.map((x: any) => `${x.id}:${x.group}`), dl: [B.formatTaskDeadline(at(21, 18), now), B.formatTaskDeadline(at(22, 9), now), B.formatTaskDeadline(at(24, 10), now)] };
  });
  expect(r.rows).toEqual(['d:Просрочено', 'b:Сегодня', 'a:Сегодня', 'f:Позже', 'e:Без срока', 'c:Выполненные']);
  expect(r.dl).toEqual(['сегодня 18:00', 'завтра 09:00', '24 декабря 10:00']);
});

test('слайдер задачи: шапка, чек-лист, поля, фото, «Выполнено» неактивна до обязательного, действия, хронология, обсуждение', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  await page.evaluate(() => (window as any).__openTask('t1'));
  const panel = page.locator('.b24-task-panel');
  await expect(panel).toBeVisible();
  const task = panel.locator('.b24-task');
  await expect(task.locator('.b24-task__title')).toHaveText('Пересчитать кассу перед закрытием смены');
  await expect(task.locator('.b24-task__head')).toContainText('Срочно');
  await expect(task.locator('.b24-task__head')).toContainText('Исполнитель: Иван Примеров');
  await expect(task.locator('.b24-task__head')).toContainText('Поставил: Мария Образцова');
  const done = panel.locator('.b24-sidepanel__footer [data-action="done"]');
  await expect(done).toBeDisabled();
  await expect(panel.locator('.b24-task__hint')).toContainText('обязательные пункты: 2');
  // чек-лист
  await task.locator('[data-item="c4"]').check();
  await expect(task.locator('.b24-task__item[data-id="c4"]')).toHaveClass(/is-done/);
  await task.locator('[data-item="c3"]').check();
  await task.locator('.b24-task__item[data-id="c3"] input[type=file]').setInputFiles({ name: 'box.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await expect(task.locator('.b24-task__item[data-id="c3"] .b24-task__thumb img')).toBeVisible();
  await expect(panel.locator('.b24-task__hint')).not.toContainText('обязательные пункты');
  // поле «деньги»: задержка, затем onFieldChange
  await task.locator('input[data-code="cash"]').fill('12 500,50');
  await expect.poll(() => page.evaluate(() => (window as any).__task_calls.filter((x: string) => x.startsWith('field:')))).toEqual(['field:cash:12500.5']);
  await expect(task.locator('input[data-code="cash"]')).toHaveValue('12 500,50');
  // ошибка поля
  await page.evaluate(() => (window as any).__ts.setFieldError('cash', 'Не сходится с отчётом'));
  await expect(task.locator('.b24-field[data-code="cash"] .b24-field__error')).toHaveText('Не сходится с отчётом');
  await expect(done).toBeDisabled();
  await page.evaluate(() => (window as any).__ts.setFieldError('cash', null));
  // фото результата
  await task.locator('.b24-task__photos input[type=file]').setInputFiles({ name: 'r.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await expect(done).toBeEnabled();
  await expect(panel.locator('.b24-task__hint')).toHaveCount(0);
  // заголовок
  await task.locator('.b24-task__title-edit').click();
  await task.locator('.b24-task__title-input').fill('Пересчитать кассу');
  await task.locator('.b24-task__title-input').press('Enter');
  await expect(task.locator('.b24-task__title')).toHaveText('Пересчитать кассу');
  // хронология
  await expect(task.locator('.b24-task__history .b24-timeline__item')).toHaveCount(3);
  await expect(task.locator('.b24-task__history .b24-timeline__item').first()).toContainText('Вернул в работу');
  // действие с Promise: кнопка занята, затем статус обновлён
  await done.click();
  await expect(task.locator('.b24-task-status')).toHaveText('На проверке');
  await expect(task.locator('.b24-task__history .b24-timeline__item').first()).toContainText('Отправил на проверку');
  // обсуждение
  await task.getByRole('tab', { name: /Обсуждение/ }).click();
  await expect(task.locator('.b24-task__discussion .b24-chat-msg')).toHaveCount(2);
  await task.locator('.b24-task__discussion textarea').fill('Готово');
  await task.locator('.b24-task__discussion textarea').press('Enter');
  await expect(task.locator('.b24-task__discussion .b24-chat-msg')).toHaveCount(3);
  const calls = await page.evaluate(() => (window as any).__task_calls);
  expect(calls).toEqual(['item:c4:true', 'item:c3:true', 'photo:c3', 'field:cash:12500.5', 'result', 'title:Пересчитать кассу', 'action:done', 'discussion']);
  expect(errors()).toEqual([]);
});

test('раздел списка: свой emptyText; setEmptyText', async ({ page }) => {
  await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await page.evaluate(() => { (window as any).__tasks.length = 0; });
  await list.getByRole('tab', { name: /Задачи/ }).click();
  await expect(list.locator('.b24-chat-list__empty')).toHaveText('Задач нет');
  await page.evaluate(() => (window as any).__list.setEmptyText('Ничего не найдено'));
  await expect(list.locator('.b24-chat-list__empty')).toHaveText('Ничего не найдено');
});
