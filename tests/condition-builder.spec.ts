import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test('редактор условий: строки из value, операторы по типу, «между» через полночь, смена поля сбрасывает оператор и значение, validate подсвечивает пустое, ×, unique, readonly, name', async ({ page }) => {
  const { errors } = await open(page, '/controls.html');
  const root = page.locator('#cond .b24-cond');
  const rows = root.locator('.b24-cond__row');
  const dialog = () => page.locator('.b24-dialog').last();
  const value = () => page.evaluate(() => (window as any).__cond.getValue());
  await expect(rows).toHaveCount(2);
  // время: «не раньше» 21:00
  await expect(rows.nth(0).locator('.b24-cond__field .b24-combobox input')).toHaveValue('Конец смены');
  await expect(rows.nth(0).locator('select.b24-cond__op')).toHaveValue('gte');
  await expect(rows.nth(0).locator('select.b24-cond__op option')).toHaveText(['не раньше', 'не позже', 'между']);
  await expect(rows.nth(0).locator('.b24-cond__value input')).toHaveValue('21:00');
  // мультивыбор: «любое из» Сб, Вс
  await expect(rows.nth(1).locator('select.b24-cond__op option')).toHaveText(['любое из', 'ни одно из']);
  await expect(rows.nth(1).locator('.b24-cond__value .b24-combobox')).toContainText('Сб');
  expect(await value()).toEqual([{ field: 'shift_end', op: 'gte', value: '21:00' }, { field: 'weekday', op: 'in', value: ['6', '7'] }]);
  // крестик у чипа при открытом списке: список видит снятие, следующий выбор не возвращает убранное
  const wd = rows.nth(1).locator('.b24-cond__value .b24-combobox');
  await wd.click();
  await expect(dialog().locator('.b24-dialog__item[aria-selected="true"]')).toHaveCount(2);
  await wd.locator('.b24-tag__remove').first().click();   // убрать «Сб»
  await expect(wd.locator('.b24-tag')).toHaveCount(1);
  await expect(dialog().locator('.b24-dialog__item[aria-selected="true"]')).toHaveCount(1);
  await dialog().locator('.b24-dialog__item', { hasText: 'Пн' }).click();
  expect((await value())[1]).toEqual({ field: 'weekday', op: 'in', value: ['7', '1'] });
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-dialog')).toHaveCount(0);
  // «между» со временем через полночь 21:00–03:00 — валидно; прежнее значение остаётся первым
  await rows.nth(0).locator('select.b24-cond__op').selectOption('between');
  const times = rows.nth(0).locator('.b24-cond__value input');
  await expect(times).toHaveCount(2);
  await expect(times.nth(0)).toHaveValue('21:00');
  await times.nth(1).fill('3:00');
  await times.nth(1).press('Tab');
  await expect(times.nth(1)).toHaveValue('03:00');
  expect((await value())[0]).toEqual({ field: 'shift_end', op: 'between', value: ['21:00', '03:00'] });
  expect(await page.evaluate(() => (window as any).__cond.validate())).toEqual({ ok: true, errors: [] });
  // пустая строка в getValue не попадает; выбор поля — комбобокс с группами и поиском
  await root.getByRole('button', { name: 'Добавить условие' }).click();
  await expect(rows).toHaveCount(3);
  expect((await value()).length).toBe(2);
  await rows.nth(2).locator('.b24-cond__field .b24-combobox').click();
  await expect(dialog().locator('.b24-dialog__group').first()).toBeVisible();
  await rows.nth(2).locator('.b24-cond__field .b24-combobox input').fill('выруч');
  await dialog().locator('.b24-dialog__item', { hasText: 'Выручка суток' }).click();
  await expect(rows.nth(2).locator('select.b24-cond__op option')).toHaveText(['не меньше', 'не больше', 'равно', 'между']);
  await expect(rows.nth(2).locator('.b24-cond__unit')).toHaveText('₽');
  // validate: пустое значение подсвечено, ошибка под строкой, правка снимает
  expect(await page.evaluate(() => (window as any).__cond.validate())).toEqual({ ok: false, errors: [{ index: 2, message: 'Укажите значение' }] });
  await expect(rows.nth(2).locator('.b24-cond__value input')).toHaveAttribute('aria-invalid', 'true');
  await expect(rows.nth(2).locator('.b24-cond__error')).toHaveText('Укажите значение');
  await rows.nth(2).locator('.b24-cond__value input').fill('50 000');
  await expect(rows.nth(2).locator('.b24-cond__error')).toHaveCount(0);
  await expect(rows.nth(2).locator('.b24-cond__value input')).not.toHaveAttribute('aria-invalid', 'true');
  expect((await value())[2]).toEqual({ field: 'revenue', op: 'gte', value: 50000 });
  // смена поля сбрасывает оператор и значение: событие — без них
  await rows.nth(2).locator('.b24-cond__field .b24-combobox').click();
  await dialog().locator('.b24-dialog__item', { hasText: 'День рождения' }).click();
  await expect(rows.nth(2).locator('select.b24-cond__op')).toHaveCount(0);
  await expect(rows.nth(2).locator('.b24-cond__value > *')).toHaveCount(0);
  expect((await value())[2]).toEqual({ field: 'birthday' });
  // boolean — «да / нет» без оператора
  await rows.nth(2).locator('.b24-cond__field .b24-combobox').click();
  await dialog().locator('.b24-dialog__item', { hasText: 'Праздник' }).click();
  await expect(rows.nth(2).locator('select.b24-cond__op')).toHaveCount(0);
  await expect(rows.nth(2).locator('.b24-cond__value select option')).toHaveText(['да', 'нет']);
  expect((await value())[2]).toEqual({ field: 'holiday', op: 'eq', value: true });
  // × убирает строку, onChange
  await rows.nth(2).getByRole('button', { name: 'Убрать условие' }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.locator('#cond-out')).toHaveText(JSON.stringify(await value()));
  // узкий экран: поле сверху во всю ширину, оператор и значение второй строкой
  if (isMobile(page)) {
    const g = await rows.nth(1).evaluate((r) => {
      const f = r.querySelector('.b24-cond__field')!.getBoundingClientRect(); const o = r.querySelector('.b24-combobox.b24-cond__op')!.getBoundingClientRect();
      return { fieldWide: f.width > r.getBoundingClientRect().width * 0.7, below: o.top >= f.bottom };
    });
    expect(g).toEqual({ fieldWide: true, below: true });
  }
  // unique, name, readonly
  const extra = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const fields = [{ id: 'a', label: 'Поле А', type: 'number' }, { id: 'b', label: 'Поле Б', type: 'text' }];
    const host = document.createElement('div'); host.id = 'cond-u'; document.body.append(host);
    const u = B.createConditionBuilder(host, { fields, unique: true, value: [{ field: 'a', op: 'eq', value: 1 }], name: 'cond' });
    u.add();
    const host2 = document.createElement('div'); document.body.append(host2);
    B.createConditionBuilder(host2, { fields, readonly: true, value: [{ field: 'b', op: 'contains', value: 'x' }] });
    return {
      hidden: host.querySelector<HTMLInputElement>('input[name="cond"]')!.value, rows: host.querySelectorAll('.b24-cond__row').length,
      readonlyButtons: host2.querySelectorAll('.b24-cond__remove, .b24-cond__add').length, readonlyDisabled: host2.querySelector<HTMLInputElement>('.b24-cond__value input')!.disabled,
    };
  });
  expect(extra).toEqual({ hidden: JSON.stringify([{ field: 'a', op: 'eq', value: 1 }]), rows: 2, readonlyButtons: 0, readonlyDisabled: true });
  await page.locator('#cond-u .b24-cond__row').nth(1).locator('.b24-cond__field .b24-combobox').click();
  await expect(dialog().locator('.b24-dialog__item', { hasText: 'Поле А' })).toHaveAttribute('aria-disabled', 'true');
  await expect(dialog().locator('.b24-dialog__item', { hasText: 'Поле Б' })).not.toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  expect(errors()).toEqual([]);
});
