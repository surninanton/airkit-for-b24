import { test, expect } from '@playwright/test';
import { open, isMobile, openAt } from './helpers';

test('задачи в ленте: карточка задачи (как в чате задачи Б24) — заголовок, Статус / Постановщик / Исполнитель / Крайний срок, onTaskOpen, feed.update', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  if (isMobile(page)) await page.locator('.b24-chat-list__item').first().click();
  const urgent = page.locator('.b24-chat-msg[data-id="task-m1"] .b24-task-card');
  await expect(urgent).toHaveClass(/is-urgent/);
  await expect(urgent).toHaveClass(/is-overdue/);
  await expect(urgent.locator('.b24-task-card__title')).toHaveText('Пересчитать кассу перед закрытием смены');
  const props = urgent.locator('.b24-task-card__props');
  await expect(props).toContainText('Статус:В работе');
  await expect(props).toContainText('Постановщик:Мария Образцова');
  await expect(props).toContainText('Исполнитель:Иван Примеров');
  await expect(urgent.locator('.b24-task-card__value.is-overdue')).toContainText('просрочена');
  await expect(urgent.locator('.b24-task-progress')).toContainText('2 из 5');
  // под карточкой — сводка треда
  await expect(page.locator('.b24-chat-msg[data-id="task-m1"] .b24-chat-thread')).toBeVisible();
  const normal = page.locator('.b24-chat-msg[data-id="task-m2"] .b24-task-card');
  await expect(normal).not.toHaveClass(/is-urgent/);
  await expect(normal.locator('.b24-task-card__props')).toContainText('Должность:Повар');
  await expect(normal.locator('.b24-task-card__props')).toContainText('Взял:Пётр Тестов');
  await urgent.click();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['open:t1', 'discussion']);
  await page.keyboard.press('Escape');
  // обновление: взяли и выполнили пункт
  await page.evaluate(() => (window as any).__feed.update('task-m2', { attachments: [{ type: 'task', ...(window as any).__tasks[1], status: 'progress', progress: { done: 4, total: 6 } }] }));
  await expect(normal.locator('.b24-task-card__props')).toContainText('Статус:В работе');
  await expect(page.locator('.b24-chat-msg[data-id="task-m2"] .b24-task-progress')).toContainText('4 из 6');
  expect(errors()).toEqual([]);
});

test('раздел «Задачи» в чатах — чаты задач: строки; клик открывает обсуждение в этом же разделе, справа — детали задачи', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await list.getByRole('tab', { name: /Задачи/ }).click();
  await expect(list.locator('.b24-chat-list__group')).toHaveCount(0);
  await expect(list.locator('.b24-task-bar')).toHaveCount(0);
  const rows = list.locator('.b24-chat-list__item.is-taskchat');
  await expect(rows).toHaveCount(5);
  const t1 = list.locator('.b24-chat-list__item[data-id="t1"]');
  await expect(t1).toHaveClass(/is-overdue/);
  await expect(t1.locator('.b24-chat-list__name')).toHaveText('Пересчитать кассу перед закрытием смены');
  await expect(t1.locator('.b24-chat-list__preview')).toHaveText('Иван Примеров: Сейчас доснять');
  await expect(t1.locator('.b24-counter')).toHaveText('3');
  await expect(t1.locator('.b24-chat-list__taskflag')).toHaveText('просрочена');
  await expect(list.locator('.b24-chat-list__item[data-id="t3"] .b24-chat-list__preview')).toHaveText('Вы: Кто сегодня на смене?');
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toHaveClass(/is-closed/);
  // клик — обсуждение открывается как чат в этом же разделе, справа — детали задачи
  await t1.click();
  if (isMobile(page)) return;
  await expect(page.locator('.b24-task-panel')).toHaveCount(0);
  await expect(page.locator('#chat-name')).toHaveText('Пересчитать кассу перед закрытием смены');
  await expect(page.locator('#chat-feed .b24-chat-msg .b24-task-card')).toHaveCount(1);
  await expect(page.locator('#chat-feed .b24-chat-system--danger')).toContainText('Задача просрочена');
  const details = page.locator('#chat-aside .b24-task-details');
  await expect(details.locator('.b24-task-details__title')).toHaveText('Пересчитать кассу перед закрытием смены');
  await expect(details).toContainText(/Постановщик\s*МО\s*Мария Образцова/);
  await expect(details.locator('.b24-task__overdue')).toContainText('Просрочена на');
  await expect(details.locator('.b24-task-progress')).toContainText('2 из 5');
  await details.locator('[data-item="c4"]').check();
  await details.locator('[data-task-action="done"]').click();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['item:c4:true', 'details:done']);
  // «Открыть задачу» — слайдер
  // фото к пункту с needPhoto: обязательный без фото отметить нельзя, после загрузки — миниатюра и галочка доступна
  const c3 = details.locator('.b24-task__item[data-id="c3"]');
  await expect(c3.locator('input[type="checkbox"]')).toBeDisabled();
  await c3.locator('input[type="file"]').setInputFiles({ name: 'box.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') });
  await expect(c3.locator('.b24-task__thumb img')).toBeVisible();
  await expect(c3.locator('input[type="checkbox"]')).toBeEnabled();
  expect(await page.evaluate(() => (window as any).__task_calls)).toContain('details-photo:c3');
  // «Открыть задачу» — кнопка-значок в шапке деталей
  await expect(details.locator('.b24-task-details__head .b24-task-details__open')).toHaveAttribute('aria-label', 'Открыть задачу');
  await details.getByRole('button', { name: 'Открыть задачу' }).click();
  await expect(page.locator('.b24-task-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#task-open').click();
  await expect(page.locator('.b24-task-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  // обычный чат — снова карточка клиента
  await list.getByRole('tab', { name: /Чаты/ }).click();
  await list.locator('.b24-chat-list__item').first().click();
  await expect(page.locator('#chat-aside .b24-task-details')).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test('страница «Задачи» (отдельный пункт меню): шапка с «Новая задача ▾» и ролью, группы, свёрнутые «Выполненные», строки задач', async ({ page }) => {
  const { errors } = await openAt(page, '/tasks.html');
  const header = page.locator('.b24-page-header');
  await expect(header.locator('.b24-page-header__title')).toHaveText('Мои задачи');
  const list = page.locator('#task-list');
  const groups = list.locator('.b24-chat-list__group');
  await expect(groups).toHaveText([/Просрочено\s*1/, /Сегодня\s*2/, /Позже\s*1/, /Без срока\s*1/, /Выполненные\s*1/]);
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toBeHidden();
  // свёрнутая группа внизу карточки: не сплюснута — отступы симметричные, тап-зона ≥ 44px, подпись по центру
  const shut = groups.last();
  await expect(shut).toHaveClass(/is-collapsed/);
  const m = await shut.evaluate((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); const t = el.querySelector('span')!.getBoundingClientRect(); return { h: r.height, pt: s.paddingTop, pb: s.paddingBottom, off: Math.abs((t.top + t.bottom) / 2 - (r.top + r.bottom) / 2) }; });
  expect(m.h).toBeGreaterThanOrEqual(44);
  expect(m.pt).toBe(m.pb);
  expect(m.off).toBeLessThan(1.5);
  await shut.click();
  await expect(shut).not.toHaveClass(/is-collapsed/);
  expect(await shut.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(44);   // раскрытая — как раньше, заголовок над строками
  await expect(list.locator('.b24-chat-list__item[data-id="t5"]')).toBeVisible();
  const t1 = list.locator('.b24-chat-list__item[data-id="t1"]');
  await expect(t1).toHaveClass(/is-urgent/);
  await expect(t1.locator('.b24-chat-list__deadline')).toHaveClass(/is-overdue/);
  await expect(t1).toContainText('2/5');
  await expect(t1).toContainText('В работе');
  await expect(list.locator('.b24-chat-list__item[data-id="t2"]')).toContainText('Повар · Взял: Пётр Тестов');
  await header.getByRole('button', { name: 'Новая задача' }).click();
  await expect(page.locator('.b24-taskform')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-taskform')).toHaveCount(0);
  await header.getByRole('combobox', { name: 'Роль' }).selectOption('shift');
  await t1.click();
  await expect(page.locator('.b24-task-panel')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['create', 'role:shift', 'discussion']);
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

test('слайдер задачи (раскладка Б24): «Задача: Название», сведения, чек-лист, поля, фото, «Выполнено» неактивна до обязательного, действия, хронология, обсуждение', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  await page.evaluate(() => (window as any).__openTask('t1'));
  const panel = page.locator('.b24-task-panel');
  await expect(panel).toBeVisible();
  const task = panel.locator('.b24-task');
  await expect(task.locator('.b24-task__heading')).toHaveText('Задача: Пересчитать кассу перед закрытием смены');
  await expect(task.locator('.b24-task__mark')).toHaveCount(0);
  const info = task.locator('.b24-task__info');
  await expect(info).toContainText(/Постановщик.*Мария Образцова/);
  await expect(info).toContainText(/Исполнитель.*Иван Примеров/);
  await expect(info.locator('.b24-task__overdue')).toContainText('Просрочена на 2 часа');
  await expect(info).toContainText('Срочно');
  await expect(info).toContainText('ID: t1');
  // обсуждение — первая вкладка и открыта сразу
  await expect(task.getByRole('tab').first()).toHaveText(/Обсуждение/);
  await expect(task.getByRole('tab', { name: /Обсуждение/ })).toHaveAttribute('aria-selected', 'true');
  await expect(task.locator('.b24-task__discussion .b24-chat-msg')).toHaveCount(2);
  // кнопки: две основные, остальное в «•••»
  await expect(task.locator('.b24-task__buttons > .b24-btn')).toHaveCount(3);
  await expect(task.locator('.b24-task__more')).toBeVisible();
  const done = task.locator('.b24-task__foot [data-task-action="done"]');
  await expect(done).toBeDisabled();
  await expect(panel.locator('.b24-task__hint')).toContainText('обязательные пункты: 2');
  // чек-лист
  await task.locator('[data-item="c4"]').check();
  await expect(task.locator('.b24-task__item[data-id="c4"]')).toHaveClass(/is-done/);
  // обязательный пункт с «нужно фото» без фото отметить нельзя — сначала фото
  await expect(task.locator('[data-item="c3"]')).toBeDisabled();
  await task.locator('.b24-task__item[data-id="c3"] input[type=file]').setInputFiles({ name: 'box.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await expect(task.locator('.b24-task__item[data-id="c3"] .b24-task__thumb img')).toBeVisible();
  await expect(task.locator('[data-item="c3"]')).toBeEnabled();
  await task.locator('[data-item="c3"]').check();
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
  await expect(task.locator('.b24-task__heading')).toHaveText('Задача: Пересчитать кассу');
  // хронология
  await task.getByRole('tab', { name: 'Хронология' }).click();
  await expect(task.locator('.b24-task__history .b24-timeline__item')).toHaveCount(3);
  await expect(task.locator('.b24-task__history .b24-timeline__item').first()).toContainText('Вернул в работу');
  // действие с Promise: кнопка занята, затем статус обновлён
  await done.click();
  await expect(info.locator('.b24-task-status')).toHaveText('На проверке');
  await expect(task.locator('.b24-task__history .b24-timeline__item').first()).toContainText('Отправил на проверку');
  // обсуждение
  await task.getByRole('tab', { name: /Обсуждение/ }).click();
  await task.locator('.b24-task__discussion textarea').fill('Готово');
  await task.locator('.b24-task__discussion textarea').press('Enter');
  await expect(task.locator('.b24-task__discussion .b24-chat-msg')).toHaveCount(3);
  const calls = await page.evaluate(() => (window as any).__task_calls);
  expect(calls).toEqual(['discussion', 'item:c4:true', 'photo:c3', 'item:c3:true', 'field:cash:12500.5', 'result', 'title:Пересчитать кассу', 'action:done']);
  expect(errors()).toEqual([]);
});

test('раздел списка: свой emptyText; setEmptyText', async ({ page }) => {
  await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await page.evaluate(() => { (window as any).__tasks.length = 0; });
  await list.getByRole('tab', { name: /Задачи/ }).click();
  await expect(list.locator('.b24-chat-list__empty')).toHaveText('Обсуждений задач нет');
  await page.evaluate(() => (window as any).__list.setEmptyText('Ничего не найдено'));
  await expect(list.locator('.b24-chat-list__empty')).toHaveText('Ничего не найдено');
});

test('taskForm: проверка, исполнитель (человек / должность / на смене), срок кнопками, переключатели, оплата, чек-лист, «Из шаблона»', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  await page.evaluate(() => (window as any).__newTask());
  const dlg = page.getByRole('dialog', { name: 'Новая задача' });
  await dlg.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('Введите задачу');
  await dlg.getByPlaceholder('Что нужно сделать').fill('Помыть витрину');
  await dlg.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('Выберите, кому поставить задачу');
  // должность, затем «на смене»
  await dlg.getByRole('tab', { name: 'Должность' }).click();
  await dlg.getByRole('tab', { name: 'Кто на смене' }).click();
  await dlg.getByRole('radio', { name: 'Пётр Тестов' }).click();
  await expect(dlg.getByRole('radio', { name: 'Пётр Тестов' })).toHaveAttribute('aria-checked', 'true');
  // срок
  await dlg.getByRole('button', { name: 'Завтра' }).click();
  await expect(dlg.locator('.b24-task-form__time')).toHaveValue('10:00');
  await dlg.locator('.b24-task-form__switch', { hasText: 'Срочно' }).click();
  await dlg.locator('.b24-task-form__switch', { hasText: 'Нужно фото' }).click();
  await dlg.locator('.b24-field', { hasText: 'Оплата' }).locator('input').fill('150');
  // чек-лист: Enter — следующий пункт
  await dlg.getByRole('button', { name: 'Пункт' }).click();
  await dlg.getByRole('textbox', { name: 'Пункт' }).first().fill('Снять ценники');
  await dlg.getByRole('textbox', { name: 'Пункт' }).first().press('Enter');
  await dlg.getByRole('textbox', { name: 'Пункт' }).nth(1).fill('Протереть стекло');
  await dlg.getByRole('button', { name: 'Обязательный пункт' }).nth(1).click();
  await dlg.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(dlg).toBeHidden();
  const r = await page.evaluate(() => (window as any).__task_result);
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(10, 0, 0, 0);
  expect(r).toEqual({
    title: 'Помыть витрину', description: '', assignee: { type: 'user', id: '2', name: 'Пётр Тестов', fromShift: true }, deadline: tomorrow.getTime(),
    urgent: true, needPhoto: true, needReview: false, pay: 150,
    checklist: [{ text: 'Снять ценники' }, { text: 'Протереть стекло', required: true }], templateId: null,
  });
  // из шаблона
  await page.evaluate(() => (window as any).__newTask());
  const dlg2 = page.getByRole('dialog', { name: 'Новая задача' });
  await dlg2.getByRole('button', { name: 'Из шаблона' }).click();
  await page.getByRole('menuitem', { name: 'Закрытие смены' }).click();
  await expect(dlg2.getByPlaceholder('Что нужно сделать')).toHaveValue('Закрыть смену');
  await expect(dlg2.getByRole('textbox', { name: 'Пункт' })).toHaveCount(2);
  await dlg2.getByRole('button', { name: 'Без срока' }).click();
  // поля шаблона — заполнение: обязательное «Наличные в кассе» держит кнопку
  await dlg2.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(dlg2.locator('.b24-task-form__error')).toHaveText('Заполните обязательные поля');
  await dlg2.locator('input[data-code="cash"]').fill('100');
  await dlg2.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(dlg2).toBeHidden();
  const r2 = await page.evaluate(() => (window as any).__task_result);
  expect(r2.assignee).toEqual({ type: 'position', id: 'op', name: 'Оператор' });
  expect(r2.templateId).toBe('close');
  expect(r2.fields.map((f: any) => [f.code, f.value])).toEqual([['cash', 100], ['zphoto', null]]);
  expect(r2.deadline).toBeNull();
  expect(r2.urgent).toBe(true);
  expect(errors()).toEqual([]);
});

test('templateEditor: пункты и поля одним списком, повтор, срок, публикация в чат, удаление', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  await page.evaluate(() => (window as any).__newTemplate());
  const dlg = page.getByRole('dialog', { name: 'Новый шаблон задачи' });
  await dlg.getByRole('textbox', { name: /Название шаблона/ }).fill('Открытие смены');
  await dlg.getByPlaceholder('Что нужно сделать').fill('Открыть смену');
  await dlg.getByRole('button', { name: 'Поле ввода' }).click();
  await dlg.getByRole('textbox', { name: 'Подпись поля' }).fill('Размен в кассе');
  await dlg.getByRole('combobox', { name: 'Тип поля' }).selectOption('money');
  await dlg.getByRole('textbox', { name: 'Код поля' }).fill('change');
  await dlg.getByRole('button', { name: 'Пункт', exact: true }).click();
  await dlg.getByRole('textbox', { name: 'Пункт' }).fill('Включить свет');
  // пункт выше поля: Alt+↑ по ручке
  await dlg.locator('.b24-sortable__handle').nth(1).focus();
  await page.keyboard.press('Alt+ArrowUp');
  await dlg.getByRole('combobox', { name: 'Срок' }).selectOption('shiftEnd');
  await dlg.getByRole('combobox', { name: 'Повтор' }).selectOption('shiftStart');
  await dlg.getByRole('combobox', { name: 'Смена должности' }).selectOption('cash');
  await dlg.locator('.b24-task-form__switch', { hasText: 'Публиковать в чат' }).click();
  await dlg.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg).toBeHidden();
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r).toMatchObject({
    name: 'Открытие смены', title: 'Открыть смену', deadline: { type: 'shiftEnd' }, repeat: { type: 'shiftStart', positionId: 'cash' }, publishToChat: false,
    steps: [{ kind: 'item', text: 'Включить свет' }, { kind: 'field', label: 'Размен в кассе', type: 'money', code: 'change' }],
  });
  // правка: по дням недели, удаление
  await page.evaluate(() => (window as any).__newTemplate({ name: 'Уборка', title: 'Уборка зала', repeat: { type: 'weekdays', days: [1, 3], time: '21:00' } }));
  const dlg2 = page.getByRole('dialog', { name: 'Шаблон задачи' });
  await dlg2.getByRole('button', { name: 'Пт' }).click();
  await dlg2.getByRole('button', { name: 'Пн' }).click();
  await dlg2.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg2).toBeHidden();
  expect((await page.evaluate(() => (window as any).__task_result)).repeat).toEqual({ type: 'weekdays', days: [3, 5], time: '21:00' });
  await page.evaluate(() => (window as any).__newTemplate({ name: 'Уборка', title: 'Уборка зала' }));
  await page.getByRole('dialog', { name: 'Шаблон задачи' }).getByRole('button', { name: 'Удалить шаблон' }).click();
  await expect(page.getByRole('dialog', { name: 'Шаблон задачи' })).toBeHidden();
  expect(await page.evaluate(() => (window as any).__task_result)).toBe('deleted');
  expect(errors()).toEqual([]);
});

test('taskForm: shiftPositions — «Любой на смене · Должность» → { type: shift, id, name }; value при правке', async ({ page }) => {
  await open(page, '/chat.html?tasks');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    (window as any).__sp = B.taskForm({ shift: [{ id: '1', name: 'Иван Примеров' }], shiftPositions: [{ id: 'op', name: 'Оператор' }, { id: 'cur', name: 'Курьер' }], value: { title: 'Отвезти документы', assignee: { type: 'shift', id: 'cur', name: 'Курьер' } } });
  });
  const dlg = page.getByRole('dialog', { name: 'Задача' });
  await expect(dlg.getByRole('tab', { name: 'Кто на смене' })).toHaveAttribute('aria-selected', 'true');
  await expect(dlg.getByRole('radio', { name: 'Любой на смене · Курьер' })).toHaveAttribute('aria-checked', 'true');
  await expect(dlg.getByRole('radio', { name: 'Любой на смене', exact: true })).toHaveCount(0);
  await dlg.getByRole('radio', { name: 'Любой на смене · Оператор' }).click();
  await dlg.getByRole('button', { name: 'Сохранить' }).click();
  const r = await page.evaluate(() => (window as any).__sp);
  expect(r.assignee).toEqual({ type: 'shift', id: 'op', name: 'Оператор' });
  // без shiftPositions — один пункт, как раньше
  await page.evaluate(() => { (window as any).__sp2 = (window as any).B24UI.taskForm({ shift: [], value: { title: 'x', assignee: { type: 'shift' } } }); });
  const dlg2 = page.getByRole('dialog', { name: 'Задача' });
  await expect(dlg2.getByRole('radio', { name: 'Любой на смене', exact: true })).toHaveAttribute('aria-checked', 'true');
  await dlg2.getByRole('button', { name: 'Сохранить' }).click();
  expect((await page.evaluate(() => (window as any).__sp2)).assignee).toEqual({ type: 'shift' });
});

test('createTaskListBar: на узкой колонке чипы не переносятся — лишние в «Ещё ▾», выбранный спрятанный — на месте «Ещё»', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'tb-host';
    host.style.cssText = 'position:fixed;left:10px;top:10px;width:240px;z-index:9999;background:#fff';
    document.body.append(host);
    (window as any).__tb = [];
    (window as any).__tbh = (window as any).B24UI.createTaskListBar(host, { onChange: (id: string) => (window as any).__tb.push(id), create: { onClick: () => {} } });
  });
  const bar = page.locator('#tb-host .b24-task-bar__chips');
  const tops = await bar.locator('.b24-task-bar__chip:visible').evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLElement).offsetTop))]);
  expect(tops.length).toBe(1);
  const more = bar.locator('.b24-task-bar__more');
  await expect(more).toBeVisible();
  await expect(more).toHaveText('Ещё');
  await more.click();
  await page.getByRole('menuitemcheckbox', { name: 'Все' }).click();
  expect(await page.evaluate(() => (window as any).__tb)).toEqual(['all']);
  await expect(more).toHaveText('Все');
  await expect(more).toHaveClass(/is-active/);
  // шире — все видны, «Ещё» нет
  await page.evaluate(() => { document.getElementById('tb-host')!.style.width = '700px'; });
  await expect(more).toBeHidden();
  await expect(bar.getByRole('radio', { name: 'Все' })).toHaveAttribute('aria-checked', 'true');
});

test('полоса важного: «Всего N важных сообщений» над полосой при total > 1; без onImportantJump текст не кнопка', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'it-host';
    host.style.cssText = 'position:fixed;left:10px;top:200px;width:360px;z-index:9999;background:#fff';
    document.body.append(host);
    (window as any).__ic = (window as any).B24UI.createChatComposer(host, { onSend: () => {} });
    (window as any).__ic.setImportant({ id: 'a', author: 'Мария', text: 'Текст', color: 'blue', total: 3, more: 2 });
  });
  const host = page.locator('#it-host');
  await expect(host.locator('.b24-chat-composer__imp-total')).toHaveText('Всего 3 важных сообщения');
  await expect(host.locator('.b24-chat-composer__imp-more')).toHaveCount(0);
  await expect(host.locator('div.b24-chat-composer__imp-body')).toHaveCount(1);
  await page.evaluate(() => (window as any).__ic.setImportant({ id: 'a', text: 'x', total: 5 }));
  await expect(host.locator('.b24-chat-composer__imp-total')).toHaveText('Всего 5 важных сообщений');
  await page.evaluate(() => (window as any).__ic.setImportant({ id: 'a', text: 'x', total: 1 }));
  await expect(host.locator('.b24-chat-composer__imp-total')).toBeHidden();
  await page.evaluate(() => (window as any).__ic.setImportant(null));
  await expect(host.locator('.b24-chat-composer__important')).toBeHidden();
});

test('quickTaskForm: «+» в чатах задач — название, огонёк, исполнитель и срок во всплывающем выборе, чек-лист по кнопке, «Полная форма»', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await expect(page.locator('#task-quick')).toBeHidden();
  await list.getByRole('tab', { name: /Задачи/ }).click();
  await page.locator('#task-quick').click();
  const form = page.locator('.b24-quicktask');
  await expect(form.getByPlaceholder('Название задачи')).toBeFocused();
  await expect(form.locator('[data-row="assignee"] > span').last()).toHaveText('Иван Примеров');
  await expect(form.locator('[data-row="deadline"]')).toContainText('19:00');
  await form.getByRole('button', { name: 'Создать' }).click();
  await expect(form.locator('.b24-task-form__error')).toHaveText('Введите название задачи');
  await form.getByPlaceholder('Название задачи').fill('Проверить холодильник');
  await form.getByRole('button', { name: 'Срочно' }).click();
  // исполнитель: должность
  await form.locator('[data-row="assignee"]').click();
  const pop = page.locator('.b24-quicktask__pop');
  await pop.getByRole('tab', { name: 'Кто на смене' }).click();
  await pop.getByRole('radio', { name: 'Пётр Тестов' }).click();
  await expect(pop).toBeHidden();
  await expect(form.locator('[data-row="assignee"] > span').last()).toHaveText('Пётр Тестов');
  // срок: «Без срока»
  await form.locator('[data-row="deadline"]').click();
  await page.locator('.b24-quicktask__pop').getByRole('button', { name: 'Без срока' }).click();
  await expect(form.locator('[data-row="deadline"]')).toHaveText('Без срока');
  // чек-лист по кнопке: сразу пустой пункт
  await form.getByRole('button', { name: 'Чек-лист' }).click();
  await form.getByRole('textbox', { name: 'Пункт' }).fill('Температура +4');
  await form.locator('.b24-quicktask__chip[data-block="photo"]').click();
  await form.getByRole('button', { name: 'Создать' }).click();
  await expect(form).toBeHidden();
  expect(await page.evaluate(() => (window as any).__task_result)).toEqual({
    title: 'Проверить холодильник', description: '', assignee: { type: 'user', id: '2', name: 'Пётр Тестов', fromShift: true }, deadline: null,
    urgent: true, needPhoto: true, needReview: false, pay: null, checklist: [{ text: 'Температура +4' }], fields: [], templateId: null,
  });
  // «Полная форма» — слайдер openTaskForm с набранным
  await page.locator('#task-quick').click();
  await page.locator('.b24-quicktask').getByPlaceholder('Название задачи').fill('Из быстрой');
  await page.locator('.b24-quicktask').getByRole('button', { name: 'Полная форма' }).click();
  const full = page.locator('.b24-taskform');
  await expect(full.getByPlaceholder('Название задачи')).toHaveValue('Из быстрой');
  await full.getByRole('button', { name: 'Поставить задачу' }).click(); // это всё ещё создание, не правка
  await expect(full).toBeHidden();
  expect((await page.evaluate(() => (window as any).__task_result)).title).toBe('Из быстрой');
  expect(errors()).toEqual([]);
});

test('openTaskForm: полная форма в слайдере (как «Новая задача» Б24) — название, описание, Постановщик / Исполнитель / Срок, блоки, «Шаблоны ▾», «Поставить задачу»', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__fullTask());
  const form = page.locator('.b24-taskform');
  await expect(form.getByPlaceholder('Название задачи')).toBeFocused();
  await expect(form.locator('.b24-taskform__info')).toContainText(/Постановщик\s*МО\s*Мария Образцова/);
  await expect(form.locator('.b24-taskform__side')).toContainText('Здесь будет чат задачи');
  await form.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(form.locator('.b24-task-form__error')).toHaveText('Введите название задачи');
  // шаблон заполняет форму
  await form.getByRole('button', { name: 'Шаблоны' }).click();
  await page.getByRole('menuitem', { name: 'Приёмка овощей' }).click();
  await expect(form.getByPlaceholder('Название задачи')).toHaveValue('Принять поставку овощей');
  await expect(form.getByRole('textbox', { name: 'Пункт' })).toHaveCount(2);
  await expect(form.locator('[data-block="checklist"]')).toHaveAttribute('aria-pressed', 'true');
  await form.getByPlaceholder('Описание').fill('Склад, ворота 2');
  await form.getByRole('button', { name: 'Срочно' }).click();
  await form.locator('[data-block="review"]').click();
  // должность через всплывающий выбор
  await form.locator('[data-row="assignee"]').click();
  await page.locator('.b24-quicktask__pop').getByRole('tab', { name: 'Должность' }).click();
  await page.locator('.b24-quicktask__pop').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Повар', exact: true }).click();
  await expect(form.locator('[data-row="assignee"]')).toContainText('Должность: Повар');
  await form.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(form).toHaveCount(0);
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r).toMatchObject({ title: 'Принять поставку овощей', description: 'Склад, ворота 2', assignee: { type: 'position', id: 'cook', name: 'Повар' }, urgent: true, needReview: true, templateId: 'veg', checklist: [{ text: 'Проверить накладную', required: true }, { text: 'Взвесить', needPhoto: true }] });
  // правка: тот же слайдер с value, «Сохранить»; отмена — null
  await page.evaluate(() => (window as any).__fullTask({ title: 'Обновить ценники', assignee: { type: 'user', id: '3', name: 'Анна Выдумкина' } }));
  await expect(form.getByRole('button', { name: 'Сохранить' })).toBeVisible();
  await form.getByRole('button', { name: 'Отмена' }).click();
  await expect(form).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__task_result)).toBeNull();
  expect(errors()).toEqual([]);
});

test('quickTaskForm: «Из шаблона ▾» заполняет форму, поля шаблона — заполнение значений (fieldsMode по умолчанию); с fieldsMode: edit — редактор, поле можно добавить руками', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__quickTask());
  const form = page.locator('.b24-quicktask');
  await expect(form.locator('.b24-quicktask__fields')).toBeHidden();
  await form.locator('[data-tpl]').click();
  await page.getByRole('menuitem', { name: 'Закрытие смены' }).click();
  await expect(form.locator('.b24-quicktask__title')).toHaveValue('Закрыть смену');
  const fields = form.locator('.b24-quicktask__fields');
  await expect(fields).toBeVisible();
  await expect(fields).toHaveClass(/is-fill/);
  await expect(fields.locator('.b24-task-form__step.is-field')).toHaveCount(0);
  await expect(fields.locator('.b24-task-fields-input .b24-field')).toHaveCount(2);
  await expect(form.locator('[data-tpl] span')).toHaveText('Закрытие смены');
  await fields.locator('input[data-code="cash"]').fill('1500');
  await form.getByRole('button', { name: 'Создать' }).click();
  await expect(form).toBeHidden();
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r.templateId).toBe('close');
  expect(r.fields).toEqual([
    { code: 'cash', label: 'Наличные в кассе, ₽', type: 'money', required: true, value: 1500 },
    { code: 'zphoto', label: 'Фото Z-отчёта', type: 'photo', value: null },
  ]);
  // fieldsMode: 'edit' — как раньше: редактор полей, своё поле без кода → f3
  await page.evaluate(() => { const B = (window as any).B24UI; (window as any).__taskForm = B.quickTaskForm({ requireAssignee: false, fieldsMode: 'edit', templates: [{ id: 'close', name: 'Закрытие смены', data: { title: 'Закрыть смену', fields: [{ code: 'cash', label: 'Наличные в кассе, ₽', type: 'money', required: true }, { code: 'zphoto', label: 'Фото Z-отчёта', type: 'photo' }] } }] }).then((d: any) => { (window as any).__task_result = d; }); });
  const form2 = page.locator('.b24-quicktask');
  await form2.locator('[data-tpl]').click();
  await page.getByRole('menuitem', { name: 'Закрытие смены' }).click();
  const fields2 = form2.locator('.b24-quicktask__fields');
  await expect(fields2.locator('.b24-task-form__step.is-field')).toHaveCount(2);
  await expect(fields2.locator('.b24-task-form__code').first()).toHaveValue('cash');
  await fields2.getByRole('button', { name: 'Поле ввода' }).click();
  await fields2.locator('.b24-task-form__step.is-field').nth(2).locator('input[aria-label="Подпись поля"]').fill('Комментарий');
  await form2.getByRole('button', { name: 'Создать' }).click();
  await expect(form2).toBeHidden();
  const r2 = await page.evaluate(() => (window as any).__task_result);
  expect(r2.fields).toEqual([
    { code: 'cash', label: 'Наличные в кассе, ₽', type: 'money', required: true },
    { code: 'zphoto', label: 'Фото Z-отчёта', type: 'photo' },
    { code: 'f3', label: 'Комментарий', type: 'text' },
  ]);
  expect(errors()).toEqual([]);
});
