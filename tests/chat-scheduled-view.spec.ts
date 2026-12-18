import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('режим «Отложенная отправка»', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'проверяем на десктопе'); });

  test('пусто → отправка через выбор времени → пузырь, разделитель, 🔕, меню, правка, удаление, назад', async ({ page }) => {
    await open(page, '/chat.html?schedule=view');
    await page.evaluate(() => { (window as any).__scheduled.push({ id: 'z', text: 'Старое', at: Date.now() + 2 * 86400e3 }); (window as any).__composer.setScheduled(1); });
    await page.locator('.b24-chat-composer__scheduled').click();
    const view = page.locator('#chat-main > .b24-chat-sched');
    await expect(view).toBeVisible();
    await expect(view.locator('.b24-chat-sched__title')).toHaveText('Отложенная отправка');
    await expect(page.locator('#chat-main .b24-chat__head')).toBeHidden();
    await expect(view.locator('.b24-chat-composer__input')).toHaveAttribute('placeholder', 'Отправить позже…');
    await expect(view.locator('.b24-chat-voice, .b24-chat-composer__send.is-mic')).toHaveCount(0);
    // отправка: Enter → окно времени
    const input = view.locator('.b24-chat-composer__input');
    await input.fill('Привет позже');
    await input.press('Enter');
    const win = page.locator('.b24-modal');
    await expect(win.locator('.b24-sendtime')).toBeVisible();
    await win.getByRole('button', { name: 'Отмена' }).click();
    await expect(win).toHaveCount(0);
    await expect(input).toHaveValue('Привет позже');
    await input.press('Enter');
    await win.locator('.b24-sendtime__opt', { hasText: 'Завтра в 09:00' }).click();
    await win.locator('.b24-sendtime__silent').click();
    await win.getByRole('button', { name: 'Запланировать', exact: true }).click();
    await expect(input).toHaveValue('');
    const msg = view.locator('.b24-chat-msg', { hasText: 'Привет позже' });
    await expect(msg).toHaveClass(/is-out/);
    await expect(msg.locator('.b24-chat-msg__meta time')).toHaveText('09:00');
    await expect(msg.locator('.b24-chat-msg__silent')).toBeVisible();
    const seps = await view.locator('.b24-chat-date').allTextContents();
    expect(seps[0]).toBe('Отправка завтра');
    expect(seps).toHaveLength(2);
    // меню сообщения
    await msg.locator('.b24-chat-msg__bubble').click({ button: 'right' });
    await expect(page.locator('.b24-context-menu').getByRole('menuitem')).toHaveText(['Копировать', 'Отправить сейчас', 'Изменить время', 'Изменить', 'Удалить']);
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Изменить', exact: true }).click();
    await expect(input).toHaveValue('Привет позже');
    await input.fill('Привет позже, правка');
    await input.press('Enter');
    await expect(msg.locator('.b24-chat-msg__text')).toHaveText('Привет позже, правка');
    expect(await page.evaluate(() => (window as any).__sched_calls.filter((x: string) => x.startsWith('save')).length)).toBe(1);
    // ПКМ по «Отправить»: без звука
    await input.fill('Тихо');
    await view.locator('.b24-chat-composer__send').click({ button: 'right' });
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Запланировать без звука' }).click();
    await expect(win.locator('.b24-sendtime__silent input')).toBeChecked();
    await win.getByRole('button', { name: 'Отмена' }).click();
    await expect(win).toHaveCount(0);
    // удалить
    await msg.locator('.b24-chat-msg__bubble').click({ button: 'right' });
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Удалить' }).click();
    await expect(view.locator('.b24-chat-msg', { hasText: 'правка' })).toHaveCount(0);
    // назад
    await view.locator('.b24-chat-sched__back').click();
    await expect(view).toHaveCount(0);
    await expect(page.locator('#chat-main .b24-chat__head')).toBeVisible();
    await expect(page.locator('.b24-chat-composer__scheduled')).toHaveText('Запланировано: 1');
  });

  test('пустой режим: подсказка', async ({ page }) => {
    await open(page, '/chat.html?schedule=view');
    await page.evaluate(() => (window as any).__composer.setScheduled(1));
    await page.locator('.b24-chat-composer__scheduled').click();
    await expect(page.locator('.b24-chat-sched .b24-chat-feed__empty')).toHaveText('Нет запланированных сообщений. Напишите — и выберите, когда отправить');
  });
});
