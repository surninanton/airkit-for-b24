import { test, expect } from '@playwright/test';
import { open, isMobile, nativeSelect } from './helpers';

/* Рекламации в задачах: поля «список» и «срок действия», бейдж, согласование (approval / approve / reject), связи и телефон клиента */

test('слайдер: бейдж у названия, «Связано» (клик и tel:), «Согласование», поля select (сегменты / список) и term, approve', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__openTask('t6'));
  const task = page.locator('.b24-task-panel .b24-task');
  await expect(task).toBeVisible();
  const badge = task.locator('.b24-task__heading .b24-task-badge');
  await expect(badge).toHaveText('Рекламация');
  await expect(badge).toHaveAttribute('style', /e5483f/);
  const status = task.locator('.b24-task__info .b24-task-status');
  await expect(status).toHaveText('На согласовании');
  await expect(status).toHaveClass(/b24-badge--purple/);
  // связи: заказ / диалог / звонок кнопками, телефон — ссылка tel:
  const links = task.locator('.b24-task__links .b24-task__link');
  await expect(links).toHaveCount(4);
  await expect(links.nth(0)).toHaveText('Заказ №9064');
  await links.nth(0).click();
  await expect(links.nth(3)).toHaveAttribute('href', 'tel:+79170004455');
  await expect(links.nth(3)).toHaveText('+7 (917) 000-44-55');
  // согласование: правило и «ждёт»
  const appr = task.locator('.b24-task__approval');
  await expect(appr.locator('.b24-task__approval-rule')).toHaveText('Скидка > 10% — согласует: Администратор, Управляющий');
  await expect(appr.locator('.b24-task__approval-state')).toHaveText('Ждёт согласования');
  await expect(appr).toHaveAttribute('data-approval', 'pending');
  // select ≤ 4 — сегменты; > 4 — выпадающий список; значение — value варианта
  const kind = task.locator('.b24-task__select[data-code="kind"]');
  await expect(kind.locator('input:checked')).toHaveValue('discount');
  await task.locator('.b24-task__select[data-code="discount"] label', { hasText: '10%' }).click();
  await expect(task.locator('.b24-task__select[data-code="discount"] input:checked')).toHaveValue('10');
  const reason = task.locator('select[data-code="reason"]');
  await expect(reason).toHaveValue('cold');
  await expect(reason.locator('option')).toHaveCount(6);
  await reason.selectOption('late');
  // срок действия: «До использования» → объект; «До даты» → дата в YYYY-MM-DD
  const term = task.locator('.b24-field[data-code="term"]');
  await expect(term.locator('.b24-task__termdate')).toBeHidden();
  await term.locator('label', { hasText: 'До использования' }).click();
  await term.locator('label', { hasText: 'До даты' }).click();
  const date = term.locator('.b24-task__termdate');
  await expect(date).toBeVisible();
  await date.fill('25.01.2027');
  await date.press('Tab');
  await expect.poll(() => page.evaluate(() => (window as any).__task_calls.filter((x: string) => x.startsWith('field:') || x.startsWith('link:')))).toEqual([
    'link:order:9064', 'field:discount:10', 'field:reason:late', 'field:term:{"mode":"until_used"}', 'field:term:null', 'field:term:{"mode":"date","date":"2027-01-25"}',
  ]);
  // кнопки согласования: «Согласовать» primary первой; после — статус и «Согласовал»
  const approve = task.locator('.b24-task__foot [data-task-action="approve"]');
  await expect(approve).toHaveClass(/b24-btn--primary/);
  await expect(task.locator('.b24-task__foot [data-task-action="reject"]')).toHaveText('Не согласовать');
  await approve.click();
  await expect(status).toHaveText('Новая');
  await expect(appr.locator('.b24-task__approval-state')).toContainText('Согласовал: Мария Образцова');
  await expect(appr).toHaveAttribute('data-approval', 'approved');
  await task.getByRole('tab', { name: 'Хронология' }).click();
  await expect(task.locator('.b24-task__history .b24-timeline__item').first()).toContainText('Согласовал');
  // только чтение: значения текстом — «до 25.01.2027», подпись варианта
  await page.evaluate(() => { const h = (window as any).__ts; h.setTask({ fields: h.getTask().fields.map((f: any) => ({ ...f, disabled: true })) }); });
  await expect(task.locator('.b24-task__fieldtext[data-code="term"]')).toHaveText('до 25.01.2027');
  await expect(task.locator('.b24-task__fieldtext[data-code="kind"]')).toHaveText('Скидка на следующий заказ');
  await expect(task.locator('.b24-task__fieldtext[data-code="reason"]')).toHaveText('Опоздание');
  expect(errors()).toEqual([]);
});

test('список и лента: бейдж у названия, строка «На согласовании»; детали задачи — бейдж, «Связано», «Согласование», approve / reject', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?tasks');
  const list = page.locator('#chat-list');
  await list.getByRole('tab', { name: /Задачи/ }).click();
  const row = list.locator('.b24-chat-list__item[data-id="t6"]');
  await expect(row.locator('.b24-task-badge')).toHaveText('Рекламация');
  await expect(row.locator('.b24-chat-list__name')).toHaveText('Рекламация: заказ №9064');
  await row.click();
  if (isMobile(page)) return;
  await expect(page.locator('#chat-feed .b24-task-card .b24-task-badge')).toHaveText('Рекламация');
  await expect(page.locator('#chat-feed .b24-task-card')).toContainText('На согласовании');
  const details = page.locator('#chat-aside .b24-task-details');
  await expect(details.locator('.b24-task-details__title .b24-task-badge')).toHaveText('Рекламация');
  await expect(details.locator('.b24-task__links .b24-task__link')).toHaveCount(4);
  await details.locator('.b24-task__link[data-link-type="dialog"]').click();
  await expect(details.locator('.b24-task__approval-rule')).toContainText('Скидка > 10%');
  await expect(details.locator('[data-task-action="approve"]')).toHaveText('Согласовать');
  await details.locator('[data-task-action="reject"]').click();
  expect(await page.evaluate(() => (window as any).__task_calls)).toEqual(['details-link:dialog:d12', 'details:reject']);
  expect(errors()).toEqual([]);
});

test('форма с карточки заказа (fieldsMode: edit): init с бейджем, связями, телефоном, templateId и полями с вариантами; варианты правятся; результат как есть', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__claimForm(false, 'edit'));
  const form = page.locator('.b24-taskform');
  await expect(form.locator('.b24-quicktask__badge .b24-task-badge')).toHaveText('Рекламация');
  await expect(form.getByPlaceholder('Название задачи')).toHaveValue('Рекламация: заказ №9064');
  const links = form.locator('.b24-quicktask__linksrow .b24-task__link');
  await expect(links).toHaveCount(4);
  await expect(links.nth(3)).toHaveAttribute('href', 'tel:+79170004455');
  await expect(form.getByRole('button', { name: 'Поставить задачу' })).toBeVisible(); // editing: false — создание, хоть название и заполнено
  const fields = form.locator('.b24-quicktask__fields');
  await expect(fields).toBeVisible();
  await expect(fields.locator('.b24-task-form__step.is-field')).toHaveCount(4);
  const items = fields.locator('.b24-sortable__item');
  await expect(items.nth(0).locator('.b24-task-form__opt')).toHaveCount(4);
  await expect(nativeSelect(items.nth(0), 'Тип поля')).toHaveValue('select');
  // «Скидка»: добавить вариант 40%
  await items.nth(1).getByRole('button', { name: 'Вариант', exact: true }).click();
  const newOpt = items.nth(1).locator('.b24-task-form__opt').nth(3);
  await expect(newOpt.getByRole('textbox', { name: 'Подпись варианта' })).toBeFocused();
  await newOpt.getByRole('textbox', { name: 'Подпись варианта' }).fill('40%');
  await newOpt.getByRole('textbox', { name: 'Значение варианта' }).fill('40');
  // порядок: 40% выше 30%
  await newOpt.getByRole('button', { name: 'Выше' }).click();
  // срок: только «до использования»
  const termItem = items.nth(3);
  await expect(nativeSelect(termItem, 'Тип поля')).toHaveValue('term');
  await termItem.locator('.b24-task-form__mode', { hasText: 'До даты' }).click();
  await form.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(form).toHaveCount(0);
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r).toMatchObject({
    title: 'Рекламация: заказ №9064', templateId: 'claim', badge: { text: 'Рекламация', color: '#e5483f' }, clientPhone: '+79170004455',
    links: [{ type: 'order', id: '9064', title: 'Заказ №9064' }, { type: 'dialog', id: 'd12', title: 'Диалог: Гульнара Шакирова' }, { type: 'call', id: 'c77', title: 'Звонок 14:02' }],
    assignee: { type: 'position', id: 'mgr', name: 'Управляющий' },
  });
  expect(r.fields.map((f: any) => f.code)).toEqual(['kind', 'discount', 'reason', 'term']);
  expect(r.fields[0]).toEqual({ code: 'kind', label: 'Что делаем', type: 'select', required: true, options: [{ value: 'promo', label: 'Промокод' }, { value: 'redelivery', label: 'Довоз' }, { value: 'refund', label: 'Возврат денег' }, { value: 'discount', label: 'Скидка на следующий заказ' }] });
  expect(r.fields[1].options).toEqual([{ value: '10', label: '10%' }, { value: '20', label: '20%' }, { value: '40', label: '40%' }, { value: '30', label: '30%' }]);
  expect(r.fields[3]).toEqual({ code: 'term', label: 'Срок действия', type: 'term', required: true, modes: ['until_used'] });
  // быстрая форма — то же: бейдж, «Связано», результат с init
  await page.evaluate(() => (window as any).__claimForm(true, 'edit'));
  const quick = page.locator('.b24-quicktask');
  await expect(quick.locator('.b24-quicktask__badge .b24-task-badge')).toHaveText('Рекламация');
  await expect(quick.locator('.b24-quicktask__linksrow .b24-task__link')).toHaveCount(4);
  await quick.getByRole('button', { name: 'Создать' }).click();
  await expect(quick).toBeHidden();
  const q = await page.evaluate(() => (window as any).__task_result);
  expect(q.links).toHaveLength(3);
  expect(q.badge).toEqual({ text: 'Рекламация', color: '#e5483f' });
  expect(q.fields).toHaveLength(4);
  expect(errors()).toEqual([]);
});

test('постановка из шаблона — поля заполняют, а не правят: select / term / number / photo сразу вводом, обязательные держат «Поставить», в результате value; «Из шаблона» переключает в заполнение', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__claimForm());
  const form = page.locator('.b24-taskform');
  const fields = form.locator('.b24-quicktask__fields');
  await expect(fields).toBeVisible();
  await expect(fields).toHaveClass(/is-fill/);
  await expect(fields.locator('.b24-task-form__step')).toHaveCount(0);           // редактора структуры нет
  await expect(fields.getByRole('button', { name: 'Поле ввода' })).toHaveCount(0);
  await expect(form.locator('[data-block="fields"]')).toBeHidden();                 // и кнопок-блоков «Поля ввода» тоже
  await expect(form.locator('.b24-taskform__tool', { hasText: 'Поля ввода' })).toBeHidden();
  const input = fields.locator('.b24-task-fields-input');
  await expect(input.locator('.b24-field')).toHaveCount(4);
  await expect(input.locator('.b24-field[data-code="kind"] .b24-task__select input')).toHaveCount(4);
  await expect(input.locator('select[data-code="reason"] option')).toHaveCount(6);
  // обязательные пустые — не поставить: ошибка у формы и у полей
  await form.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(form.locator('.b24-task-form__error')).toHaveText('Заполните обязательные поля');
  await expect(input.locator('.b24-field--error')).toHaveCount(3);
  await expect(input.locator('.b24-field[data-code="kind"] .b24-field__error')).toHaveText('Заполните поле');
  await expect(input.locator('.b24-field[data-code="reason"]')).not.toHaveClass(/b24-field--error/);
  await input.locator('.b24-field[data-code="kind"] label', { hasText: 'Промокод' }).click();
  await expect(input.locator('.b24-field[data-code="kind"]')).not.toHaveClass(/b24-field--error/);
  await input.locator('.b24-field[data-code="discount"] label', { hasText: '20%' }).click();
  await input.locator('select[data-code="reason"]').selectOption('cold');
  await input.locator('.b24-field[data-code="term"] label', { hasText: 'До даты' }).click();
  const date = input.locator('.b24-task__termdate');
  await expect(date).toBeVisible();
  await date.fill('25.01.2027');
  await date.press('Tab');
  await form.getByRole('button', { name: 'Поставить задачу' }).click();
  await expect(form).toHaveCount(0);
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r.templateId).toBe('claim');
  expect(r.fields).toEqual([
    { code: 'kind', label: 'Что делаем', type: 'select', required: true, options: [{ value: 'promo', label: 'Промокод' }, { value: 'redelivery', label: 'Довоз' }, { value: 'refund', label: 'Возврат денег' }, { value: 'discount', label: 'Скидка на следующий заказ' }], value: 'promo' },
    { code: 'discount', label: 'Скидка', type: 'select', required: true, options: [{ value: '10', label: '10%' }, { value: '20', label: '20%' }, { value: '30', label: '30%' }], value: '20' },
    { code: 'reason', label: 'Причина', type: 'select', options: [{ value: 'late', label: 'Опоздание' }, { value: 'cold', label: 'Холодная пицца' }, { value: 'wrong', label: 'Перепутали заказ' }, { value: 'quality', label: 'Качество' }, { value: 'other', label: 'Другое' }], value: 'cold' },
    { code: 'term', label: 'Срок действия', type: 'term', required: true, modes: ['date', 'until_used'], value: { mode: 'date', date: '2027-01-25' } },
  ]);
  // быстрая форма: то же заполнение; «До использования» и число
  await page.evaluate(() => (window as any).__claimForm(true));
  const quick = page.locator('.b24-quicktask');
  await expect(quick.locator('.b24-quicktask__fields')).toHaveClass(/is-fill/);
  await expect(quick.locator('[data-block="fields"]')).toBeHidden();
  await quick.locator('.b24-field[data-code="kind"] label', { hasText: 'Довоз' }).click();
  await quick.locator('.b24-field[data-code="discount"] label', { hasText: '10%' }).click();
  await quick.locator('.b24-field[data-code="term"] label', { hasText: 'До использования' }).click();
  await quick.getByRole('button', { name: 'Создать' }).click();
  await expect(quick).toBeHidden();
  const q = await page.evaluate(() => (window as any).__task_result);
  expect(q.fields.map((f: any) => f.value)).toEqual(['redelivery', '10', null, { mode: 'until_used' }]);
  // без шаблона — редактор полей; выбор шаблона в форме переключает блок в заполнение (money — инпут, photo — «можно прикрепить позже»)
  await page.evaluate(() => (window as any).__quickTask());
  const quick2 = page.locator('.b24-quicktask');
  await expect(quick2.locator('[data-block="fields"]')).toBeVisible();
  await quick2.locator('[data-tpl]').click();
  await page.getByRole('menuitem', { name: 'Закрытие смены' }).click();
  await expect(quick2.locator('.b24-quicktask__fields')).toHaveClass(/is-fill/);
  await expect(quick2.locator('[data-block="fields"]')).toBeHidden();
  const cash = quick2.locator('input[data-code="cash"]');
  await expect(cash).toBeVisible();
  await expect(quick2.locator('.b24-field[data-code="zphoto"] input[type="file"]')).toHaveCount(1);
  await expect(quick2.locator('.b24-field[data-code="zphoto"]')).toContainText('Можно прикрепить позже');
  await cash.fill('1,2,3');
  await expect(quick2.locator('.b24-field[data-code="cash"]')).toHaveClass(/b24-field--error/);
  await cash.fill('12 500,50');
  await expect(quick2.locator('.b24-field[data-code="cash"]')).not.toHaveClass(/b24-field--error/);
  await quick2.locator('.b24-field[data-code="zphoto"] input[type="file"]').setInputFiles({ name: 'z.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await expect(quick2.locator('.b24-field[data-code="zphoto"] .b24-task__thumb img')).toBeVisible();
  await quick2.getByRole('button', { name: 'Создать' }).click();
  await expect(quick2).toBeHidden();
  const z = await page.evaluate(() => { const r = (window as any).__task_result; return { templateId: r.templateId, fields: r.fields.map((f: any) => ({ code: f.code, type: f.type, value: f.value instanceof File ? 'File' : f.value })) }; });
  expect(z).toEqual({ templateId: 'close', fields: [{ code: 'cash', type: 'money', value: 12500.5 }, { code: 'zphoto', type: 'photo', value: 'File' }] });
  // окно taskForm: блок заполнения при templateId, обязательное держит кнопку
  await page.evaluate(() => { const B = (window as any).B24UI; (window as any).__tf = B.taskForm({ requireAssignee: false, value: { title: 'Рекламация', templateId: 'claim', fields: (window as any).__claimFields.slice(0, 1) } }).then((d: any) => { (window as any).__task_result = d; }); });
  const dlg = page.getByRole('dialog', { name: 'Задача' });
  await expect(dlg.locator('.b24-task-fields-input .b24-field')).toHaveCount(1);
  await dlg.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('Заполните обязательные поля');
  await dlg.locator('.b24-field[data-code="kind"] label', { hasText: 'Возврат денег' }).click();
  await dlg.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dlg).toBeHidden();
  expect((await page.evaluate(() => (window as any).__task_result)).fields[0].value).toBe('refund');
  expect(errors()).toEqual([]);
});

test('templateEditor: типы «Список» (варианты: подпись, значение, порядок, удалить) и «Срок действия» (режимы), бейдж с цветом, секция «Согласование»; проверки', async ({ page }) => {
  const { errors } = await open(page, '/tasks.html');
  await page.evaluate(() => (window as any).__newTemplate());
  const dlg = page.getByRole('dialog', { name: 'Новый шаблон задачи' });
  await dlg.getByRole('textbox', { name: /Название шаблона/ }).fill('Опрос гостя');
  await dlg.getByPlaceholder('Что нужно сделать').fill('Спросить гостя');
  // бейдж: текст и цвет из палитры, превью
  await dlg.getByRole('textbox', { name: 'Текст бейджа' }).fill('Опрос');
  await dlg.locator('.b24-colors__swatch', { has: page.locator('input[value="#853af5"]') }).click();
  await expect(dlg.getByRole('radio', { name: '#853af5' })).toBeChecked();
  await expect(dlg.locator('.b24-task-form__badgepreview .b24-task-badge')).toHaveText('Опрос');
  // поле «Список»: сразу одна пустая строка вариантов
  await dlg.getByRole('button', { name: 'Поле ввода' }).click();
  const f1 = dlg.locator('.b24-sortable__item').nth(0);
  await f1.getByRole('textbox', { name: 'Подпись поля' }).fill('Понравилось?');
  await nativeSelect(f1, 'Тип поля').selectOption('select');
  await expect(f1.locator('.b24-task-form__opt')).toHaveCount(1);
  // без вариантов не сохранить
  await dlg.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('У поля «Понравилось?» добавьте варианты');
  await f1.locator('.b24-task-form__opt').nth(0).getByRole('textbox', { name: 'Подпись варианта' }).fill('Да');
  await f1.locator('.b24-task-form__opt').nth(0).getByRole('textbox', { name: 'Значение варианта' }).fill('yes');
  await f1.locator('.b24-task-form__opt').nth(0).getByRole('textbox', { name: 'Подпись варианта' }).press('Enter'); // Enter — следующий вариант
  await expect(f1.locator('.b24-task-form__opt')).toHaveCount(2);
  await expect(f1.locator('.b24-task-form__opt').nth(1).getByRole('textbox', { name: 'Подпись варианта' })).toBeFocused();
  await f1.locator('.b24-task-form__opt').nth(1).getByRole('textbox', { name: 'Подпись варианта' }).fill('Нет'); // без значения — значение = подпись
  await f1.getByRole('button', { name: 'Вариант', exact: true }).click();
  await f1.locator('.b24-task-form__opt').nth(2).getByRole('textbox', { name: 'Подпись варианта' }).fill('Лишний');
  await f1.locator('.b24-task-form__opt').nth(2).getByRole('button', { name: 'Удалить вариант' }).click();
  await expect(f1.locator('.b24-task-form__opt')).toHaveCount(2);
  await f1.locator('.b24-task-form__opt').nth(1).getByRole('button', { name: 'Выше' }).click();
  await expect(f1.locator('.b24-task-form__opt').nth(0).getByRole('textbox', { name: 'Подпись варианта' })).toHaveValue('Нет');
  await f1.getByRole('textbox', { name: 'Код поля' }).fill('liked');
  // поле «Срок действия»: только «до даты»
  await dlg.getByRole('button', { name: 'Поле ввода' }).click();
  const f2 = dlg.locator('.b24-sortable__item').nth(1);
  await f2.getByRole('textbox', { name: 'Подпись поля' }).fill('Срок подарка');
  await nativeSelect(f2, 'Тип поля').selectOption('term');
  await expect(f2.locator('.b24-task-form__mode input')).toHaveCount(2);
  await f2.locator('.b24-task-form__mode', { hasText: 'До использования' }).click();
  await f2.locator('.b24-task-form__mode', { hasText: 'До даты' }).click(); // последний режим снять нельзя
  await expect(f2.locator('.b24-task-form__mode', { hasText: 'До даты' }).locator('input')).toBeChecked();
  await f2.getByRole('textbox', { name: 'Код поля' }).fill('until');
  // согласование: поле из списка полей шаблона (число / сумма / список), порог, должности
  await dlg.locator('.b24-task-form__switch', { hasText: 'Нужно согласование' }).click();
  const apprField = nativeSelect(dlg, 'Поле для согласования');
  await expect(apprField.locator('option')).toHaveText(['Выберите поле', 'Понравилось? (liked)']);
  await dlg.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('Выберите поле для согласования');
  await apprField.selectOption({ label: 'Понравилось? (liked)' });
  await dlg.getByRole('textbox', { name: 'Порог' }).fill('0');
  await dlg.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg.locator('.b24-task-form__error')).toHaveText('Выберите, кто согласует');
  await dlg.locator('.b24-task-form__apprgroups').click();
  await page.getByRole('option', { name: 'Администратор' }).click();
  await page.keyboard.press('Escape');
  // «Где показывать»: переключатель вкладки неактивен, пока не отмечено ни одного места
  const places = dlg.locator('.b24-task-form__places');
  await expect(places.getByRole('group', { name: 'Показывать в карточке' }).getByRole('checkbox')).toHaveCount(3);
  const tabSw = places.getByRole('switch', { name: 'Отдельной вкладкой в карточке' });
  await expect(tabSw).toBeDisabled();
  await places.getByRole('checkbox', { name: 'Карточка заказа' }).check();
  await expect(tabSw).toBeEnabled();
  await tabSw.check();
  await places.getByRole('checkbox', { name: 'Карточка заказа' }).uncheck();   // сняли последнее место — вкладка снята и неактивна
  await expect(tabSw).toBeDisabled(); await expect(tabSw).not.toBeChecked();
  await places.getByRole('checkbox', { name: 'Карточка заказа' }).check();
  await places.getByRole('checkbox', { name: 'Карточка звонка' }).check();
  await tabSw.check();
  await dlg.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg).toBeHidden();
  const r = await page.evaluate(() => (window as any).__task_result);
  expect(r).toMatchObject({
    name: 'Опрос гостя', badge: { text: 'Опрос', color: '#853af5' }, approval: { field: 'liked', gt: 0, groups: ['adm'] }, places: ['order', 'call'], tab: true,
    steps: [
      { kind: 'field', label: 'Понравилось?', type: 'select', code: 'liked', options: [{ value: 'Нет', label: 'Нет' }, { value: 'yes', label: 'Да' }] },
      { kind: 'field', label: 'Срок подарка', type: 'term', code: 'until', modes: ['date'] },
    ],
  });
  expect(r.steps[1].options).toBeUndefined();
  expect(r.steps[0].modes).toBeUndefined();
  // правка шаблона «Компенсация клиенту»: всё на месте, behavior возвращается как пришёл
  await page.evaluate(() => (window as any).__claimTemplate());
  const dlg2 = page.getByRole('dialog', { name: 'Шаблон задачи' });
  await expect(dlg2.getByRole('textbox', { name: 'Текст бейджа' })).toHaveValue('Рекламация');
  await expect(dlg2.locator('.b24-task-form__switch', { hasText: 'Нужно согласование' }).locator('input')).toBeChecked();
  await expect(nativeSelect(dlg2, 'Поле для согласования')).toHaveValue(await nativeSelect(dlg2, 'Поле для согласования').locator('option', { hasText: 'Скидка (discount)' }).getAttribute('value') as string);
  await expect(dlg2.locator('.b24-task-form__apprgroups .b24-tag, .b24-task-form__apprgroups .b24-chip')).toHaveCount(2);
  await expect(dlg2.getByRole('checkbox', { name: 'Карточка заказа' })).toBeChecked();
  await expect(dlg2.getByRole('checkbox', { name: 'Карточка клиента' })).toBeChecked();
  await expect(dlg2.getByRole('checkbox', { name: 'Карточка звонка' })).not.toBeChecked();
  await expect(dlg2.getByRole('switch', { name: 'Отдельной вкладкой в карточке' })).toBeChecked();
  await dlg2.getByRole('button', { name: 'Сохранить шаблон' }).click();
  await expect(dlg2).toBeHidden();
  const r2 = await page.evaluate(() => (window as any).__task_result);
  expect(r2.approval).toEqual({ field: 'discount', gt: 10, groups: ['adm', 'mgr'] });
  expect(r2.badge).toEqual({ text: 'Рекламация', color: '#e5483f' });
  expect(r2.behavior).toEqual({ discount: { field: 'discount', term: 'term', type: 'kind' } });
  expect(r2.places).toEqual(['order', 'client']); expect(r2.tab).toBe(true);
  expect(r2.steps.map((s: any) => s.type)).toEqual(['select', 'select', 'select', 'term']);
  expect(r2.steps[3].modes).toEqual(['date', 'until_used']);
  expect(errors()).toEqual([]);
});
