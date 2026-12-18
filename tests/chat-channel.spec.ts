import { test, expect } from '@playwright/test';
import { open } from './helpers';

test.describe('каналы', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'демо канала — на десктопе'); });

  test('лента канала: все посты слева широким пузырём с автором, сводка треда или «Обсудить»', async ({ page }) => {
    await page.setViewportSize({ width: 1500, height: 900 });
    await open(page, '/chat.html?channel');
    const feed = page.locator('#channel-demo .b24-chat-feed');
    await expect(feed).toHaveClass(/is-channel/);
    const p1 = feed.locator('.b24-chat-msg[data-id="p1"]'), p2 = feed.locator('.b24-chat-msg[data-id="p2"]');
    // «своё» сообщение (dir: out) в канале тоже слева, обычной раскладки «свой/чужой» нет
    await expect(p2).toHaveClass(/is-in/);
    await expect(p2).not.toHaveClass(/is-out/);
    const g = await page.evaluate(() => { const f = document.querySelector('#channel-demo .b24-chat-feed')!.getBoundingClientRect(); const b = (id: string) => document.querySelector(`#channel-demo [data-id="${id}"] .b24-chat-msg__bubble`)!.getBoundingClientRect(); return { l1: b('p1').left - f.left, l2: b('p2').left - f.left, w1: b('p1').width, w2: b('p2').width }; });
    expect(Math.abs(g.l1 - g.l2)).toBeLessThan(2);
    expect(g.w1).toBeGreaterThan(400);
    expect(Math.abs(g.w1 - g.w2)).toBeLessThan(2);
    await expect(p1.locator('.b24-chat-msg__author')).toHaveText('Новости компании');
    await expect(p2.locator('.b24-chat-msg__author')).toHaveText('Новости компании');
    // под первым постом сводка треда, под вторым — «Обсудить»
    await expect(p1.locator('.b24-chat-thread')).toContainText('5 ответов');
    await expect(p2.locator('.b24-chat-thread--discuss')).toHaveText('Обсудить');
    await p1.locator('.b24-chat-thread').click();
    await p2.locator('.b24-chat-thread--discuss').click();
    expect(await page.evaluate(() => (window as any).__channelCalls)).toEqual(['open:p1', 'discuss:p2']);
    // setThread убирает «Обсудить», когда тред появился
    await page.evaluate(() => (window as any).__channelFeed.setThread('p2', { count: 1, lastAt: new Date() }));
    await expect(p2.locator('.b24-chat-thread--discuss')).toHaveCount(0);
    await expect(p2.locator('.b24-chat-thread')).toContainText('1 ответ');
  });

  test('плашка вместо поля: подписчик — «Только авторы пишут» и колокольчик; гость — «Подписаться»', async ({ page }) => {
    await open(page, '/chat.html?channel');
    const bar = page.locator('#channel-demo .b24-chat-readonly');
    await expect(bar).toContainText('Только авторы пишут в канал');
    await expect(bar.locator('textarea')).toHaveCount(0);
    const bell = bar.locator('.b24-chat-readonly__bell');
    await expect(bell).toHaveText('Отключить уведомления');
    await bell.click();
    await expect(bell).toHaveText('Включить уведомления');
    await expect(bell).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => (window as any).__channelBar.setMode('guest'));
    await expect(bar.getByRole('button', { name: 'Подписаться' })).toBeVisible();
    await bar.getByRole('button', { name: 'Подписаться' }).click();
    await expect(bar).toContainText('Только авторы пишут в канал');
    expect(await page.evaluate(() => (window as any).__channelCalls)).toEqual(['mute:true', 'subscribe']);
  });

  test('в списке канал — значок-мегафон на аватаре (item.kind), бейдж мессенджера остаётся', async ({ page }) => {
    await open(page, '/chat.html');
    await page.evaluate(() => (window as any).__list.update('d2', { kind: 'channel', channel: 'Telegram' }));
    const row = page.locator('#chat .b24-chat-list__item[data-id="d2"]');
    await expect(row).toHaveClass(/is-channel/);
    await expect(row.locator('.b24-chat-list__channelbadge')).toHaveCount(1);
    await expect(row.locator('.b24-chat-channel')).toContainText('Telegram');
  });

  test('каталог каналов: поиск, «Подписаться» / «Вы подписаны», подписчики со склонением, открыть канал', async ({ page }) => {
    await open(page, '/chat.html?channel');
    await page.locator('#channel-all').click();
    const cat = page.locator('.b24-chan-cat');
    await expect(cat.locator('.b24-chan-cat__row')).toHaveCount(3);
    const r1 = cat.locator('.b24-chan-cat__row[data-id="c1"]'), r2 = cat.locator('.b24-chan-cat__row[data-id="c2"]');
    await expect(r1.locator('.b24-chan-cat__subs')).toHaveText('128 подписчиков');
    await expect(r2.locator('.b24-chan-cat__subs')).toHaveText('21 подписчик');
    await expect(r1.locator('.b24-chan-cat__btn')).toHaveText('Вы подписаны');
    await expect(r2.locator('.b24-chan-cat__btn')).toHaveText('Подписаться');
    // длинное описание обрезается, строка не растягивает окно
    expect(await cat.locator('.b24-chan-cat__row[data-id="c3"] .b24-chan-cat__desc').evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    expect(await cat.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    // поиск по названию и описанию
    await cat.locator('input[type=search]').fill('накладн');
    await expect(cat.locator('.b24-chan-cat__row')).toHaveCount(1);
    await expect(cat.locator('.b24-chan-cat__row')).toContainText('Склад');
    await cat.locator('input[type=search]').fill('zzz');
    await expect(cat.locator('.b24-chan-cat__empty')).toHaveText('Ничего не найдено');
    await cat.locator('input[type=search]').fill('');
    await r2.locator('.b24-chan-cat__btn').click();
    await expect(r2.locator('.b24-chan-cat__btn')).toHaveText('Вы подписаны');
    await r1.locator('.b24-chan-cat__btn').click();
    await expect(r1.locator('.b24-chan-cat__btn')).toHaveText('Подписаться');
    await r2.locator('.b24-chan-cat__main').click();
    expect(await page.evaluate(() => (window as any).__channelCalls)).toEqual(['sub:c2', 'unsub:c1', 'open:c2']);
  });
});
