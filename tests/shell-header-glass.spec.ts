import { test, expect } from '@playwright/test';
import { open } from './helpers';

const darkImage = `(() => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 150;
  const g = c.getContext('2d');
  for (let y = 0; y < 150; y += 5) for (let x = 0; x < 200; x += 5) { const v = 40 + Math.random() * 30; g.fillStyle = 'rgb(' + v + ',' + (v * 0.3) + ',' + (v * 0.5) + ')'; g.fillRect(x, y, 5, 5); }
  return c.toDataURL('image/png');
})()`;

test('шапка оболочки: стекло по модификатору и на обоях — заливка и размытие без линии, панель мессенджера без скругления; --header-plain возвращает прозрачную; при прокрутке плотная', async ({ page }) => {
  const { errors } = await open(page, '/mobile.html');
  const head = page.locator('.b24-shell__header');
  const style = () => head.evaluate((el) => {
    const cs = getComputedStyle(el);
    const a = parseFloat(/rgba?\([^)]*?,\s*([\d.]+)\)$/.exec(cs.backgroundColor)?.[1] ?? (cs.backgroundColor.startsWith('rgb(') ? '1' : '0'));
    return { alpha: a, blur: /blur\((\d+)px\)/.exec(cs.backdropFilter || (cs as any).webkitBackdropFilter || '')?.[1] ?? null, line: cs.boxShadow !== 'none', imRadius: parseFloat(getComputedStyle(document.querySelector('.b24-im-bar')!).borderTopLeftRadius), height: Math.round(el.getBoundingClientRect().height) };
  });
  await page.evaluate(() => { const bar = document.createElement('aside'); bar.className = 'b24-im-bar'; document.body.append(bar); });
  // штатная подложка: шапка прозрачная, у панели мессенджера скруглён верхний угол
  const plain = await style();
  expect(plain.alpha).toBe(0);
  expect(plain.blur).toBeNull();
  expect(plain.imRadius).toBeGreaterThan(0);
  // модификатор: заливка не слабее 0.26, размытие, без линии; высота та же; панель мессенджера прилегает ровно
  await page.locator('#demo-header-glass').click();
  await expect(page.locator('.b24-shell')).toHaveClass(/b24-shell--header-glass/);
  const glass = await style();
  expect(glass.alpha).toBeGreaterThanOrEqual(0.26);
  expect(Number(glass.blur)).toBeGreaterThanOrEqual(12);
  expect(glass.line).toBe(false);
  expect(glass.height).toBe(plain.height);
  expect(glass.imRadius).toBe(0);
  await page.locator('#demo-header-glass').click();
  await expect(page.locator('.b24-shell')).not.toHaveClass(/b24-shell--header-glass/);
  // обои setAirWallpaper: стекло само, размытие — из замера обоев (--b24-wp-blur)
  await page.evaluate(async (src) => { await (window as any).B24UI.setAirWallpaper(eval(src)); }, darkImage);
  await expect(page.locator('html')).toHaveAttribute('data-b24-wallpaper', /dark|light|unknown/);
  const wp = await style();
  expect(wp.alpha).toBeGreaterThanOrEqual(0.26);
  expect(Number(wp.blur)).toBeGreaterThanOrEqual(8);
  expect(wp.line).toBe(false);
  expect(wp.imRadius).toBe(0);
  // .b24-shell--header-plain важнее обоев и стекла: прозрачный градиент без размытия, панель мессенджера снова со скруглением
  await page.locator('#demo-header-glass').click();
  await page.locator('#demo-header-plain').click();
  await expect(page.locator('.b24-shell')).toHaveClass(/b24-shell--header-plain/);
  const plainWp = await style();
  expect(plainWp.alpha).toBe(0);
  expect(plainWp.blur).toBeNull();
  expect(plainWp.imRadius).toBeGreaterThan(0);
  expect(await head.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
  await page.locator('#demo-header-plain').click();
  await page.locator('#demo-header-glass').click();
  // прокрутка под шапку — плотная
  await page.evaluate(() => window.scrollTo(0, 300));
  await expect(page.locator('html')).toHaveClass(/b24-scrolled/);
  expect((await style()).alpha).toBeGreaterThanOrEqual(0.8);
  await page.evaluate(() => (window as any).B24UI.setAirWallpaper(null));
  expect(errors().filter((e) => !/wallpaper/i.test(e))).toEqual([]);
});
