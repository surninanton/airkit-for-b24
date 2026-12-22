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
  await expect(item.locator('.b24-ext__chip')).toHaveText(['Код 2FA', 'Резервный· 2', 'SMS· только что']);
  await expect(item.locator('.b24-ext__chip').nth(1).locator('.b24-ext__count')).toHaveText('· 2');
  await expect(p).toHaveClass(/b24-ext--framed/);
  expect(await p.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('16px');
  const w = await p.evaluate((el) => el.getBoundingClientRect().width);
  if (!isMobile(page)) expect(Math.round(w)).toBe(340); else expect(w).toBeLessThanOrEqual(340); // на телефоне — не шире контейнера
  // «Заполнить»: busy на время запроса, событие
  await page.evaluate(() => { (window as any).__extEv = []; document.querySelector('#ext-one')!.addEventListener('b24:ext-fill', (e: any) => (window as any).__extEv.push(e.detail.item.id)); });
  await item.locator('.b24-ext__fill').click();
  await expect(item).toHaveClass(/is-busy/);
  await expect(item).not.toHaveClass(/is-busy/);
  await expect(item.locator('.b24-ext__note--success')).toContainText('Заполнен логин');
  expect(await page.evaluate(() => (window as any).__extEv)).toEqual(['avito']);
  await item.locator('.b24-ext__chip', { hasText: 'SMS' }).click();
  await expect(item.locator('.b24-ext__note--danger')).toContainText('Не удалось');
  await expect(item.locator('.b24-ext__note--danger .b24-btn')).toHaveText('Скопировать код');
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

test('ext-panel 0.123: note с действиями переживает setItems; setState auth/loading/null; emptyExtra; чип count/hint/dot; статус тикает; setRole/setPortal', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const p = page.locator('#ext-one .b24-ext');
  const item = p.locator('.b24-ext__item[data-id="avito"]');
  const sms = item.locator('.b24-ext__chip', { hasText: 'SMS' });
  await expect(sms.locator('.b24-ext__hint')).toHaveText('· только что');
  await expect(sms.locator('.b24-ext__dot')).toHaveClass(/b24-ext__dot--warning/);
  // статус тикает числом
  const n1 = Number(await p.locator('.b24-ext__status-num').textContent());
  await expect.poll(async () => Number(await p.locator('.b24-ext__status-num').textContent()), { timeout: 3000 }).toBeLessThan(n1);
  await expect(p.locator('.b24-ext__status-text')).toContainText('Проверка SMS через');
  // подтверждение с действиями
  await item.locator('.b24-ext__chip', { hasText: 'Резервный' }).click();
  const note = item.locator('.b24-ext__note');
  await expect(note).toHaveClass(/b24-ext__note--warning/);
  await expect(note.locator('.b24-ext__note-actions .b24-btn')).toHaveText(['Взять', 'Отмена']);
  await page.evaluate(() => (window as any).__ext.setItems([{ id: 'avito', title: 'Авито', login: 'mv@pizzairoll.ru', actions: [{ id: 'backup', label: 'Резервный', count: 2 }] }]));
  await expect(item.locator('.b24-ext__note')).toHaveClass(/b24-ext__note--warning/); // пережила setItems
  await note.getByRole('button', { name: 'Взять' }).click();
  await expect(item.locator('.b24-ext__note')).toHaveClass(/b24-ext__note--success/);
  await expect(item.locator('.b24-ext__chip .b24-ext__count')).toHaveText('· 1');
  await page.evaluate(() => (window as any).__ext.setNote('avito', null));
  await expect(item.locator('.b24-ext__note')).toHaveCount(0);
  // emptyExtra
  await expect(page.locator('#ext-empty .b24-ext__empty-extra')).toContainText('Новые SMS для других сайтов');
  // состояния
  const st = page.locator('#ext-state .b24-ext');
  await expect(st.locator('.b24-ext__state--auth .b24-empty__text')).toHaveText('Войдите в раздел сотрудников, чтобы видеть пароли');
  await expect(st.locator('.b24-ext__list')).toBeHidden();
  await st.locator('.b24-ext__state button', { hasText: 'Войти' }).click();
  await expect(st.locator('.b24-ext__state--loading .b24-skeleton').first()).toBeVisible();
  await expect(st.locator('.b24-ext__item')).toHaveCount(1, { timeout: 4000 });
  await expect(st.locator('.b24-ext__state')).toBeHidden();
  await expect(st.locator('.b24-ext__meta')).toHaveText('stage.pizzairoll.ru · Иван Примеров');
  await page.evaluate(() => { (window as any).__extState.setPortal(null); (window as any).__extState.setState('error', { text: 'Ошибка сети', action: { label: 'Повторить', onClick: () => {} } }); });
  await expect(st.locator('.b24-ext__meta')).toHaveText('Иван Примеров');
  await expect(st.locator('.b24-ext__state--error button')).toHaveText('Повторить');
  expect(errors()).toEqual([]);
});
