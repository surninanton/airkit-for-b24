import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

const PRESETS = [
  { id: 'admins', name: 'Админы', values: { GROUPS: ['adm'] }, system: true },
  { id: 'delivery', name: 'Админы доставки', values: { GROUPS: ['op'] } },
  { id: 'shared', name: 'Курьеры на смене', note: 'Курьеры, Операторы', locked: true, favorite: true, values: { GROUPS: ['op'] } },
];

const setup = async (page: import('@playwright/test').Page) => {
  await open(page, '/index.html');
  await page.evaluate((presets) => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'fs'; host.style.cssText = 'padding:16px;width:600px'; document.body.prepend(host);
    const qb = document.createElement('div'); qb.id = 'fs-qb'; document.body.prepend(qb);
    const w = window as any; w.__actions = []; w.__presets = [];
    w.__filter = B.createFilter(host, {
      fields: [{ id: 'GROUPS', label: 'Группы', type: 'multiselect', options: [{ value: 'op', label: 'Оператор' }, { value: 'adm', label: 'Админ' }] }],
      presets, quickBar: '#fs-qb',
      presetActions: (p: any) => (p.locked ? [{ id: 'who', label: 'Для кого…', icon: 'users' }, { id: 'personal', label: 'Сделать личным' }] : [{ id: 'share', label: 'Поделиться', icon: 'users' }]),
      onPresetAction: (id: string, p: any) => w.__actions.push([id, p.id, p.name]),
      onPresetsChange: (p: unknown, m: unknown) => w.__presets.push({ p, m }),
    });
  }, PRESETS);
};

test.describe('фильтр: общие пресеты — note, locked, presetActions, setPresets', () => {
  test.beforeEach(({ page }) => { test.skip(isMobile(page), 'десктопный попап фильтра'); });

  test('подпись под названием, locked без переименования и удаления, «⋯» с меню и кнопка-иконка, setPresets сохраняет выбор', async ({ page }) => {
    await setup(page);
    // на чипе быстрого фильтра — только название
    await expect(page.locator('#fs-qb .b24-tabs__item, #fs-qb button').first()).toHaveText('Курьеры на смене');
    await page.locator('#fs .b24-filter__icon[aria-haspopup="dialog"]').click();
    const popup = page.locator('.b24-filter-popup');
    const rows = popup.locator('.b24-filter-popup__preset');
    await expect(rows).toHaveCount(3);
    const shared = rows.nth(2);
    await expect(shared.locator('.b24-filter-popup__preset-name')).toHaveText('Курьеры на смене');
    await expect(shared.locator('.b24-filter-popup__preset-note')).toHaveText('Курьеры, Операторы');
    await expect(rows.nth(1).locator('.b24-filter-popup__preset-note')).toHaveCount(0);
    // × при наведении: у locked нет, у своего есть
    await expect(shared.locator('.b24-filter-popup__preset-remove')).toHaveCount(0);
    await expect(rows.nth(1).locator('.b24-filter-popup__preset-remove')).toHaveCount(1);
    // настройка: locked — без ✎ и ✕, но с 📌 и ★; «⋯» открывает меню, пункт → onPresetAction, настройка остаётся открытой
    await popup.getByRole('button', { name: 'Настроить фильтры' }).click();
    await expect(popup).toHaveClass(/is-editing/);
    await expect(shared.getByRole('button', { name: /Переименовать/ })).toHaveCount(0);
    await expect(shared.getByRole('button', { name: /Удалить/ })).toHaveCount(0);
    await expect(shared.getByRole('button', { name: /Закрепить/ })).toHaveCount(1);
    await expect(shared.getByRole('button', { name: /избранного/ })).toHaveCount(1);
    await expect(shared.locator('.b24-filter-popup__preset-note')).toHaveText('Курьеры, Операторы');
    const more = shared.getByRole('button', { name: 'Действия: Курьеры на смене' });
    await expect(more).toHaveAttribute('aria-haspopup', 'menu');
    await more.click();
    const menu = page.locator('.b24-context-menu');
    await expect(menu.locator('.b24-menu__item')).toHaveText(['Для кого…', 'Сделать личным']);
    await menu.locator('.b24-menu__item', { hasText: 'Для кого…' }).click();
    await expect(menu).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__actions)).toEqual([['who', 'shared', 'Курьеры на смене']]);
    await expect(popup).toHaveClass(/is-editing/);
    // одно действие с иконкой — кнопка без меню
    const share = rows.nth(1).getByRole('button', { name: 'Поделиться: Админы доставки' });
    await expect(share).not.toHaveAttribute('aria-haspopup', 'menu');
    await share.click();
    expect(await page.evaluate(() => (window as any).__actions.at(-1))).toEqual(['share', 'delivery', 'Админы доставки']);
    await expect(page.locator('.b24-context-menu')).toHaveCount(0);
    // системный без действий, если presetActions вернул пусто — не проверяем; setPresets при открытой настройке обновляет список
    await page.evaluate((presets) => (window as any).__filter.setPresets(presets.map((p: any) => (p.id === 'shared' ? { ...p, note: 'для всех' } : p))), PRESETS);
    await expect(shared.locator('.b24-filter-popup__preset-note')).toHaveText('для всех');
    await popup.getByRole('button', { name: 'Отменить' }).click();
    await expect(popup).not.toHaveClass(/is-editing/);
    // выбор пресета сохраняется после setPresets
    await rows.nth(1).click();
    await expect(rows.nth(1)).toHaveClass(/is-active/);
    await page.evaluate((presets) => (window as any).__filter.setPresets([...presets, { id: 'new', name: 'Новый общий', note: 'для всех', locked: true, values: {} }]), PRESETS);
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1)).toHaveClass(/is-active/);
    await expect(rows.nth(3).locator('.b24-filter-popup__preset-note')).toHaveText('для всех');
    expect(await page.evaluate(() => (window as any).__presets.length)).toBe(0);
  });
});
