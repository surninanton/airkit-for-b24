import { expect, test } from '@playwright/test';
import { noHorizontalScroll, open } from './helpers';

test('карточка заказа: имя клиента — кнопка в карточку клиента, поверх с «Назад»', async ({ page }) => {
  const { errors } = await open(page, '/cards.html?card=order');
  await expect(page.locator('.b24-sidepanel')).toHaveCount(1);
  await page.locator('.b24-entity-link').first().click();
  await expect(page.locator('.b24-sidepanel')).toHaveCount(2);
  await expect(page.locator('.b24-sidepanel').last().locator('.b24-entity__name')).toHaveText('Степан Громов');
  await page.locator('.b24-sidepanel__back').click();
  await expect(page.locator('.b24-sidepanel')).toHaveCount(1);
  expect(errors()).toEqual([]);
});

test('заказ: круглая «Позвонить», мессенджеры, почта, «изменил» в шапке', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  await expect(page.locator('.b24-contact .b24-btn--round.b24-btn--success[aria-label="Позвонить"]')).toBeVisible();
  await expect(page.locator('.b24-contact .b24-btn--channel')).toHaveCount(3);
  await expect(page.locator('.b24-btn--round[aria-label="Написать на почту"]')).toBeVisible();
  await expect(page.locator('.b24-entity__editor')).toContainText('изменил');
});

test('заказ: комментарий закрепляется вверху ленты и открепляется на место', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  const tl = page.locator('#order-timeline');
  // новый комментарий через композер
  await page.locator('.b24-composer__input').click();
  await page.locator('.b24-composer__input').fill('Привет, тест');
  await page.locator('[data-b24-composer-submit]').click();
  const item = tl.locator('.b24-timeline__item', { hasText: 'Привет, тест' });
  const before = await tl.locator('.b24-timeline__item').evaluateAll((els) => els.map((e) => e.textContent?.slice(0, 20)));
  await item.locator('[data-b24-pin]').click();
  await expect(tl.locator('.b24-timeline__divider--pinned')).toHaveText('Закреплено');
  await expect(tl.locator('.b24-timeline__item').first()).toContainText('Привет, тест');
  await expect(item).toHaveClass(/b24-timeline__item--pinned/);
  await item.locator('[data-b24-pin]').click();
  await expect(tl.locator('.b24-timeline__divider--pinned')).toHaveCount(0);
  expect(await tl.locator('.b24-timeline__item').evaluateAll((els) => els.map((e) => e.textContent?.slice(0, 20)))).toEqual(before);
});

test('заказ: способ оплаты не меняется при фискальном чеке, пока не сделан возврат', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  await expect(page.locator('#pay-method')).toBeDisabled();
  await expect(page.locator('#pay-fiscal')).toBeVisible();
  await page.locator('#pay-refund').click();
  await page.locator('.b24-modal .b24-btn--danger').click();
  await expect(page.locator('#pay-method')).toBeEnabled();
  await expect(page.locator('#pay-fiscal')).toBeHidden();
  await expect(page.locator('#pay-print')).toBeVisible();
  await page.locator('#pay-print').click();
  await expect(page.locator('#pay-method')).toBeDisabled();
});

test('профиль: имя только в шапке, поля и «Сохранить» — после «Изменить», вкладки переключаются', async ({ page }) => {
  await open(page, '/cards.html?card=profile');
  await expect(page.locator('#pf-last')).toBeHidden();
  await expect(page.locator('.b24-sidepanel__footer')).toBeHidden();
  // блок фото: фото на весь блок, статус слева сверху, карандаш справа, снизу стекло с «Позвонить» / «Написать»
  const photo = page.locator('#profile-photo .b24-photo');
  await expect(photo.locator('img.b24-photo__img')).toBeVisible();
  // панель ещё выезжает — ждём, пока блок остановится
  await expect.poll(async () => { const a = (await photo.boundingBox())!; await page.waitForTimeout(100); const b = (await photo.boundingBox())!; return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height); }).toBeLessThan(0.5);
  const pb = (await photo.boundingBox())!;
  const st = (await photo.locator('.b24-photo__status').boundingBox())!;
  const ed = (await photo.locator('.b24-photo__edit').boundingBox())!;
  const bar = (await photo.locator('.b24-photo__bar').boundingBox())!;
  expect(Math.abs(pb.width - pb.height)).toBeLessThan(2); // квадрат
  expect(st.x - pb.x).toBeLessThan(20); expect(st.y - pb.y).toBeLessThan(20);
  expect(pb.x + pb.width - (ed.x + ed.width)).toBeLessThan(20); expect(ed.y - pb.y).toBeLessThan(20);
  expect(Math.abs(bar.y + bar.height - (pb.y + pb.height))).toBeLessThan(2);
  expect(Math.abs(bar.width - pb.width)).toBeLessThan(1);
  await expect(photo.locator('.b24-photo__status')).toHaveText(/в сети/);
  await expect(photo.locator('.b24-photo__sub')).toHaveText('Администратор доставки');
  await expect(photo.getByRole('button', { name: 'Позвонить' })).toBeVisible();
  await expect(photo.getByRole('button', { name: 'Написать' })).toBeVisible();
  await expect(page.locator('.b24-entity__head .b24-avatar')).toHaveCount(0); // аватар в шапке не дублируется
  await photo.getByRole('button', { name: 'Позвонить' }).click();
  await expect(page.locator('.b24-toast')).toContainText('+7 900 000-00-00');
  await page.locator('#profile-edit').click();
  await expect(page.locator('#pf-last')).toBeVisible();
  await expect(page.locator('.b24-sidepanel__footer')).toBeVisible();
  await page.locator('#pf-first').fill('Пётр');
  await page.locator('[data-save]').click();
  await expect(page.locator('#profile-name')).toContainText('Пётр');
  await expect(page.locator('.b24-sidepanel__footer')).toBeHidden();
  await page.locator('[data-b24-tab="login"]').click();
  await expect(page.locator('[data-b24-tab-panel="login"]')).toBeVisible();
  await expect(page.locator('[data-b24-tab-panel="main"]')).toBeHidden();
});

test('звонок: плеер записи и компакт без горизонтальной прокрутки', async ({ page }) => {
  await open(page, '/cards.html?card=call');
  await expect(page.locator('#call-player .b24-audio')).toBeVisible();
  await expect(page.locator('.b24-entity__name')).toHaveCount(1);
  await open(page, '/cards.html?card=callmini');
  await expect(page.locator('.b24-entity--compact')).toBeVisible();
  await noHorizontalScroll(page);
});

test('футер панели: на узком экране лишние кнопки в «Ещё», на широком все на месте', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  const narrow = (page.locator('.b24-sidepanel').first());
  const w = (await narrow.boundingBox())!.width;
  if (w < 600) {
    await expect(page.locator('[data-b24-more]')).toBeVisible();
    // в один ряд: на 390 px помещается одна кнопка и «Ещё»
    const tops = await page.locator('.b24-sidepanel__footer > :visible').evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLElement).offsetTop))]);
    expect(tops.length).toBe(1);
    await page.locator('[data-b24-more]').click();
    expect(await page.locator('.b24-context-menu [role="menuitem"]').count()).toBeGreaterThanOrEqual(4);
    await expect(page.locator('.b24-context-menu')).toContainText('Отменить заказ');
  } else {
    await expect(page.locator('[data-b24-more]')).toHaveCount(0);
    await expect(page.locator('.b24-sidepanel__footer > button:visible')).toHaveCount(6);
  }
});

test('стадии на узком экране: текущая крупно, остальные без подписи; бейдж бренда с картинкой', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  await expect(page.locator('.b24-badge--brand .b24-badge__img')).toHaveJSProperty('height', 18);
  if (((await page.locator('.b24-sidepanel').boundingBox())!.width) < 600) {
    const w = await page.locator('.b24-stages__item:not(.is-current)').first().evaluate((e) => e.getBoundingClientRect().width);
    expect(w).toBeLessThanOrEqual(31);
  }
});

test('карточка клиента: контакты колонкой, значки одного размера и выравнивания', async ({ page }) => {
  await open(page, '/cards.html?card=contact');
  const rows = page.locator('.b24-contact-list .b24-contact');
  await expect(rows).toHaveCount(5);
  const boxes = await rows.evaluateAll((els) => els.map((e) => { const b = e.firstElementChild!.getBoundingClientRect(); const v = e.lastElementChild!.getBoundingClientRect(); return { x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height), vx: Math.round(v.x) }; }));
  for (const b of boxes) { expect(b.w).toBe(32); expect(b.h).toBe(32); expect(b.x).toBe(boxes[0].x); expect(b.vx).toBe(boxes[0].vx); }
});

test('карточка заказа: полоска этапов — цвет текущего, наведение перекрашивает до этапа', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  const stages = page.locator('.b24-stages').first();
  await expect(stages).toHaveAttribute('data-b24-stages', '');
  const items = stages.locator('.b24-stages__item');
  const lit = () => items.evaluateAll((els) => els.map((e) => (e.classList.contains('is-lit') ? getComputedStyle(e).backgroundColor : '')));
  // у фона есть transition — ждём, пока цвета устоятся
  await expect.poll(async () => new Set((await lit()).filter(Boolean)).size).toBe(1);
  const base = await lit();
  expect(base.filter(Boolean).length).toBeGreaterThan(0);
  // наведение на первый этап: окрашен только он, цвет — его собственный
  await items.first().hover();
  await expect.poll(async () => (await lit()).filter(Boolean).length).toBe(1);
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await lit()).filter(Boolean).length).toBe(base.filter(Boolean).length);
});

test('карточка: один скролл на всю панель, у колонок своего скролла нет', async ({ page }) => {
  await open(page, '/cards.html?card=order');
  for (const sel of ['.b24-entity__side', '.b24-entity__main']) {
    expect(await page.locator(sel).first().evaluate((e) => getComputedStyle(e).overflowY), sel).toBe('visible');
  }
  const body = page.locator('.b24-sidepanel__body').last();
  expect(await body.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  await body.evaluate((e) => { e.scrollTop = 200; });
  expect(await body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
});

test('карточка заказа: блоки переставляются Ctrl + перетаскивание, порядок запоминается, Esc отменяет', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'нужна мышь с Ctrl');
  await page.setViewportSize({ width: 1280, height: 1700 });
  const { errors } = await open(page, '/cards.html?card=order');
  const main = page.locator('.b24-sidepanel .b24-entity__main');
  const titles = () => main.locator(':scope > .b24-card .b24-card__title').allTextContents();
  const before = await titles();
  expect(before.slice(0, 3)).toEqual(['Клиент и доставка', 'Состав', 'Оплата']);
  const box = async (i: number) => (await main.locator(':scope > .b24-card').nth(i).boundingBox())!;
  const drag = async (from: number, toY: (b: { y: number; height: number }) => number, mod: 'Control' | null, finish = 'up') => {
    const a = await box(from);
    await page.mouse.move(a.x + a.width / 2, a.y + 20);
    if (mod) await page.keyboard.down(mod);
    await page.mouse.down();
    const target = await box(2);
    await page.mouse.move(a.x + a.width / 2, a.y + 40, { steps: 3 });
    await page.mouse.move(a.x + a.width / 2, toY(target), { steps: 8 });
    if (finish === 'esc') await page.keyboard.press('Escape');
    await page.mouse.up();
    if (mod) await page.keyboard.up(mod);
  };
  // без Ctrl — ничего не двигается
  await drag(0, (t) => t.y + t.height - 4, null);
  expect(await titles()).toEqual(before);
  // Esc — отмена
  await drag(0, (t) => t.y + t.height - 4, 'Control', 'esc');
  expect(await titles()).toEqual(before);
  // Ctrl + тянуть первый блок ниже третьего
  await drag(0, (t) => t.y + t.height - 4, 'Control');
  const after = await titles();
  expect(after[0]).toBe('Состав');
  expect(after.indexOf('Клиент и доставка')).toBeGreaterThanOrEqual(2);
  // порядок запомнился: новая панель открывается в том же порядке
  await page.reload();
  await expect(main.locator(':scope > .b24-card .b24-card__title').first()).toHaveText('Состав');
  expect(await titles()).toEqual(after);
  expect(errors()).toEqual([]);
});

test('карточка заказа: на касании блок двигается долгим нажатием, а быстрое движение — прокрутка', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'касание имитируется событиями на десктопе');
  await page.setViewportSize({ width: 1280, height: 1700 });
  await open(page, '/cards.html?card=order');
  const run = (hold: number, dy: number) => page.evaluate(async ({ hold, dy }) => {
    const cards = document.querySelectorAll<HTMLElement>('.b24-entity__main > .b24-card');
    const r = cards[0].getBoundingClientRect(), t = cards[1].getBoundingClientRect();
    const ev = (type: string, y: number) => cards[0].dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', button: 0, clientX: r.x + 100, clientY: y }));
    const y0 = r.y + 20;
    ev('pointerdown', y0);
    await new Promise((res) => setTimeout(res, hold));
    ev('pointermove', y0 + 30);
    ev('pointermove', t.bottom - 4 + dy);
    ev('pointerup', t.bottom - 4 + dy);
    return Array.from(document.querySelectorAll('.b24-entity__main > .b24-card .b24-card__title')).map((e) => e.textContent);
  }, { hold, dy });
  // быстрое движение — не перетаскивание
  expect((await run(50, 0))[0]).toBe('Клиент и доставка');
  // долгое нажатие, затем движение вниз
  const after = await run(600, 0);
  expect(after[0]).toBe('Состав');
});
