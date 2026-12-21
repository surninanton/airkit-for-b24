import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Регрессии ревью (волна 2): реестр авто-инициализации, фокус в меню, общий «Ещё ▾». */

test('auto-init: getAuto отдаёт handle, закрытие панели уничтожает компоненты внутри (destroyAuto)', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const box = document.createElement('div');
    box.innerHTML = '<input data-b24-datepicker id="dp-auto"><div class="b24-entity__main" id="re-auto"><section>a</section><section>b</section></div>';
    const panel = B.openSidePanel({ title: 'Авто', content: box });
    await new Promise((r) => setTimeout(r, 50));
    const dp = document.getElementById('dp-auto')!;
    const re = document.getElementById('re-auto')!;
    const before = { dp: !!B.getAuto(dp), re: !!B.getAuto(re), reClass: re.classList.contains('b24-reorderable') };
    await panel.close();
    const after = { dp: !!B.getAuto(dp), re: !!B.getAuto(re), reClass: re.classList.contains('b24-reorderable'), ready: dp.dataset.b24Ready ?? null };
    return { before, after };
  });
  expect(r.before).toEqual({ dp: true, re: true, reClass: true });
  expect(r.after).toEqual({ dp: false, re: false, reClass: false, ready: null });
  expect(errors()).toEqual([]);
});

test('openMenuUnder: фокус уходит на первый пункт, стрелки работают, после закрытия фокус возвращается на кнопку', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const btn = document.createElement('button');
    btn.id = 'menu-btn'; btn.textContent = 'Меню'; btn.style.cssText = 'position:fixed;top:20px;left:20px;z-index:99999';
    document.body.append(btn);
    btn.addEventListener('click', () => B.openMenuUnder(btn, [{ label: 'Первый' }, { label: 'Второй' }, { label: 'Третий' }]));
  });
  await page.locator('#menu-btn').click();
  await expect(page.getByRole('menuitem', { name: 'Первый' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: 'Второй' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-context-menu')).toHaveCount(0);
  await expect(page.locator('#menu-btn')).toBeFocused();
  // выбор пункта тоже возвращает фокус
  await page.locator('#menu-btn').click();
  await page.getByRole('menuitem', { name: 'Третий' }).click();
  await expect(page.locator('#menu-btn')).toBeFocused();
  expect(errors()).toEqual([]);
});

test('dropdown: ↓ на кнопке открывает меню и фокусирует первый пункт, Tab закрывает', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const btn = document.createElement('button');
    btn.id = 'dd-btn'; btn.textContent = 'Список'; btn.style.cssText = 'position:fixed;top:60px;left:20px;z-index:99999';
    const popup = document.createElement('div');
    popup.className = 'b24-popup'; popup.hidden = true;
    popup.innerHTML = '<div class="b24-menu"><button type="button" class="b24-menu__item">Пункт-альфа</button><button type="button" class="b24-menu__item">Пункт-бета</button></div>';
    document.body.append(btn, popup);
    B.dropdown(btn, popup);
  });
  await page.locator('#dd-btn').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Пункт-альфа' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Пункт-бета' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#dd-btn')).toHaveAttribute('aria-expanded', 'false');
  expect(errors()).toEqual([]);
});

test('системное сообщение с jump: ссылка «Перейти к сообщению» прокручивает к сообщению с подсветкой; action — своё действие', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div');
    host.id = 'sys-feed'; host.style.cssText = 'position:fixed;left:0;top:0;width:420px;height:260px;z-index:99999;background:#fff;overflow:hidden';
    document.body.append(host);
    (window as any).__sys = [];
    const msgs = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}`, dir: i % 2 ? 'out' : 'in', author: 'Иван Примеров', text: `Сообщение ${i}`, time: new Date(2026, 2, 10, 10, i) }));
    msgs.push({ id: 'sys1', dir: 'system', text: 'Мария Образцова открепила сообщение: «Сообщение 3»', jump: 'm3', time: new Date(2026, 2, 10, 11) } as any);
    msgs.push({ id: 'sys2', dir: 'system', text: 'Нужно действие', action: { label: 'Сделать', onClick: () => (window as any).__sys.push('act') }, time: new Date(2026, 2, 10, 11, 1) } as any);
    msgs.push({ id: 'sys3', dir: 'system', text: 'Пётр Тестов открепил сообщение: «Сообщение 5»', jump: 'm5', jumpText: '«Сообщение 5»', time: new Date(2026, 2, 10, 11, 2) } as any);
    (window as any).__sysFeed = B.createChatFeed(host, { messages: msgs });
  });
  const feed = page.locator('#sys-feed');
  const sys = feed.locator('.b24-chat-system[data-id="sys1"]');
  await expect(sys).toContainText('открепила сообщение');
  await sys.getByRole('button', { name: 'Перейти к сообщению' }).click();
  await expect(feed.locator('.b24-chat-msg[data-id="m3"]')).toHaveClass(/is-flash/);
  // jumpText: ссылкой становится цитата внутри текста, отдельной ссылки справа нет
  const sys3 = feed.locator('.b24-chat-system[data-id="sys3"]');
  await expect(sys3.locator('.b24-chat-system__action')).toHaveCount(0);
  await expect(sys3.locator('.b24-chat-system__link')).toHaveText('«Сообщение 5»');
  await expect(sys3).toHaveText('Пётр Тестов открепил сообщение: «Сообщение 5»');
  await sys3.locator('.b24-chat-system__link').click();
  await expect(feed.locator('.b24-chat-msg[data-id="m5"]')).toHaveClass(/is-flash/);
  await feed.locator('.b24-chat-system[data-id="sys2"]').getByRole('button', { name: 'Сделать' }).click();
  expect(await page.evaluate(() => (window as any).__sys)).toEqual(['act']);
  expect(errors()).toEqual([]);
});

test('pinDialog без меток: colors: [] — только «Для себя / Для всех», результат с пустым цветом; без allowAll — сразу { scope: "me" } без окна', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  const quick = await page.evaluate(() => (window as any).B24UI.pinDialog({ colors: [], allowAll: false }));
  expect(quick).toEqual({ color: '', colorValue: '', colorName: '', scope: 'me' });
  await expect(page.locator('.b24-pin-dialog')).toHaveCount(0);
  const pending = page.evaluate(() => (window as any).B24UI.pinDialog({ colors: [] }));
  const dlg = page.locator('.b24-pin-dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.b24-pin-dialog__colors')).toHaveCount(0);
  await dlg.locator('[data-scope="all"]').click();
  await page.getByRole('button', { name: 'Закрепить', exact: true }).click();
  expect(await pending).toEqual({ color: '', colorValue: '', colorName: '', scope: 'all' });
  expect(errors()).toEqual([]);
});
