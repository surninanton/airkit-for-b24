import { test, expect } from '@playwright/test';
import { open, noHorizontalScroll, isMobile } from './helpers';

/* Витрина: четыре каталога компонентов без ошибок, меню демо из четырёх групп, старых страниц нет */
const CATALOGS = [
  ['/index.html', ['Кнопки', 'Бейджи и счётчики', 'Алерты', 'Индикаторы', 'Вкладки', 'Фильтр', 'Аккордеон', 'Стадии', 'Подписи и форматы', 'Токены']],
  ['/forms.html', ['Формы', 'Выбор даты', 'Расписание', 'Карточки-радио', 'Группа чекбоксов', 'Переключатели и ползунки', 'Секреты и ошибки сервера', 'Повторяющиеся строки в серверной форме', 'Ключ → значение', 'Сопоставление полей']],
  ['/lists.html', ['Выбор стадии', 'Выбор и файлы', 'Выпадающий список', 'Дерево', 'Редактор условий', 'Отчёт о пробной синхронизации', 'Журнал синхронизации']],
  ['/overlays.html', ['Окна и уведомления', 'Тосты подряд и подсказка', 'Контекстное меню, палитра, таблетка, шапка оболочки']],
] as const;

for (const [path, titles] of CATALOGS) {
  test(`каталог ${path}: секции на месте, без ошибок и горизонтальной прокрутки`, async ({ page }) => {
    const { errors } = await open(page, path);
    await page.waitForLoadState('networkidle');
    const got = await page.locator('.b24-card__title').evaluateAll((els) => els.map((e) => e.textContent?.trim()));
    for (const t of titles) expect(got, `секция «${t}»`).toContain(t);
    await noHorizontalScroll(page);
    expect(errors()).toEqual([]);
  });
}

test('меню витрины: группы «Компоненты · Экраны · Модули · Сайт», текущая страница подсвечена, старых страниц нет', async ({ page }) => {
  await open(page, '/forms.html');
  const nav = page.locator('.demo-nav');
  if (isMobile(page)) await page.getByRole('button', { name: /Примеры/ }).click();
  await expect(nav.locator('.b24-sidebar__group-title')).toHaveText(['Компоненты', 'Экраны', 'Модули', 'Сайт']);
  await expect(nav.locator('.b24-sidebar__group').first().locator('.b24-sidebar__item')).toHaveText(['Основа', 'Формы и ввод', 'Выбор и списки', 'Окна и меню']);
  await expect(nav.locator('.b24-sidebar__item[aria-current="page"]')).toHaveText('Формы и ввод');
  await expect(nav.locator('.b24-sidebar__item[href="passwords.html"]')).toHaveCount(1);
  for (const old of ['controls.html', 'editors.html']) await expect(nav.locator(`.b24-sidebar__item[href="${old}"]`)).toHaveCount(0);
});
