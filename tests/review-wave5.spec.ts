import { test, expect, type Page } from '@playwright/test';
import { open } from './helpers';

/* Волна 5 ревью: общие хелперы всплывашек (onOutside, placeNear), общий жест перетаскивания (dragGesture),
 * setValue(v, { emit }), события b24:<компонент>-change, name[] у комбобокса, pageWindow и пути отказа промисов. */

type W = Window & { B24UI: any; __r?: unknown };
const mount = (page: Page) => page.evaluate(() => {
  const host = document.createElement('div');
  host.id = 'w5-host';
  host.style.cssText = innerWidth < 960 ? 'position:fixed;left:8px;right:8px;top:40px;z-index:5000;background:#fff;' : 'position:fixed;left:320px;top:40px;width:600px;z-index:5000;background:#fff;'; // правее меню примеров
  document.body.append(host);
});

test('onOutside: меню закрывается по pointerdown снаружи, даже если страница делает stopPropagation', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const trigger = document.createElement('button'); trigger.textContent = 'Меню'; trigger.id = 'w5-trigger';
    const popup = document.createElement('div'); popup.innerHTML = '<div class="b24-menu"><button class="b24-menu__item">Пункт</button></div>';
    const stopper = document.createElement('div'); stopper.id = 'w5-stop'; stopper.textContent = 'виджет'; stopper.style.cssText = 'margin-top:200px;padding:20px;background:#eee;';
    stopper.addEventListener('pointerdown', (e) => e.stopPropagation()); // «чужой» виджет глотает события
    host.append(trigger, popup, stopper);
    B.dropdown(trigger, popup);
  });
  await page.click('#w5-trigger');
  await expect(page.locator('.b24-popup .b24-menu__item', { hasText: 'Пункт' })).toBeVisible();
  await page.click('#w5-stop');
  await expect(page.locator('.b24-popup .b24-menu__item', { hasText: 'Пункт' })).toBeHidden();
  expect(errors()).toEqual([]);
});

test('placeNear: у нижнего края окна список времени и меню раскрываются вверх', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const bar = document.createElement('div');
    bar.style.cssText = `position:fixed;left:${innerWidth < 960 ? 8 : 320}px;bottom:8px;display:flex;gap:12px;z-index:5000;`;
    const input = document.createElement('input'); input.className = 'b24-input'; input.id = 'w5-time';
    const trigger = document.createElement('button'); trigger.textContent = 'Меню'; trigger.id = 'w5-trigger2';
    const popup = document.createElement('div'); popup.innerHTML = '<div class="b24-menu">' + Array.from({ length: 6 }, (_, i) => `<button class="b24-menu__item">Пункт ${i}</button>`).join('') + '</div>';
    bar.append(input, trigger, popup);
    document.body.append(bar);
    B.timepicker(input);
    B.dropdown(trigger, popup);
  });
  await page.click('#w5-time');
  const tp = page.locator('.b24-timepicker-popup');
  await expect(tp).toBeVisible();
  const [tpBox, inBox] = await Promise.all([tp.boundingBox(), page.locator('#w5-time').boundingBox()]);
  expect(tpBox!.y + tpBox!.height).toBeLessThanOrEqual(inBox!.y + 1);
  await page.keyboard.press('Escape');
  await page.click('#w5-trigger2');
  const menu = page.locator('.b24-popup', { hasText: 'Пункт 5' });
  await expect(menu).toBeVisible();
  const [mBox, tBox] = await Promise.all([menu.boundingBox(), page.locator('#w5-trigger2').boundingBox()]);
  expect(mBox!.y + mBox!.height).toBeLessThanOrEqual(tBox!.y + 1);
  expect(errors()).toEqual([]);
});

test('dragGesture: сортируемый список — перетаскивание за ручку мышью меняет порядок, Esc отменяет, событие b24:sortable-change', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const w = window as unknown as W & { __orders: string[][]; __events: string[][] };
    w.__orders = []; w.__events = [];
    B.createSortable(host, {
      items: [{ id: 'a', title: 'Альфа' }, { id: 'b', title: 'Бета' }, { id: 'c', title: 'Гамма' }],
      onReorder: (ids: string[]) => { w.__orders.push(ids); },
    });
    host.addEventListener('b24:sortable-change', (e) => { w.__events.push((e as CustomEvent).detail.value); });
  });
  const handles = page.locator('#w5-host .b24-sortable__handle');
  const first = await handles.nth(0).boundingBox();
  const third = await handles.nth(2).boundingBox();
  // тянем «Альфа» под «Гамма»
  await page.mouse.move(first!.x + first!.width / 2, first!.y + first!.height / 2);
  await page.mouse.down();
  await page.mouse.move(first!.x + first!.width / 2, first!.y + 20, { steps: 3 });
  await page.mouse.move(third!.x + third!.width / 2, third!.y + third!.height + 10, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __orders: string[][] }).__orders.at(-1))).toEqual(['b', 'c', 'a']);
  expect(await page.evaluate(() => (window as unknown as { __events: string[][] }).__events.at(-1))).toEqual(['b', 'c', 'a']);
  await expect(page.locator('#w5-host .b24-sortable__item').first()).toContainText('Бета');
  // Esc во время перетаскивания — порядок прежний, onReorder не зовётся
  const h0 = await handles.nth(0).boundingBox();
  await page.mouse.move(h0!.x + h0!.width / 2, h0!.y + h0!.height / 2);
  await page.mouse.down();
  await page.mouse.move(h0!.x + h0!.width / 2, h0!.y + 120, { steps: 6 });
  await expect(page.locator('#w5-host .b24-sortable__item.is-dragging')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('#w5-host .b24-sortable__item').first()).toContainText('Бета');
  expect(await page.evaluate(() => (window as unknown as { __orders: string[][] }).__orders.length)).toBe(1);
  expect(errors()).toEqual([]);
});

test('dragGesture: столбец грида переносится мышью, клик после переноса не сортирует', async ({ page }) => {
  test.skip(((page.viewportSize()?.width ?? 1280) < 960), 'на телефоне заголовки грида в один экран не помещаются');
  const { errors } = await open(page, '/lists.html');
  const table = page.locator('table[data-b24-grid="demo-deals"]');
  await table.scrollIntoViewIfNeeded();
  const keys = () => table.locator('thead th[data-key]').evaluateAll((ths) => ths.filter((t) => (t as HTMLElement).offsetParent !== null).map((t) => (t as HTMLElement).dataset.key));
  const before = await keys();
  const stage = table.locator('thead th[data-key="stage"]');
  const owner = table.locator('thead th[data-key="owner"]');
  const sBox = await stage.boundingBox();
  const oBox = await owner.boundingBox();
  const sortBefore = await stage.getAttribute('aria-sort');
  await page.mouse.move(sBox!.x + sBox!.width / 2, sBox!.y + sBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(sBox!.x + sBox!.width / 2 + 12, sBox!.y + sBox!.height / 2, { steps: 3 });
  await expect(page.locator('.b24-col-ghost')).toHaveCount(1);
  await page.mouse.move(oBox!.x + oBox!.width - 4, oBox!.y + oBox!.height / 2, { steps: 8 });
  await page.mouse.up();
  const after = await keys();
  expect(after).not.toEqual(before);
  expect(after.indexOf('stage')).toBeGreaterThan(after.indexOf('owner'));
  expect(await stage.getAttribute('aria-sort')).toBe(sortBefore); // клик после переноса проглочен
  await page.evaluate(() => (window as unknown as W).B24UI.clearGridState('demo-deals'));
  expect(errors()).toEqual([]);
});

test('setValue(v, { emit: true }) — одинаково у времени, нескольких значений и фильтра; без emit — тихо', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const out: Record<string, unknown> = {};
    const inp = document.createElement('input'); host.append(inp);
    let tCount = 0;
    const tp = B.timepicker(inp, { onChange: () => { tCount++; } });
    tp.setValue('10:30'); out.timeQuiet = tCount; out.timeValue = inp.value;
    tp.setValue('11:00', { emit: true }); out.timeEmit = tCount;
    tp.setValue('12:00', true); out.timeBool = tCount;
    const mv = document.createElement('div'); host.append(mv);
    let mCount = 0;
    const multi = B.multiValue(mv, { type: 'text', onChange: () => { mCount++; } });
    multi.setValues(['a']); out.multiQuiet = mCount;
    multi.setValues(['a', 'b'], { emit: true }); out.multiEmit = mCount; out.multiValues = multi.getValues();
    const fh = document.createElement('div'); host.append(fh);
    let fCount = 0;
    const f = B.createFilter(fh, { fields: [{ id: 'q', label: 'Текст', type: 'text' }], onApply: () => { fCount++; } });
    f.setState({ values: { q: 'x' } }); out.filterQuiet = fCount;
    f.setState({ values: { q: 'y' } }, { apply: true }); out.filterEmit = fCount;
    return out;
  });
  expect(r).toEqual({ timeQuiet: 0, timeValue: '10:30', timeEmit: 1, timeBool: 2, multiQuiet: 0, multiEmit: 1, multiValues: ['a', 'b'], filterQuiet: 0, filterEmit: 1 });
  expect(errors()).toEqual([]);
});

test('события b24:<компонент>-change { value } у сегментов, цветов, календаря и тегов (b24:select остаётся)', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const w = window as unknown as W & { __ev: Record<string, unknown> };
    w.__ev = {};
    for (const n of ['b24:segmented-change', 'b24:colors-change', 'b24:calendar-change', 'b24:tags-change', 'b24:select']) host.addEventListener(n, (e) => { w.__ev[n] = (e as CustomEvent).detail; });
    const seg = document.createElement('div'); seg.id = 'w5-seg'; host.append(seg);
    B.createSegmented(seg, { items: [{ value: 'a', label: 'А' }, { value: 'b', label: 'Б' }], value: 'a' });
    const col = document.createElement('div'); col.id = 'w5-col'; host.append(col);
    B.createColors(col, { colors: [{ value: '#ff0000', label: 'Красный' }, { value: '#00ff00', label: 'Зелёный' }], value: '#ff0000', custom: false });
    const cal = document.createElement('div'); cal.id = 'w5-cal'; host.append(cal);
    B.createCalendar(cal, { value: new Date(2026, 2, 10) });
    const tags = document.createElement('div'); tags.id = 'w5-tags'; host.append(tags);
    B.createTagSelector(tags, { items: [{ id: '1', title: 'Один' }, { id: '2', title: 'Два' }], selected: [{ id: '2', title: 'Два' }] });
  });
  await page.locator('#w5-seg label', { hasText: 'Б' }).click();
  await page.locator('#w5-col label').nth(1).click();
  await page.locator('#w5-cal .b24-calendar__day:not(.is-outside)', { hasText: /^12$/ }).first().click();
  await page.locator('#w5-tags .b24-tag__remove').click();
  const ev = await page.evaluate(() => (window as unknown as { __ev: Record<string, any> }).__ev);
  expect(ev['b24:segmented-change']).toEqual({ value: 'b' });
  expect(ev['b24:colors-change']).toEqual({ value: '#00ff00' });
  expect(new Date(ev['b24:calendar-change'].value).getDate()).toBe(12);
  expect(ev['b24:tags-change']).toEqual({ value: [] });
  expect(ev['b24:select']).toEqual({ selected: [] });
  expect(errors()).toEqual([]);
});

test('createCombobox({ multiple, name }): по скрытому полю name[] на значение; nameFormat: "csv" — одно поле через запятую', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const form = document.createElement('form'); host.append(form);
    const a = document.createElement('div'); const b = document.createElement('div'); const c = document.createElement('div'); form.append(a, b, c);
    const items = [{ value: 'x,1', label: 'Икс' }, { value: 'y', label: 'Игрек' }];
    B.createCombobox(a, { items, multiple: true, name: 'tags', value: ['x,1', 'y'] });
    B.createCombobox(b, { items, multiple: true, name: 'csv[]', nameFormat: 'csv', value: ['x,1', 'y'] });
    B.createCombobox(c, { items, name: 'one', value: 'y' });
    const fd = new FormData(form);
    return { tags: fd.getAll('tags[]'), csv: fd.getAll('csv'), one: fd.getAll('one'), hiddenCount: form.querySelectorAll('input[type=hidden]').length };
  });
  expect(r).toEqual({ tags: ['x,1', 'y'], csv: ['x,1,y'], one: ['y'], hiddenCount: 4 });
  expect(errors()).toEqual([]);
});

test('pageWindow: окно «1 … p-1 p p+1 … N» одно для vanilla и React', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    return [B.pageWindow(1, 1), B.pageWindow(1, 5), B.pageWindow(5, 10), B.pageWindow(10, 10), B.pageWindow(3, 4)];
  });
  expect(r).toEqual([[1], [1, 2, '…', 5], [1, '…', 4, 5, 6, '…', 10], [1, '…', 9, 10], [1, 2, 3, 4]]);
  expect(errors()).toEqual([]);
});

test('отказ промиса: кнопки уведомлений и настроек снова активны, тост об ошибке', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    B.createNotifications(host, {
      items: [{ id: 'n1', title: 'Заявка', text: 'Подтвердите смену', time: new Date(), unread: true, actions: [{ id: 'ok', label: 'Подтвердить', primary: true }, { id: 'no', label: 'Отклонить' }] }],
      onAction: () => Promise.reject(new Error('Сервер недоступен')),
    });
  });
  const okBtn = page.locator('#w5-host .b24-notify__actions button', { hasText: 'Подтвердить' });
  await okBtn.click();
  await expect(page.locator('.b24-toast', { hasText: 'Сервер недоступен' })).toBeVisible();
  await expect(okBtn).toBeEnabled();
  await expect(okBtn).not.toHaveClass(/is-loading/);
  await expect(page.locator('#w5-host .b24-notify__answered')).toHaveCount(0);

  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    B.openNotifySettings({
      groups: [{ title: 'Задачи', types: [{ id: 't1', label: 'Новая задача' }] }],
      channels: [{ id: 'site', label: 'Сайт' }],
      values: { t1: { site: true } },
      onSave: () => Promise.reject(new Error('Не сохранилось')),
    });
  });
  const save = page.locator('.b24-sidepanel button[data-nset="save"]');
  await save.click();
  await expect(page.locator('.b24-toast', { hasText: 'Не сохранилось' })).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(page.locator('.b24-sidepanel .b24-nset')).toBeVisible(); // панель не закрылась
  expect(errors()).toEqual([]);
});

test('отказ промиса: загрузчик помечает файл ошибкой, форма задачи показывает ошибку и отпускает кнопку, pickUser переживает отказ load', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await mount(page);
  const up = await page.evaluate(async () => {
    const B = (window as unknown as W).B24UI;
    const host = document.getElementById('w5-host')!;
    const u = B.createUploader(host, { upload: () => Promise.reject(new Error('Нет места')) });
    u.addFiles([new File(['abc'], 'a.txt', { type: 'text/plain' })]);
    const files = await u.whenDone();
    return files.map((f: { status: string; error?: string }) => ({ status: f.status, error: f.error }));
  });
  expect(up).toEqual([{ status: 'error', error: 'Нет места' }]);
  await expect(page.locator('#w5-host .b24-file.is-error')).toHaveCount(1);

  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    void B.quickTaskForm({ requireAssignee: false, onSubmit: () => Promise.reject(new Error('боевой сбой')) });
  });
  const dlg = page.locator('.b24-quicktask');
  await dlg.locator('.b24-quicktask__head .b24-quicktask__title').fill('Проверить холодильник');
  const create = dlg.getByRole('button', { name: 'Создать' });
  await create.click();
  await expect(dlg.getByText('Не удалось сохранить')).toBeVisible();
  await expect(create).toBeEnabled();
  await expect(create).not.toHaveClass(/is-loading/);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();

  await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    void B.pickUser({ load: () => Promise.reject(new Error('сеть')), title: 'Кому' });
  });
  const pick = page.getByRole('dialog', { name: 'Кому' });
  await expect(pick).toBeVisible();
  await expect(pick.locator('.is-loading')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(errors()).toEqual([]);
});

test('шапка чата: initChatLayout не снимает hidden, поставленный приложением (чат задачи без «Закрыть диалог»)', async ({ page }) => {
  test.skip(((page.viewportSize()?.width ?? 1280) < 960), 'на телефоне шапка другая');
  const { errors } = await open(page, '/chat.html?tasks');
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.click('.b24-chat-sections__tab[data-section="tasks"]');
  await page.locator('.b24-chat-list__item').first().click();
  await expect(page.locator('#chat-name')).toContainText('Пересчитать');
  await page.waitForTimeout(300); // ResizeObserver шапки
  await expect(page.locator('#chat-close')).toBeHidden();
  expect(await page.locator('#chat-close').evaluate((b) => (b as HTMLElement).hidden)).toBe(true);
  // мета в шапке не вылезает за её край
  const meta = await page.locator('#chat-meta').boundingBox();
  const head = await page.locator('.b24-chat__head').boundingBox();
  expect(meta!.x + meta!.width).toBeLessThanOrEqual(head!.x + head!.width);
  expect(errors()).toEqual([]);
});

test('телефон: закрытая правая панель чата inert и невидима — фокус и scrollIntoView внутри неё не сдвигают ленту', async ({ page }) => {
  test.skip(((page.viewportSize()?.width ?? 1280) > 960), 'поведение ≤1100px');
  const { errors } = await open(page, '/chat.html');
  await page.locator('.b24-chat-list__item').first().click();
  await expect(page.locator('.b24-chat')).toHaveClass(/is-dialog-open/);
  const r = await page.evaluate(async () => {
    const chat = document.querySelector<HTMLElement>('.b24-chat')!;
    const pane = document.querySelector<HTMLElement>('.b24-chat__pane') ?? chat;
    const aside = document.querySelector<HTMLElement>('.b24-chat__aside')!;
    const btn = aside.querySelector<HTMLElement>('button, a, input') ?? aside.firstElementChild as HTMLElement;
    btn.focus();
    const focusedInside = aside.contains(document.activeElement);
    btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await new Promise((r) => setTimeout(r, 50));
    return { inert: aside.inert, vis: getComputedStyle(aside).visibility, focusedInside, paneScroll: pane.scrollLeft, chatScroll: chat.scrollLeft, mainX: Math.round(document.querySelector('.b24-chat__main')!.getBoundingClientRect().x), paneX: Math.round(pane.getBoundingClientRect().x) };
  });
  expect(r.inert).toBe(true);
  expect(r.vis).toBe('hidden');
  expect(r.focusedInside).toBe(false);
  expect(r.paneScroll).toBe(0);
  expect(r.chatScroll).toBe(0);
  expect(r.mainX).toBe(r.paneX);
  // открыли панель — снова доступна
  await page.locator('.b24-chat__head [data-b24-chat-aside]').first().click();
  await expect(page.locator('.b24-chat')).toHaveClass(/is-aside-open/);
  expect(await page.evaluate(() => { const a = document.querySelector<HTMLElement>('.b24-chat__aside')!; return { inert: a.inert, vis: getComputedStyle(a).visibility }; })).toEqual({ inert: false, vis: 'visible' });
  expect(errors()).toEqual([]);
});
