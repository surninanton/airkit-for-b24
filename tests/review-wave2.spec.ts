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
