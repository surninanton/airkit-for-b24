import { test, expect, type Page } from '@playwright/test';
import { open } from './helpers';

/** открыть вкладку по названию: не влезшая в строку — через «Ещё ▾» */
async function openTab(page: Page, name: string) {
  const lib = page.locator('.b24-tpl-lib-modal');
  await lib.locator('.b24-tpl-lib__tab', { hasText: name }).waitFor({ state: 'attached' });
  for (let i = 0; i < 20; i++) {
    const tab = lib.locator('.b24-tpl-lib__tab:not([hidden])', { hasText: name });
    if (await tab.count()) { await tab.getByRole('tab').click(); return; }
    const more = lib.locator('.b24-tpl-lib__more:not([hidden])');
    if (await more.count()) { await more.click(); await page.locator('.b24-context-menu').getByRole('menuitem', { name: new RegExp(name) }).click(); return; }
    await page.waitForTimeout(100);
  }
  throw new Error(`вкладка «${name}» не найдена`);
}

test.describe('шаблоны ответов коллекциями', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });

  test('чипы избранных коллекций, список шаблонов, вставка', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    const q = page.locator('#chat-composer .b24-chat-composer__quick');
    await expect(q.locator('.b24-chat-composer__reply--collection')).toHaveText(['Приветствия2', 'Доставка2']);
    await q.locator('[data-collection="deliv"]').click();
    const pop = page.locator('.b24-tpl-pop');
    await expect(pop.locator('.b24-tpl-pop__item')).toHaveCount(2);
    await expect(pop.locator('.b24-tpl-pop__item').first()).toContainText('Заказ у курьера');
    await expect(pop.locator('.b24-tpl-pop__item').first()).toContainText('Заказ передан курьеру.');
    await pop.locator('.b24-tpl-pop__item').first().click();
    await expect(page.locator('#chat-composer textarea')).toHaveValue(/Заказ передан курьеру\.\nОжидайте звонка\./);
    await expect(page.locator('.b24-tpl-pop')).toHaveCount(0);
  });

  test('«Шаблоны» → окно: вкладки коллекций, ★ во вкладке, «Без коллекции», поиск по всем, карандаш', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await expect(lib).toContainText('Все шаблоны');
    const tab = (id: string) => lib.locator(`.b24-tpl-lib__tab[data-collection="${id}"]`);
    await expect(lib.locator('.b24-tpl-lib__tab')).toHaveCount(4);
    await expect(lib.locator('.b24-tpl-lib__tab').last()).toContainText('Без коллекции');
    // активная по умолчанию — первая избранная; ★ только у избранных
    await expect(tab('greet').getByRole('tab')).toHaveAttribute('aria-selected', 'true');
    await expect(tab('greet').locator('.b24-tpl-lib__tabstar')).toHaveCount(1);
    await expect(tab('pay').locator('.b24-tpl-lib__tabstar')).toHaveCount(0);
    await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(2);
    await expect(lib.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(0);
    // другая вкладка — свой список; шаблон в двух коллекциях виден в обеих
    await tab('deliv').getByRole('tab').click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Время доставки' })).toHaveCount(1);
    await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(2);
    await openTab(page, 'Без коллекции');
    await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(1);
    await expect(lib.locator('.b24-tpl-lib__tabmore')).toHaveCount(0);
    // поиск: вкладки неактивны, результаты по всем шаблонам с подписью коллекций
    await lib.locator('.b24-tpl-lib__search').fill('ссылка на оплату');
    await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(1);
    await expect(lib.locator('.b24-tpl-lib__row')).toContainText('Оплата');
    await expect(lib.getByRole('tab').first()).toBeDisabled();
    // клик — вставка и закрытие
    await lib.locator('.b24-tpl-lib__main').click();
    await expect(page.locator('.b24-tpl-lib-modal')).toHaveCount(0);
    await expect(page.locator('#chat-composer textarea')).toHaveValue(/ссылку на оплату/);
  });

  test('последняя вкладка запоминается; меню «⋯»: ★, переименовать, удалить; правый клик', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    const chips = page.locator('#chat-composer .b24-chat-composer__reply--collection');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    let lib = page.locator('.b24-tpl-lib-modal');
    await lib.locator('.b24-tpl-lib__tab[data-collection="pay"]').getByRole('tab').click();
    // ⋯ только у активной вкладки
    await expect(lib.locator('.b24-tpl-lib__tabmore')).toHaveCount(1);
    await lib.locator('.b24-tpl-lib__tabmore').click();
    const menu = page.locator('.b24-context-menu');
    await expect(menu.getByRole('menuitemcheckbox', { name: /Показывать над полем ввода/ })).toHaveAttribute('aria-checked', 'false');
    await menu.getByRole('menuitemcheckbox', { name: /Показывать над полем ввода/ }).click();
    await expect(chips).toHaveCount(3);
    await expect(lib.locator('.b24-tpl-lib__tab[data-collection="pay"] .b24-tpl-lib__tabstar')).toHaveCount(1);
    // правый клик по другой вкладке
    await lib.locator('.b24-tpl-lib__tab[data-collection="deliv"]').getByRole('tab').click({ button: 'right' });
    await expect(page.locator('.b24-context-menu').getByRole('menuitemcheckbox', { name: /Показывать над полем ввода/ })).toHaveAttribute('aria-checked', 'true');
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Переименовать' }).click();
    await expect(page.locator('.b24-modal').last().locator('input')).toHaveValue('Доставка');
    await page.locator('.b24-modal').last().getByRole('button', { name: 'Отмена' }).click();
    // последняя выбранная помнится при повторном открытии
    await lib.locator('.b24-modal__footer').getByRole('button', { name: 'Закрыть' }).click();
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    lib = page.locator('.b24-tpl-lib-modal');
    await expect(lib.locator('.b24-tpl-lib__tab[data-collection="pay"] [role=tab]')).toHaveAttribute('aria-selected', 'true');
    // удалить коллекцию: шаблоны остаются
    await lib.locator('.b24-tpl-lib__tabmore').click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Удалить коллекцию' }).click();
    await page.locator('.b24-modal').last().getByRole('button', { name: 'Удалить', exact: true }).click();
    await expect(lib.locator('.b24-tpl-lib__tab[data-collection="pay"]')).toHaveCount(0);
    await expect(lib.locator('.b24-tpl-lib__tab').last()).toContainText('Без коллекции');
    await openTab(page, 'Без коллекции');
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Ссылка на оплату' })).toHaveCount(1);
  });

  test('«Добавить ▾»: шаблон в активной коллекции и новая коллекция', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await expect(lib.getByRole('button', { name: /Новый шаблон|Новая коллекция/ })).toHaveCount(0);
    await lib.locator('.b24-tpl-lib__tab[data-collection="pay"]').getByRole('tab').click();
    await lib.getByRole('button', { name: 'Добавить' }).click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Шаблон' }).click();
    const form = page.locator('.b24-tpl-form');
    await expect(form.getByLabel('Оплата')).toBeChecked();
    await form.getByLabel('Название', { exact: true }).fill('Чек');
    await form.locator('textarea').fill('Чек отправлен на почту.');
    await page.locator('.b24-modal', { has: form }).getByRole('button', { name: 'Сохранить' }).click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Чек' })).toHaveCount(1);
    await lib.getByRole('button', { name: 'Добавить' }).click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Коллекцию' }).click();
    await page.locator('.b24-modal', { has: page.locator('input') }).last().locator('input').fill('Возвраты');
    await page.locator('.b24-modal').last().locator('.b24-btn--primary').click();
    await expect(lib.locator('.b24-tpl-lib__tab[data-collection^="c"]', { hasText: 'Возвраты' })).toHaveCount(1);
  });

  test('не влезшие вкладки уходят в «Ещё ▾»; активная остаётся на виду', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const B = (window as any).B24UI;
      const host = document.createElement('div'); document.body.append(host);
      const collections = Array.from({ length: 12 }, (_, i) => ({ id: `k${i}`, name: `Коллекция номер ${i}`, starred: i === 0 }));
      const templates = collections.map((c, i) => ({ id: `x${i}`, title: `Шаблон ${i}`, text: `Текст ${i}`, collections: [c.id] }));
      B.createChatComposer(host, { onSend: () => true, templates: { collections, templates } });
    });
    await page.locator('.b24-chat-composer__reply--folders').last().click();
    const lib = page.locator('.b24-tpl-lib-modal');
    const more = lib.locator('.b24-tpl-lib__more');
    await expect(more).toBeVisible();
    const w = await lib.locator('.b24-tpl-lib__tabs').evaluate((e) => ({ s: e.scrollWidth, c: e.clientWidth }));
    expect(w.s).toBeLessThanOrEqual(w.c + 1);
    const shown = await lib.locator('.b24-tpl-lib__tab').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetWidth > 0).map((e) => (e as HTMLElement).dataset.tab));
    expect(shown).not.toContain('k11');
    await more.click();
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: /номер 11 ·/ }).click();
    await expect(lib.locator('.b24-tpl-lib__tab[data-tab="k11"] [role=tab]')).toHaveAttribute('aria-selected', 'true');
    await expect(lib.locator('.b24-tpl-lib__tab[data-tab="k11"]')).toBeVisible();
    await expect(lib.locator('.b24-tpl-lib__row')).toContainText('Шаблон 11');
  });

  test('окно постоянного размера: не меняется при смене вкладки и поиске, шапка и низ на месте', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    const box = async () => (await lib.evaluate((e) => { const m = e as HTMLElement; return [m.offsetWidth, m.offsetHeight]; }));
    const first = await box();
    expect(first[0]).toBe(640);
    expect(first[1]).toBe(Math.min(600, Math.round(800 * 0.8)));
    await openTab(page, 'Оплата');
    expect(await box()).toEqual(first);
    await lib.locator('.b24-tpl-lib__search').fill('такого нет');
    await expect(lib.locator('.b24-tpl-lib__empty')).toBeVisible();
    expect(await box()).toEqual(first);
    await lib.locator('.b24-tpl-lib__search').fill('');
    // подвал внизу окна, список прокручивается сам
    const gap = await lib.locator('.b24-modal__footer').evaluate((e) => (e.offsetParent as HTMLElement).offsetHeight - (e.offsetTop + e.offsetHeight));
    expect(gap).toBeLessThan(2);
  });

  test('длинные названия и тексты обрезаются многоточием, без горизонтальной полосы', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await lib.locator('.b24-tpl-lib__tab[data-collection="pay"]').getByRole('tab').click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Подробные условия' })).toHaveCount(1);
    const m = await lib.locator('.b24-tpl-lib__list').evaluate((e) => ({ s: e.scrollWidth, c: e.clientWidth }));
    expect(m.s).toBeLessThanOrEqual(m.c);
    const t = await lib.locator('.b24-tpl-lib__row', { hasText: 'Подробные условия' }).locator('.b24-tpl-lib__text').evaluate((e) => e.scrollWidth > e.clientWidth);
    expect(t).toBe(true);
  });

  test('форма шаблона: мультивыбор коллекций, «Удалить» только в форме и с подтверждением', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await openTab(page, 'Без коллекции');
    await lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' }).getByRole('button', { name: /Изменить/ }).click();
    const form = page.locator('.b24-tpl-form');
    await expect(form.getByLabel('Название', { exact: true })).toHaveValue('Спасибо');
    await form.getByLabel('Доставка').check();
    await form.getByLabel('Оплата').check();
    await page.locator('.b24-modal', { has: page.locator('.b24-tpl-form') }).getByRole('button', { name: 'Сохранить' }).click();
    // шаблон ушёл из «Без коллекции» (вкладка исчезла) и виден в обеих коллекциях
    await expect(lib.locator('.b24-tpl-lib__tab', { hasText: 'Без коллекции' })).toHaveCount(0);
    await lib.locator('.b24-tpl-lib__tab[data-collection="deliv"]').getByRole('tab').click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(1);
    await lib.locator('.b24-tpl-lib__tab[data-collection="pay"]').getByRole('tab').click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(1);
    // удаление: подтверждение
    await lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' }).first().getByRole('button', { name: /Изменить/ }).click();
    const formModal = page.locator('.b24-modal', { has: page.locator('.b24-tpl-form') });
    await formModal.getByRole('button', { name: 'Удалить' }).click();
    await expect(page.getByText('Удалить шаблон «Спасибо»?')).toBeVisible();
    await page.locator('.b24-modal').last().getByRole('button', { name: 'Отмена' }).click();
    await expect(page.locator('.b24-tpl-form')).toHaveCount(1);
    await formModal.getByRole('button', { name: 'Удалить' }).click();
    await page.locator('.b24-modal').last().getByRole('button', { name: 'Удалить' }).click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(0);
  });

  test('длинный список коллекции — с поиском и прокруткой', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => {
      const B = (window as any).B24UI;
      const host = document.createElement('div'); document.body.append(host);
      B.createChatComposer(host, { onSend: () => true, templates: { collections: [{ id: 'c', name: 'Много', starred: true }], templates: Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, title: `Шаблон ${i}`, text: `Текст ${i}`, collections: ['c'] })) } });
    });
    await page.locator('[data-collection="c"]').click();
    const pop = page.locator('.b24-tpl-pop');
    await expect(pop.locator('input[type=search]')).toBeVisible();
    const sc = await pop.locator('.b24-tpl-pop__list').evaluate((e) => ({ s: e.scrollHeight, c: e.clientHeight }));
    expect(sc.s).toBeGreaterThan(sc.c);
    await pop.locator('input[type=search]').fill('Шаблон 29');
    await expect(pop.locator('.b24-tpl-pop__item')).toHaveCount(1);
  });

  test('«+ новая» в мультивыборе формы сразу отмечается', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await openTab(page, 'Без коллекции');
    // из формы: «+ новая» сразу отмечается
    await lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' }).getByRole('button', { name: /Изменить/ }).click();
    const form = page.locator('.b24-tpl-form');
    await form.locator('.b24-tpl-form__newcoll input').fill('Благодарности');
    await form.locator('[data-act="add-collection"]').click();
    await expect(form.getByLabel('Благодарности')).toBeChecked();
    await page.locator('.b24-modal', { has: form }).getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.locator('.b24-tpl-form')).toHaveCount(0);
    await expect(page.locator('.b24-overlay.is-closing')).toHaveCount(0);
    await openTab(page, 'Благодарности');
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(1);
  });
});
