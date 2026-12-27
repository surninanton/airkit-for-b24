import { test, expect } from '@playwright/test';
import { open, isMobile } from './helpers';

/* Фильтр в шапке раздела на телефоне: выбор в списке кита (select → .b24-combobox, список открывается в body)
 * не закрывает попап фильтра; футер «Найти / Сбросить» виден, поля прокручиваются внутри попапа. */

const FIELDS = [
  { id: 'DATE', label: 'Дата заказа', type: 'date' },
  { id: 'BRAND', label: 'Бренд', type: 'select', options: [{ value: 'a', label: 'Пицца у дома' }, { value: 'b', label: 'Суши-бар' }] },
  { id: 'PICKUP', label: 'Получение', type: 'select', options: [{ value: 'd', label: 'Доставка' }, { value: 'p', label: 'Самовывоз' }] },
  { id: 'SRC', label: 'Источник', type: 'select', options: [{ value: 's', label: 'Сайт' }, { value: 'm', label: 'Приложение' }] },
  { id: 'PAY', label: 'Оплата', type: 'select', options: [{ value: 'c', label: 'Картой' }, { value: 'n', label: 'Наличными' }] },
  { id: 'NOCALL', label: 'Не звонить', type: 'checkbox' },
  { id: 'LATE', label: 'Опаздывают', type: 'checkbox' },
  { id: 'DONE', label: 'Выполненные и отменённые', type: 'checkbox' },
  { id: 'PHONE', label: 'Телефон', type: 'text', nullable: true },
];

const setup = async (page: import('@playwright/test').Page) => {
  await open(page, '/index.html');
  await page.evaluate((fields) => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); host.id = 'fm'; host.style.cssText = 'padding:12px'; document.body.prepend(host);
    (window as any).__applied = [];
    B.createPageHeader(host, {
      title: 'Заказы',
      filter: { fields, placeholder: 'Номер, имя, телефон или адрес', onApply: (s: unknown, f: unknown) => (window as any).__applied.push({ s, f }) },
    });
  }, FIELDS);
  await page.locator('#fm .b24-filter__icon[aria-haspopup="dialog"]').click();
  const popup = page.locator('.b24-filter-popup');
  await expect(popup).toBeVisible();
  return popup;
};

test('выбор в списке кита внутри фильтра не закрывает фильтр: период даты, бренд, режим «Не заполнено»', async ({ page }) => {
  const popup = await setup(page);
  const field = (label: string) => popup.locator('.b24-filter-popup__field', { hasText: label });
  // «Дата заказа» → «Диапазон»: появляются два календаря, попап на месте
  await field('Дата заказа').locator('.b24-combobox').click();
  const dialog = page.locator('.b24-dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('.b24-dialog__item', { hasText: 'Диапазон' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(popup).toBeVisible();
  await expect(field('Дата заказа').locator('.b24-datepicker')).toHaveCount(2);
  // «Бренд» → «Суши-бар»
  await field('Бренд').locator('.b24-combobox').click();
  await page.locator('.b24-dialog .b24-dialog__item', { hasText: 'Суши-бар' }).click();
  await expect(popup).toBeVisible();
  await expect(field('Бренд').locator('select')).toHaveValue('b');
  // режим «Не заполнено» у подписи текстового поля
  await field('Телефон').locator('.b24-combobox.b24-filter-popup__mode').click();
  await page.locator('.b24-dialog .b24-dialog__item', { hasText: 'Не заполнено' }).click();
  await expect(popup).toBeVisible();
  await expect(field('Телефон').locator('input.b24-input')).toHaveCount(0);
  // календарь из периода — тоже «свой»
  await field('Дата заказа').locator('.b24-datepicker input').first().click();
  await expect(page.locator('.b24-datepicker-popup')).toBeVisible();
  await expect(popup).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.b24-datepicker-popup')).toBeHidden();
  await expect(popup).toBeVisible();
  // «Найти» применяет всё выбранное
  await popup.getByRole('button', { name: 'Найти' }).click();
  await expect(popup).toBeHidden();
  const f = await page.evaluate(() => (window as any).__applied.at(-1).s.values);
  expect(f.BRAND).toBe('b');   // пустой диапазон дат cleanValues убирает — проверяем остальное
  expect(f.PHONE).toEqual({ mode: 'empty' });
});

test('на телефоне футер «Найти / Сбросить» виден, поля прокручиваются внутри попапа', async ({ page }) => {
  const popup = await setup(page);
  const vh = page.viewportSize()!.height;
  const box = (await popup.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(vh);
  const find = popup.getByRole('button', { name: 'Найти' });
  const reset = popup.getByRole('button', { name: 'Сбросить' });
  await expect(find).toBeVisible();
  await expect(reset).toBeVisible();
  const fb = (await find.boundingBox())!;
  expect(fb.y + fb.height).toBeLessThanOrEqual(box.y + box.height);
  const scroll = await popup.locator('.b24-filter-popup__fields').evaluate((el) => ({ scrollable: el.scrollHeight > el.clientHeight + 1, overflowY: getComputedStyle(el).overflowY }));
  expect(scroll.overflowY).toBe('auto');
  if (isMobile(page)) {
    expect(scroll.scrollable).toBe(true);
    // последнее поле достижимо прокруткой, футер при этом на месте
    const last = popup.locator('.b24-filter-popup__field', { hasText: 'Телефон' });
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await expect(find).toBeInViewport();
  }
  await find.click();
  await expect(popup).toBeHidden();
});
