import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('@упоминания: второе «@» сразу после имени из одного или двух слов открывает список с пустым запросом, выбор не трогает первую отметку', async ({ page }) => {
  const { errors } = await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div');
    host.id = 'm2-host';
    host.style.cssText = `position:fixed;left:${innerWidth > 768 ? 400 : 10}px;top:260px;width:380px;max-width:calc(100vw - 20px);z-index:50;background:#fff`;
    document.body.append(host);
    const w = window as any; w.__q = []; w.__sent = [];
    const people = [{ id: '1', name: 'Оператор' }, { id: '2', name: 'Анна Иванова' }, { id: '3', name: 'Олег Новиков' }];
    w.__m2 = B.createChatComposer(host, {
      mentions: { load: async (q: string) => { w.__q.push(q); return people.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())); } },
      onSend: (text: string, ctx: any) => { w.__sent.push({ text, mentions: ctx.mentions }); },
    });
  });
  const root = page.locator('#m2-host .b24-chat-composer');
  const input = root.locator('textarea');
  const list = root.locator('.b24-chat-mention-list');
  const lastQuery = () => page.evaluate(() => (window as any).__q.at(-1));
  // имя из одного слова, затем «@» — список со всеми, запрос пустой
  await input.click();
  await input.pressSequentially('Сверка итогов СВ @Опер');
  await expect(list.getByRole('option')).toHaveCount(1);
  await input.press('Enter');
  await expect(input).toHaveValue('Сверка итогов СВ @Оператор ');
  await input.pressSequentially('@');
  await expect(list.getByRole('option')).toHaveCount(3);
  expect(await lastQuery()).toBe('');
  // буквы после второго «@» — запрос только из них; выбор заменяет только второй токен
  await input.pressSequentially('Ан');
  await expect(list.getByRole('option')).toHaveCount(1);
  expect(await lastQuery()).toBe('Ан');
  await input.press('Enter');
  await expect(input).toHaveValue('Сверка итогов СВ @Оператор @Анна Иванова ');
  // имя из двух слов, затем «@» — то же самое
  await input.pressSequentially('@');
  await expect(list.getByRole('option')).toHaveCount(3);
  expect(await lastQuery()).toBe('');
  await input.pressSequentially('Ол');
  await expect(list.getByRole('option')).toHaveCount(1);
  expect(await lastQuery()).toBe('Ол');
  await input.press('Enter');
  await expect(input).toHaveValue('Сверка итогов СВ @Оператор @Анна Иванова @Олег Новиков ');
  await input.press('Enter');
  const sent = await page.evaluate(() => (window as any).__sent);
  expect(sent[0].text).toBe('Сверка итогов СВ @[Оператор](user:1) @[Анна Иванова](user:2) @[Олег Новиков](user:3)');
  expect([...sent[0].mentions].sort()).toEqual(['1', '2', '3']);
  expect(errors()).toEqual([]);
  await page.evaluate(() => { (window as any).__m2.destroy(); document.getElementById('m2-host')?.remove(); });
});
