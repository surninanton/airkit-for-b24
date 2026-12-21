import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('упоминания: длинные имена первыми, все вхождения, стёртые отметки не учитываются', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const store: Record<string, string> = {
      'b24-draft:mx': '@Администратор доставки и снова @Администратор доставки, @Ирина.',
      'b24-draft:mx:m': JSON.stringify([{ id: '1', name: 'Администратор' }, { id: '2', name: 'Администратор доставки' }, { id: '3', name: 'Ирина' }, { id: '4', name: 'Олег' }]),
    };
    B.setStorage({ get: (k: string) => store[k] ?? null, set: (k: string, v: string | null) => { if (v === null) delete store[k]; else store[k] = v; } });
    const host = document.createElement('div');
    host.id = 'mx-host';
    document.body.append(host);
    (window as any).__mx = [];
    B.createChatComposer(host, { draftKey: 'mx', mentions: { load: async () => [] }, onSend: (text: string, ctx: any) => (window as any).__mx.push({ text, mentions: ctx.mentions }) });
  });
  const input = page.locator('#mx-host textarea');
  await expect(input).toHaveValue(/Администратор доставки/);
  await input.press('Enter');
  expect(await page.evaluate(() => (window as any).__mx)).toEqual([{
    text: '@[Администратор доставки](user:2) и снова @[Администратор доставки](user:2), @[Ирина](user:3).',
    mentions: ['2', '3'],
  }]);
});

test('popover: width перекрывает max-width 320px', async ({ page }) => {
  await open(page, '/chat.html');
  const w = await page.evaluate(() => {
    const B = (window as any).B24UI;
    const a = document.createElement('button');
    a.textContent = 'x';
    a.style.cssText = 'position:fixed;left:10px;top:10px;z-index:9999';
    document.body.append(a);
    const p = B.popover(a, { text: 'тест', width: 360 });
    const r = p.element.offsetWidth;
    p.close();
    return r;
  });
  expect(w).toBe(Math.min(360, (page.viewportSize()?.width ?? 1280) - 16));
});

test('timepicker: slots — подпись и выключение времени, setSlots, ручной ввод занятого не принимается', async ({ page }) => {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const input = document.createElement('input');
    input.id = 'tp';
    input.value = '12:00';
    input.style.cssText = 'position:fixed;left:20px;top:200px;z-index:99999';
    document.body.append(input);
    (window as any).__tp = B.timepicker(input, {
      step: 30,
      slots: (t: string) => (t === '12:30' ? { hint: 'нет мест', disabled: true } : t.startsWith('12') ? { hint: '2 места' } : t.startsWith('13') ? { disabled: true } : null),
    });
  });
  await page.locator('#tp').click();
  const pop = page.locator('.b24-timepicker-popup');
  await expect(pop.locator('[data-minute="0"]')).toContainText('2 места');
  await expect(pop.locator('[data-minute="30"]')).toBeDisabled();
  await expect(pop.locator('[data-minute="30"]')).toContainText('нет мест');
  await expect(pop.locator('[data-hour="13"]')).toBeDisabled();
  await expect(pop.locator('[data-hour="14"]')).toBeEnabled();
  await page.locator('#tp').fill('12:30');
  await page.locator('#tp').press('Enter');
  await expect(page.locator('#tp')).toHaveValue('12:00');
  await page.evaluate(() => (window as any).__tp.setSlots(null));
  await page.locator('#tp').fill('12:30');
  await page.locator('#tp').press('Enter');
  await expect(page.locator('#tp')).toHaveValue('12:30');
});

test('im-bar: размер аватара через --b24-im-bar-avatar', async ({ page }) => {
  await open(page, '/chat.html');
  const v = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--b24-im-bar-avatar').trim());
  expect(v).toBe('40px');
});
