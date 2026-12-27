import { icon, type IconName } from '../icons';
import { createCombobox, selectField, type CreateComboboxHandle } from './combobox';
import { storageGet, storageSet } from './storage';
import { h, html } from './dom';
import { dropdown, type DropdownHandle } from './dropdown';
import {
  applyStickyColumns, clearGridState, enableColumnGuide, enableColumnReorder, enableStickyHead, layoutWidths, loadGridState, measureColumn, MIN_COL_WIDTH, normalizeGridState,
  pageWindow, reorderWithPins, round1, saveGridState, SERVICE_WIDTH, startColumnResize, togglePinned, type GridState,
} from './grid-core';
import { confirm } from './modal';
import { datepicker, type DatePickerHandle } from './calendar';
import { escapeHtml, frameAnchorY, isInFrame } from './dom';
import { intlLocale, t } from './i18n';
import { initTableSelection, syncTableSelection } from './table';

/**
 * Грид в стиле main.ui.grid поверх обычной HTML-таблицы (удобно для PHP):
 *
 *   <div class="b24-table-wrap">
 *     <table class="b24-table" data-b24-grid="deals" data-b24-sortable>
 *       <thead><tr>
 *         <th class="b24-table__cell-check"><label class="b24-check"><input type="checkbox" data-b24-check-all></label></th>
 *         <th data-key="title" aria-sort="none">Сделка</th> …
 *       </tr></thead>
 *       <tbody><tr data-id="42">…</tr></tbody>
 *     </table>
 *     <script type="application/json">{ "rowActions": […], "groupActions": […] }</script>
 *   </div>
 *
 * Столбцы с data-key можно перетаскивать, менять ширину (двойной клик по ручке — по содержимому),
 * скрывать через ⚙. Состояние хранится в localStorage под ключом data-b24-grid.
 * Открытие записи кликом по строке: tr[data-href] (Ctrl/⌘ или средняя кнопка — новая вкладка) или для всех строк —
 * rowOpen: true / onRowOpen / table[data-row-open]. Клики по ссылкам, кнопкам, чекбоксу, ☰ и редактируемым
 * ячейкам строку не открывают. Событие b24:row-open { id, row, href, newTab } (preventDefault — не переходить по href).
 * События: b24:grid-change { state }, b24:row-action { action, id, row }, b24:group-action { action, ids, scope },
 * b24:page-change { page, pageSize }, b24:page-size-change { pageSize }, b24:load-more { page, next, from, loaded, respond(rows) }.
 */

export interface GridRowAction {
  id: string;
  /** подпись; функция — своя для строки; разметкой — tr[data-action-labels='{"edit":"Задать"}'] */
  label: string | ((row: HTMLTableRowElement) => string);
  /** значок; функция — свой для строки; разметкой — tr[data-action-icons='{"edit":"check"}'] */
  icon?: IconName | ((row: HTMLTableRowElement) => IconName | undefined);
  danger?: boolean;
}
export interface GridGroupAction {
  id: string;
  /** подпись; {n} — отмечено, {total} — всего по фильтру */
  label: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'tinted' | 'tinted-danger' | 'plain';
  icon?: IconName;
  /** текст подтверждения ({n}, {total}) — перед событием спросить confirm; без него подтверждение — на стороне приложения */
  confirm?: string;
  /** когда показывать: есть отмеченные (по умолчанию), ничего не отмечено («по фильтру») или всегда */
  when?: 'selected' | 'none' | 'always';
  /** выключить кнопку (например, фильтр не задан); функция пересчитывается при каждом обновлении панели */
  disabled?: boolean | ((ctx: { selected: number; total: number | null }) => boolean);
  /** подсказка у кнопки — особенно у выключенной */
  hint?: string;
}

/** Постраничный вывод в подвале; данные отдаёт сервер */
export interface GridPagination {
  page: number;
  pageSize: number;
  /** всего записей; null — неизвестно (ссылка «Показать количество» при onCountRequest) */
  total?: number | null;
  /** варианты «На странице» (по умолчанию 20, 50, 100, 200, 500) */
  pageSizes?: number[];
  /** номера страниц, «Показать ещё» или оба (по умолчанию pages, при onLoadMore — both) */
  mode?: 'pages' | 'more' | 'both';
  /** есть ли ещё строки для «Показать ещё», если total неизвестен */
  hasMore?: boolean;
}

export type CellEditType = 'text' | 'number' | 'select' | 'date';
export interface CellEditConfig { type: CellEditType; options?: Array<{ value: string; label: string }> }

/** что показать в ячейке после сохранения: строка — текст, { html } — готовая разметка */
export type CellEditDisplay = string | { html: string };
export interface CellEditContext {
  id: string;
  key: string;
  value: string;
  oldValue: string;
  row: HTMLTableRowElement;
  cell: HTMLTableCellElement;
}

export interface GridOptions {
  /** ключ состояния (по умолчанию localStorage, свой — B24UI.setStorage); без него состояние не сохраняется */
  id?: string;
  /** начальное состояние (ширины, порядок, скрытые, закреплённые): главнее сохранённого в хранилище */
  state?: Partial<GridState>;
  resizable?: boolean;
  reorderable?: boolean;
  /** меню ⚙ с видимостью столбцов */
  settings?: boolean;
  /** скрытые по умолчанию столбцы (или th[data-hidden]) */
  hidden?: string[];
  /** закреплённые по умолчанию столбцы (или th[data-pinned]) */
  pinned?: string[];
  /** начальные ширины столбцов, px (или th[data-width="170"]): действуют, пока пользователь не менял ширину; «Сбросить настройки» возвращает к ним */
  widths?: Record<string, number>;
  /** отметка строк: без неё подвал не показывает «Отмечено: n / m» и «Снять выделение». По умолчанию — есть ли в таблице чекбоксы ([data-b24-check-all] или в tbody) */
  selectable?: boolean;
  /** раскрываемые строки: tr[data-parent="id"] скрыты, у родителя ▸ в первом столбце (по умолчанию включено); false — строки с data-parent не трогать */
  tree?: boolean;
  /** пустое состояние: когда в tbody нет строк (и после replaceRows([])) грид рисует .b24-empty на всю ширину; action — кнопка (onClick или событие b24:empty-action) */
  empty?: { text: string; title?: string; icon?: IconName; action?: { label: string; onClick?: () => void } };
  /** меню ☰ у строки; какие пункты показывать конкретной строке — tr[data-actions="edit,delete"]; tr[data-actions=""] — без меню (ячейка пустая) */
  rowActions?: GridRowAction[];
  groupActions?: GridGroupAction[];
  /** панель действий: появляется при отметке (auto) или видна всегда; по умолчанию always, если есть действия «по фильтру» или пагинация */
  actionPanel?: 'auto' | 'always';
  /** шапка таблицы видна при прокрутке страницы — липнет под закреплённую шапку оболочки (по умолчанию включено; разметкой — data-sticky-head="false") */
  stickyHead?: boolean;
  /** отступ липкой шапки сверху, px или функция; по умолчанию `--b24-sticky-top` на <html>, иначе низ закреплённой .b24-shell__header */
  stickyTop?: number | (() => number);
  /** всего записей по фильтру — «Всего: N» в подвале */
  total?: number | null;
  /** посчитать total по запросу: вместо числа — ссылка «Показать количество» */
  onCountRequest?: () => Promise<number>;
  pagination?: GridPagination;
  onPageChange?: (page: number) => void;
  /** размер страницы запоминается в localStorage вместе с состоянием грида */
  onPageSizeChange?: (size: number) => void;
  /** «Показать ещё»: вернуть строки (HTML <tr>…, массив tr) и, если известно, есть ли ещё */
  onLoadMore?: () => Promise<string | HTMLTableRowElement[] | { rows: string | HTMLTableRowElement[]; hasMore?: boolean; page?: number }>;
  onChange?: (state: GridState) => void;
  onRowAction?: (action: string, id: string, row: HTMLTableRowElement) => void;
  /** открывать запись кликом по любой строке (tr[data-href] открываются и без этого) */
  rowOpen?: boolean;
  /** клик по строке; если задан — переход по data-href не делается, решаете вы */
  onRowOpen?: (id: string, row: HTMLTableRowElement, event: MouseEvent) => void;
  /** ids — отмеченные строки; у действий «по фильтру» (when: none) — пустой массив */
  onGroupAction?: (action: string, ids: string[]) => void;
  /**
   * Редактирование в ячейке (двойной клик): { ключ: { type, options } } или th[data-edit="text|number|select|date"]
   * (+ data-edit-options='[{"value":"..","label":".."}]' для select).
   */
  editable?: Record<string, CellEditConfig>;
  /**
   * Сохранение значения. Вернуть строку — текст, который показать в ячейке (экранируется), `{ html }` — готовую
   * разметку; бросить ошибку — не сохранять (текст ошибки покажется под полем). Без обработчика — событие
   * b24:cell-edit (preventDefault + detail.resolve(display?) / detail.reject(message)); без обработки — значение принимается.
   */
  onCellEdit?: (ctx: CellEditContext) => void | CellEditDisplay | Promise<void | CellEditDisplay>;
}

export interface GridHandle {
  getState(): GridState;
  setState(state: Partial<GridState>): void;
  reset(): void;
  /** пересчитать после добавления строк/столбцов извне (строки подхватываются и сами) */
  refresh(): void;
  getSelectedIds(): string[];
  clearSelection(): void;
  /** раскрыть / свернуть строку с дочерними tr[data-parent] (без второго аргумента — переключить) */
  toggleRow(id: string, expanded?: boolean): void;
  /** сменить пустое состояние (например, «Ничего не найдено» по фильтру); null — не показывать */
  setEmpty(empty: GridOptions['empty'] | null): void;
  setTotal(total: number | null): void;
  setPagination(next: Partial<GridPagination>): void;
  getPagination(): GridPagination | null;
  /** заменить строки tbody (например, первой порцией после смены размера страницы) */
  replaceRows(rows: string | HTMLTableRowElement[], meta?: { hasMore?: boolean; total?: number | null; page?: number }): Promise<void>;
  /** добавить строки в конец, как «Показать ещё» */
  appendRows(rows: string | HTMLTableRowElement[], meta?: { hasMore?: boolean; total?: number | null }): Promise<void>;
  destroy(): void;
}

const registry = new WeakMap<HTMLTableElement, GridHandle>();
/** Грид, созданный на таблице (в том числе автоинициализацией data-b24-grid) */
export function getGrid(table: HTMLTableElement | string | null): GridHandle | undefined {
  const el = typeof table === 'string' ? document.querySelector<HTMLTableElement>(table) : table;
  return el ? registry.get(el) : undefined;
}

export function initGrid(table: HTMLTableElement, options: GridOptions = {}): GridHandle {
  registry.get(table)?.destroy(); // повторный init на той же таблице — пересоздаём, а не дублируем панель и слушатели
  const { resizable = true, reorderable = true, settings = true, rowActions = [], groupActions = [] } = options;
  const storageKey = options.id ?? (table.dataset.b24Grid || undefined);
  const maybeHead = table.tHead?.rows[0];
  if (!maybeHead) throw new Error('[airkit-for-b24] initGrid: у таблицы нет <thead>');
  const headRow: HTMLTableRowElement = maybeHead;
  const wrap = table.closest<HTMLElement>('.b24-table-wrap') ?? table.parentElement!;
  table.classList.add('b24-datagrid');

  const keyedTh = () => Array.from(headRow.cells).filter((c) => c.dataset.key) as HTMLTableCellElement[];
  const keys = keyedTh().map((th) => th.dataset.key!);
  const defaultHidden = options.hidden ?? keyedTh().filter((th) => th.hasAttribute('data-hidden')).map((th) => th.dataset.key!);
  const defaultPinned = options.pinned ?? keyedTh().filter((th) => th.hasAttribute('data-pinned')).map((th) => th.dataset.key!);
  let state = normalizeGridState(keys, options.state ?? loadGridState(storageKey), defaultHidden, defaultPinned);
  /** начальные ширины (th[data-width] / options.widths): пока state.widths пуст, раскладка фиксированная — эти столбцы в px, остальные делят остаток поровну */
  const defaultWidths: Record<string, number> = { ...(options.widths ?? {}) };
  keyedTh().forEach((th) => { const w = Number(th.dataset.width); if (w > 0 && defaultWidths[th.dataset.key!] == null) defaultWidths[th.dataset.key!] = w; });
  const selectable = options.selectable ?? !!table.querySelector('thead [data-b24-check-all], tbody input[type="checkbox"]');
  const tree = options.tree !== false;
  const footRows = () => (table.tFoot ? Array.from(table.tFoot.rows) : []);
  const bodyRows = () => Array.from(table.tBodies).flatMap((b) => Array.from(b.rows));
  const cleanups: Array<() => void> = [];
  let dead = false;
  /** отложенный вызов, который не переживёт destroy() */
  const later = (fn: () => void, ms = 0) => { const id = setTimeout(() => { if (!dead) fn(); }, ms); cleanups.push(() => clearTimeout(id)); };

  /* ── Меню строки: служебный столбец после чекбокса ── */
  const firstKeyedIndex = () => Array.from(headRow.cells).findIndex((c) => c.dataset.key);
  function ensureMenuCell(row: HTMLTableRowElement, isHead: boolean) {
    if (!rowActions.length || row.querySelector('.b24-table__cell-menu')) return;
    if (!isHead && row.cells.length === 1 && row.cells[0].colSpan > 1) return; // «пусто» / загрузка
    // в заголовке — перед первым столбцом с ключом; в строках — ровно под ☰ заголовка
    const headMenuIdx = Array.from(headRow.cells).findIndex((c) => c.classList.contains('b24-table__cell-menu'));
    const idx = isHead ? firstKeyedIndex() : headMenuIdx;
    const cell = isHead ? h('th', { class: 'b24-table__cell-menu', 'data-fixed': true }) : h('td', { class: 'b24-table__cell-menu' });
    // без кнопки: tr[data-actions=""], итоги в tfoot, дочерние строки дерева (если им не заданы свои data-actions)
    const silent = !isHead && (row.dataset.actions === '' || row.parentElement?.tagName === 'TFOOT' || (row.dataset.parent !== undefined && !row.dataset.actions));
    if (!isHead && !silent) {
      const btn = h('button', { type: 'button', class: 'b24-table__row-menu', 'aria-label': t('Действия со строкой'), 'aria-haspopup': 'menu' }, html(icon('menu', { size: 16 })));
      cell.append(btn);
    }
    const ref = idx >= 0 ? row.cells[idx] : null;
    row.insertBefore(cell, ref ?? null);
  }

  /* ── Разметка ячеек data-col по исходному порядку заголовков ── */
  let headKeysByIndex: Array<string | undefined> = [];
  function markHead() {
    headKeysByIndex = Array.from(headRow.cells).map((c) => c.dataset.key);
    headRow.querySelectorAll<HTMLElement>('th[data-key]').forEach((th) => { th.dataset.col = th.dataset.key!; });
  }
  let cornerInserted = false;
  /**
   * Место под ⚙ нужно, только если нет ни меню строк (там ⚙ — над ☰), ни своей служебной ячейки в начале
   * (например, чекбокса «выбрать все»). Тогда — узкий служебный столбец шириной как ☰, без чекбоксов.
   */
  function ensureCorner() {
    if (!settings || rowActions.length) return;
    const has = Array.from(headRow.cells).some((c) => !c.dataset.key && !c.classList.contains('b24-table__cell-menu'));
    if (has) return;
    headRow.insertBefore(h('th', { class: 'b24-table__cell-menu b24-datagrid__gear-cell', 'data-fixed': true }), headRow.firstChild);
    cornerInserted = true;
  }
  function markRow(row: HTMLTableRowElement) {
    if (row.dataset.b24GridRow) return;
    if (row.cells.length === 1 && row.cells[0].colSpan > 1) return;
    if (cornerInserted && !row.querySelector(':scope > .b24-datagrid__corner-cell')) {
      row.insertBefore(h('td', { class: 'b24-table__cell-menu b24-datagrid__corner-cell' }), row.firstChild);
    }
    ensureMenuCell(row, false);
    // data-col по индексу столбца заголовка; ячейка с colspan (например, «Итого» в tfoot) получает список столбцов data-cols —
    // её colspan уменьшается при скрытии столбцов, но местами с другими она не меняется
    let i = 0;
    for (const cell of Array.from(row.cells)) {
      const span = cell.colSpan;
      if (span === 1) { const k = headKeysByIndex[i]; if (k) cell.dataset.col = k; }
      else { const ks = headKeysByIndex.slice(i, i + span).filter((k): k is string => !!k); if (ks.length) { cell.dataset.cols = ks.join(','); cell.dataset.colspan = String(span); } }
      i += span;
    }
    row.dataset.b24GridRow = '1';
    if (tree && row.parentElement?.tagName === 'TBODY') markTree(row);
  }

  /* ── Раскрываемые строки (дерево): tr[data-parent="id"] скрыты, пока родителя не раскрыли ── */
  const rowById = (id: string) => table.querySelector<HTMLTableRowElement>(`tbody > tr[data-id="${CSS.escape(id)}"]`);
  const childrenOf = (id: string) => bodyRows().filter((r) => r.dataset.parent === id);
  const isOpen = (row: HTMLTableRowElement) => row.getAttribute('aria-expanded') === 'true';
  function ensureToggle(row: HTMLTableRowElement) {
    if (row.classList.contains('b24-row-parent')) return;
    row.classList.add('b24-row-parent');
    const open = row.dataset.expanded !== undefined;
    row.setAttribute('aria-expanded', String(open));
    const btn = h('button', { type: 'button', class: 'b24-table__expand', 'aria-label': t(open ? 'Свернуть строку' : 'Развернуть строку') }, html(icon('chevronRight', { size: 16 })));
    (Array.from(row.cells).find((c) => c.dataset.col) ?? row.cells[0])?.prepend(btn);
  }
  function markTree(row: HTMLTableRowElement) {
    if (row.dataset.expandable !== undefined) ensureToggle(row);
    const pid = row.dataset.parent;
    if (pid === undefined) return;
    row.classList.add('b24-row-child');
    const parent = rowById(pid);
    let level = 1;
    for (let p = parent; p?.dataset.parent !== undefined && level < 10; p = rowById(p.dataset.parent)) level++;
    row.style.setProperty('--b24-level', String(level));
    if (parent) ensureToggle(parent);
    row.hidden = !(parent && isOpen(parent) && !parent.hidden);
  }
  function setExpanded(row: HTMLTableRowElement, open: boolean, silent = false) {
    if (!row.classList.contains('b24-row-parent')) ensureToggle(row);
    row.setAttribute('aria-expanded', String(open));
    row.querySelector('.b24-table__expand')?.setAttribute('aria-label', t(open ? 'Свернуть строку' : 'Развернуть строку'));
    for (const ch of childrenOf(row.dataset.id ?? '')) {
      ch.hidden = !open;
      if (isOpen(ch)) setExpanded(ch, open, true); // внуки: сворачиваются вместе с родителем, у раскрытого ребёнка показываются снова
    }
    if (!silent) table.dispatchEvent(new CustomEvent('b24:row-toggle', { detail: { id: row.dataset.id ?? '', row, expanded: open }, bubbles: true }));
  }
  /** ▸ и отступ дочерних — в первом видимом столбце по текущему порядку */
  function placeTreeCells() {
    const hidden = new Set(state.hidden);
    for (const row of table.querySelectorAll<HTMLTableRowElement>('tbody > tr.b24-row-parent, tbody > tr.b24-row-child')) {
      const first = Array.from(row.cells).find((c) => c.dataset.col && !hidden.has(c.dataset.col));
      for (const c of Array.from(row.cells)) c.classList.toggle('b24-table__tree-cell', c === first);
      const btn = row.querySelector<HTMLElement>('.b24-table__expand');
      if (btn && first && btn.parentElement !== first) first.prepend(btn);
    }
  }
  if (tree) {
    const onToggle = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.b24-table__expand');
      if (!btn || !table.contains(btn)) return;
      e.stopPropagation();
      const row = btn.closest('tr')!;
      setExpanded(row, !isOpen(row));
    };
    table.addEventListener('click', onToggle);
    cleanups.push(() => table.removeEventListener('click', onToggle));
  }

  /* ── colgroup ── */
  let colgroup = table.querySelector<HTMLTableColElement>(':scope > colgroup') as HTMLElement | null;
  function buildColgroup() {
    colgroup?.remove();
    colgroup = h('colgroup', {});
    for (const cell of Array.from(headRow.cells)) {
      const service = cell.dataset.key ? undefined
        : cell.classList.contains('b24-table__cell-menu') ? 'menu'
        : cell.classList.contains('b24-table__cell-check') ? (settings && !rowActions.length ? 'corner' : 'check')
        : 'other';
      colgroup.append(h('col', { 'data-col': cell.dataset.key, 'data-service': service }));
    }
    table.insertBefore(colgroup, table.firstChild);
  }

  /* ── Применение состояния ── */
  function reorderCells(parent: Element, cellSelector: (el: Element) => string | undefined) {
    const children = Array.from(parent.children);
    const keyed = children.filter((c) => cellSelector(c));
    if (keyed.length < 2) return;
    const lastKeyed = keyed[keyed.length - 1];
    let trailing: Element | null = lastKeyed.nextElementSibling;
    while (trailing && cellSelector(trailing)) trailing = trailing.nextElementSibling;
    const byKey = new Map(keyed.map((c) => [cellSelector(c)!, c]));
    const frag = document.createDocumentFragment();
    for (const k of state.order) { const c = byKey.get(k); if (c) frag.append(c); }
    parent.insertBefore(frag, trailing);
  }

  function apply() {
    const colKey = (el: Element) => (el as HTMLElement).dataset?.col || undefined;
    reorderCells(headRow, colKey);
    for (const row of [...bodyRows(), ...footRows()]) reorderCells(row, colKey);
    if (colgroup) reorderCells(colgroup, colKey);
    const hidden = new Set(state.hidden);
    table.querySelectorAll<HTMLElement>('[data-col]').forEach((el) => el.classList.toggle('b24-col-hidden', hidden.has(el.dataset.col!)));
    table.querySelectorAll<HTMLTableCellElement>('[data-cols]').forEach((cell) => {
      const ks = cell.dataset.cols!.split(',');
      const span = Number(cell.dataset.colspan) - ks.filter((k) => hidden.has(k)).length;
      cell.classList.toggle('b24-col-hidden', span <= 0);
      if (span > 0) cell.colSpan = span;
    });
    if (tree) placeTreeCells();

    const hasWidths = Object.keys(state.widths).length > 0;
    const visibleKeys = state.order.filter((k) => !hidden.has(k));
    // начальные ширины th[data-width]: авто-раскладка их не гарантирует (браузер ужимает столбцы, когда им тесно),
    // поэтому до первого изменения ширины пользователем считаем раскладку сами: заданные — в px, остальные делят остаток поровну
    const cols = Array.from(colgroup?.querySelectorAll<HTMLTableColElement>('col') ?? []);
    const serviceW = (col: HTMLTableColElement) => { const svc = col.dataset.service as keyof typeof SERVICE_WIDTH | 'other' | undefined; return svc ? Number(col.dataset.w) || (svc === 'other' ? 44 : SERVICE_WIDTH[svc]) : 0; };
    let seeded = !hasWidths && visibleKeys.some((k) => defaultWidths[k] != null);
    if (seeded) {
      // контейнеру тесно (свободным столбцам досталось бы меньше 100px) — остаёмся в авто-раскладке, как без data-width
      const freeN = visibleKeys.filter((k) => defaultWidths[k] == null).length;
      const fixedSum = visibleKeys.reduce((s, k) => s + (defaultWidths[k] ?? 0), 0);
      const room = wrap.clientWidth - cols.reduce((s, c) => s + serviceW(c), 0) - fixedSum;
      if (wrap.clientWidth <= 0 || room < freeN * 100) seeded = false;
    }
    table.classList.toggle('b24-datagrid--fixed', hasWidths || seeded);
    if (hasWidths || seeded) {
      let serviceTotal = 0;
      for (const col of cols) {
        if (!col.dataset.service) continue;
        const w = serviceW(col); // фактическая ширина, снятая при «заморозке», иначе — стандартная
        col.style.width = `${w}px`;
        serviceTotal += w;
      }
      let widths = state.widths;
      if (seeded) {
        const free = visibleKeys.filter((k) => defaultWidths[k] == null);
        const fixedSum = visibleKeys.reduce((s, k) => s + (defaultWidths[k] ?? 0), 0);
        // вниз до 0.1px: сумма не больше контейнера, остаток (< 0.5px) — последнему столбцу в layoutWidths; иначе лишние доли
        // пикселя дают горизонтальную прокрутку, а она меняет высоту обёртки прямо в ResizeObserver
        const share = Math.max(MIN_COL_WIDTH, Math.floor(((wrap.clientWidth - serviceTotal - fixedSum) / Math.max(1, free.length)) * 10) / 10);
        widths = Object.fromEntries(visibleKeys.map((k) => [k, defaultWidths[k] ?? share]));
      }
      const lay = layoutWidths(visibleKeys, widths, serviceTotal, wrap.clientWidth);
      for (const col of cols) {
        const k = col.dataset.col;
        if (!k) continue;
        col.style.width = hidden.has(k) ? '' : `${lay.widths[k]}px`;
      }
      table.style.width = `${lay.total}px`;
    } else {
      cols.forEach((col) => { col.style.width = ''; });
      table.style.width = '';
    }
    applyStickyColumns(table, state.pinned.filter((k) => !hidden.has(k)));
  }

  /** Перед первым изменением ширины «замораживаем» текущие ширины всех видимых столбцов. */
  function freezeWidths() {
    if (Object.keys(state.widths).length) return;
    // точные текущие ширины (до 0.1px), включая служебные столбцы: переход на фиксированную раскладку
    // не должен сдвигать ни одну границу
    keyedTh().forEach((th) => {
      if (!th.classList.contains('b24-col-hidden')) state.widths[th.dataset.key!] = round1(th.getBoundingClientRect().width);
    });
    Array.from(headRow.cells).forEach((c, i) => {
      const col = colgroup?.children[i] as HTMLElement | undefined;
      if (col?.dataset.service) col.dataset.w = String(round1(c.getBoundingClientRect().width));
    });
  }

  function commit() {
    apply();
    saveGridState(storageKey, state);
    options.onChange?.(structuredClone(state));
    table.dispatchEvent(new CustomEvent('b24:grid-change', { detail: { state: structuredClone(state) }, bubbles: true }));
  }

  /* ── Ручки ширины ── */
  function addResizers() {
    if (!resizable) return;
    keyedTh().forEach((th) => {
      if (th.querySelector('.b24-table__resizer')) return;
      const handle = h('span', { class: 'b24-table__resizer', 'aria-hidden': 'true', title: t('Ширина столбца (двойной клик — по содержимому)') });
      handle.addEventListener('pointerdown', (e) => {
        freezeWidths();
        apply();
        const key = th.dataset.key!;
        startColumnResize(e, th, {
          onMove: (w) => { state.widths[key] = w; apply(); },
          onEnd: () => commit(),
        });
      });
      handle.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        freezeWidths();
        state.widths[th.dataset.key!] = measureColumn(table, th.dataset.key!);
        commit();
      });
      handle.addEventListener('click', (e) => e.stopPropagation()); // не сортировать
      th.append(handle);
    });
  }

  /* ── Меню ⚙ ── */
  let settingsDd: DropdownHandle | null = null;
  function addSettings() {
    if (!settings) return;
    const btn = h('button', { type: 'button', class: 'b24-table__settings', 'aria-label': t('Настройка столбцов'), title: t('Настройка столбцов') }, html(icon('settings', { size: 16 })));
    // как в Б24: ⚙ — в заголовке столбца ☰ (над меню строк); без меню строк — рядом с чекбоксом
    const menuHead = headRow.querySelector<HTMLElement>('th.b24-table__cell-menu');
    if (menuHead) {
      menuHead.append(btn);
    } else {
      const host = Array.from(headRow.cells).find((c) => !c.dataset.key)!;
      host.classList.add('b24-datagrid__corner');
      // чекбокс «выбрать все» и ⚙ — в общем флекс-контейнере, оба ровно по центру ячейки
      const inner = h('span', { class: 'b24-datagrid__corner-inner' });
      inner.append(...Array.from(host.childNodes), btn);
      host.append(inner);
    }
    const popup = h('div', { class: 'b24-popup b24-grid-settings', hidden: true });
    const renderSettings = () => {
      popup.textContent = '';
      popup.append(h('div', { class: 'b24-menu__title' }, t('Столбцы')));
      const list = h('div', { class: 'b24-grid-settings__list' });
      const labels = new Map(keyedTh().map((th) => [th.dataset.key!, th.dataset.label ?? th.textContent?.trim() ?? th.dataset.key!]));
      for (const k of state.order) {
        const visibleCount = state.order.length - state.hidden.length;
        const on = !state.hidden.includes(k);
        const cb = h('input', { type: 'checkbox', checked: on, disabled: on && visibleCount === 1 });
        cb.addEventListener('change', () => {
          state.hidden = cb.checked ? state.hidden.filter((x) => x !== k) : [...state.hidden, k];
          commit();
          renderSettings();
        });
        const isPinned = state.pinned.includes(k);
        const pin = h('button', {
          type: 'button',
          class: `b24-grid-settings__pin${isPinned ? ' is-pinned' : ''}`,
          'aria-pressed': String(isPinned),
          'aria-label': t(isPinned ? 'Открепить столбец «{name}»' : 'Закрепить столбец «{name}»', { name: labels.get(k) ?? k }),
          title: isPinned ? t('Открепить') : t('Закрепить слева'),
        }, html(icon('pin', { size: 14 })));
        pin.addEventListener('click', () => { state = togglePinned(state, k); commit(); renderSettings(); });
        list.append(h('div', { class: 'b24-grid-settings__item' }, h('label', { class: 'b24-check' }, cb, h('span', {}, labels.get(k) ?? k)), pin));
      }
      popup.append(list);
      const reset = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, t('Сбросить настройки'));
      reset.addEventListener('click', () => { api.reset(); renderSettings(); });
      popup.append(h('div', { class: 'b24-grid-settings__footer' }, reset));
    };
    renderSettings();
    wrap.append(popup);
    settingsDd = dropdown(btn, popup, { placement: 'bottom-start', closeOnSelect: false, onOpen: renderSettings });
    cleanups.push(() => { settingsDd?.destroy(); popup.remove(); btn.remove(); });
  }

  /* ── Меню строки ☰ ── */
  let rowMenuDd: DropdownHandle | null = null;
  function setupRowMenu() {
    if (!rowActions.length) return;
    const popup = h('div', { class: 'b24-popup', hidden: true });
    const menu = h('div', { class: 'b24-menu', role: 'menu' });
    popup.append(menu);
    wrap.append(popup);
    let currentRow: HTMLTableRowElement | null = null;
    // один общий попап на таблицу: триггер — нажатая кнопка
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.b24-table__row-menu');
      if (!btn || !table.contains(btn)) return;
      e.stopPropagation();
      currentRow = btn.closest('tr');
      const row0 = currentRow!;
      const allowed = row0.dataset.actions?.split(',').map((s) => s.trim()).filter(Boolean);
      const json = (s: string | undefined): Record<string, string> => { try { return s ? JSON.parse(s) : {}; } catch { return {}; } };
      const labels = json(row0.dataset.actionLabels);
      const icons = json(row0.dataset.actionIcons);
      menu.textContent = '';
      for (const a of rowActions) {
        if (allowed && !allowed.includes(a.id)) continue;
        const item = h('button', { type: 'button', class: `b24-menu__item${a.danger ? ' b24-menu__item--danger' : ''}`, role: 'menuitem' });
        const ic = (icons[a.id] as IconName | undefined) ?? (typeof a.icon === 'function' ? a.icon(row0) : a.icon);
        if (ic) item.append(html(icon(ic)));
        item.append(h('span', {}, labels[a.id] ?? (typeof a.label === 'function' ? a.label(row0) : a.label)));
        item.addEventListener('click', () => {
          const row = currentRow!;
          const id = row.dataset.id ?? '';
          options.onRowAction?.(a.id, id, row);
          table.dispatchEvent(new CustomEvent('b24:row-action', { detail: { action: a.id, id, row }, bubbles: true }));
        });
        menu.append(item);
      }
      if (!menu.childElementCount) return; // строке не доступно ни одно действие
      rowMenuDd?.destroy();
      rowMenuDd = dropdown(btn, popup, { placement: 'bottom-start', onClose: () => { rowMenuDd?.destroy(); rowMenuDd = null; } });
      rowMenuDd.open();
    };
    table.addEventListener('click', onClick);
    cleanups.push(() => { table.removeEventListener('click', onClick); rowMenuDd?.destroy(); popup.remove(); });
  }

  /* ── Подвал: отмеченные, всего, групповые действия, страницы ──
   * Одна панель на все случаи, как в списках Битрикс24. Прилипает к низу окна; во фрейме портала у документа
   * нет своего скролла (низ окна неизвестен), поэтому там панель стоит под таблицей, а при отметке строки
   * в длинной таблице — всплывает рядом с местом клика.
   */
  let total: number | null = options.total ?? null;
  let pagination: GridPagination | null = options.pagination ? { ...options.pagination } : null;
  /** с какой страницы начата текущая серия «Показать ещё»: в пейджере подсвечены страницы loadedFrom…page, «‹» ведёт на loadedFrom − 1 */
  let loadedFrom = pagination?.page ?? 1;
  const pagesCount = () => (pagination && total != null ? Math.max(1, Math.ceil(total / pagination.pageSize)) : null);
  /** первые строки подгруженных порций → номер страницы; текущая в пейджере — порция, которая сейчас под шапкой таблицы (следит за прокруткой) */
  let portions: Array<{ page: number; row: HTMLTableRowElement }> = [];
  let viewPage = pagination?.page ?? 1;
  const computeViewPage = () => {
    portions = portions.filter((x) => x.row.isConnected);
    if (!pagination || !portions.length) return pagination?.page ?? 1;
    // нижняя граница шапки там, где она видна: при липкой шапке сдвинуты th (transform), а не thead — меряем ячейку
    const cell = table.tHead?.rows[0]?.cells[0];
    const line = (cell ? cell.getBoundingClientRect().bottom : wrap.getBoundingClientRect().top) + 1;
    let vp = portions[0].page;
    for (const x of portions) if (x.row.getBoundingClientRect().top <= line) vp = x.page;
    return vp;
  };
  const pageSizeKey = storageKey ? `${storageKey}:pageSize` : null;
  if (pagination && pageSizeKey) {
    try { const saved = Number(storageGet(pageSizeKey)); if (saved && saved !== pagination.pageSize) {
      pagination.pageSize = saved;
      // сервер отрисовал страницу другого размера — сообщаем приложению (колбэком и событием для серверных шаблонов)
      later(() => {
        options.onPageSizeChange?.(saved);
        table.dispatchEvent(new CustomEvent('b24:page-size-change', { detail: { pageSize: saved, restored: true }, bubbles: true }));
      });
    } } catch { /* нет доступа к хранилищу */ }
  }
  const selectedIds = () => Array.from(table.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]:checked'))
    .map((cb) => cb.closest('tr')?.dataset.id).filter((x): x is string => !!x);
  const pageRows = () => table.tBodies[0]?.querySelectorAll('tr[data-id]:not([data-parent]):not(.b24-datagrid__empty)').length ?? 0;
  initTableSelection(table); // «выбрать все» и b24:selection — общие с initSortableTable
  const syncCheckAll = () => { syncTableSelection(table); };
  const clearSelection = () => {
    table.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]:checked').forEach((cb) => { cb.checked = false; });
    syncCheckAll();
  };
  let updatePanel = () => {};
  /* ── Пустое состояние ── */
  let emptyRow: HTMLTableRowElement | null = null;
  let emptyOpt: GridOptions['empty'] | null = options.empty ?? null;
  const syncEmpty = () => {
    const body = table.tBodies[0];
    if (!body) return;
    if (!emptyOpt) { emptyRow?.remove(); emptyRow = null; return; }
    const hasRows = Array.from(body.rows).some((r) => r !== emptyRow);
    if (hasRows) { emptyRow?.remove(); emptyRow = null; return; }
    if (emptyRow?.isConnected) { emptyRow.cells[0].colSpan = headRow.cells.length; return; }
    const e = emptyOpt;
    const box = h('div', { class: 'b24-empty b24-datagrid__empty-box' },
      ...(e.icon ? [h('div', { class: 'b24-empty__icon' }, html(icon(e.icon)))] : []),
      ...(e.title ? [h('p', { class: 'b24-empty__title' }, e.title)] : []),
      h('p', { class: 'b24-empty__text' }, e.text));
    if (e.action) {
      const btn = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-btn--sm' }, e.action.label);
      btn.addEventListener('click', () => { e.action!.onClick?.(); table.dispatchEvent(new CustomEvent('b24:empty-action', { bubbles: true })); });
      box.append(btn);
    }
    emptyRow = h('tr', { class: 'b24-datagrid__empty', 'data-b24-grid-row': '1' }, h('td', { colspan: String(headRow.cells.length) }, box));
    body.append(emptyRow);
  };
  /** вставить строки (HTML <tr>… или tr[]) — заменой или в конец; разметка, «выбрать все» и подвал обновляются */
  const putRows = async (rows: string | HTMLTableRowElement[], replace: boolean, meta: { hasMore?: boolean; total?: number | null; page?: number } = {}) => {
    const body = table.tBodies[0];
    const list = typeof rows === 'string'
      ? (() => { const tpl = document.createElement('template'); tpl.innerHTML = `<table><tbody>${rows}</tbody></table>`; return Array.from(tpl.content.querySelectorAll<HTMLTableRowElement>('tbody > tr')); })()
      : rows;
    if (replace) body.replaceChildren(...list); else body.append(...list);
    if (pagination && 'hasMore' in meta) pagination.hasMore = meta.hasMore;
    if ('total' in meta) total = meta.total ?? null;
    if (pagination && meta.page) {
      const pages = pagesCount();
      pagination.page = pages ? Math.min(meta.page, pages) : meta.page;
      if (replace) loadedFrom = pagination.page;
    } else if (pagination && replace) loadedFrom = pagination.page;
    if (replace) portions = [];
    if (pagination && list.length) portions.push({ page: pagination.page, row: list[0] });
    await new Promise((r) => setTimeout(r, 0)); // строки размечает MutationObserver
    if (dead) return;
    syncEmpty();
    syncCheckAll();
    viewPage = computeViewPage();
    updatePanel();
  };
  function setupPanel() {
    const hasFilterActions = groupActions.some((a) => a.when === 'none' || a.when === 'always');
    if (!groupActions.length && !pagination && options.total === undefined && !options.onCountRequest) return;
    const mode = options.actionPanel ?? (hasFilterActions || pagination ? 'always' : 'auto');
    const panel = h('div', { class: 'b24-grid-panel', role: 'toolbar', 'aria-label': t('Действия со списком') });
    const counts = h('div', { class: 'b24-grid-panel__counts' });
    const selCount = h('span', { class: 'b24-grid-panel__selected' });
    const totalEl = h('span', { class: 'b24-grid-panel__total' });
    counts.append(selCount, totalEl);
    const actionsEl = h('div', { class: 'b24-grid-panel__actions' });
    const pager = h('div', { class: 'b24-grid-panel__pager' });
    panel.append(counts, actionsEl, pager);
    const more = h('button', { type: 'button', class: 'b24-btn b24-btn--secondary b24-grid-more' }, t('Показать ещё')) as HTMLButtonElement;
    const wrapEl = table.closest('.b24-table-wrap') ?? table;
    wrapEl.after(panel);
    panel.before(more);
    if (pagination) {
      const first = bodyRows().find((r) => !r.classList.contains('b24-datagrid__empty'));
      if (first) portions.push({ page: pagination.page, row: first });
      // при прокрутке текущая страница в пейджере — порция под шапкой (назад вверх номер уменьшается)
      let vraf = 0;
      const onScrollView = () => { if (!vraf) vraf = requestAnimationFrame(() => { vraf = 0; const vp = computeViewPage(); if (vp !== viewPage) { viewPage = vp; renderPager(); } }); };
      window.addEventListener('scroll', onScrollView, { passive: true, capture: true });
      cleanups.push(() => { window.removeEventListener('scroll', onScrollView, { capture: true } as EventListenerOptions); cancelAnimationFrame(vraf); });
    }

    const buttons = groupActions.map((a) => {
      const btn = h('button', { type: 'button', class: `b24-btn b24-btn--sm b24-btn--${a.variant ?? 'secondary'}` }) as HTMLButtonElement;
      if (a.icon) btn.append(html(icon(a.icon)));
      const label = h('span', {});
      btn.append(label);
      btn.addEventListener('click', async () => {
        const when = a.when ?? 'selected';
        const ids = when === 'none' ? [] : selectedIds();
        if (when === 'selected' && !ids.length) return;
        const vars = { n: ids.length, total: total ?? '—' };
        if (a.confirm && !(await confirm(t(a.confirm, vars), { danger: a.variant?.includes('danger'), okText: t(a.label, vars) }))) return;
        options.onGroupAction?.(a.id, ids);
        table.dispatchEvent(new CustomEvent('b24:group-action', { detail: { action: a.id, ids, scope: ids.length ? 'selected' : 'filter' }, bubbles: true }));
      });
      actionsEl.append(btn);
      return { a, btn, label };
    });
    const clear = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm b24-grid-panel__clear' }, t('Снять выделение'));
    clear.addEventListener('click', clearSelection);
    actionsEl.append(clear);

    const renderTotal = () => {
      totalEl.textContent = '';
      if (total != null) totalEl.append(t('Всего: {n}', { n: total.toLocaleString(intlLocale()) }));
      else if (options.onCountRequest) {
        const link = h('button', { type: 'button', class: 'b24-btn b24-btn--link b24-btn--sm' }, t('Показать количество')) as HTMLButtonElement;
        link.addEventListener('click', async () => {
          link.classList.add('is-loading');
          try { total = await options.onCountRequest!(); } catch { link.classList.remove('is-loading'); return; }
          updatePanel();
        });
        totalEl.append(t('Всего:') + ' ', link);
      }
    };
    const renderPager = () => {
      pager.textContent = '';
      if (!pagination) { more.hidden = true; return; }
      const p = pagination;
      const pm = p.mode ?? (options.onLoadMore ? 'both' : 'pages');
      const canLoad = pm !== 'pages';
      const sizes = p.pageSizes ?? [20, 50, 100, 200, 500];
      const sel = h('select', { class: 'b24-select b24-select--sm', 'aria-label': t('Строк на странице') }) as HTMLSelectElement;
      for (const n of sizes) sel.add(new Option(String(n), String(n), false, n === p.pageSize));
      sel.addEventListener('change', () => {
        p.pageSize = Number(sel.value);
        p.page = 1;
        loadedFrom = 1;
        viewPage = 1;
        if (pageSizeKey) storageSet(pageSizeKey, sel.value);
        options.onPageSizeChange?.(p.pageSize);
        table.dispatchEvent(new CustomEvent('b24:page-size-change', { detail: { pageSize: p.pageSize }, bubbles: true }));
        renderPager();
      });
      pager.append(h('label', { class: 'b24-grid-panel__size' }, h('span', {}, t('На странице:')), selectField(sel)));
      const pages = pagesCount();
      if (loadedFrom > p.page) loadedFrom = p.page;
      // текущая — порция под шапкой (viewPage), в пределах подгруженных loadedFrom…page; остальные подгруженные — .is-loaded (без заливки)
      const cur = Math.min(Math.max(viewPage, loadedFrom), p.page);
      if (pm !== 'more') {
        const nav = h('nav', { class: 'b24-pagination', 'aria-label': t('Страницы') });
        const go = (n: number) => { p.page = n; loadedFrom = n; viewPage = n; options.onPageChange?.(n); table.dispatchEvent(new CustomEvent('b24:page-change', { detail: { page: n, pageSize: p.pageSize }, bubbles: true })); renderPager(); };
        const item = (label: string | number, n: number | null, current = false, aria?: string, loaded = false) => {
          const b = h('button', { type: 'button', class: `b24-pagination__item${loaded ? ' is-loaded' : ''}`, 'aria-label': aria, 'aria-current': current ? 'page' : undefined }, String(label)) as HTMLButtonElement;
          if (n == null) b.disabled = true; else b.addEventListener('click', () => go(n));
          return b;
        };
        const pageItem = (n: number) => item(n, n === cur ? null : n, n === cur, undefined, n !== cur && n >= loadedFrom && n <= p.page);
        nav.append(item('‹', loadedFrom > 1 ? loadedFrom - 1 : null, false, t('Назад')));
        if (pages) {
          for (const n of pageWindow(cur, pages, loadedFrom, p.page)) {
            if (n === '…') nav.append(h('span', { class: 'b24-pagination__gap', 'aria-hidden': 'true' }, '…'));
            else nav.append(pageItem(n));
          }
        } else {
          for (let n = loadedFrom; n <= p.page; n++) nav.append(pageItem(n));
        }
        const hasNext = pages ? p.page < pages : p.hasMore !== false && pageRows() >= p.pageSize;
        nav.append(item('›', hasNext ? p.page + 1 : null, false, t('Вперёд')));
        pager.append(nav);
      }
      const shown = pageRows();
      // явный ответ сервера «больше нет» главнее подсчёта по total
      const canMore = canLoad && p.hasMore !== false && (total == null || shown < total - (loadedFrom - 1) * p.pageSize);
      more.hidden = !canMore;
    };
    /** без onLoadMore — событие b24:load-more { respond(rows | Promise) } для серверных шаблонов */
    const loadMore = (): Promise<Awaited<ReturnType<NonNullable<GridOptions['onLoadMore']>>>> => {
      if (options.onLoadMore) return options.onLoadMore();
      return new Promise((resolve, reject) => {
        let answered = false;
        const ev = new CustomEvent('b24:load-more', { bubbles: true, detail: {
          page: pagination?.page, next: pagination ? pagination.page + 1 : undefined, from: pagination ? loadedFrom : undefined, pageSize: pagination?.pageSize, loaded: pageRows(),
          respond: (r: unknown) => { answered = true; Promise.resolve(r).then(resolve as (v: unknown) => void, reject); },
        } });
        table.dispatchEvent(ev);
        if (!answered) resolve({ rows: [], hasMore: false });
      });
    };
    more.addEventListener('click', async () => {
      more.classList.add('is-loading');
      try {
        const res = await loadMore();
        const payload = typeof res === 'object' && !Array.isArray(res) && 'rows' in res ? res : { rows: res as string | HTMLTableRowElement[] };
        const got = typeof payload.rows === 'string' ? payload.rows.trim().length > 0 : payload.rows.length > 0;
        // подгрузили следующую страницу — пейджер идёт дальше: page = последняя подгруженная (или page из ответа), «›» ведёт на следующую
        const page = payload.page ?? (got && pagination ? pagination.page + 1 : undefined);
        await putRows(payload.rows, false, { ...('hasMore' in payload ? { hasMore: payload.hasMore } : {}), ...(page ? { page } : {}) });
      } finally {
        more.classList.remove('is-loading');
        updatePanel();
      }
    });

    // во фрейме длинная таблица: при отметке панель всплывает у места клика
    const placeInFrame = () => {
      if (!isInFrame()) { panel.classList.remove('is-floating'); panel.style.top = ''; return; }
      const r = (wrapEl as HTMLElement).getBoundingClientRect();
      const tall = r.height > 600;
      const n = selectedIds().length;
      if (!tall || !n) { panel.classList.remove('is-floating'); panel.style.top = ''; return; }
      const top = Math.min(Math.max(frameAnchorY() + 28, r.top + scrollY), r.bottom + scrollY - panel.offsetHeight);
      panel.classList.add('is-floating');
      Object.assign(panel.style, { top: `${top}px`, left: `${r.left + scrollX}px`, width: `${r.width}px` });
    };

    updatePanel = () => {
      const n = selectedIds().length;
      const ctx = { selected: n, total };
      selCount.textContent = t('Отмечено: {n} / {m}', { n, m: pageRows() });
      selCount.hidden = !selectable;
      for (const { a, btn, label } of buttons) {
        const when = a.when ?? 'selected';
        btn.hidden = when === 'selected' ? n === 0 : when === 'none' ? n > 0 : false;
        const off = typeof a.disabled === 'function' ? a.disabled(ctx) : !!a.disabled;
        btn.disabled = off;
        label.textContent = t(a.label, { n, total: total ?? '—' });
        if (a.hint) btn.title = a.hint; else btn.removeAttribute('title');
      }
      clear.hidden = n === 0 || !selectable;
      renderTotal();
      renderPager();
      panel.hidden = mode === 'auto' && n === 0;
      panel.classList.toggle('has-selection', n > 0);
      placeInFrame();
    };
    table.addEventListener('b24:selection', updatePanel);
    updatePanel();
    cleanups.push(() => { table.removeEventListener('b24:selection', updatePanel); panel.remove(); more.remove(); });
  }

  /* ── Редактирование в ячейке ── */
  const editable: Record<string, CellEditConfig> = { ...(options.editable ?? {}) };
  keyedTh().forEach((th) => {
    const type = th.dataset.edit as CellEditType | undefined;
    if (!type || editable[th.dataset.key!]) return;
    let opts: CellEditConfig['options'];
    try { opts = th.dataset.editOptions ? JSON.parse(th.dataset.editOptions) : undefined; } catch { opts = undefined; }
    editable[th.dataset.key!] = { type, options: opts };
  });
  const markEditable = () => {
    for (const key of Object.keys(editable)) {
      table.querySelectorAll<HTMLElement>(`tbody td[data-col="${CSS.escape(key)}"]`).forEach((td) => {
        td.classList.add('b24-cell-editable');
        if (!td.hasAttribute('tabindex')) td.tabIndex = 0;
        td.title ||= t('Двойной клик или Enter — изменить');
      });
    }
  };
  let editing: { cell: HTMLTableCellElement; cleanup: () => void } | null = null;

  const cellValue = (cell: HTMLElement) => cell.dataset.value ?? cell.textContent?.trim() ?? '';

  function startEdit(cell: HTMLTableCellElement) {
    const key = cell.dataset.col!;
    const cfg = editable[key];
    const row = cell.closest('tr') as HTMLTableRowElement | null;
    if (!cfg || !row || editing?.cell === cell) return;
    editing?.cleanup();
    const oldValue = cellValue(cell);
    const original = cell.innerHTML;
    cell.classList.add('is-editing');
    cell.innerHTML = '';
    let control: HTMLInputElement | null = null;
    let combo: CreateComboboxHandle | null = null;
    let dp: DatePickerHandle | null = null;
    const errorEl = h('div', { class: 'b24-cell-error', role: 'alert', hidden: true });
    if (cfg.type === 'select') {
      // список — поле кита, открывается сразу; закрыли без выбора — правка отменяется
      const host = h('div', { class: 'b24-cell-editor b24-cell-editor--select' });
      cell.append(host, errorEl);
      combo = createCombobox(host, {
        items: (cfg.options ?? []).map((o) => ({ value: o.value, label: o.label })), value: oldValue, size: 'sm', ariaLabel: t('Значение'),
        onChange: () => void commit(),
        onClose: () => { if (!busy && !finished && String(combo?.getValue() ?? '') === oldValue) cancel(); },
      });
    } else {
      control = h('input', { class: 'b24-input b24-input--sm b24-cell-editor', value: oldValue, inputmode: cfg.type === 'number' ? 'decimal' : undefined });
      cell.append(control, errorEl);
      if (cfg.type === 'date') dp = datepicker(control, { onChange: () => void commit() });
    }
    const focusControl = () => (combo ? combo.focus() : control?.focus());
    const currentValue = () => (combo ? String(combo.getValue() ?? '') : control?.value ?? '');

    let busy = false;
    let finished = false;
    const finish = (html: string) => {
      if (finished) return;
      finished = true;
      dp?.destroy();
      combo?.destroy();
      cell.classList.remove('is-editing', 'is-saving', 'is-error');
      cell.innerHTML = html;
      if (editing?.cell === cell) editing = null;
    };
    const cancel = () => finish(original);

    async function commit(moveNext = false) {
      if (busy || finished) return;
      const value = currentValue().trim();
      if (value === oldValue) { cancel(); if (moveNext) editNext(cell); return; }
      if (cfg.type === 'number' && value !== '' && !Number.isFinite(Number(value.replace(/\s/g, '').replace(',', '.')))) {
        showError(t('Введите число'));
        return;
      }
      busy = true;
      cell.classList.add('is-saving');
      errorEl.hidden = true;
      const ctx: CellEditContext = { id: row!.dataset.id ?? '', key, value, oldValue, row: row!, cell };
      const label = cfg.type === 'select' ? cfg.options?.find((o) => o.value === value)?.label ?? value : value;
      try {
        let display: CellEditDisplay | void;
        if (options.onCellEdit) {
          display = await options.onCellEdit(ctx);
        } else {
          display = await new Promise<CellEditDisplay | void>((resolve, reject) => {
            const ev = new CustomEvent('b24:cell-edit', { detail: { ...ctx, resolve, reject }, bubbles: true, cancelable: true });
            if (table.dispatchEvent(ev)) resolve(); // никто не обработал — принимаем
          });
        }
        cell.dataset.value = value;
        // строка — текст (экранируем), { html } — доверенная разметка приложения
        finish(display == null ? escapeHtml(label) : typeof display === 'object' ? display.html : escapeHtml(String(display)));
        if (moveNext) editNext(cell);
      } catch (err) {
        busy = false;
        cell.classList.remove('is-saving');
        showError(typeof err === 'string' ? err : (err as Error)?.message ?? t('Не удалось сохранить'));
      }
    }
    function showError(msg: string) {
      cell.classList.add('is-error');
      errorEl.textContent = msg;
      errorEl.hidden = false;
      focusControl();
    }

    control?.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.key === 'Enter') { ke.preventDefault(); void commit(); }
      else if (ke.key === 'Escape') { ke.preventDefault(); ke.stopPropagation(); cancel(); }
      else if (ke.key === 'Tab') { ke.preventDefault(); void commit(true); }
    });
    control?.addEventListener('blur', () => {
      // клик в календаре — не уход из ячейки
      setTimeout(() => {
        if (finished || busy) return;
        const active = document.activeElement;
        if (active === control || (active as HTMLElement)?.closest?.('.b24-datepicker-popup')) return;
        if (cfg.type === 'date' && document.querySelector('.b24-datepicker-popup:not([hidden])')) return;
        void commit();
      }, 0);
    });
    editing = { cell, cleanup: () => { if (!busy) void commit(); } };
    if (combo) { combo.open(); return; }
    control!.focus();
    control!.select();
    dp?.open(); // календарь сразу, не дожидаясь события фокуса
  }

  function editNext(cell: HTMLTableCellElement) {
    const row = cell.closest('tr')!;
    const cells = Array.from(row.querySelectorAll<HTMLTableCellElement>('td.b24-cell-editable')).filter((c) => !c.classList.contains('b24-col-hidden'));
    const next = cells[cells.indexOf(cell) + 1];
    if (next) startEdit(next);
  }

  if (Object.keys(editable).length) {
    const onDbl = (e: MouseEvent) => {
      const cell = (e.target as HTMLElement).closest<HTMLTableCellElement>('td.b24-cell-editable');
      if (!cell || !table.contains(cell) || cell.classList.contains('is-editing')) return;
      if ((e.target as HTMLElement).closest('a,button,input,select,label')) return;
      e.preventDefault();
      window.getSelection()?.removeAllRanges();
      startEdit(cell);
    };
    const onKey = (e: KeyboardEvent) => {
      const cell = (e.target as HTMLElement).closest<HTMLTableCellElement>('td.b24-cell-editable');
      if (cell && (e.key === 'Enter' || e.key === 'F2') && !cell.classList.contains('is-editing')) { e.preventDefault(); startEdit(cell); }
    };
    table.addEventListener('dblclick', onDbl);
    table.addEventListener('keydown', onKey);
    cleanups.push(() => { table.removeEventListener('dblclick', onDbl); table.removeEventListener('keydown', onKey); editing?.cleanup(); });
  }

  /* ── Открытие записи кликом по строке ── */
  const rowOpenAll = !!(options.rowOpen || options.onRowOpen || table.dataset.rowOpen !== undefined);
  table.classList.toggle('b24-table--row-open', rowOpenAll);
  const SKIP_OPEN = 'a,button,input,select,textarea,label,[contenteditable],[data-no-open],.b24-table__cell-check,.b24-table__cell-menu,td.b24-cell-editable,.is-editing';
  const onRowOpen = (e: MouseEvent) => {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const target = e.target as HTMLElement;
    const row = target.closest<HTMLTableRowElement>('tbody > tr');
    if (!row || !table.contains(row) || row.dataset.open === 'false') return;
    if (!rowOpenAll && row.dataset.href === undefined) return;
    if (target.closest(SKIP_OPEN)) return;
    if (window.getSelection()?.toString()) return; // выделяли текст — не открываем
    const id = row.dataset.id ?? '';
    const href = row.dataset.href;
    const newTab = e.type === 'auxclick' || e.ctrlKey || e.metaKey;
    const ev = new CustomEvent('b24:row-open', { detail: { id, row, href, newTab }, bubbles: true, cancelable: true });
    if (!table.dispatchEvent(ev)) return;
    if (options.onRowOpen) { options.onRowOpen(id, row, e); return; }
    if (!href) return;
    if (newTab) window.open(href, '_blank', 'noopener'); else location.href = href;
  };
  table.addEventListener('click', onRowOpen);
  table.addEventListener('auxclick', onRowOpen);
  cleanups.push(() => { table.removeEventListener('click', onRowOpen); table.removeEventListener('auxclick', onRowOpen); });

  /* ── init ── */
  ensureCorner();
  ensureMenuCell(headRow, true);
  markHead();
  for (const row of [...bodyRows(), ...footRows()]) markRow(row);
  buildColgroup();
  addSettings();
  addResizers();
  setupRowMenu();
  setupPanel();
  const extra = (cornerInserted ? 1 : 0) + (rowActions.length ? 1 : 0);
  if (extra) for (const row of [...bodyRows(), ...footRows()]) {
    if (row.cells.length === 1 && row.cells[0].colSpan > 1) row.cells[0].colSpan += extra;
  }
  apply();
  syncEmpty();
  if (Object.keys(editable).length) markEditable();
  if (reorderable) {
    headRow.querySelectorAll('th[data-key]').forEach((th) => th.classList.add('b24-datagrid__draggable'));
    cleanups.push(enableColumnReorder(headRow, {
      onReorder: (key, beforeKey) => { state = reorderWithPins(state, key, beforeKey); commit(); },
    }));
  }

  // новые строки (подгрузка, сортировка) — размечаем и приводим к текущему порядку
  if (resizable) cleanups.push(enableColumnGuide(table, wrap));
  if (options.stickyHead !== false && wrap.classList.contains('b24-table-wrap')) cleanups.push(enableStickyHead(wrap, table, options.stickyTop));

  const onScrollX = () => wrap.classList.toggle('is-scrolled-x', wrap.scrollLeft > 0);
  wrap.addEventListener('scroll', onScrollX, { passive: true });
  cleanups.push(() => wrap.removeEventListener('scroll', onScrollX));

  if (typeof ResizeObserver !== 'undefined') {
    let lastW = wrap.clientWidth;
    let raf = 0;
    // пересчёт — на следующем кадре: apply() меняет ширину таблицы и высоту обёртки, а это нельзя делать прямо в колбэке
    // ResizeObserver («loop completed with undelivered notifications»)
    const ro = new ResizeObserver(() => {
      if (wrap.clientWidth === lastW) return;
      lastW = wrap.clientWidth;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { if (!dead) apply(); });
    });
    ro.observe(wrap);
    cleanups.push(() => { ro.disconnect(); cancelAnimationFrame(raf); });
  }

  const mo = new MutationObserver((records) => {
    let changed = false;
    let removed = false;
    for (const r of records) {
      r.addedNodes.forEach((n) => { if (n instanceof HTMLTableRowElement && !n.dataset.b24GridRow) { markRow(n); changed = true; } });
      if (r.removedNodes.length) removed = true;
    }
    if (changed || removed) syncEmpty();
    if (changed) { apply(); if (Object.keys(editable).length) markEditable(); updatePanel(); }
    else if (removed) updatePanel();
  });
  for (const part of [...Array.from(table.tBodies), ...(table.tFoot ? [table.tFoot] : [])]) mo.observe(part, { childList: true });
  cleanups.push(() => mo.disconnect());

  const api: GridHandle = {
    getState: () => structuredClone(state),
    setState(next) { state = normalizeGridState(keys, { ...state, ...next }, defaultHidden, defaultPinned); commit(); },
    reset() {
      clearGridState(storageKey);
      state = normalizeGridState(keys, null, defaultHidden, defaultPinned);
      colgroup?.querySelectorAll<HTMLElement>('col').forEach((c) => { c.style.width = ''; delete c.dataset.w; });
      commit();
      clearGridState(storageKey);
    },
    refresh() {
      for (const row of [...bodyRows(), ...footRows()]) markRow(row);
      apply();
      syncEmpty();
      updatePanel();
    },
    getSelectedIds: selectedIds,
    clearSelection,
    toggleRow(id, expanded) { const row = rowById(id); if (row) setExpanded(row, expanded ?? !isOpen(row)); },
    setEmpty(empty) { emptyOpt = empty ?? null; emptyRow?.remove(); emptyRow = null; syncEmpty(); },
    setTotal(next) { total = next; updatePanel(); },
    setPagination(next) { pagination = { ...(pagination ?? { page: 1, pageSize: 20 }), ...next }; if (next.page) { loadedFrom = next.page; viewPage = next.page; } updatePanel(); },
    getPagination: () => (pagination ? { ...pagination } : null),
    replaceRows: (rows, meta) => putRows(rows, true, meta),
    appendRows: (rows, meta) => putRows(rows, false, meta),
    destroy() { dead = true; cleanups.splice(0).forEach((c) => c()); registry.delete(table); },
  };
  registry.set(table, api);
  return api;
}
