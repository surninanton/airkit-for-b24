import { test, expect, type Page } from '@playwright/test';
import { open, isMobile } from './helpers';

// Поведение компонентов приложения на demo/index.html (десктоп: грид, канбан и попапы рассчитаны на мышь)
test.beforeEach(async ({ page }) => {
  test.skip(isMobile(page), 'компоненты приложения проверяем на десктопе');
  // чистое состояние грида один раз за тест, а не при каждой перезагрузке
  await page.addInitScript(() => { if (!sessionStorage.getItem('b24-test')) { localStorage.clear(); sessionStorage.setItem('b24-test', '1'); } });
  await open(page, '/index.html');
});
// после пересборки витрины таблица и канбан — на lists.html, даты — на forms.html, окна — на overlays.html
const on = (path: string) => test.beforeEach(async ({ page }) => { await open(page, path); });

const grid = (page: Page) => page.locator('table[data-b24-grid]');
const ids = (page: Page) => grid(page).locator('tbody tr[data-id]:not([data-parent])').evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset.id));

test.describe('грид', () => {
  on('/lists.html');
  test('сортировка по столбцу', async ({ page }) => {
    const sum = grid(page).locator('th[data-key="sum"]');
    await sum.click();
    const first = await ids(page);
    await sum.click();
    const second = await ids(page);
    expect(second).toEqual([...first].reverse());
    expect(new Set(first)).toEqual(new Set(['101', '102', '103']));
  });

  test('«выбрать все» и групповые действия', async ({ page }) => {
    await grid(page).locator('thead input[data-b24-check-all]').check();
    const bar = page.locator('.b24-grid-panel');
    await expect(bar.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 3 / 3');
    await bar.getByRole('button', { name: 'Выгрузить' }).click();
    await expect(page.locator('.b24-toast').last()).toContainText('export: 101, 102, 103');
    await grid(page).locator('tbody tr[data-id="102"] input[type="checkbox"]').uncheck();
    await expect(bar.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 2 / 3');
  });

  test('меню строки учитывает data-actions', async ({ page }) => {
    await grid(page).locator('tr[data-id="103"] .b24-table__row-menu').click();
    const items = page.locator('.b24-popup .b24-menu__item:visible');
    await expect(items).toHaveText(['Открыть', 'Копировать']);
    await items.first().click();
    await expect(page.locator('.b24-toast').last()).toContainText('Строка #103: open');
  });

  test('редактирование ячейки: отказ сервера и сохранение', async ({ page }) => {
    const cell = grid(page).locator('tr[data-id="101"] td[data-col="sum"], tr[data-id="101"] td.b24-table__num').first();
    await cell.dblclick();
    const input = cell.locator('input');
    await input.fill('20000000');
    await input.press('Enter');
    await expect(cell).toContainText('требует согласования');
    await input.fill('5000');
    await input.press('Enter');
    await expect(cell).toHaveText(/5\s000 ₽/);
    await expect(cell.locator('input')).toHaveCount(0);
  });

  test('скрытие столбца сохраняется после перезагрузки', async ({ page }) => {
    await page.locator('.b24-table__settings').first().click();
    await page.locator('.b24-popup').getByText('Заметка', { exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(grid(page).locator('th[data-key="note"]')).toBeHidden();
    await page.reload();
    await expect(grid(page).locator('th[data-key="note"]')).toBeHidden();
  });
});

test.describe('подвал грида', () => {
  on('/lists.html');
  test('без отметки — действия по фильтру и «Всего», с отметкой — групповые', async ({ page }) => {
    const bar = page.locator('.b24-grid-panel');
    await expect(bar).toBeVisible();
    await expect(bar.locator('.b24-grid-panel__total')).toHaveText('Всего: 137');
    await expect(bar.getByRole('button', { name: 'Удалить по фильтру (137)' })).toBeVisible();
    await expect(bar.getByRole('button', { name: 'Выгрузить', exact: true })).toBeHidden();
    await bar.getByRole('button', { name: 'Выгрузить всё по фильтру (137)' }).click();
    await expect(page.locator('.b24-toast').last()).toContainText('export-filter:');

    await grid(page).locator('tbody tr[data-id="101"] input[type="checkbox"]').check();
    await expect(bar.getByRole('button', { name: 'Удалить по фильтру (137)' })).toBeHidden();
    await expect(bar.getByRole('button', { name: 'Выгрузить', exact: true })).toBeVisible();
    await bar.getByRole('button', { name: 'Снять выделение' }).click();
    await expect(bar.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 0 / 3');
  });

  test('страницы, размер страницы запоминается, «Показать ещё» догружает строки', async ({ page }) => {
    const bar = page.locator('.b24-grid-panel');
    await expect(bar.locator('.b24-pagination__item[aria-current="page"]')).toHaveText('1');
    await expect(bar.locator('.b24-pagination__item').last()).toBeEnabled();
    await bar.locator('.b24-pagination__item', { hasText: /^2$/ }).click();
    await expect(page.locator('.b24-toast').last()).toContainText('Страница 2');
    await bar.locator('.b24-grid-panel__size select').selectOption('50');
    await expect(page.locator('.b24-toast').last()).toContainText('На странице: 50');
    await page.reload();
    await expect(page.locator('.b24-grid-panel__size select')).toHaveValue('50');
    // восстановленный размер приходит событием — серверный шаблон узнаёт, что строк нужно 50
    await expect(page.locator('.b24-toast').last()).toContainText('На странице: 50');

    const more = page.locator('.b24-grid-more');
    await more.click();
    await expect(grid(page).locator('tbody tr[data-id]:not([data-parent])')).toHaveCount(6);
    // пейджер идёт за «Показать ещё»: текущая — порция под шапкой таблицы; «›» — за последней подгруженной, «‹» — перед первой
    const toRow = (id: string) => page.evaluate((id) => {
      const r = document.querySelector(`tr[data-id="${id}"]`)!.getBoundingClientRect();
      const head = document.querySelector('table[data-b24-grid] thead')!.getBoundingClientRect();
      window.scrollBy(0, r.top - head.height + 4);   // шапка липнет к верху окна (в демо нет шапки оболочки): строка уходит под неё

    }, id);
    await toRow('200');   // первая строка второй порции ушла под шапку → активна 2
    await expect(bar.locator('.b24-pagination__item[aria-current="page"]')).toHaveText('2');
    await expect(bar.locator('.b24-pagination__item.is-loaded')).toHaveText(['1']);
    await expect(bar.locator('.b24-pagination__item[aria-label="Назад"]')).toBeDisabled();
    await expect(bar.locator('.b24-pagination__item[aria-label="Вперёд"]')).toBeEnabled();
    await page.evaluate(() => window.scrollTo(0, 0));   // назад вверх — номер уменьшается
    await expect(bar.locator('.b24-pagination__item[aria-current="page"]')).toHaveText('1');
    await expect(bar.locator('.b24-pagination__item.is-loaded')).toHaveText(['2']);
    await expect(page.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 0 / 6');
    // у догруженных строк работают отметка и меню
    await grid(page).locator('tbody tr[data-id="200"] input[type="checkbox"]').check();
    await expect(page.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 1 / 6');
    await expect(grid(page).locator('thead input[data-b24-check-all]')).toHaveJSProperty('indeterminate', true);
    await expect(grid(page).locator('tr[data-id="200"] .b24-table__row-menu')).toHaveCount(1);
    await more.click(); await expect(grid(page).locator('tbody tr[data-id]:not([data-parent])')).toHaveCount(9);
    await toRow('203');
    await expect(bar.locator('.b24-pagination__item[aria-current="page"]')).toHaveText('3');
    await expect(bar.locator('.b24-pagination__item.is-loaded')).toHaveText(['1', '2']);
    await more.click(); await expect(grid(page).locator('tbody tr[data-id]:not([data-parent])')).toHaveCount(12);
    await expect(more).toBeHidden();
    // всего 137 при 50 на странице — три страницы, дальше пейджер не уходит
    await expect(bar.locator('.b24-pagination__item[aria-current="page"]')).toHaveText('3');
    await expect(bar.locator('.b24-pagination__item[aria-label="Вперёд"]')).toBeDisabled();
  });
});

test('getGrid и replaceRows для автоинициализированного грида', async ({ page }) => {
  await open(page, '/lists.html');
  const res = await page.evaluate(async () => {
    const g = (window as unknown as { B24UI: { getGrid(sel: string): any } }).B24UI.getGrid('table[data-b24-grid]'); // eslint-disable-line @typescript-eslint/no-explicit-any
    await g.replaceRows('<tr data-id="900"><td class="b24-table__cell-check"><label class="b24-check"><input type="checkbox"></label></td><td>Новая порция</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>', { hasMore: false, total: 1 });
    return { pag: g.getPagination(), rows: document.querySelectorAll('table[data-b24-grid] tbody tr[data-id]').length };
  });
  expect(res.rows).toBe(1);
  expect(res.pag.hasMore).toBe(false);
  await expect(page.locator('.b24-grid-panel__selected')).toHaveText('Отмечено: 0 / 1');
  await expect(page.locator('.b24-grid-panel__total')).toHaveText('Всего: 1');
  await expect(page.locator('.b24-grid-more')).toBeHidden();
  await expect(grid(page).locator('tr[data-id="900"] .b24-table__row-menu')).toHaveCount(1);
});

test.describe('фильтр', () => {
  test('пресет, «Найти» и фильтр для REST', async ({ page }) => {
    const f = page.locator('#demo-filter');
    await expect(f.locator('.b24-filter__chip').first()).toContainText('Сделки в работе');
    await f.locator('.b24-filter__icon[aria-haspopup]').click();
    const popup = page.locator('.b24-filter-popup');
    await expect(popup).toBeVisible();
    await popup.getByRole('button', { name: 'Найти' }).click();
    await expect(page.locator('#filter-output')).toContainText('"=STAGE_ID": "NEW"');
    await f.locator('.b24-filter__chip-remove').first().click();
    await expect(page.locator('#filter-output')).not.toContainText('STAGE_ID');
  });

  test('поиск строкой', async ({ page }) => {
    const input = page.locator('#demo-filter .b24-filter__input');
    await input.fill('ромашка');
    await input.press('Enter');
    await expect(page.locator('#filter-output')).toContainText('ромашка');
  });
});

test.describe('даты и время', () => {
  on('/forms.html');
  test('календарь: выбор дня и Esc', async ({ page }) => {
    await page.locator('#dp-1').click();
    const cal = page.locator('.b24-calendar:visible');
    await expect(cal).toBeVisible();
    await cal.locator('.b24-calendar__day', { hasText: /^15$/ }).first().click();
    await expect(page.locator('#dp-1')).toHaveValue(/^15\.\d\d\.\d{4}$/);
    await page.locator('#dp-1').click();
    await expect(page.locator('.b24-calendar:visible')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-calendar:visible')).toHaveCount(0);
  });

  test('ручной ввод даты и мин. дата', async ({ page }) => {
    await page.locator('#dp-1').fill('01.12.2026');
    await page.locator('#dp-1').press('Tab');
    await expect(page.locator('#dp-1')).toHaveValue('01.12.2026');
    await page.locator('#dp-4').click();
    await expect(page.locator('.b24-calendar:visible .b24-calendar__day[disabled], .b24-calendar:visible .b24-calendar__day[aria-disabled="true"]').first()).toBeVisible();
  });

  test('время: шаг и границы', async ({ page }) => {
    await page.locator('#tp-2').click();
    const cells = page.locator('.b24-timepicker__cell:visible');
    await expect(cells.first()).toBeVisible();
    const minutes = await page.locator('.b24-timepicker__col:visible').nth(1).locator('.b24-timepicker__cell').allTextContents();
    expect(minutes.slice(0, 3)).toEqual(['00', '05', '10']);
    await page.keyboard.press('Escape');
    await page.locator('#tp-2').fill('23:30');
    await page.locator('#tp-2').press('Tab');
    expect(await page.locator('#tp-2').inputValue()).not.toBe('23:30');
  });

  test('время: setRange и hideDisabled', async ({ page }) => {
    await page.evaluate(() => {
      const w = window as unknown as { B24UI: typeof import('../src/js/index'); tp: ReturnType<typeof import('../src/js/index').timepicker> };
      const input = document.createElement('input');
      input.id = 'tp-hide'; input.className = 'b24-input'; input.value = '09:00';
      document.body.prepend(input);
      w.tp = w.B24UI.timepicker(input, { step: 30, min: '08:00', max: '12:00', hideDisabled: true });
    });
    await page.locator('#tp-hide').click();
    const hours = () => page.locator('.b24-timepicker__col:visible').first().locator('.b24-timepicker__cell').allTextContents();
    expect(await hours()).toEqual(['08', '09', '10', '11', '12']);
    await page.evaluate(() => (window as unknown as { tp: { setRange(a: string, b: string): void } }).tp.setRange('10:30', '13:00'));
    expect(await hours()).toEqual(['10', '11', '12', '13']);
    // значение вне нового диапазона не тронуто
    await expect(page.locator('#tp-hide')).toHaveValue('09:00');
    // без hideDisabled часы остаются, но выключены
    await page.evaluate(() => {
      const w = window as unknown as { B24UI: typeof import('../src/js/index') };
      const i = document.createElement('input'); i.id = 'tp-dis'; document.body.prepend(i);
      w.B24UI.timepicker(i, { min: '10:00', max: '12:00' });
    });
    await page.keyboard.press('Escape');
    await page.locator('#tp-dis').click();
    expect((await hours()).length).toBe(24);
  });

  test('несколько значений: добавление и предел', async ({ page }) => {
    const multi = page.locator('[data-b24-multi][data-type="time"]');
    await expect(multi.locator('.b24-multi__chip')).toHaveCount(2);
    await expect(multi.locator('.b24-multi__chip').first()).toContainText('09:00'); // отсортированы
    await multi.locator('.b24-multi__chip .b24-tag__remove').first().click();
    await expect(multi.locator('.b24-multi__chip')).toHaveCount(1);
  });
});

test.describe('канбан', () => {
  on('/lists.html');
  test('перетаскивание карточки в другую стадию', async ({ page }) => {
    const card = page.locator('#demo-kanban .b24-kanban-card[data-id="2"]');
    const target = page.locator('#demo-kanban .b24-kanban__column[data-column="work"] .b24-kanban__items');
    await card.scrollIntoViewIfNeeded();
    const from = (await card.boundingBox())!;
    const to = (await target.boundingBox())!;
    await page.mouse.move(from.x + 20, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y + 30, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + 40, { steps: 12 });
    await page.mouse.up();
    await expect(target.locator('.b24-kanban-card[data-id="2"]')).toHaveCount(1);
  });
});

test.describe('окна', () => {
  on('/overlays.html');
  test('модальное окно: фокус внутри, Esc закрывает, фокус возвращается', async ({ page }) => {
    const btn = page.locator('#open-modal');
    await btn.click();
    const modal = page.locator('.b24-modal:visible');
    await expect(modal).toContainText('Настройки интеграции');
    expect(await modal.evaluate((m) => m.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-modal:visible')).toHaveCount(0);
    await expect(btn).toBeFocused();
  });

  test('подтверждение возвращает выбор', async ({ page }) => {
    await page.click('#open-confirm');
    await page.locator('.b24-modal:visible').getByRole('button', { name: 'Удалить' }).click();
    await expect(page.locator('.b24-toast').last()).toContainText('Сделка удалена');
    await page.click('#open-confirm');
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-toast').last()).toContainText('Отменено');
  });

  test('слайдер и вложенный слайдер закрываются по очереди', async ({ page }) => {
    await page.click('#open-panel');
    const panels = page.locator('.b24-sidepanel:visible');
    await expect(panels).toHaveCount(1);
    await panels.first().locator('#nested').click();
    await expect(page.locator('.b24-sidepanel:visible')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-sidepanel:visible')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-sidepanel:visible')).toHaveCount(0);
  });
});

test.describe('во фрейме портала', () => {
  test('тост показывается у места клика, а не внизу всего контента', async ({ page }) => {
    await page.evaluate(() => { document.body.innerHTML = '<iframe src="/overlays.html" style="width:1200px;height:800px;border:0"></iframe>'; });
    const frame = page.frameLocator('iframe');
    await expect(frame.locator('#toast-ok')).toBeVisible({ timeout: 10000 });
    // autoFitFrame ставит этот класс, когда приложение открыто в портале (там есть BX24)
    await frame.locator('html').evaluate((el) => el.classList.add('b24-in-frame'));
    await frame.locator('#toast-ok').scrollIntoViewIfNeeded();
    await frame.locator('#toast-ok').click();
    const stack = frame.locator('.b24-toast-stack');
    await expect(stack).toHaveClass(/b24-toast-stack--anchored/);
    const btnY = (await frame.locator('#toast-ok').boundingBox())!.y;
    const toastY = (await frame.locator('.b24-toast').last().boundingBox())!.y;
    expect(Math.abs(toastY - btnY)).toBeLessThan(400);
  });
});

test.describe('блок разработчика', () => {
  test('счётчик непрочитанных: data-counter, setCounter, событие, 99+', async ({ page }) => {
    const btn = page.locator('.b24-vendor');
    const badge = btn.locator('.b24-counter');
    await expect(badge).toHaveText('3');
    await expect(btn).toHaveAttribute('aria-label', /Непрочитанных ответов: 3/);
    await btn.click();
    const item = page.locator('.b24-vendor-menu .b24-menu__item', { hasText: 'Мои обращения' });
    await expect(item.locator('.b24-counter')).toHaveText('3');
    await page.keyboard.press('Escape');

    await page.evaluate(() => (window as unknown as { B24UI: { getVendor(s: string): { setCounter(n: number): void } } }).B24UI.getVendor('[data-b24-vendor]').setCounter(150));
    await expect(badge).toHaveText('99+');
    await page.evaluate(() => document.querySelector('[data-b24-vendor]')!.dispatchEvent(new CustomEvent('b24:vendor-counter', { detail: { count: 0 } })));
    await expect(badge).toBeHidden();
    await expect(btn).not.toHaveAttribute('aria-label', /Непрочитанных/);
  });

  test('sameOrigin: self — свои ссылки в той же вкладке, чужие в новой', async ({ page }) => {
    const r = await page.evaluate(() => {
      const host = document.createElement('div');
      document.body.append(host);
      const B = (window as unknown as { B24UI: { createVendor(el: HTMLElement, o: unknown): unknown } }).B24UI;
      B.createVendor(host, { name: 'Тест', sameOrigin: 'self', links: { support: '/support/', privacy: '/privacy/', contacts: 'https://example.com/contacts' } });
      const a = (label: string) => [...host.querySelectorAll<HTMLAnchorElement>('.b24-menu__item')].find((x) => x.textContent!.includes(label))!;
      return { support: a('Мои обращения').target, contacts: a('Контакты').target };
    });
    expect(r).toEqual({ support: '', contacts: '_blank' });
  });
});

test('планировщик: шапка и угол покрывают всю ширину прокрутки (при прокрутке вправо угол остаётся слева)', async ({ page }) => {
  await open(page, '/scheduler.html');
  const vp = page.locator('.b24-scheduler__viewport').first();
  await vp.evaluate((v) => { v.scrollLeft = v.scrollWidth; });
  const r = await page.evaluate(() => {
    const q = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const v = q('.b24-scheduler__viewport'); const head = q('.b24-scheduler__head'); const corner = q('.b24-scheduler__corner');
    const scale = q('.b24-scheduler__scale');
    return { cornerLeft: Math.round(corner.left - v.left), headRight: Math.round(head.right), scaleRight: Math.round(scale.right) };
  });
  expect(r.cornerLeft).toBe(0);
  expect(r.headRight).toBeGreaterThanOrEqual(r.scaleRight);
});

test('toast: onClose с причиной (user, action, timeout, limit, api) и key для дедупликации', async ({ page }) => {
  await open(page, '/index.html');
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const log: string[] = [];
    document.querySelectorAll('.b24-toast').forEach((e) => e.remove());
    B.toast('user', { duration: 0, onClose: (x: string) => log.push('user:' + x) });
    (document.querySelector('.b24-toast__close') as HTMLElement).click();
    B.toast('act', { duration: 0, action: { label: 'Ок', onClick: () => {} }, onClose: (x: string) => log.push('act:' + x) });
    (document.querySelector('.b24-toast__action') as HTMLElement).click();
    B.toast('time', { duration: 30, onClose: (x: string) => log.push('time:' + x) });
    await new Promise((res) => setTimeout(res, 120));
    const h = B.toast('api', { duration: 0, onClose: (x: string) => log.push('api:' + x) });
    await h.close(); await h.close();
    await new Promise((res) => setTimeout(res, 400));
    // переполнение стопки: самые старые — limit
    for (let i = 0; i < B.TOAST_LIMIT + 2; i++) B.toast('t' + i, { duration: 0, onClose: (x: string) => log.push('t' + i + ':' + x) });
    // ключ: один тост, текст обновляется
    B.toast('v1', { key: 'k', duration: 0 }); B.toast('v2', { key: 'k', duration: 0 });
    const keyed = Array.from(document.querySelectorAll('.b24-toast')).filter((e) => e.textContent?.includes('v')).map((e) => e.querySelector('.b24-toast__text')!.textContent);
    return { log, keyed };
  });
  expect(r.log.slice(0, 4)).toEqual(['user:user', 'act:action', 'time:timeout', 'api:api']);
  expect(r.log.filter((x) => x.endsWith(':limit')).length).toBeGreaterThanOrEqual(2);
  expect(r.keyed).toEqual(['v2']);
});
