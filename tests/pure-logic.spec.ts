import { test, expect } from '@playwright/test';
import { open } from './helpers';

/* Чистая логика без DOM: состояние грида (grid-core) и модель фильтра (filter-model). Проверяется через window.B24UI. */

type W = Window & { B24UI: any };

test('grid-core: normalizeGridState — чужие ключи отбрасываются, закреплённые первыми, хотя бы один столбец виден, ширины ≤ 0 не сохраняются', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const keys = ['title', 'stage', 'sum', 'owner'];
    return {
      fresh: B.normalizeGridState(keys, null, ['owner'], ['title']),
      saved: B.normalizeGridState(keys, { order: ['sum', 'ghost', 'title'], widths: { title: 120.26, ghost: 50, sum: 0, stage: -5 }, hidden: ['ghost', 'stage'], pinned: ['sum'] }),
      allHidden: B.normalizeGridState(keys, { hidden: keys }),
      pinnedKeepOrder: B.normalizeGridState(keys, { order: ['owner', 'sum', 'stage', 'title'], pinned: ['stage', 'owner'] }).order,
    };
  });
  expect(r.fresh).toEqual({ order: ['title', 'stage', 'sum', 'owner'], widths: {}, hidden: ['owner'], pinned: ['title'] });
  expect(r.saved).toEqual({ order: ['sum', 'title', 'stage', 'owner'], widths: { title: 120.3 }, hidden: ['stage'], pinned: ['sum'] });
  expect(r.allHidden.hidden).toHaveLength(3);
  expect(r.pinnedKeepOrder).toEqual(['owner', 'stage', 'sum', 'title']);
  expect(errors()).toEqual([]);
});

test('grid-core: moveColumn, togglePinned, reorderWithPins и layoutWidths', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const st = B.normalizeGridState(['a', 'b', 'c', 'd'], { pinned: ['a'] });
    const pinnedC = B.togglePinned(st, 'c');
    const unpinnedA = B.togglePinned(pinnedC, 'a');
    return {
      moveToEnd: B.moveColumn(['a', 'b', 'c'], 'a', null),
      moveBefore: B.moveColumn(['a', 'b', 'c'], 'c', 'a'),
      moveSame: B.moveColumn(['a', 'b', 'c'], 'b', 'c'),
      pinnedC: { order: pinnedC.order, pinned: pinnedC.pinned },
      unpinnedA: { order: unpinnedA.order, pinned: unpinnedA.pinned },
      // незакреплённый, брошенный среди закреплённых, — закрепляется; закреплённый, унесённый в конец, — открепляется
      intoPins: B.reorderWithPins(pinnedC, 'd', 'a'),
      outOfPins: B.reorderWithPins(pinnedC, 'c', null),
      widths: B.layoutWidths(['a', 'b'], { a: 100 }, 40, 400),
    };
  });
  expect(r.moveToEnd).toEqual(['b', 'c', 'a']);
  expect(r.moveBefore).toEqual(['c', 'a', 'b']);
  expect(r.moveSame).toEqual(['a', 'b', 'c']);
  expect(r.pinnedC).toEqual({ order: ['a', 'c', 'b', 'd'], pinned: ['a', 'c'] });
  expect(r.unpinnedA).toEqual({ order: ['c', 'a', 'b', 'd'], pinned: ['c'] });
  expect(r.intoPins).toMatchObject({ order: ['d', 'a', 'c', 'b'], pinned: ['d', 'a', 'c'] });
  expect(r.outOfPins).toMatchObject({ order: ['a', 'b', 'd', 'c'], pinned: ['a'] });
  expect(r.widths.widths.a).toBe(100);
  expect(r.widths.widths.b).toBeGreaterThan(0);
  expect(r.widths.total).toBeGreaterThanOrEqual(400);
  expect(errors()).toEqual([]);
});

test('filter-model: пустые значения, активные, чипы с пресетом, toBitrixFilter и toQuery', async ({ page }) => {
  const { errors } = await open(page, '/index.html');
  const r = await page.evaluate(() => {
    const B = (window as unknown as W).B24UI;
    const fields = [
      { id: 'TITLE', label: 'Название', type: 'text' },
      { id: 'STAGE_ID', label: 'Стадия', type: 'select', options: [{ value: 'NEW', label: 'Новая' }, { value: 'WON', label: 'Успех' }] },
      { id: 'tags', label: 'Теги', type: 'multiselect', b24Field: 'UF_TAGS', options: [{ value: 'a', label: 'А' }, { value: 'b', label: 'Б' }] },
      { id: 'sum', label: 'Сумма', type: 'number', b24Field: 'OPPORTUNITY' },
      { id: 'created', label: 'Создано', type: 'date', b24Field: 'DATE_CREATE' },
      { id: 'vip', label: 'VIP', type: 'checkbox' },
    ];
    const values = { TITLE: '  ', STAGE_ID: 'NEW', tags: ['a', 'b'], sum: { from: '1 000,5', to: '' }, created: { type: 'range', from: '2026-03-01', to: '2026-03-10' }, vip: 'Y' };
    const state = { presetId: null, search: ' кассa ', values };
    const presets = [{ id: 'won', name: 'Успешные', values: { STAGE_ID: 'WON' } }];
    return {
      empty: [B.isEmptyValue(fields[0], ''), B.isEmptyValue(fields[2], []), B.isEmptyValue(fields[3], { from: '', to: '' }), B.isEmptyValue(fields[4], { type: 'any' }), B.isEmptyValue(fields[1], 'NEW')],
      clean: Object.keys(B.cleanValues(fields, { ...values, TITLE: '' })),
      active: B.countActive(fields, values),
      chips: B.chips(fields, state, presets).map((c: { key: string; label: string }) => c.key),
      presetChip: B.chips(fields, { presetId: 'won', search: '', values: { STAGE_ID: 'WON' } }, presets),
      same: B.sameValues(fields, { tags: ['a', 'b'], TITLE: '' }, { tags: ['a', 'b'] }),
      rest: B.toBitrixFilter(fields, state),
      query: B.toQuery({ presetId: 'won', search: 'x', values: { STAGE_ID: 'NEW', tags: ['a', 'b'], sum: { from: '5', to: '' } } }).toString(),
    };
  });
  expect(r.empty).toEqual([true, true, true, true, false]);
  expect(r.clean).toEqual(['STAGE_ID', 'tags', 'sum', 'created', 'vip']);
  expect(r.active).toBe(5);
  expect(r.chips).toEqual(['STAGE_ID', 'tags', 'sum', 'created', 'vip']);
  expect(r.presetChip).toEqual([{ key: 'preset:won', label: 'Успешные' }]);
  expect(r.same).toBe(true);
  expect(r.rest).toEqual({
    '%TITLE': 'кассa',
    '=STAGE_ID': 'NEW',
    '@UF_TAGS': ['a', 'b'],
    '>=OPPORTUNITY': 1000.5,
    '>=DATE_CREATE': '2026-03-01',
    '<=DATE_CREATE': '2026-03-10T23:59:59',
    '=vip': 'Y',
  });
  expect(decodeURIComponent(r.query)).toBe('filter[preset]=won&filter[search]=x&filter[STAGE_ID]=NEW&filter[tags][]=a&filter[tags][]=b&filter[sum][from]=5');
  expect(errors()).toEqual([]);
});
