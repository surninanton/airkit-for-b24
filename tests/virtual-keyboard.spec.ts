import { test, expect, type Page } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Экранная клавиатура: тапы по клавишам — настоящими touch-событиями через CDP (pointerdown с preventDefault держит фокус в поле). */
const touch = async (page: Page) => {
  const cdp = await page.context().newCDPSession(page);
  const ev = (type: 'touchStart' | 'touchEnd', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const settled = () => page.waitForFunction(() => { const vk = document.querySelector<HTMLElement>('.b24-vk'); if (!vk || vk.hidden) return true; const tr = getComputedStyle(vk).transform; return tr === 'none' || tr === 'matrix(1, 0, 0, 1, 0, 0)'; });
  const tapEl = async (sel: string) => {
    await settled();   // панель выезжает 200 мс — ждём, пока клавиши встанут на место
    const b = (await page.locator(sel).first().boundingBox())!;
    await ev('touchStart', b.x + b.width / 2, b.y + b.height / 2); await ev('touchEnd', b.x + b.width / 2, b.y + b.height / 2);
  };
  // клавиши ищем по data-key в странице: служебные клавиши — управляющие символы, в CSS-селектор их не вставить
  const key = async (k: string) => {
    await settled();
    const b = await page.evaluate((kk) => { const el = Array.from(document.querySelectorAll<HTMLElement>('.b24-vk__key[data-key]')).find((x) => x.dataset.key === kk); if (!el) throw new Error(`нет клавиши ${JSON.stringify(kk)}`); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, k);
    await ev('touchStart', b.x, b.y); await ev('touchEnd', b.x, b.y);
  };
  const type = async (s: string) => { for (const ch of s) await key(ch); };
  return { tapEl, key, type, cdp, settled };
};
const setup = async (page: Page) => {
  const r = await open(page, '/touch.html');
  await page.click('#vk-on');
  return r;
};

test.describe('экранная клавиатура', () => {
  test.beforeEach(({ page }) => { test.skip(!isMobile(page), 'касания — проект с hasTouch'); });

  test('фокус показывает панель, ввод «Тест 123» как настоящий (input с inputType, Shift, 123), ⌫, Enter отправляет форму, тап мимо прячет', async ({ page }) => {
    const { errors } = await setup(page);
    const t = await touch(page);
    const vk = page.locator('.b24-vk');
    const search = page.locator('#vk-search');
    await expect(vk).toBeHidden();
    await search.focus();
    await expect(vk).toBeVisible();
    await expect(vk).toHaveAttribute('role', 'group');
    await expect(vk).toHaveAttribute('data-layout', 'ru');
    await expect(page.locator('html')).toHaveClass(/b24-vk-open/);
    // страница не перекрыта: padding-bottom у body равен высоте клавиатуры
    const geo = await page.evaluate(() => ({ pad: parseFloat(getComputedStyle(document.body).paddingBottom), vk: document.querySelector<HTMLElement>('.b24-vk')!.offsetHeight, v: getComputedStyle(document.documentElement).getPropertyValue('--b24-vk-height') }));
    expect(geo.pad).toBe(geo.vk);
    expect(geo.vk).toBeGreaterThan(150);
    // Shift → одна заглавная, затем строчные; поле не теряет фокус
    await t.key('\u000e');
    await expect(vk.locator('.is-shift')).toHaveClass(/is-on/);
    await expect(vk.locator('.b24-vk__key[data-key="Т"]')).toHaveCount(1);
    await t.type('Т');
    await expect(vk.locator('.is-shift')).not.toHaveClass(/is-on/);
    await t.type('ест');
    await t.key(' ');
    await t.key('\u000f');   // 123
    await expect(vk).toHaveAttribute('data-layout', 'sym');
    await t.type('123');
    await expect(search).toHaveValue('Тест 123');
    await expect(search).toBeFocused();
    const ev1 = await page.evaluate(() => (window as any).demoVk.events.filter((e: any) => e[0] === 'vk-search'));
    expect(ev1.filter((e: any) => e[1] === 'input').map((e: any) => e[3]).join('')).toBe('Тест 123');
    expect(ev1.every((e: any) => e[1] !== 'input' || e[2] === 'insertText')).toBe(true);
    // ⌫: keydown Backspace + input deleteContentBackward; курсор в середине — удаляется символ перед ним
    await t.key('\u0008');
    await expect(search).toHaveValue('Тест 12');
    await page.evaluate(() => { const el = document.getElementById('vk-search') as HTMLInputElement; el.setSelectionRange(1, 1); });
    await t.key('\u0008');
    await expect(search).toHaveValue('ест 12');
    await t.key('\u000f');   // АБВ
    await t.type('Т'.toLowerCase());
    await expect(search).toHaveValue('тест 12');
    const ev2 = await page.evaluate(() => (window as any).demoVk.events.filter((e: any) => e[0] === 'vk-search' && (e[1] === 'keydown' || e[2] === 'deleteContentBackward')));
    expect(ev2.filter((e: any) => e[1] === 'keydown' && e[2] === 'Backspace')).toHaveLength(2);
    expect(ev2.filter((e: any) => e[2] === 'deleteContentBackward')).toHaveLength(2);
    // Enter в input формы — keydown Enter и submit
    await t.key('\n');
    expect(await page.evaluate(() => (window as any).demoVk.submits)).toBe(1);
    expect(await page.evaluate(() => (window as any).demoVk.events.some((e: any) => e[0] === 'vk-search' && e[1] === 'keydown' && e[2] === 'Enter'))).toBe(true);
    // переключение языка: EN, затем обратно
    await t.key('\u0010');
    await expect(vk).toHaveAttribute('data-layout', 'en');
    await expect(vk.locator('.b24-vk__key[data-key="q"]')).toHaveCount(1);
    await t.key('\u0010');
    await expect(vk).toHaveAttribute('data-layout', 'ru');
    // тап мимо поля и клавиатуры — прячется, padding снят
    await t.tapEl('#header h1, #header .b24-page-header__title');
    await expect(vk).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/b24-vk-open/);
    expect(await page.evaluate(() => getComputedStyle(document.body).paddingBottom)).toBe('0px');
    expect(errors()).toEqual([]);
  });

  test('tel и decimal — цифровые раскладки («+», «,», ⌫, «Готово» прячет и снимает фокус); textarea: Enter — новая строка; data-vk="off"; ▾ прячет, повторный тап по полю показывает', async ({ page }) => {
    await setup(page);
    const t = await touch(page);
    const vk = page.locator('.b24-vk');
    await page.locator('#vk-tel').focus();
    await expect(vk).toHaveAttribute('data-layout', 'tel');
    await expect(vk.locator('.b24-vk__key[data-key="+"]')).toHaveCount(1);
    await expect(vk.locator('.b24-vk__key[data-key=","]')).toHaveCount(0);
    await t.type('+79');
    await expect(page.locator('#vk-tel')).toHaveValue('+79');
    await t.key('\u001b');   // Готово
    await expect(vk).toBeHidden();
    await expect(page.locator('#vk-tel')).not.toBeFocused();
    await page.locator('#vk-sum').focus();
    await expect(vk).toHaveAttribute('data-layout', 'num');
    await expect(vk.locator('.b24-vk__key[data-key=","]')).toHaveCount(1);
    await t.type('1,5');
    await expect(page.locator('#vk-sum')).toHaveValue('1,5');
    // textarea: Enter — перенос строки, событие insertLineBreak
    await page.locator('#vk-note').focus();
    await expect(vk).toHaveAttribute('data-layout', 'ru');
    await t.type('а');
    await t.key('\n');
    await t.type('б');
    await expect(page.locator('#vk-note')).toHaveValue('а\nб');
    expect(await page.evaluate(() => (window as any).demoVk.events.filter((e: any) => e[0] === 'vk-note' && e[1] === 'input').map((e: any) => e[2]))).toEqual(['insertText', 'insertLineBreak', 'insertText']);
    // ▾ прячет (фокус остаётся), повторный тап по полю показывает снова
    await t.key('\u001b');
    await expect(vk).toBeHidden();
    await t.tapEl('#vk-note');
    await expect(vk).toBeVisible();
    // поле с data-vk="off" клавиатуру не вызывает
    await page.locator('[data-vk="off"]').focus();
    await expect(vk).toBeHidden();
    // удержание ⌫ — повтор
    await page.locator('#vk-note').focus();
    await expect(vk).toBeVisible();
    await t.settled();
    await page.evaluate(() => { const el = document.getElementById('vk-note') as HTMLTextAreaElement; el.setSelectionRange(el.value.length, el.value.length); });   // тап по полю мог поставить курсор в середину
    const b = (await vk.locator('.is-bksp').first().boundingBox())!;
    await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 }] });
    await page.waitForTimeout(900);
    await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('#vk-note')).toHaveValue('');
  });

  test('модалка prompt поднимается над клавиатурой, поле в ней работает; disable() снимает всё', async ({ page }) => {
    await setup(page);
    const t = await touch(page);
    const vk = page.locator('.b24-vk');
    await page.click('#vk-prompt');
    const input = page.locator('.b24-modal input.b24-input');
    await expect(input).toBeFocused();
    await expect(vk).toBeVisible();
    const geo = await page.evaluate(() => { const o = document.querySelector('.b24-overlay')!.getBoundingClientRect(); const k = document.querySelector('.b24-vk')!.getBoundingClientRect(); const d = document.querySelector('.b24-modal')!.getBoundingClientRect(); return { overlayBottom: o.bottom, vkTop: k.top, modalBottom: d.bottom }; });
    expect(Math.round(geo.overlayBottom)).toBeLessThanOrEqual(Math.round(geo.vkTop) + 1);
    expect(geo.modalBottom).toBeLessThanOrEqual(geo.vkTop);
    await t.key('\u000e'); await t.type('Ян');
    await expect(input).toHaveValue('Ян');
    await t.key('\n');
    await expect(page.locator('.b24-modal')).toHaveCount(0);
    await expect(page.locator('#log')).toContainText('prompt → "Ян"');
    await expect(vk).toBeHidden();
    // disable
    await page.click('#vk-off');
    await page.locator('#vk-search').focus();
    await page.waitForTimeout(100);
    await expect(page.locator('.b24-vk')).toHaveCount(0);
  });
});

test('экранная клавиатура: onlyCoarse на мыши не показывается; scope ограничивает поля; show()/hide()/isOpen()', async ({ page }) => {
  await open(page, '/touch.html');
  const r = await page.evaluate(async () => {
    const B = (window as any).B24UI;
    const out: Record<string, unknown> = {};
    const coarse = matchMedia('(pointer: coarse)').matches;
    const kb = B.enableVirtualKeyboard({ onlyCoarse: true });
    document.getElementById('vk-search')!.focus();
    await new Promise((r) => setTimeout(r, 50));
    out.coarse = coarse; out.openOnlyCoarse = kb.isOpen();
    kb.disable();
    const kb2 = B.enableVirtualKeyboard({ scope: document.getElementById('items')!.parentElement });
    document.getElementById('vk-search')!.focus();
    await new Promise((r) => setTimeout(r, 50));
    out.openOutsideScope = kb2.isOpen();
    kb2.show(document.getElementById('vk-search'));
    out.showOutside = kb2.isOpen();
    kb2.disable();
    const kb3 = B.enableVirtualKeyboard();
    kb3.show(document.getElementById('vk-tel'));
    out.shown = kb3.isOpen(); out.target = kb3.target()?.id; out.layout = kb3.element.dataset.layout;
    kb3.hide(); out.hidden = !kb3.isOpen();
    kb3.disable();
    return out;
  });
  expect(r.openOnlyCoarse).toBe(r.coarse);
  expect(r.openOutsideScope).toBe(false);
  expect(r.showOutside).toBe(false);
  expect(r).toEqual(expect.objectContaining({ shown: true, target: 'vk-tel', layout: 'tel', hidden: true }));
});
