import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('список чатов: бейдж ❤ непросмотренных реакций рядом со счётчиком и в строке треда; setItems обновляет', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  const row = page.locator('.b24-chat-list__item', { hasText: 'Олег Вымыслов' });
  await expect(row.locator('.b24-chat-list__reactions')).toHaveText('2');
  await expect(row.locator('.b24-chat-list__reactions')).toHaveAttribute('aria-label', 'реакций на ваши сообщения: 2');
  await expect(row.locator('.b24-counter')).toHaveText('2');
  // порядок: ❤ перед счётчиком непрочитанных
  const order = await row.locator('.b24-chat-list__bottom').evaluate((b) => [...b.children].map((c) => c.className.split(' ')[0]));
  expect(order.indexOf('b24-chat-list__reactions')).toBeLessThan(order.indexOf('b24-counter'));
  // свой список: без unread — ❤ на месте счётчика; true — без числа; тред; setItems убирает
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const list = B.createChatList(host, { items: [
      { id: 'a', name: 'Анна Выдумкина', preview: 'ок', reactions: true },
      { id: 't', name: 'Новости', thread: { root: 'Акция', last: 'Мария: ок', unread: 1, reactions: 3 } },
    ] });
    const q = (sel: string) => host.querySelectorAll(sel).length;
    const before = { badges: q('.b24-chat-list__reactions'), counters: q('.b24-counter'), aText: host.querySelector('[data-id="a"] .b24-chat-list__reactions, .b24-chat-list__item:first-child .b24-chat-list__reactions')?.textContent, tText: host.querySelector('.is-thread .b24-chat-list__reactions')?.textContent };
    list.setItems([{ id: 'a', name: 'Анна Выдумкина', preview: 'ок' }]);
    return { before, after: q('.b24-chat-list__reactions') };
  });
  expect(r.before).toEqual({ badges: 2, counters: 1, aText: '', tText: '3' });
  expect(r.after).toBe(0);
  expect(errors()).toEqual([]);
});

test('лента: кнопки-переходы над «Вниз», count 0 прячет, onJump, «Вниз» появляется при прокрутке вверх, пульс реакций', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'jf'; host.style.cssText = 'height:320px;width:520px;display:flex;flex-direction:column;background:#fff'; document.body.prepend(host);
    const w = window as any; w.__jump = [];
    const messages = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}`, dir: i % 2 ? 'out' : 'in', time: new Date(2025, 0, 1, 10, i), text: `Сообщение ${i}`, ...(i === 5 ? { reactions: [{ emoji: '❤️', count: 1 }] } : {}) }));
    w.__jf = B.createChatFeed(host, { messages, onJump: (id: string) => w.__jump.push(id) });
    w.__jf.setJumps([{ id: 'reactions', icon: 'heart', count: 3, title: 'Реакции на ваши сообщения' }, { id: 'mentions', icon: '@', count: 1, title: 'Упоминания' }, { id: 'none', icon: 'heart', count: 0, title: 'Пусто' }]);
  });
  const feed = page.locator('#jf .b24-chat-feed');
  const jumps = feed.locator('.b24-chat-feed__jump[data-jump]');
  await expect(jumps).toHaveCount(2);
  await expect(jumps.nth(0)).toHaveAttribute('aria-label', 'Реакции на ваши сообщения: 3');
  await expect(jumps.nth(0).locator('.b24-chat-feed__jump-count')).toHaveText('3');
  await expect(jumps.nth(0).locator('svg')).toHaveCount(1);
  await expect(jumps.nth(1).locator('.b24-chat-feed__jump-glyph')).toHaveText('@');
  // столбик: переходы над «Вниз», у низа «Вниз» скрыта, кнопки видны в правом нижнем углу ленты
  const down = feed.locator('.b24-chat-feed__jump--down');
  await expect(down).toBeHidden();
  const geo = await page.evaluate(() => {
    const f = document.querySelector('#jf .b24-chat-feed')!.getBoundingClientRect();
    const b = document.querySelector('#jf .b24-chat-feed__jump[data-jump]')!.getBoundingClientRect();
    return { right: f.right - b.right, bottomInside: b.bottom <= f.bottom && b.bottom > f.bottom - 120 };
  });
  expect(geo.right).toBeGreaterThanOrEqual(8);
  expect(geo.bottomInside).toBe(true);
  await jumps.nth(0).click();
  expect(await page.evaluate(() => (window as any).__jump)).toEqual(['reactions']);
  // count 0 после уменьшения — кнопка пропадает
  await page.evaluate(() => (window as any).__jf.setJumps([{ id: 'reactions', icon: 'heart', count: 0, title: 'Реакции' }, { id: 'mentions', icon: '@', count: 1, title: 'Упоминания' }]));
  await expect(jumps).toHaveCount(1);
  // прокрутка вверх — «Вниз» под переходами; клик — к низу и снова скрыта
  await feed.evaluate((el) => { el.scrollTop = 0; });
  await expect(down).toBeVisible();
  const below = await page.evaluate(() => {
    const j = document.querySelector('#jf .b24-chat-feed__jump[data-jump]')!.getBoundingClientRect();
    const d = document.querySelector('#jf .b24-chat-feed__jump--down')!.getBoundingClientRect();
    return d.top >= j.bottom;
  });
  expect(below).toBe(true);
  await down.click();
  await expect(down).toBeHidden({ timeout: 3000 });
  expect(await page.evaluate(() => (window as any).__jf.isAtBottom())).toBe(true);
  // пульс реакций: jumpTo с pulse и pulseReactions
  expect(await page.evaluate(() => (window as any).__jf.jumpTo('m5', undefined, { pulse: 'reaction' }))).toBe(true);
  await expect(feed.locator('[data-id="m5"] .b24-chat-reactions')).toHaveClass(/is-pulse/);
  expect(await page.evaluate(() => (window as any).__jf.pulseReactions('m6'))).toBe(false);
  // scrollDownButton: false — кнопки «Вниз» нет
  const noDown = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.style.cssText = 'height:200px;display:flex;flex-direction:column'; document.body.append(host);
    const f = B.createChatFeed(host, { messages: Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, dir: 'in', time: new Date(), text: `N ${i}` })), scrollDownButton: false });
    f.element.scrollTop = 0; f.element.dispatchEvent(new Event('scroll'));
    return host.querySelector<HTMLElement>('.b24-chat-feed__jump--down')!.hidden;
  });
  expect(noDown).toBe(true);
  expect(errors()).toEqual([]);
});

test('лента: onAvatarClick / onAuthorClick — аватар и имя автора как кнопки «Профиль», клик и клавиатура', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'pf'; host.style.cssText = 'height:300px;width:520px;display:flex;flex-direction:column;background:#fff'; document.body.prepend(host);
    const w = window as any; w.__prof = [];
    const messages = [
      { id: 'a1', dir: 'in', author: 'Мария Образцова', time: new Date(2025, 0, 1, 10, 0), text: 'Привет' },
      { id: 'a2', dir: 'in', author: 'Иван Примеров', time: new Date(2025, 0, 1, 10, 5), text: 'Здравствуйте' },
    ];
    B.createChatFeed(host, { messages, showAvatars: true, onAvatarClick: (id: string, m: any) => w.__prof.push(['avatar', id, m.author]), onAuthorClick: (id: string) => w.__prof.push(['author', id]) });
    const host2 = document.createElement('div'); host2.id = 'pf2'; host2.style.cssText = 'height:200px;width:520px;display:flex;flex-direction:column'; document.body.prepend(host2);
    B.createChatFeed(host2, { messages, showAvatars: true });
  });
  const msg = page.locator('#pf [data-id="a1"]');
  const av = msg.locator('.b24-avatar');
  await expect(av).toHaveAttribute('role', 'button');
  await expect(av).toHaveAttribute('aria-label', 'Профиль: Мария Образцова');
  expect(await av.evaluate((el) => getComputedStyle(el).cursor)).toBe('pointer');
  await av.click();
  await msg.locator('.b24-chat-msg__author').click();
  await av.focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => (window as any).__prof)).toEqual([['avatar', 'a1', 'Мария Образцова'], ['author', 'a1'], ['avatar', 'a1', 'Мария Образцова']]);
  // без колбэков — обычные элементы
  const av2 = page.locator('#pf2 [data-id="a1"] .b24-avatar');
  await expect(av2).not.toHaveAttribute('role', 'button');
  expect(await av2.evaluate((el) => getComputedStyle(el).cursor)).not.toBe('pointer');
  expect(errors()).toEqual([]);
});
