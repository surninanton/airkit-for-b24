import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

test('важное сообщение: пункт sendMenu → окно цвета → ctx.important; пузырь, «Подтвердили», полоса над полем', async ({ page }) => {
  const { errors } = await open(page, '/chat.html?important');
  if (isMobile(page)) await page.locator('.b24-chat-list__item').first().click();
  // пузырь: подложка, пометка, строка подтверждений
  const imp2 = page.locator('.b24-chat-msg[data-id="imp2"]');
  await expect(imp2).toHaveClass(/is-important/);
  await expect(imp2.locator('.b24-chat-msg__important')).toHaveText('Важное');
  const bg = await imp2.locator('.b24-chat-msg__bubble').evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg).toBe('rgb(198, 236, 180)');
  await imp2.locator('.b24-chat-msg__acked').click();
  await expect(page.locator('.b24-popover')).toContainText('Мария Образцова');
  await page.keyboard.press('Escape');
  // полоса над полем
  const bar = page.locator('.b24-chat-composer__important');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Важное · Мария Образцова');
  await expect(bar).toContainText('Ключи — у администратора.');
  await expect(bar).toContainText('ещё 2');
  await expect(bar.locator('.b24-chat-composer__reply-x, [aria-label="Закрыть"]')).toHaveCount(0);
  await bar.getByRole('button', { name: 'Прочитал' }).click();
  await expect(bar).toBeHidden();
  // отправка важного
  const input = page.locator('#chat-composer textarea');
  await input.fill('Завтра инвентаризация');
  await page.locator('#chat-composer .b24-chat-composer__send').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Важное сообщение…' }).click();
  const dlg = page.getByRole('dialog', { name: 'Важное сообщение' });
  await expect(dlg.getByRole('radio')).toHaveCount(4);
  await expect(dlg.getByRole('checkbox')).toBeChecked();
  await dlg.locator('[data-color="yellow"]').click();
  await dlg.getByRole('button', { name: 'Отправить' }).click();
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => (window as any).__imp_calls)).toEqual(['readers:imp2', 'ack:imp1', 'send:yellow:true']);
  const last = page.locator('.b24-chat-msg.is-important').last();
  await expect(last).toContainText('Завтра инвентаризация');
  await expect(last).toContainText('Подтвердили 0 из 5');
  await expect(input).toHaveValue('');
  expect(errors()).toEqual([]);
});

test('важное сообщение: отмена окна оставляет текст; setSendMenu(null) убирает меню', async ({ page }) => {
  await open(page, '/chat.html?important');
  if (isMobile(page)) await page.locator('.b24-chat-list__item').first().click();
  const input = page.locator('#chat-composer textarea');
  await input.fill('черновик');
  const send = page.locator('#chat-composer .b24-chat-composer__send');
  await send.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Важное сообщение…' }).click();
  await page.getByRole('dialog', { name: 'Важное сообщение' }).getByRole('button', { name: 'Отмена' }).click();
  await expect(input).toHaveValue('черновик');
  // important: { ack: false, color } — опции окна: галочка снята, цвет выбран; отправка отдаёт ack: false
  await page.evaluate(() => { (window as any).__imp_calls = []; (window as any).__composer.setSendMenu({ important: { ack: false, color: 'green' } }); });
  await send.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Важное сообщение…' }).click();
  const dlg = page.getByRole('dialog', { name: 'Важное сообщение' });
  await expect(dlg.getByRole('checkbox')).not.toBeChecked();
  await expect(dlg.locator('[data-color="green"]')).toHaveAttribute('aria-checked', 'true');
  await dlg.getByRole('button', { name: 'Отправить' }).click();
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => (window as any).__imp_calls)).toEqual(['send:green:false']);
  await expect(page.locator('#chat-composer .b24-chat-composer')).not.toHaveClass(/is-busy/);   // отправка завершилась (по её концу поле очищается)
  await expect(input).toHaveValue('');
  await input.fill('ещё черновик');   // пустое поле — кнопка стала микрофоном, меню у неё нет
  await expect(send).toBeEnabled();
  await page.evaluate(() => (window as any).__composer.setSendMenu(null));
  await send.click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Важное сообщение…' })).toHaveCount(0);
});
