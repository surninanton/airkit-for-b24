import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('центр уведомлений: колокольчик → панель; «Нужна ваша реакция» с кнопками, обычные по дням, прочитать, удалить, очистить, меню, поиск, подгрузка, бейдж', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => (window as any).__openBell());
  const panel = page.locator('.b24-notify-panel');
  await expect(panel.locator('.b24-notify__title')).toHaveText('Уведомления');
  const sec = panel.locator('.b24-notify__section');
  await expect(sec).toContainText('Нужна ваша реакция');
  await expect(sec.locator('.b24-counter')).toHaveText('3');
  await expect(panel.locator('.b24-notify__item.is-pending')).toHaveCount(3);
  // демо отсчитывает время от «сейчас»: сразу после полуночи свежие уведомления ещё вчерашние
  if (new Date().getHours() >= 3) await expect(panel.locator('.b24-notify__day')).toHaveText(['Сегодня', 'Вчера']);
  else await expect(panel.locator('.b24-notify__day').first()).toBeVisible();
  // разметка: жирное и ссылка с текстом
  const n2 = panel.locator('.b24-notify__item[data-id="n2"]');
  await expect(n2.locator('a')).toHaveText('Касса');
  await expect(n2.locator('a')).toHaveAttribute('href', 'https://example.com/cash');
  await expect(panel.locator('.b24-notify__item[data-id="n1"] strong')).toHaveText('подменить её в субботу');
  // действие: кнопки заняты, затем ответ вместо кнопок
  await panel.locator('.b24-notify__item[data-id="n1"]').getByRole('button', { name: 'Подтвердить' }).click();
  await expect(panel.locator('.b24-notify__item[data-id="n1"] .b24-notify__answered')).toHaveText('Вы подтвердили');
  await expect(sec.locator('.b24-counter')).toHaveText('2');
  // прочитать по клику, удалить
  const n4 = panel.locator('.b24-notify__item[data-id="n4"]');
  await expect(n4).toHaveClass(/is-unread/);
  await n4.click();
  await expect(n4).not.toHaveClass(/is-unread/);
  await panel.locator('.b24-notify__item[data-id="n6"]').hover();
  await panel.locator('.b24-notify__item[data-id="n6"]').getByRole('button', { name: 'Удалить' }).click();
  await expect(panel.locator('.b24-notify__item[data-id="n6"]')).toHaveCount(0);
  // поиск без onFilter — по загруженным
  await panel.getByRole('searchbox', { name: 'Фильтр и поиск' }).fill('касса');
  await expect(panel.locator('.b24-notify__item')).toHaveCount(2);
  await panel.getByRole('searchbox', { name: 'Фильтр и поиск' }).fill('');
  await expect(panel.locator('.b24-notify__item[data-id="n7"]')).toBeVisible();
  // меню «•••»: не беспокоить
  await panel.getByRole('button', { name: 'Ещё' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Не беспокоить' }).click();
  await expect(panel.locator('.b24-notify__dnd')).toBeVisible();
  // подгрузка старых
  await panel.locator('.b24-notify__list').evaluate((e) => { e.scrollTop = e.scrollHeight; e.dispatchEvent(new Event('scroll')); });
  await expect(panel.locator('.b24-notify__item[data-id="old1"]')).toBeVisible();
  // очистить все — остаются только с действиями (ответ уже дан у n1 — она уходит)
  await panel.getByRole('button', { name: 'Очистить все' }).click();
  await expect(panel.locator('.b24-notify__item')).toHaveCount(2);
  const calls = await page.evaluate(() => (window as any).__notify_calls);
  expect(calls).toEqual(['action:n1:yes', 'read:n1', 'read:n4', 'remove:n6', 'dnd:true', 'clear']);
  // бейдж колокольчика = непрочитанные
  const badge = await page.locator('.b24-im-bar .b24-im-bar__btn[aria-label^="Уведомления"] .b24-counter, .b24-im-bar [data-id="bell"] .b24-counter').first().textContent();
  expect(badge).toBe('2');
  expect(errors()).toEqual([]);
});

test('chatMarkup: [текст](https://…) — ссылка с текстом; toPlain и toHtml', async ({ page }) => {
  await open(page, '/chat.html');
  const r = await page.evaluate(() => {
    const m = (window as any).B24UI.chatMarkup;
    const f = m.render('Раздел [Касса](https://example.com/cash) и **[жирная](https://e.com)**');
    const host = document.createElement('div'); host.append(f);
    return { html: host.innerHTML, plain: m.toPlain('см. [Касса](https://example.com/cash)'), tg: m.toHtml('[Касса](https://example.com/cash)'), bad: m.toHtml('[x](javascript:alert(1))') };
  });
  expect(r.html).toContain('<a href="https://example.com/cash" target="_blank" rel="noopener noreferrer">Касса</a>');
  expect(r.html).toContain('<strong><a href="https://e.com"');
  expect(r.plain).toBe('см. Касса (https://example.com/cash)');
  expect(r.tg).toBe('<a href="https://example.com/cash">Касса</a>');
  expect(r.bad).toBe('[x](javascript:alert(1))');
});
