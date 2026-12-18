import { test, expect } from '@playwright/test';
import { open } from './helpers';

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

  test('«Шаблоны» → окно: поиск, коллекции, «Без коллекции», ★, карандаш, нет «Удалить» в списке', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await expect(lib).toContainText('Все шаблоны');
    await expect(lib.locator('.b24-tpl-lib__sec')).toHaveCount(4);
    await expect(lib.locator('.b24-tpl-lib__sec').last()).toContainText('Без коллекции');
    await expect(lib.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(0);
    // шаблон в двух коллекциях виден в обеих
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Время доставки' })).toHaveCount(2);
    // сворачивание
    await lib.locator('.b24-tpl-lib__toggle').first().click();
    await expect(lib.locator('.b24-tpl-lib__sec').first().locator('.b24-tpl-lib__row')).toHaveCount(0);
    await lib.locator('.b24-tpl-lib__toggle').first().click();
    // ★: «Оплата» появляется над полем
    await lib.locator('.b24-tpl-lib__sec[data-collection="pay"] .b24-tpl-lib__star').click();
    await expect(page.locator('#chat-composer .b24-chat-composer__reply--collection')).toHaveCount(3);
    await lib.locator('.b24-tpl-lib__sec[data-collection="pay"] .b24-tpl-lib__star').click();
    await expect(page.locator('#chat-composer .b24-chat-composer__reply--collection')).toHaveCount(2);
    // поиск по тексту
    await lib.locator('.b24-tpl-lib__search').fill('ссылка на оплату');
    await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(1);
    // клик — вставка и закрытие
    await lib.locator('.b24-tpl-lib__main').click();
    await expect(page.locator('.b24-tpl-lib-modal')).toHaveCount(0);
    await expect(page.locator('#chat-composer textarea')).toHaveValue(/ссылку на оплату/);
  });

  test('форма шаблона: мультивыбор коллекций, «Удалить» только в форме и с подтверждением', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    await lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' }).getByRole('button', { name: /Изменить/ }).click();
    const form = page.locator('.b24-tpl-form');
    await expect(form.getByLabel('Название', { exact: true })).toHaveValue('Спасибо');
    await form.getByLabel('Доставка').check();
    await form.getByLabel('Оплата').check();
    await page.locator('.b24-modal', { has: page.locator('.b24-tpl-form') }).getByRole('button', { name: 'Сохранить' }).click();
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(2);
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

  test('новая и удаляемая коллекция; «+ новая» в мультивыборе формы', async ({ page }) => {
    await open(page, '/chat.html?tpl');
    await page.locator('#chat-composer .b24-chat-composer__reply--folders').click();
    const lib = page.locator('.b24-tpl-lib-modal');
    // «Новая коллекция» внизу окна
    await lib.getByRole('button', { name: 'Новая коллекция' }).click();
    await page.locator('.b24-modal', { has: page.locator('input') }).last().locator('input').fill('Возвраты');
    await page.locator('.b24-modal').last().locator('.b24-btn--primary').click();
    await expect(lib.locator('.b24-tpl-lib__sec[data-collection^="c"]', { hasText: 'Возвраты' })).toHaveCount(1);
    // удалить коллекцию: шаблоны остаются
    await lib.locator('.b24-tpl-lib__sec[data-collection="pay"] [data-act="delete"]').click();
    await page.locator('.b24-modal').last().getByRole('button', { name: 'Удалить', exact: true }).click();
    await expect(lib.locator('.b24-tpl-lib__sec[data-collection="pay"]')).toHaveCount(0);
    await expect(lib.locator('.b24-tpl-lib__row', { hasText: 'Ссылка на оплату' })).toHaveCount(1);
    await expect(lib.locator('.b24-tpl-lib__sec').last()).toContainText('Без коллекции');
    // из формы: «+ новая» сразу отмечается
    await lib.locator('.b24-tpl-lib__row', { hasText: 'Спасибо' }).getByRole('button', { name: /Изменить/ }).click();
    const form = page.locator('.b24-tpl-form');
    await form.locator('.b24-tpl-form__newcoll input').fill('Благодарности');
    await form.locator('[data-act="add-collection"]').click();
    await expect(form.getByLabel('Благодарности')).toBeChecked();
    await page.locator('.b24-modal', { has: form }).getByRole('button', { name: 'Сохранить' }).click();
    await expect(lib.locator('.b24-tpl-lib__sec', { hasText: 'Благодарности' }).locator('.b24-tpl-lib__row', { hasText: 'Спасибо' })).toHaveCount(1);
  });
});
