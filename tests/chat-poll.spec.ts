import { test, expect } from '@playwright/test';
import { open, nativeSelect } from './helpers';

test.describe('опрос в ленте чата', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });
  test('голосование, полосы с процентами, отмена, завершение, кто голосовал', async ({ page }) => {
    await open(page, '/chat.html');
    const poll = page.locator('.b24-chat-att--poll').first();
    await poll.scrollIntoViewIfNeeded();
    await expect(poll.locator('.b24-poll__question')).toHaveText('Куда поедем на выходных?');
    await expect(poll.locator('.b24-poll__kind')).toContainText('один ответ');
    await expect(poll.locator('.b24-poll__choice')).toHaveCount(3);
    await expect(poll.locator('.b24-poll__status')).toContainText('проголосовали 3 из 8');
    await poll.getByText('На озеро').click();
    await expect(poll.locator('.b24-poll__result')).toHaveCount(3);
    const mine = poll.locator('.b24-poll__result.is-mine');
    await expect(mine).toContainText('На озеро');
    await expect(mine.locator('.b24-poll__num')).toHaveText('50% · 2');
    await expect(poll.locator('.b24-poll__status')).toContainText('проголосовали 4 из 8');
    // клик по варианту — кто выбрал
    await poll.locator('.b24-poll__result', { hasText: 'В лес' }).click();
    await expect(page.locator('.b24-modal')).toContainText('Анна Белова');
    await page.keyboard.press('Escape');
    // отмена голоса
    await poll.getByRole('button', { name: 'Отменить голос' }).click();
    await expect(poll.locator('.b24-poll__choice')).toHaveCount(3);
    // завершение: победитель выделен, кнопок нет
    await poll.getByRole('button', { name: 'Завершить' }).click();
    await expect(poll.locator('.b24-poll__status')).toContainText('Завершён');
    await expect(poll.locator('.b24-poll__result.is-winner')).toContainText('В лес');
    await expect(poll.locator('.b24-poll__actions')).toHaveCount(0);
  });

  test('pollDialog: проверка, Enter — новый вариант, срок, результат', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => { (window as any).__res = undefined; (window as any).B24UI.pollDialog().then((r: unknown) => { (window as any).__res = r ?? null; }); });
    const dlg = page.locator('.b24-modal');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.b24-poll-dialog__option')).toHaveCount(2);
    await dlg.getByRole('button', { name: 'Создать' }).click();
    await expect(dlg.getByRole('alert')).toHaveText('Введите вопрос');
    await dlg.getByLabel('Вопрос').first().fill('Во сколько встретимся?');
    await dlg.getByRole('button', { name: 'Создать' }).click();
    await expect(dlg.getByRole('alert')).toContainText('хотя бы два');
    const opts = dlg.locator('.b24-poll-dialog__option input');
    await opts.nth(0).fill('10:00');
    await opts.nth(1).fill('11:00');
    await opts.nth(1).press('Enter');
    await expect(dlg.locator('.b24-poll-dialog__option')).toHaveCount(3);
    await expect(opts.nth(2)).toBeFocused();
    await opts.nth(2).fill('12:00');
    // до 10 вариантов
    for (let i = 0; i < 7; i++) await dlg.getByRole('button', { name: 'Добавить вариант' }).click();
    await expect(dlg.locator('.b24-poll-dialog__option')).toHaveCount(10);
    await expect(dlg.getByRole('button', { name: 'Добавить вариант' })).toBeHidden();
    for (let i = 0; i < 7; i++) await dlg.locator('.b24-poll-dialog__remove').last().click();
    await dlg.getByText('Несколько ответов').click();
    await dlg.getByText('Анонимный опрос').click();
    await nativeSelect(dlg, 'Срок').selectOption('3h');
    await dlg.getByRole('button', { name: 'Создать' }).click();
    await expect(dlg).toHaveCount(0);
    const r = await page.evaluate(() => (window as any).__res);
    expect(r).toMatchObject({ question: 'Во сколько встретимся?', options: ['10:00', '11:00', '12:00'], multi: true, anon: true, closesIn: 10800 });
  });

  test('кнопка «Опрос» в composer, multi и анонимный, replyTo «Опрос»', async ({ page }) => {
    await open(page, '/chat.html');
    await page.locator('.b24-chat-composer__poll').click();
    const dlg = page.locator('.b24-modal');
    await dlg.getByLabel('Вопрос').first().fill('Что заказать?');
    const opts = dlg.locator('.b24-poll-dialog__option input');
    await opts.nth(0).fill('Пицца');
    await opts.nth(1).fill('Роллы');
    await dlg.getByText('Несколько ответов').click();
    await dlg.getByText('Анонимный опрос').click();
    await dlg.getByRole('button', { name: 'Создать' }).click();
    const poll = page.locator('.b24-chat-att--poll', { hasText: 'Что заказать?' });
    await expect(poll.locator('.b24-poll__kind')).toHaveText('Анонимный опрос · несколько ответов');
    const vote = poll.getByRole('button', { name: 'Голосовать' });
    await expect(vote).toBeDisabled();
    await poll.getByText('Пицца').click();
    await poll.getByText('Роллы').click();
    await expect(vote).toBeEnabled();
    await vote.click();
    await expect(poll.locator('.b24-poll__result')).toHaveCount(2);
    // анонимный: клик по варианту ничего не открывает
    await expect(poll.locator('button.b24-poll__result')).toHaveCount(0);
    await expect(poll.locator('.b24-poll__result.is-mine')).toHaveCount(2);
    const rp = await page.evaluate(() => {
      const el = document.createElement('div'); document.body.append(el);
      const f = (window as any).B24UI.createChatFeed(el, { messages: [{ id: 'x', dir: 'in', time: new Date(), text: 'ок', replyTo: { id: 'y', attachment: 'poll' } }] });
      const text = el.querySelector('.b24-chat-msg__reply-text')?.textContent; f.destroy(); el.remove(); return text;
    });
    expect(rp).toBe('Опрос');
  });
});

test('аватар с неквадратным фото остаётся кругом', async ({ page }) => {
  await open(page, '/chat.html');
  const box = await page.evaluate(() => new Promise<{ w: number; h: number; iw: number; ih: number }>((res) => {
    const el = document.createElement('div');
    el.innerHTML = "<span class='b24-avatar b24-avatar--lg'><img alt='' src=\"data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='360'%3E%3Crect width='120' height='360' fill='%23369'/%3E%3C/svg%3E\"></span>";
    document.body.append(el);
    const img = el.querySelector('img')!;
    const done = () => {
      const r = el.querySelector('.b24-avatar')!.getBoundingClientRect();
      const i = img.getBoundingClientRect();
      el.remove();
      res({ w: r.width, h: r.height, iw: i.width, ih: i.height });
    };
    if (img.complete) done(); else img.onload = done;
  }));
  expect(Math.round(box.h)).toBe(Math.round(box.w));
  expect(Math.round(box.ih)).toBe(Math.round(box.h));
});

test.describe('showResults и тон системных сообщений', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне переписка открывается из списка'); });
  test('showResults: полосы до голоса, «К голосованию» ↔ «Результаты», голос', async ({ page }) => {
    await open(page, '/chat.html');
    const poll = page.locator('.b24-chat-att--poll', { hasText: 'Когда проведём планёрку?' });
    await poll.scrollIntoViewIfNeeded();
    await expect(poll.locator('.b24-poll__result')).toHaveCount(2);
    await expect(poll.locator('.b24-poll__choice')).toHaveCount(0);
    await poll.getByRole('button', { name: 'К голосованию' }).click();
    await expect(poll.locator('.b24-poll__choice')).toHaveCount(2);
    await poll.getByRole('button', { name: 'Результаты' }).click();
    await expect(poll.locator('.b24-poll__result')).toHaveCount(2);
    await poll.getByRole('button', { name: 'К голосованию' }).click();
    await poll.getByText('Во вторник').click();
    await expect(poll.locator('.b24-poll__result.is-mine')).toContainText('Во вторник');
    await expect(poll.getByRole('button', { name: 'К голосованию' })).toHaveCount(0);
  });

  test('системное сообщение с тоном: плашка слева с полосой, переносы строк', async ({ page }) => {
    await open(page, '/chat.html');
    const warn = page.locator('.b24-chat-system--warning > span');
    await warn.scrollIntoViewIfNeeded();
    const st = await warn.evaluate((el) => { const c = getComputedStyle(el); return { ws: c.whiteSpace, ta: c.textAlign, shadow: c.boxShadow, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height }; });
    expect(st.ws).toBe('pre-line');
    expect(st.ta).toBe('left');
    expect(st.shadow).not.toBe('none');
    expect(st.w).toBeLessThanOrEqual(560);
    expect(st.h).toBeGreaterThan(40); // две строки
    await expect(page.locator('.b24-chat-system--danger')).toHaveAttribute('role', 'alert');
    // цвет у каждого тона свой (не голубой info)
    const bg = (sel: string) => page.locator(sel).evaluate((el) => getComputedStyle(el).backgroundColor);
    const tokenBg = (v: string) => page.evaluate((name) => { const d = document.createElement('div'); d.style.background = `var(${name})`; document.body.append(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; }, v);
    expect(await bg('.b24-chat-system--warning > span')).toBe(await tokenBg('--b24-bg-warning'));
    expect(await bg('.b24-chat-system--danger > span')).toBe(await tokenBg('--b24-bg-danger'));
    expect(await bg('.b24-chat-system--warning > span')).not.toBe(await tokenBg('--b24-bg-info'));
    // без тона — по-прежнему строка по центру
    const plain = page.locator('.b24-chat-system:not([class*="--"]) > span').first();
    expect(await plain.evaluate((el) => getComputedStyle(el).textAlign)).toBe('center');
  });
});
