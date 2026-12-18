import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Длинная строка с white-space: nowrap не должна растягивать сетку оверлея: окно остаётся в экране и по центру */
test('modal, confirm, prompt: длинная строка не уводит окно от центра', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'узкий вьюпорт проверяем на десктопе');
  await page.setViewportSize({ width: 1250, height: 800 });
  await open(page, '/chat.html');
  const long = 'Можете создавать шаблоны ответов и складывать в папки. Например создать папку Акции, и туда сохранять заготовленные ответы условий.';
  const cases: Array<[string, string]> = [
    ['modal', `B24UI.modal({ title: 'Окно', content: (() => { const d = document.createElement('div'); d.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; d.textContent = ${JSON.stringify(long)}; return d; })(), buttons: [{ text: 'Закрыть', variant: 'secondary' }] })`],
    ['confirm', `B24UI.confirm(${JSON.stringify(long.replace(/ /g, ' '))})`],
    ['prompt', `B24UI.prompt({ title: 'Имя', label: ${JSON.stringify(long.replace(/ /g, ' '))} })`],
  ];
  for (const [name, code] of cases) {
    await page.evaluate(`void (${code})`);
    const m = page.locator('.b24-modal').last();
    await expect(m).toBeVisible();
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
    const r = await m.evaluate((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, w: b.width }; });
    expect(r.l, `${name}: левый край`).toBeGreaterThanOrEqual(0);
    expect(r.r, `${name}: правый край`).toBeLessThanOrEqual(1250);
    expect(Math.abs(r.l - (1250 - r.w) / 2), `${name}: по центру`).toBeLessThan(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.b24-modal')).toHaveCount(0);
  }
});
