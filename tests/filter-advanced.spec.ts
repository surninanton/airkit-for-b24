import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

const setup = async (page: import('@playwright/test').Page, extra = '') => {
  await open(page, '/index.html');
  await page.evaluate((extra) => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'fa'; host.style.cssText = 'padding:16px;width:600px'; document.body.prepend(host);
    const w = window as any; w.__applied = []; w.__presets = []; w.__fields = [];
    w.__filter = B.createFilter(host, {
      fields: [
        { id: 'ID', label: 'ID', type: 'number' },
        { id: 'LOGIN', label: 'Логин', type: 'text' },
        { id: 'EMAIL', label: 'E-Mail', type: 'text', nullable: true },
        { id: 'GROUPS', label: 'Группы', type: 'multiselect', options: [{ value: 'op', label: 'Оператор' }, { value: 'adm', label: 'Админ' }] },
        { id: 'ACTIVE', label: 'Активен', type: 'checkbox', default: false },
        { id: 'UF_VK_ID', label: 'UF_VK_ID', type: 'text', default: false, nullable: true },
        { id: 'UF_TG', label: 'UF_TG_CHAT_ID', type: 'text', default: false },
        { id: 'SRC', label: 'Источник регистрации', type: 'select', default: false, nullable: true, options: [{ value: 'site', label: 'Сайт' }] },
      ],
      presets: [
        { id: 'admins', name: 'Админы', values: { GROUPS: ['adm'] }, system: true },
        { id: 'delivery', name: 'Админы доставки', values: { GROUPS: ['op'] } },
      ],
      ...JSON.parse(extra || '{}'),
      onApply: (s: unknown, f: unknown) => w.__applied.push({ s, f }),
      onPresetsChange: (p: unknown, m: unknown) => w.__presets.push({ p, m }),
      onFieldsChange: (ids: unknown) => w.__fields.push(ids),
    });
  }, extra);
};

test.describe('фильтр: «Добавить поле», поиск по отсутствию, настройка пресетов', () => {
  test.beforeEach(({ page }) => { test.skip(isMobile(page), 'десктопный попап фильтра'); });

  test('«Добавить поле» — все поля чекбоксами в три колонки; снятие убирает поле и его значение; «Вернуть поля по умолчанию»', async ({ page }) => {
    await setup(page);
    await page.locator('#fa .b24-filter__icon[aria-haspopup="dialog"]').click();
    const popup = page.locator('.b24-filter-popup');
    await expect(popup).toBeVisible();
    await expect(popup.locator('.b24-filter-popup__field')).toHaveCount(4);
    await popup.getByRole('button', { name: 'Добавить поле' }).click();
    const fp = page.locator('.b24-filter-fields');
    await expect(fp).toBeVisible();
    const items = fp.locator('.b24-filter-fields__item');
    await expect(items).toHaveCount(8);
    expect(await fp.locator('.b24-filter-fields__grid').evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length)).toBe(3);
    await expect(items.nth(0).locator('input')).toBeChecked();
    await expect(items.nth(4).locator('input')).not.toBeChecked();
    // добавить UF_VK_ID — поле появилось, попап со списком остался открыт
    await items.filter({ hasText: 'UF_VK_ID' }).locator('input').check();
    await expect(popup.locator('.b24-filter-popup__field', { hasText: 'UF_VK_ID' })).toBeVisible();
    await expect(fp).toBeVisible();
    expect(await page.evaluate(() => (window as any).__fields.at(-1))).toEqual(['ID', 'LOGIN', 'EMAIL', 'GROUPS', 'UF_VK_ID']);
    // ввели значение, сняли галку — поле и значение ушли
    await popup.locator('.b24-filter-popup__field', { hasText: 'UF_VK_ID' }).locator('input.b24-input').fill('123');
    await items.filter({ hasText: 'UF_VK_ID' }).locator('input').uncheck();
    await expect(popup.locator('.b24-filter-popup__field', { hasText: 'UF_VK_ID' })).toHaveCount(0);
    await items.filter({ hasText: 'Активен' }).locator('input').check();
    await expect(popup.locator('.b24-filter-popup__field', { hasText: 'Активен' })).toBeVisible();
    // Esc закрывает только список полей, фильтр остаётся
    await page.keyboard.press('Escape');
    await expect(fp).toBeHidden();
    await expect(popup).toBeVisible();
    await popup.getByRole('button', { name: 'Вернуть поля по умолчанию' }).click();
    await expect(popup.locator('.b24-filter-popup__field')).toHaveCount(4);
    expect(await page.evaluate(() => (window as any).__fields.at(-1))).toEqual(['ID', 'LOGIN', 'EMAIL', 'GROUPS']);
    // «Найти» — значение снятого поля не применилось
    await popup.getByRole('button', { name: 'Найти' }).click();
    expect(await page.evaluate(() => (window as any).__applied.at(-1).f)).toEqual({});
    // visible: [] из опций — показаны только они
    await page.evaluate(() => (window as any).__filter.destroy());
    await setup(page, JSON.stringify({ visible: ['LOGIN', 'UF_TG'] }));
    await page.locator('#fa .b24-filter__icon[aria-haspopup="dialog"]').click();
    await expect(page.locator('.b24-filter-popup .b24-filter-popup__field')).toHaveText(['Логин', 'UF_TG_CHAT_ID']);
  });

  test('nullable: «Не заполнено / Заполнено» у текстового поля и в списке; чип и REST-фильтр', async ({ page }) => {
    await setup(page);
    await page.locator('#fa .b24-filter__icon[aria-haspopup="dialog"]').click();
    const popup = page.locator('.b24-filter-popup');
    const email = popup.locator('.b24-filter-popup__field', { hasText: 'E-Mail' });
    await expect(email.locator('input.b24-input')).toBeVisible();
    await expect(popup.locator('.b24-filter-popup__field', { hasText: 'Логин' }).locator('.b24-filter-popup__mode')).toHaveCount(0);
    await email.locator('.b24-filter-popup__mode').selectOption('empty');
    await expect(email.locator('input.b24-input')).toHaveCount(0); // поле ввода спрятано
    // select с nullable: пункты в самом списке
    await popup.getByRole('button', { name: 'Добавить поле' }).click();
    await page.locator('.b24-filter-fields__item', { hasText: 'Источник' }).locator('input').check();
    await page.keyboard.press('Escape');
    await popup.locator('.b24-filter-popup__field', { hasText: 'Источник' }).locator('select.b24-select').selectOption('__filled');
    await popup.getByRole('button', { name: 'Найти' }).click();
    const last = await page.evaluate(() => (window as any).__applied.at(-1));
    expect(last.f).toEqual({ '=EMAIL': false, '!=SRC': false });
    expect(last.s.values).toEqual({ EMAIL: { mode: 'empty' }, SRC: { mode: 'filled' } });
    await expect(page.locator('#fa .b24-filter__chip')).toHaveText(['E-Mail: не заполнено', 'Источник регистрации: заполнено']);
    // снова открыли — режим на месте, «Значение» возвращает поле ввода
    await page.locator('#fa .b24-filter__chip').first().click();
    await expect(email.locator('.b24-filter-popup__mode')).toHaveValue('empty');
    await email.locator('.b24-filter-popup__mode').selectOption('');
    await expect(email.locator('input.b24-input')).toBeVisible();
  });

  test('⚙ настройка пресетов: порядок, закрепить, переименовать, удалить, «Для всех», отмена; закреплённый — начальное состояние', async ({ page }) => {
    await setup(page, JSON.stringify({ forAll: true }));
    await page.locator('#fa .b24-filter__icon[aria-haspopup="dialog"]').click();
    const popup = page.locator('.b24-filter-popup');
    const gear = popup.getByRole('button', { name: 'Настроить фильтры' });
    await gear.click();
    await expect(popup).toHaveClass(/is-editing/);
    await expect(popup.getByRole('button', { name: 'Найти' })).toBeHidden();
    await expect(popup.getByRole('button', { name: 'Сохранить', exact: true })).toBeVisible();
    await expect(popup.locator('.b24-filter-popup__for-all')).toBeVisible();
    const rows = popup.locator('.b24-filter-popup__preset');
    await expect(rows).toHaveCount(2);
    // системный без удаления
    await expect(rows.nth(0).getByRole('button', { name: /Удалить/ })).toHaveCount(0);
    await expect(rows.nth(1).getByRole('button', { name: /Удалить/ })).toHaveCount(1);
    // переместить вторую вверх с клавиатуры
    await rows.nth(1).locator('.b24-filter-popup__grip').focus();
    await page.keyboard.press('ArrowUp');
    await expect(rows.nth(0)).toContainText('Админы доставки');
    await expect(rows.nth(0).locator('.b24-filter-popup__grip')).toBeFocused();
    // закрепить и переименовать
    await rows.nth(0).getByRole('button', { name: /Закрепить/ }).click();
    await expect(rows.nth(0)).toHaveClass(/is-pinned/);
    await rows.nth(0).getByRole('button', { name: /Переименовать/ }).click();
    const inp = rows.nth(0).locator('.b24-filter-popup__rename');
    await expect(inp).toBeFocused();
    await inp.fill('Доставка');
    await page.keyboard.press('Enter');
    await expect(rows.nth(0)).toContainText('Доставка');
    // отмена — всё как было
    await popup.getByRole('button', { name: 'Отменить' }).click();
    await expect(popup).not.toHaveClass(/is-editing/);
    await expect(rows.nth(0)).toContainText('Админы');
    await expect(rows.nth(1)).toContainText('Админы доставки');
    expect(await page.evaluate(() => (window as any).__presets.length)).toBe(0);
    // ещё раз: перенос, закрепить, удалить системный нельзя, «Для всех», сохранить
    await gear.click();
    await rows.nth(1).locator('.b24-filter-popup__grip').focus();
    await page.keyboard.press('ArrowUp');
    await rows.nth(0).getByRole('button', { name: /Закрепить/ }).click();
    await popup.locator('.b24-filter-popup__for-all input').check();
    await popup.getByRole('button', { name: 'Сохранить', exact: true }).click();
    const saved = await page.evaluate(() => (window as any).__presets.at(-1));
    expect(saved.m).toEqual({ forAll: true });
    expect(saved.p.map((p: any) => [p.id, !!p.pinned])).toEqual([['delivery', true], ['admins', false]]);
    await expect(popup).not.toHaveClass(/is-editing/);
    await expect(rows.nth(0)).toContainText('Админы доставки');
    await expect(rows.nth(0).locator(':scope > svg')).toHaveCount(1); // значок закреплённого
    // «Вернуть по умолчанию» в настройке возвращает исходный список
    await gear.click();
    await popup.getByRole('button', { name: 'Вернуть по умолчанию' }).click();
    await expect(rows.nth(0)).toContainText('Админы');
    await expect(rows.nth(0)).not.toHaveClass(/is-pinned/);
    await popup.getByRole('button', { name: 'Отменить' }).click();
    // закреплённый пресет — начальное состояние нового фильтра с пустым state
    await page.evaluate(() => (window as any).__filter.destroy());
    await setup(page, JSON.stringify({ presets: [{ id: 'a', name: 'Все', values: {}, system: true }, { id: 'd', name: 'Доставка', values: { GROUPS: ['op'] }, pinned: true }] }));
    await expect(page.locator('#fa .b24-filter__chip')).toHaveText(['Доставка']);
    expect(await page.evaluate(() => (window as any).__filter.getState().presetId)).toBe('d');
  });
});
