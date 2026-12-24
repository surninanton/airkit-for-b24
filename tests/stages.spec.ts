import { test, expect } from '@playwright/test';
import { open } from './helpers';

const DARK = 'rgb(31, 35, 41)';
const WHITE = 'rgb(255, 255, 255)';

test('стадии: текст по контрасту с подложкой — тёмный на светлой, белый на тёмной; --stage-ink — свой; при наведении — по цвету наведённой', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const strip = page.locator('#stages-light');
  await expect(strip).toHaveAttribute('data-b24-stages', '');
  const items = strip.locator('.b24-stages__item');
  const colors = () => items.evaluateAll((els) => els.map((e) => getComputedStyle(e).color));
  // текущая светло-голубая: пройденные и текущая — тёмным, будущие — приглушённым серым
  await expect.poll(async () => (await colors()).slice(0, 3)).toEqual([DARK, DARK, DARK]);
  expect((await colors())[3]).not.toBe(DARK);
  // наведение на тёмно-синий «Оффер»: полоска до него синяя, текст белый
  await items.nth(3).hover();
  await expect.poll(async () => (await colors()).slice(0, 4)).toEqual([WHITE, WHITE, WHITE, WHITE]);
  // свой --stage-ink у «Вышел на смену»
  await items.nth(4).hover();
  await expect.poll(async () => (await colors())[4]).toBe('rgb(255, 224, 138)');
  await page.mouse.move(2, 2);
  await expect.poll(async () => (await colors()).slice(0, 3)).toEqual([DARK, DARK, DARK]);
  // своя разметка без initStages: по умолчанию белый (contrast-color() там, где есть), --stage-ink — свой
  const plain = await page.evaluate(() => {
    const el = document.createElement('div'); el.className = 'b24-stages';
    el.innerHTML = '<button class="b24-stages__item is-done" style="--stage-color:#fde047">А</button><button class="b24-stages__item is-current" style="--stage-color:#fde047;--stage-ink:#123456">Б</button>';
    document.body.append(el);
    const c = Array.from(el.children).map((e) => getComputedStyle(e).color); el.remove(); return c;
  });
  expect(plain[1]).toBe('rgb(18, 52, 86)');
  expect([WHITE, 'rgb(0, 0, 0)']).toContain(plain[0]);   // contrast-color() даёт чёрный, без него — белый
  // readableTextColor понимает hex и rgb() из getComputedStyle
  expect(await page.evaluate(() => ['rgb(253, 224, 71)', 'rgb(31, 134, 255)', '#fde047', '#1f86ff', '#fde047cc'].map((c) => (window as any).B24UI.readableTextColor(c)))).toEqual(['#1f2329', '#ffffff', '#1f2329', '#ffffff', '#1f2329']);
  expect(errors()).toEqual([]);
});
