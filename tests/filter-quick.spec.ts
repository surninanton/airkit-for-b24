import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

/** Избранные пресеты (favorite, ★ в настройке) и панель быстрых фильтров (quickBar / createFilterQuickBar / <FilterQuickBar>). */
test('панель быстрых фильтров: избранные чипами, клик применяет и снимает, ★ в настройке добавляет, счётчик из setCounts', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const quick = page.locator('#quick-filters .b24-filter-quick');
  const items = quick.locator('.b24-filter-quick__item');
  await expect(quick).toHaveClass(/b24-filter-quick--glass/);   // в шапке раздела — стекло
  await expect(items).toHaveText(['Сделки в работе12', 'Не ушли во Frontpad1']);
  await expect(items.first()).toHaveAttribute('aria-pressed', 'true');   // state.presetId = work
  await expect(items.first().locator('.b24-counter')).toHaveClass(/b24-counter--primary/);
  await expect(items.nth(1).locator('.b24-counter')).toHaveText('1');
  await expect(items.nth(1).locator('.b24-counter')).toHaveClass(/b24-counter--danger/);

  // клик по второму — применяется пресет: чип в строке, событие b24:filter-apply с REST-фильтром
  await page.evaluate(() => { (window as any).__applied = []; document.addEventListener('b24:filter-apply', (e) => (window as any).__applied.push((e as CustomEvent).detail.filter)); });
  await items.nth(1).click();
  await expect(items.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(items.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#demo-filter .b24-filter__chip:not(.b24-filter__chip--more)').first()).toContainText('Не ушли во Frontpad');
  expect(await page.evaluate(() => (window as any).__applied)).toEqual([{ '=STAGE_ID': 'PREPARATION' }]);
  // повторный клик по активному — снимает
  await items.nth(1).click();
  await expect(items.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#demo-filter .b24-filter__chip:not(.b24-filter__chip--more)')).toHaveCount(0);

  // счётчик обновляется через setCounts
  await page.evaluate(() => (window as any).B24UI.getAuto(document.getElementById('demo-filter')).setCounts({ presets: { stuck: 7 } }));
  await expect(items.nth(1).locator('.b24-counter')).toHaveText('7');

  if (!isMobile(page)) {
    // ⚙ → ★ у «Созданы в этом месяце» → Сохранить: в панели три чипа; снять ★ у первого — два
    await page.locator('#demo-filter .b24-filter__icon[aria-haspopup]').click();
    const popup = page.locator('.b24-filter-popup');
    await popup.locator('.b24-filter-popup__gear').click();
    await popup.locator('.b24-filter-popup__ptool[aria-label="В избранное: Созданы в этом месяце"]').click();
    await popup.locator('.b24-filter-popup__ptool[aria-label="Убрать из избранного: Сделки в работе"]').click();
    await popup.locator('.b24-filter-popup__footer--edit .b24-btn--success').click();
    await expect(items).toHaveText(['Созданы в этом месяце', 'Не ушли во Frontpad7']);
    await page.keyboard.press('Escape');
  }
  expect(errors()).toEqual([]);
});

test('createFilterQuickBar отдельно: без избранных скрыта; favorite из setPresets; destroy убирает', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'fq'; document.body.prepend(host);
    const f = B.createFilter(host, { fields: [{ id: 'A', label: 'A', type: 'string' }], presets: [{ id: 'p1', name: 'Первый', values: { A: 'x' } }] });
    const q = B.createFilterQuickBar(f, host, { glass: false });
    const hiddenAtStart = q.element.hidden;
    f.setPresets([{ id: 'p1', name: 'Первый', values: { A: 'x' }, favorite: true }]);
    const after = { hidden: q.element.hidden, n: q.element.querySelectorAll('.b24-filter-quick__item').length, glass: q.element.classList.contains('b24-filter-quick--glass') };
    q.element.querySelector<HTMLElement>('.b24-filter-quick__item')!.click();
    const state = f.getState();
    f.destroy();
    return { hiddenAtStart, after, state, left: document.querySelectorAll('#fq .b24-filter-quick').length };
  });
  expect(r.hiddenAtStart).toBe(true);
  expect(r.after).toEqual({ hidden: false, n: 1, glass: false });
  expect(r.state.presetId).toBe('p1');
  expect(r.state.values).toEqual({ A: 'x' });
  expect(r.left).toBe(0);
  expect(errors()).toEqual([]);
});

test('React <FilterQuickBar>: избранные чипами в шапке, клик применяет пресет, повторный снимает; ★ в настройке пресетов', async ({ page }) => {
  test.skip(isMobile(page), 'десктопная шапка');
  const { errors } = await open(page, '/react.html');
  const quick = page.locator('.b24-page-header .b24-filter-quick');
  const items = quick.locator('.b24-filter-quick__item');
  await expect(items).toHaveText(['Сделки в работе', 'Крупные (от 100 000)3']);
  await expect(items.first()).toHaveAttribute('aria-pressed', 'true');
  await items.nth(1).click();
  await expect(items.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.b24-page-header .b24-filter .b24-filter__chip:not(.b24-filter__chip--more)').first()).toContainText('Крупные');
  await items.nth(1).click();
  await expect(items.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.b24-page-header .b24-filter .b24-filter__chip:not(.b24-filter__chip--more)')).toHaveCount(0);
  // ★ в настройке
  await page.locator('.b24-page-header .b24-filter__icon[aria-label="Открыть фильтр"]').click();
  const popup = page.locator('.b24-filter-popup');
  await popup.locator('.b24-filter-popup__gear').click();
  await popup.locator('.b24-filter-popup__ptool[aria-label="В избранное: Успешные"]').click();
  await popup.locator('.b24-filter-popup__footer--edit .b24-btn--success').click();
  await expect(items).toHaveText(['Сделки в работе', 'Успешные', 'Крупные (от 100 000)3']);
  expect(errors()).toEqual([]);
});
