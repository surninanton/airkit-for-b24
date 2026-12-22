import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Окно расширения: записи, «Заполнить», чипы, статус, подвал, поиск, пустое состояние */

test('ext-panel: запись с чипами, Заполнить (busy), копирование логина, статус с обновлением, ссылки подвала', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const p = page.locator('#ext-one .b24-ext');
  await expect(p.locator('.b24-ext__title')).toHaveText('Пароли');
  await expect(p.locator('.b24-ext__meta')).toHaveText('stage.pizzairoll.ru · Администратор');
  await expect(p.locator('.b24-ext__search')).toBeHidden(); // одна запись — без поиска
  const item = p.locator('.b24-ext__item[data-id="avito"]');
  await expect(item.locator('.b24-ext__name')).toHaveText('Авито');
  await expect(item.locator('.b24-ext__login-text')).toHaveText('mv@pizzairoll.ru');
  await expect(item.locator('.b24-ext__chip')).toHaveText(['Код 2FA', 'Резервный· 2', 'SMS']);
  await expect(item.locator('.b24-ext__chip').nth(1).locator('.b24-ext__count')).toHaveText('· 2');
  const w = await p.evaluate((el) => el.getBoundingClientRect().width);
  if (!isMobile(page)) expect(Math.round(w)).toBe(340); else expect(w).toBeLessThanOrEqual(340); // на телефоне — не шире контейнера
  // «Заполнить»: busy на время запроса, событие
  await page.evaluate(() => { (window as any).__extEv = []; document.querySelector('#ext-one')!.addEventListener('b24:ext-fill', (e: any) => (window as any).__extEv.push(e.detail.item.id)); });
  await item.locator('.b24-ext__fill').click();
  await expect(item).toHaveClass(/is-busy/);
  await expect(item).not.toHaveClass(/is-busy/);
  await expect(page.locator('.b24-toast').last()).toContainText('Пароль подставлен');
  expect(await page.evaluate(() => (window as any).__extEv)).toEqual(['avito']);
  await item.locator('.b24-ext__chip', { hasText: 'SMS' }).click();
  await expect(page.locator('.b24-toast').last()).toContainText('sms: Авито');
  // статус тикает, «обновить» крутится
  await expect(p.locator('.b24-ext__status-text')).toHaveText(/Проверка SMS через \d+ с/);
  await p.locator('.b24-ext__refresh').click();
  await expect(p.locator('.b24-ext__refresh')).toHaveClass(/is-spinning/);
  await expect(p.locator('.b24-ext__refresh')).not.toHaveClass(/is-spinning/);
  await expect(p.locator('.b24-ext__foot .b24-ext__link')).toHaveText(['Открыть раздел', 'Настройки']);
  // setAction / setStatus
  await page.evaluate(() => { (window as any).__ext.setAction('avito', 'backup', { count: 0, disabled: true }); (window as any).__ext.setStatus(null); });
  await expect(item.locator('.b24-ext__chip').nth(1)).toBeDisabled();
  await expect(item.locator('.b24-ext__chip').nth(1).locator('.b24-ext__count')).toHaveText('· 0');
  expect(errors()).toEqual([]);
});

test('ext-panel: поиск по записям, выключенный чип с подсказкой, своя подпись «Заполнить», пустое состояние с «Создать»', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const many = page.locator('#ext-many .b24-ext');
  await expect(many.locator('.b24-ext__item')).toHaveCount(3);
  await expect(many.locator('.b24-ext__item[data-id="a1"] .b24-badge')).toHaveText('общий');
  await expect(many.locator('.b24-ext__item[data-id="a2"] .b24-ext__chip', { hasText: 'SMS' })).toBeDisabled();
  await expect(many.locator('.b24-ext__item[data-id="a2"] .b24-ext__chip', { hasText: 'SMS' })).toHaveAttribute('title', 'Номер не привязан');
  await expect(many.locator('.b24-ext__item[data-id="a3"] .b24-ext__fill')).toHaveText('Заполнить логин');
  await many.locator('.b24-ext__search input').fill('маркет');
  await expect(many.locator('.b24-ext__item')).toHaveCount(1);
  await many.locator('.b24-ext__search input').fill('zzz');
  await expect(many.locator('.b24-ext__empty')).toContainText('Ничего не найдено');
  const empty = page.locator('#ext-empty .b24-ext');
  await expect(empty.locator('.b24-ext__empty')).toContainText('Для этого сайта записей нет');
  await empty.locator('.b24-ext__empty button').click();
  await expect(page.locator('.b24-toast').last()).toContainText('Новая запись');
  expect(errors()).toEqual([]);
});
