import { test, expect } from '@playwright/test';
import { open, noHorizontalScroll, isMobile } from './helpers';

/* Менеджер паролей: поле пароля, секретное значение, редактор доступа, папки; пустое состояние грида */

test('passwords.html: без ошибок и горизонтальной прокрутки; папки и грид; пустая папка — b24-empty', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  await page.waitForLoadState('networkidle');
  await noHorizontalScroll(page);
  const grid = page.locator('#vault-grid');
  await expect(grid.locator('tbody tr[data-id]')).toHaveCount(3);
  if (isMobile(page)) {
    await expect(page.locator('.b24-folders__list')).toBeHidden();
    await page.locator('select.b24-folders__select').selectOption('archive');
  } else {
    await expect(page.locator('.b24-combobox.b24-folders__select')).toBeHidden();
    await expect(page.locator('.b24-folders__item.is-active')).toHaveText(/Общие/);
    await page.locator('.b24-folders__item', { hasText: 'Архив' }).click();
  }
  await expect(grid.locator('tbody tr[data-id]')).toHaveCount(0);
  await expect(grid.locator('.b24-datagrid__empty .b24-empty__title')).toHaveText('Архив пуст');
  await expect(grid.locator('.b24-datagrid__empty td')).toHaveAttribute('colspan', '7');
  await expect(page.locator('#vault-grid ~ .b24-grid-more + .b24-grid-panel .b24-grid-panel__selected, .b24-grid-panel__selected').first()).toHaveText('Отмечено: 0 / 0');
  if (!isMobile(page)) {
    await page.locator('.b24-folders__item', { hasText: 'Бухгалтерия' }).click();
    await expect(grid.locator('tbody tr[data-id]')).toHaveCount(2);
    await expect(grid.locator('.b24-datagrid__empty')).toHaveCount(0);
    // ☰ у папки — меню действий; у системных («Все пароли») его нет
    await expect(page.locator('.b24-folders__row', { hasText: 'Все пароли' }).locator('.b24-folders__menu')).toHaveCount(0);
    await page.locator('.b24-folders__row', { hasText: 'Бухгалтерия' }).locator('.b24-folders__menu').click();
    await expect(page.locator('.b24-context-menu .b24-menu__item')).toHaveText(['Переименовать', 'Доступ', 'Удалить']);
    await page.keyboard.press('Escape');
  }
  expect(errors()).toEqual([]);
});

test('поле пароля: глаз, генерация, стойкость, setValue; passwordStrength', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const field = page.locator('.b24-password', { has: page.locator('#np-pass') });
  const input = page.locator('#np-pass');
  await expect(input).toHaveAttribute('type', 'password');
  await expect(field.locator('.b24-password__meter')).toBeHidden();
  await input.fill('qwerty');
  await expect(field).toHaveAttribute('data-strength', '1');
  await expect(field.locator('.b24-password__label')).toHaveText('Слабый');
  await input.fill('Tr0ub4dor&3xyz');
  await expect(field).toHaveAttribute('data-strength', /2|3/);
  await field.locator('.b24-password__eye').click();
  await expect(input).toHaveAttribute('type', 'text');
  await field.locator('.b24-password__gen').click();
  const v = await input.inputValue();
  expect(v).toHaveLength(20);
  expect(v).toMatch(/[a-z]/); expect(v).toMatch(/[A-Z]/); expect(v).toMatch(/\d/); expect(v).toMatch(/[^A-Za-z0-9]/);
  expect(v).not.toMatch(/[0O1lI|]/);
  await expect(field).toHaveAttribute('data-strength', '3');
  await expect(field.locator('.b24-password__label')).toHaveText('Надёжный');
  const s = await page.evaluate(() => {
    const B = (window as any).B24UI;
    return [B.passwordStrength('').score, B.passwordStrength('aaaaaaaa').score, B.passwordStrength('12345678').score, B.passwordStrength('Horse2024').score, B.passwordStrength('x9#Lq2!vP8@mZ4&w').score, B.generatePassword({ length: 12, symbols: false }).length];
  });
  expect(s).toEqual([0, 1, 1, 2, 3, 12]);
  expect(errors()).toEqual([]);
});

test('секретное значение: показать, обратный отсчёт, скрыть, копировать, ошибка, многострочное, hide() при уходе со страницы', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors } = await open(page, '/passwords.html');
  const pw = page.locator('#sv-password .b24-secret-value');
  await expect(pw.locator('.b24-secret-value__text')).toHaveText('••••••••••');
  await pw.locator('.b24-secret-value__reveal').click();
  await expect(pw).toHaveClass(/is-revealed/);
  await expect(pw.locator('.b24-secret-value__text')).toHaveText('Kx7!vQ2#pLm9');
  await expect(pw.locator('.b24-secret-value__status')).toHaveText(/Скроется через (30|29) с/);
  await expect(page.locator('#sv-log')).toContainText('показан пароль');
  await pw.locator('.b24-secret-value__reveal').click(); // «Скрыть»
  await expect(pw).not.toHaveClass(/is-revealed/);
  await expect(pw.locator('.b24-secret-value__text')).toHaveText('••••••••••');
  await expect(pw.locator('.b24-secret-value__status')).toBeHidden();
  // копировать — отдельный onCopy, «Скопировано» на кнопке
  await pw.locator('.b24-secret-value__copy').click();
  await expect(pw.locator('.b24-secret-value__copy')).toHaveClass(/is-copied/);
  await expect(pw.locator('.b24-secret-value__copy')).toHaveAttribute('title', 'Скопировано');
  await expect(pw.locator('.b24-secret-value__copy span')).toHaveCount(0); // по умолчанию только иконки
  await expect(page.locator('#sv-log')).toContainText('скопирован пароль');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Kx7!vQ2#pLm9');
  // ошибка
  const api = page.locator('#sv-api .b24-secret-value');
  await expect(api.locator('.b24-secret-value__copy')).toHaveCount(0);
  await api.locator('.b24-secret-value__reveal').click();
  await expect(api).toHaveClass(/is-error/);
  await expect(api.locator('.b24-secret-value__error')).toHaveText('Нет прав: ключ видит только владелец');
  await expect(api.locator('.b24-secret-value__text')).toHaveText('••••••••••');
  // многострочное без автоскрытия
  const note = page.locator('#sv-note .b24-secret-value');
  await note.locator('.b24-secret-value__reveal').click();
  await expect(note.locator('.b24-secret-value__text')).toContainText('Касса № 3 у входа.');
  expect(await note.locator('.b24-secret-value__text').evaluate((el) => getComputedStyle(el).display)).toBe('block'); // показанное — блоком, скрытое было в строку
  await expect(note.locator('.b24-secret-value__status')).toBeHidden();
  // автоскрытие: отсчёт у кода восстановления (15 с) — ускоряем через фиктивное время
  const rec = page.locator('#sv-recovery .b24-secret-value');
  await rec.locator('.b24-secret-value__reveal').click();
  await expect(rec).toHaveClass(/is-revealed/);
  await page.evaluate(() => { const d = Date.now; (Date as any).now = () => d() + 20000; });
  await expect(rec).not.toHaveClass(/is-revealed/, { timeout: 3000 });
  await page.evaluate(() => { delete (Date as any).now; });
  // уход со страницы (visibilitychange) прячет всё
  expect(await note.evaluate((el) => el.classList.contains('is-revealed'))).toBe(true);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(note).not.toHaveClass(/is-revealed/);
  expect(errors()).toEqual([]);
});

test('редактор доступа: без дублей субъекта, подсказка уровня, удаление, «+ Добавить», унаследованные строки, скрытые поля формы', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const ed = page.locator('#np-access .b24-access');
  await expect(ed.locator('.b24-access__row--inherited')).toHaveCount(1);
  await expect(ed.locator('.b24-access__row--inherited .b24-access__tag')).toContainText('Унаследовано: папка «Общие»');
  const rows = ed.locator('.b24-access__list .b24-access__row');
  await expect(rows).toHaveCount(2);
  // в первой строке выбран отдел поддержки; Анна (занята второй строкой) и Иван (унаследован) в её вариантах отсутствуют
  const opts = await rows.nth(0).locator('.b24-access__subject select option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
  expect(opts).toEqual(['d1', 'u2', 'd2', 'g1']);
  await expect(rows.nth(0).locator('.b24-access__hint')).toHaveText('Подставляет пароль в форму входа, но не показывает его');
  await rows.nth(0).locator('.b24-access__level select').selectOption('view');
  await expect(rows.nth(0).locator('.b24-access__hint')).toHaveText('Видит и копирует пароль');
  await expect(page.locator('#np-out')).toHaveText('Доступ: d1→view, u1→edit');
  await ed.locator('.b24-access__add').click();
  await expect(rows).toHaveCount(3);
  expect(await rows.nth(2).locator('.b24-access__subject select').inputValue()).toBe('u2'); // первый свободный
  await rows.nth(1).locator('.b24-access__remove').click();
  await expect(rows).toHaveCount(2);
  const hidden = await ed.locator('input[type=hidden]').evaluateAll((i) => i.map((x) => `${(x as HTMLInputElement).name}=${(x as HTMLInputElement).value}`));
  expect(hidden).toEqual(['access[0][subject]=d1', 'access[0][level]=view', 'access[1][subject]=u2', 'access[1][level]=fill']);
  const v = await page.evaluate(() => (window as any).__access.getValue());
  expect(v).toEqual([{ subject: 'd1', level: 'view' }, { subject: 'u2', level: 'fill' }]);
  // все субъекты заняты — «+ Добавить» прячется
  await page.evaluate(() => (window as any).__access.setValue([{ subject: 'u1', level: 'view' }, { subject: 'u2', level: 'view' }, { subject: 'd1', level: 'view' }, { subject: 'd2', level: 'view' }, { subject: 'g1', level: 'view' }]));
  await expect(ed.locator('.b24-access__add')).toBeHidden();
  expect(errors()).toEqual([]);
});

test('папки: setActive/setCount, событие b24:folder-select, select на узком экране синхронен', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const events: string[] = [];
    host.addEventListener('b24:folder-select', (e: any) => events.push(e.detail.id));
    const f = B.createFolderList(host, { items: [{ id: 'a', label: 'А', count: 2 }, { id: 'b', label: 'Б', href: '#b' }], active: 'a', onSelect: () => {} });
    f.setActive('b');
    const quiet = events.length;
    f.setActive('a', { emit: true });
    f.setCount('a', 7);
    const sel = host.querySelector('select') as HTMLSelectElement;
    return { quiet, events, selVal: sel.value, selText: sel.options[0].text, active: host.querySelector('.is-active')?.textContent, items: host.querySelectorAll('.b24-folders__item').length, isLink: host.querySelector('[data-id="b"]')?.tagName };
  });
  expect(r.quiet).toBe(0);
  expect(r.events).toEqual(['a']);
  expect(r.selVal).toBe('a');
  expect(r.selText).toBe('А (7)');
  expect(r.active).toContain('А');
  expect(r.items).toBe(2);
  expect(r.isLink).toBe('A');
  expect(errors()).toEqual([]);
});

test('0.119.1: раскладка папок не растягивается гридом; setEmpty; ошибка секрета отдельной строкой; «пусто»; клавиатура и aria-label у папок', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  // правая колонка не шире своей дорожки, грид прокручивается внутри обёртки
  const lay = await page.evaluate(() => {
    const layout = document.querySelector('.b24-folders-layout')!;
    const right = layout.children[1] as HTMLElement;
    const wrap = right.querySelector('.b24-table-wrap')!;
    return { layoutRight: layout.getBoundingClientRect().right, rightRight: right.getBoundingClientRect().right, wrapScroll: wrap.scrollWidth, wrapClient: wrap.clientWidth, pageOver: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(lay.rightRight).toBeLessThanOrEqual(lay.layoutRight + 1);
  expect(lay.pageOver).toBeLessThanOrEqual(0);
  // setEmpty: у архива свой текст без кнопки
  if (isMobile(page)) await page.locator('select.b24-folders__select').selectOption('archive');
  else await page.locator('.b24-folders__item', { hasText: 'Архив' }).click();
  const grid = page.locator('#vault-grid');
  await expect(grid.locator('.b24-datagrid__empty .b24-empty__title')).toHaveText('Архив пуст');
  await expect(grid.locator('.b24-datagrid__empty button')).toHaveCount(0);
  await page.evaluate(() => (window as any).B24UI.getGrid('#vault-grid').setEmpty({ text: 'Ничего не найдено', action: { label: 'Сбросить фильтр' } }));
  await expect(grid.locator('.b24-datagrid__empty .b24-empty__text')).toHaveText('Ничего не найдено');
  await expect(grid.locator('.b24-datagrid__empty button')).toHaveText('Сбросить фильтр');
  await grid.locator('.b24-datagrid__empty button').click(); // кнопка без onClick — событие b24:empty-action
  await expect(page.locator('.b24-toast').last()).toContainText('Создать запись');
  await page.evaluate(() => (window as any).B24UI.getGrid('#vault-grid').setEmpty(null));
  await expect(grid.locator('.b24-datagrid__empty')).toHaveCount(0);
  // ошибка — под значением, кнопки на месте
  const api = page.locator('#sv-api .b24-secret-value');
  await api.locator('.b24-secret-value__reveal').click();
  await expect(api).toHaveClass(/is-error/);
  const pos = await api.evaluate((el) => ({ btn: el.querySelector('.b24-secret-value__reveal')!.getBoundingClientRect(), st: el.querySelector('.b24-secret-value__error')!.getBoundingClientRect(), txt: el.querySelector('.b24-secret-value__text')!.getBoundingClientRect() }));
  expect(pos.st.top).toBeGreaterThanOrEqual(pos.btn.bottom - 1);
  expect(Math.abs(pos.btn.top - pos.txt.top)).toBeLessThan(pos.txt.height + 8);
  // пусто: onReveal → null
  const sms = page.locator('#sv-sms .b24-secret-value');
  await sms.locator('.b24-secret-value__reveal').click();
  await expect(sms).toHaveClass(/is-empty/);
  await expect(sms.locator('.b24-secret-value__text')).toHaveText('SMS за 15 мин не было');
  await expect(sms.locator('.b24-secret-value__copy')).toBeHidden();
  await expect(sms.locator('.b24-secret-value__reveal')).toBeHidden();
  if (!isMobile(page)) {
    // ☰ находится по роли; стрелки ходят по пунктам; Esc закрывает меню
    const menuBtn = page.getByRole('button', { name: 'Действия с папкой Бухгалтерия' });
    await expect(menuBtn).toHaveCount(1);
    await page.locator('.b24-folders__item', { hasText: 'Все пароли' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.b24-folders__item', { hasText: 'Мои' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.locator('.b24-folders__item', { hasText: 'Архив' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('.b24-folders__item', { hasText: 'Все пароли' })).toBeFocused();
    await menuBtn.click();
    await expect(page.locator('.b24-context-menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-context-menu')).toHaveCount(0);
  }
  expect(errors()).toEqual([]);
});

test('b24-props--hover: подсветка строки при наведении до краёв карточки, иконки проявляются; при фокусе — тоже', async ({ page }) => {
  const { errors } = await open(page, '/passwords.html');
  if (isMobile(page)) { expect(errors()).toEqual([]); return; } // на тач-эмуляции hover нет
  const row = page.locator('#sec-record .b24-props--hover .b24-prop').nth(1); // Логин
  const before = await row.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, op: getComputedStyle(el.querySelector('.b24-copy-btn')!).opacity }));
  expect(before.op).toBe('0.55');
  await row.hover();
  await expect.poll(() => row.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before.bg);
  await expect.poll(() => row.evaluate((el) => getComputedStyle(el.querySelector('.b24-copy-btn')!).opacity)).toBe('1');
  // строка шире текста: выходит до краёв тела карточки
  const geo = await row.evaluate((el) => ({ row: el.getBoundingClientRect(), body: el.closest('.b24-card__body')!.getBoundingClientRect() }));
  expect(Math.abs(geo.row.left - geo.body.left)).toBeLessThan(1);
  expect(Math.abs(geo.row.right - geo.body.right)).toBeLessThan(1);
  // фокус внутри строки — подсветка и иконки без наведения
  await page.mouse.move(0, 0);
  const pw = page.locator('#sec-record .b24-props--hover .b24-prop').nth(2);
  await pw.locator('.b24-secret-value__reveal').focus();
  await expect.poll(() => pw.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before.bg);
  await expect.poll(() => pw.evaluate((el) => getComputedStyle(el.querySelector('.b24-secret-value__copy')!).opacity)).toBe('1');
  expect(errors()).toEqual([]);
});
