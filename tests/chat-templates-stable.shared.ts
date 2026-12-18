import { test, expect, type Page } from '@playwright/test';
import { open } from './helpers';

/* Окно «Все шаблоны» не сдвигается при смене вкладок и поиска — с оверлейными и с постоянными (classic) полосами прокрутки */
async function openLib(page: Page) {
  await open(page, '/chat.html');
  await page.evaluate(() => {
    const B = (window as any).B24UI;
    const host = document.createElement('div'); document.body.append(host);
    const collections = [{ id: 'fast', name: 'Быстрые', starred: true }, { id: 'none', name: 'Раз' }, { id: 'one', name: 'Одна' }];
    const templates = [
      ...Array.from({ length: 5 }, (_, i) => ({ id: `f${i}`, title: `Быстрый ${i}`, text: i === 2 ? 'Можете создавать шаблоны ответов и складывать в папки. Например создать папку Акции, и туда сохранять заготовленные ответы условий. Вы можете шаблон создать прямо из сообщения.' : `Текст быстрого ${i}`, collections: ['fast'] })),
      { id: 'o1', title: 'Единственный', text: 'Один шаблон', collections: ['one'] },
    ];
    B.createChatComposer(host, { onSend: () => true, templates: { collections, templates }, onCollectionStar: () => {}, onCollectionRename: () => {}, onCollectionDelete: () => {}, onTemplateEdit: () => {}, onTemplateCreate: () => {}, onCollectionCreate: () => {} });
  });
  await page.locator('.b24-chat-composer__reply--folders').last().click();
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))));
  return page.locator('.b24-tpl-lib-modal');
}
const rects = (page: Page) => page.evaluate(() => {
  const r = (sel: string) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
  const tabs = [...document.querySelectorAll('.b24-tpl-lib__tab:not([hidden])')].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  return { modal: r('.b24-tpl-lib-modal'), tabsRow: r('.b24-tpl-lib__tabs'), list: r('.b24-tpl-lib__list'), firstRow: r('.b24-tpl-lib__row'), tabs };
});

export function defineStable(mode: string, classic: boolean) {
  test.describe(`окно шаблонов не сдвигается — ${mode}`, () => {
    test.beforeEach(({}, info) => { test.skip(info.project.name === 'mobile', 'на телефоне окно — лист'); });

    for (const [vw, vh] of [[1617, 1099], [1308, 1022], [1440, 760], [1280, 800]] as const) test(`положение окна не зависит от содержимого вкладки, ${vw}×${vh}`, async ({ page }) => {
      await page.setViewportSize({ width: vw, height: vh });
      const lib = await openLib(page);
      const tab = (id: string) => lib.locator(`.b24-tpl-lib__tab[data-collection="${id}"] [role=tab]`);
      await tab('fast').click();
      await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(5);
      const full = await rects(page);
      await tab('none').click();
      await expect(lib.locator('.b24-tpl-lib__empty')).toBeVisible();
      const empty = await rects(page);
      expect(empty.modal).toEqual(full.modal);
      // по центру окна
      expect(full.modal![0]).toBeCloseTo((vw - 640) / 2, 0);
      const ov = await page.locator('.b24-overlay').last().evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight }));
      expect(ov.sw).toBeLessThanOrEqual(ov.cw);
      expect(ov.sh).toBeLessThanOrEqual(ov.ch);
    });

    test('вкладка с 5 шаблонами, пустая вкладка, пустой поиск — одинаковые рамки', async ({ page }) => {
      page.setViewportSize({ width: 1280, height: 800 });
      if (classic) {
        // классические полосы зависят от системы (macOS прячет их при тачпаде): без них проверка про резерв места бессмысленна
        const probe = await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'width:50px;height:50px;overflow:scroll;position:fixed;left:-99px'; document.body.append(d); const w = d.offsetWidth - d.clientWidth; d.remove(); return w; });
        test.skip(probe === 0, 'в этой системе браузер рисует оверлейные полосы');
      }
      const lib = await openLib(page);
      const tab = (id: string) => lib.locator(`.b24-tpl-lib__tab[data-collection="${id}"] [role=tab]`);
      await tab('fast').click();
      await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(5);
      const five = await rects(page);
      const g = await lib.locator('.b24-tpl-lib__list').evaluate((e) => ({ gutter: getComputedStyle(e).scrollbarGutter, bar: e.offsetWidth - e.clientWidth }));
      expect(g.gutter).toContain('stable');
      if (classic) expect(g.bar).toBeGreaterThan(0); // полоса реально классическая — место под неё зарезервировано
      await tab('none').click();
      await expect(lib.locator('.b24-tpl-lib__empty')).toBeVisible();
      const empty = await rects(page);
      await tab('one').click();
      await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(1);
      const one = await rects(page);
      await lib.locator('.b24-tpl-lib__search').fill('такого нет');
      await expect(lib.locator('.b24-tpl-lib__empty')).toBeVisible();
      const noSearch = await rects(page);
      await lib.locator('.b24-tpl-lib__search').fill('Быстрый');
      await expect(lib.locator('.b24-tpl-lib__row')).toHaveCount(5);
      const found = await rects(page);
      for (const r of [empty, one, noSearch, found]) {
        expect(r.modal).toEqual(five.modal);
        expect(r.tabsRow).toEqual(five.tabsRow);
        expect(r.list).toEqual(five.list);
        expect(r.tabs).toEqual(five.tabs);
      }
      expect(one.firstRow).toEqual(five.firstRow);
      // в результатах поиска у строки есть подпись коллекции — выше, но начало то же
      expect(found.firstRow!.slice(0, 3)).toEqual(five.firstRow!.slice(0, 3));
    });
  });
}
