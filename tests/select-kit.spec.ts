import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Список кита вместо системного <select>: подсказка при вводе у длинных списков, короткие — без поиска,
 * select.b24-select подхватывается init() и наблюдателем (и созданные позже), data-b24-native — системный. */

test('длинный select — подсказка при вводе в самом поле: набранное фильтрует список, выбор пишется в select', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const select = page.locator('#cb-source');
  const combo = page.locator('#cb-source + .b24-combobox');
  await expect(combo).toHaveClass(/b24-combobox--typeahead/);
  const input = combo.locator('input.b24-combobox__input');
  await expect(input).toHaveAttribute('role', 'combobox');
  await expect(input).toHaveAttribute('placeholder', 'Не выбрано');
  // клик открывает полный список; поиска внутри списка нет — печатаем в поле
  await combo.click();
  const dialog = page.locator('.b24-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.b24-dialog__search')).toHaveCount(0);
  await expect(dialog.locator('.b24-dialog__item')).toHaveCount(8);
  await input.fill('яндекс');
  await expect(dialog.locator('.b24-dialog__item')).toHaveCount(1);
  await expect(dialog.locator('.b24-dialog__item-title mark')).toHaveText('Яндекс');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(select).toHaveValue('YANDEX');
  await expect(input).toHaveValue('Яндекс.Директ');
  // открыли снова кликом: поле пустое, прежнее значение — подсказкой; Escape возвращает подпись
  await combo.click();
  await expect(input).toHaveValue('');
  await expect(input).toHaveAttribute('placeholder', 'Яндекс.Директ');
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-dialog')).toHaveCount(0);
  await expect(input).toHaveValue('Яндекс.Директ');
  await expect(select).toHaveValue('YANDEX');
  // печать в закрытое поле: первый символ заменяет подпись, список открывается отфильтрованным
  await input.focus();
  await page.keyboard.type('Tel');
  await expect(input).toHaveValue('Tel');
  await expect(page.locator('.b24-dialog .b24-dialog__item')).toHaveText(['Telegram']);
  await page.locator('.b24-dialog .b24-dialog__item').click();
  await expect(select).toHaveValue('TG');
  await expect(input).toHaveValue('Telegram');
  // значение из кода — поле перерисовано
  await select.evaluate((s: HTMLSelectElement) => { s.value = 'CALL'; });
  await expect(input).toHaveValue('Звонок');
  expect(errors()).toEqual([]);
});

test('короткий select — список без поиска, значение текстом; multiple — теги и Backspace', async ({ page }) => {
  await open(page, '/index.html');
  const tags = page.locator('#cb-tags');
  const combo = page.locator('#cb-tags + .b24-combobox');
  await expect(combo).not.toHaveClass(/b24-combobox--typeahead/);
  await expect(combo).toHaveAttribute('role', 'combobox');
  await expect(combo.locator('.b24-tag')).toHaveText(['VIP', 'Яндекс']);
  await combo.click();
  const dialog = page.locator('.b24-dialog');
  await expect(dialog.locator('.b24-dialog__search')).toHaveCount(0);
  await dialog.locator('.b24-dialog__item', { hasText: 'Партнёр' }).click();
  await expect(combo.locator('.b24-tag')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Готово' }).click();
  await expect(dialog).toHaveCount(0);
  await combo.focus();
  await page.keyboard.press('Backspace');
  await expect(combo.locator('.b24-tag')).toHaveText(['VIP', 'Яндекс']);
  expect(await tags.evaluate((s: HTMLSelectElement) => Array.from(s.selectedOptions).map((o) => o.value))).toEqual(['vip', 'yandex']);
});

test('select.b24-select без data-атрибута и созданный после init() — тоже поле кита; data-b24-native — системный', async ({ page }) => {
  await open(page, '/index.html');
  const r = await page.evaluate(async () => {
    const host = document.createElement('div');
    host.innerHTML = '<select class="b24-select" id="dyn1"><option value="a">Альфа</option><option value="b">Бета</option></select>'
      + '<select class="b24-select" id="dyn2" data-b24-native><option>Системный</option></select>';
    document.body.append(host);
    const dyn1 = host.querySelector<HTMLSelectElement>('#dyn1')!;
    dyn1.value = 'b'; // скрипт страницы заполняет сразу — поле кита появится после и покажет это значение
    await new Promise((res) => setTimeout(res, 50));
    return {
      enhanced: !!host.querySelector('#dyn1 + .b24-combobox'),
      text: host.querySelector('#dyn1 + .b24-combobox .b24-combobox__value')?.textContent,
      nativeKept: !host.querySelector('#dyn2 + .b24-combobox') && !dyn1.nextElementSibling?.nextElementSibling?.classList.contains('b24-combobox'),
      ready: dyn1.dataset.b24Ready,
    };
  });
  expect(r).toEqual({ enhanced: true, text: 'Бета', nativeKept: true, ready: '1' });
  // клик по полю кита выбирает пункт и шлёт change на select
  await page.evaluate(() => { document.getElementById('dyn1')!.addEventListener('change', () => { document.body.dataset.dynChanged = (document.getElementById('dyn1') as HTMLSelectElement).value; }); });
  await page.locator('#dyn1 + .b24-combobox').click();
  await page.locator('.b24-dialog .b24-dialog__item', { hasText: 'Альфа' }).click();
  await expect(page.locator('#dyn1')).toHaveValue('a');
  await expect(page.locator('body')).toHaveAttribute('data-dyn-changed', 'a');
});

test('createCombobox с длинным списком: подсказка при вводе, свободный ввод, Backspace у чипа', async ({ page }) => {
  await open(page, '/editors.html');
  const combo = page.locator('#combo .b24-combobox');
  await expect(combo).toHaveClass(/b24-combobox--typeahead/);
  const input = combo.locator('input');
  await combo.click();
  await input.fill('stage');
  await expect(page.locator('.b24-dialog__item:not(.b24-dialog__item--create)')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.b24-dialog')).toHaveCount(0);
  await expect(input).toHaveValue(/Стадия|STAGE/);
  // свободный ввод: набранное не из списка — первым пунктом «Использовать»
  await input.focus();
  await page.keyboard.type('UF_X');
  await expect(page.locator('.b24-dialog__item--create')).toContainText('UF_X');
  await page.keyboard.press('Enter');
  await expect(input).toHaveValue('UF_X');
  await expect(combo.locator('.b24-combobox__raw')).toBeVisible();
});

test('React <Select> — поле кита поверх нативного select, значение уходит в onChange', async ({ page }) => {
  await open(page, '/react.html');
  await page.getByRole('button', { name: /Создать/ }).first().click();
  const modal = page.locator('.b24-modal');
  const field = modal.locator('.b24-select-field').first();
  await expect(field.locator('select')).toHaveClass(/b24-combobox__native/);
  const combo = field.locator('.b24-combobox');
  await expect(combo).toBeVisible();
  await combo.click();
  await page.locator('.b24-dialog .b24-dialog__item', { hasText: 'Розница' }).click();
  await expect(field.locator('select')).toHaveValue('school');
  await expect(combo.locator('.b24-combobox__value')).toHaveText('Розница');
  if (!isMobile(page)) await page.keyboard.press('Escape');
});
