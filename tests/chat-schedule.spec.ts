import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('отправка без звука и по расписанию', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'меню отправки проверяем на десктопе'); });

  test('без sendMenu меню и стрелки нет', async ({ page }) => {
    await open(page, '/chat.html');
    await expect(page.locator('.b24-chat-composer__sendmore')).toHaveCount(0);
    await page.locator('.b24-chat-composer__input').fill('x');
    await page.locator('.b24-chat-composer__send').click({ button: 'right' });
    await expect(page.locator('.b24-context-menu')).toHaveCount(0);
  });

  test('«Отправить без звука» из правого клика; стрелки ▾ нет; пустое поле — меню нет', async ({ page }) => {
    await open(page, '/chat.html?schedule');
    const input = page.locator('.b24-chat-composer__input');
    await page.locator('.b24-chat-composer__send').click({ button: 'right', force: true });
    await expect(page.locator('.b24-context-menu')).toHaveCount(0);
    await input.fill('тихо');
    await expect(page.locator('.b24-chat-composer__sendmore')).toHaveCount(0);
    await page.locator('.b24-chat-composer__send').click({ button: 'right' });
    const menu = page.locator('.b24-context-menu');
    await expect(menu.getByRole('menuitem')).toHaveText([/Отправить без звука/, /Запланировать…/]);
    await menu.getByRole('menuitem', { name: 'Отправить без звука' }).click();
    expect(await page.evaluate(() => (window as any).__sched_calls)).toEqual(['silent:тихо']);
    await expect(input).toHaveValue('');
    await input.fill('ещё');
    await page.locator('.b24-chat-composer__send').click({ button: 'right' });
    await expect(page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Отправить без звука' })).toBeVisible();
  });

  test('«Запланировать…»: быстрые варианты, прошедшее нельзя, результат в onSend, плашка и список', async ({ page }) => {
    await open(page, '/chat.html?schedule');
    const input = page.locator('.b24-chat-composer__input');
    await input.fill('отложим');
    await page.locator('.b24-chat-composer__send').click({ button: 'right' });
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Запланировать…' }).click();
    const win = page.locator('.b24-modal');
    await expect(win.locator('.b24-sendtime__opt').first()).toBeVisible();
    const labels = await win.locator('.b24-sendtime__opt > span:first-child').allTextContents();
    expect(labels).toContain('Завтра в 09:00');
    expect(labels).toContain('Завтра в 12:00');
    const submit = win.getByRole('button', { name: 'Запланировать', exact: true });
    // прошлое время
    await win.getByLabel('Дата', { exact: true }).fill('01.01.2020');
    await win.getByLabel('Время', { exact: true }).fill('10:00');
    await expect(submit).toBeDisabled();
    await expect(win.locator('.b24-sendtime__error')).toBeVisible();
    await win.locator('.b24-sendtime__silent').click();
    await win.locator('.b24-sendtime__opt', { hasText: 'Завтра в 12:00' }).click();
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(win).toHaveCount(0);
    await expect(input).toHaveValue('');
    const sch = await page.evaluate(() => (window as any).__scheduled);
    expect(sch).toHaveLength(1);
    const want = new Date(); want.setDate(want.getDate() + 1); want.setHours(12, 0, 0, 0);
    expect(sch[0]).toMatchObject({ text: 'отложим', at: want.getTime(), silent: true });
    const bar = page.locator('.b24-chat-composer__scheduled');
    await expect(bar).toHaveText('Запланировано: 1');
    await bar.click();
    const item = page.locator('.b24-chat-scheduled__item');
    await expect(item.locator('.b24-chat-scheduled__when')).toHaveText('Завтра, 12:00');
    await expect(item.locator('.b24-chat-scheduled__silent')).toBeVisible();
    await expect(page.locator('.b24-chat-scheduled__day')).toHaveText('Завтра');
    await item.locator('.b24-chat-scheduled__more').click();
    await expect(page.locator('.b24-context-menu').getByRole('menuitem')).toHaveText([/Отправить сейчас/, /Изменить время/, /Изменить текст/, /Удалить/]);
    await page.locator('.b24-context-menu').getByRole('menuitem', { name: 'Удалить' }).click();
    await expect(page.locator('.b24-chat-scheduled__empty')).toHaveText('Запланированных сообщений нет');
    await expect(bar).toBeHidden();
  });

  test('pickSendTime: Esc → null, значение и «Без звука» учитываются', async ({ page }) => {
    await open(page, '/chat.html?schedule');
    const p = page.evaluate(() => (window as any).B24UI.pickSendTime({ value: Date.now() + 5 * 86400e3, silent: true }).then((r: any) => (window as any).__r = r));
    const win = page.locator('.b24-modal');
    await expect(win.locator('.b24-sendtime__silent input')).toBeChecked();
    await win.getByRole('button', { name: 'Запланировать', exact: true }).click();
    await p;
    const r = await page.evaluate(() => (window as any).__r);
    expect(r.silent).toBe(true);
    expect(r.at).toBeGreaterThan(Date.now() + 4 * 86400e3);
    const p2 = page.evaluate(() => (window as any).B24UI.pickSendTime().then((x: any) => (window as any).__r2 = x));
    await expect(page.locator('.b24-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await p2;
    expect(await page.evaluate(() => (window as any).__r2)).toBeNull();
  });
});
