import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button } from './Button';
import { Checkbox } from './Form';
import { Combobox } from './Select';
import { EmptyState, Loader } from './Display';
import { Icon } from './Icon';
import { Dropdown, type MenuEntry } from './Overlay';
import { cx } from './utils';
import type { IconName } from '../icons';
import {
  applyStickyColumns, clearGridState, enableColumnGuide, enableColumnReorder, enableStickyHead, layoutWidths, loadGridState, measureColumn, normalizeGridState,
  reorderWithPins, round1, saveGridState, SERVICE_WIDTH, startColumnResize, togglePinned, type GridState,
} from '../js/grid-core';
import { formatDate, parseDate } from '../js/date';
import { DatePicker } from './DatePicker';
import { confirm } from '../js/modal';
import { storageGet, storageSet } from '../js/storage';
import { t } from '../js/i18n';

export type SortDir = 'ascending' | 'descending';
export interface SortState { key: string; dir: SortDir }

export interface Column<T> {
  key: string;
  title: ReactNode;
  /** подпись в меню ⚙ (если title — не строка) */
  label?: string;
  render?: (row: T, index: number) => ReactNode;
  /** значение для сортировки (по умолчанию row[key]) */
  sortValue?: (row: T) => string | number | null | undefined;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  width?: number | string;
  numeric?: boolean;
  /** скрыт по умолчанию (можно включить в ⚙) */
  hidden?: boolean;
  /** закреплён слева по умолчанию */
  pinned?: boolean;
  /** редактирование в ячейке (двойной клик / Enter); сохранение — onCellEdit у таблицы */
  editable?: {
    type: 'text' | 'number' | 'select' | 'date';
    options?: Array<{ value: string; label: string }>;
    /** исходное значение для редактора (по умолчанию String(row[key])); для date — «дд.мм.гггг» */
    value?: (row: T) => string;
  };
}

export interface GroupAction<K> {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'tinted' | 'tinted-danger' | 'plain';
  icon?: IconName;
  /** текст подтверждения; {n} — количество отмеченных (при «Для всех» — total), {total} — всего */
  confirm?: string;
  /** когда показывать: есть отмеченные (по умолчанию), ничего не отмечено («по фильтру») или всегда */
  when?: 'selected' | 'none' | 'always';
  /** убрать в выпадающий список «— Действия —», а не выводить кнопкой */
  menu?: boolean;
  /** выключить (например, фильтр не задан); функция пересчитывается при каждой отрисовке */
  disabled?: boolean | ((ctx: { selected: number }) => boolean);
  /** подсказка у кнопки — особенно у выключенной */
  hint?: string;
  /** keys — отмеченные; при scope 'filter' (нет отметок или включено «Для всех») — пустой массив */
  /** вернуть промис — кнопка «Применить» в состоянии loading до его завершения; бросить ошибку — текст на панели */
  onClick: (keys: K[], ctx: GroupActionContext) => unknown;
  /**
   * Уточнение прямо в панели, как в Б24: по пункту появляются поля и «Применить»; действие выполняется только по ней.
   * Функция — зависимые поля: `(values) => params` (например, тип значения зависит от выбранного поля). Если у поля сменились тип или варианты, его значение сбрасывается.
   */
  params?: GroupActionParam[] | ((values: GroupActionValues) => GroupActionParam[]);
  /** подпись кнопки подтверждения, по умолчанию «Применить» */
  applyLabel?: string;
}
export type GroupActionValue = string | number | boolean | null;
export type GroupActionValues = Record<string, GroupActionValue>;
export interface GroupActionParam {
  key: string;
  label?: string;
  /** select — список, tree — список с поиском и отступами по level, number — число (+ suffix, min, max), boolean — «Да / Нет», date — «дд.мм.гггг», segmented — переключатель из options */
  type: 'select' | 'tree' | 'text' | 'number' | 'boolean' | 'date' | 'segmented';
  options?: Array<{ value: string; label: string; /** вложенность для tree */ level?: number }>;
  required?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  /** подпись справа от числа/текста: «%», «₽» */
  suffix?: string;
  defaultValue?: GroupActionValue;
}
export interface GroupActionContext {
  scope: 'selected' | 'filter';
  /** значения полей params: number — числом, boolean — true/false, date — «дд.мм.гггг»; пустое — null */
  values: GroupActionValues;
}

/** Одна изменённая строка при массовом редактировании: key — rowKey, values — только изменённые столбцы */
export interface RowsEditChange<T> { row: T; key: string | number; values: Record<string, string> }
/** Ошибки по строкам и полям: { [rowKey]: { [columnKey]: 'текст' } } — такие строки остаются в режиме правки */
export type RowsEditErrors = Record<string, Record<string, string>>;

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  selectable?: boolean;
  selected?: Array<string | number>;
  onSelectionChange?: (keys: Array<string | number>) => void;
  /** контролируемая сортировка; если onSortChange не задан — сортирует на клиенте */
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  empty?: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
  striped?: boolean;
  maxHeight?: number | string;
  className?: string;
  /* ── грид ── */
  /** ключ для сохранения ширины/порядка/видимости столбцов (localStorage или свой — setStorage) */
  stateKey?: string;
  /** начальное состояние столбцов: главнее сохранённого в хранилище */
  initialGridState?: Partial<GridState>;
  /** менять ширину столбцов (двойной клик по ручке — по содержимому) */
  resizable?: boolean;
  /** перетаскивать столбцы */
  reorderable?: boolean;
  /** меню ⚙ с видимостью столбцов */
  columnSettings?: boolean;
  /** меню ☰ у строки */
  rowActions?: (row: T) => MenuEntry[];
  /** панель действий с отмеченными строками (внизу окна, пока таблица на экране) */
  groupActions?: Array<GroupAction<string | number>>;
  /** чекбокс «Для всех» на панели: действие применяется ко всем записям по фильтру (scope 'filter', keys — пустой массив) */
  groupScope?: boolean | { label?: string };
  /** всего записей по фильтру (серверная пагинация): «Отмечено: 3 из 140», {n} подтверждения при «Для всех» */
  total?: number;
  /**
   * Массовое редактирование: на панели появляется «Редактировать». Все видимые столбцы с `editable` у отмеченных строк
   * становятся полями; «Сохранить» (Enter) / «Отмена» (Esc). Вернуть ошибки по строкам и полям — они покажутся под полями,
   * остальные строки выйдут из правки. Бросить ошибку — текст на панели, всё остаётся в правке.
   */
  onRowsEdit?: (changes: Array<RowsEditChange<T>>) => void | RowsEditErrors | Promise<void | RowsEditErrors>;
  /** постраничный вывод (серверный): размер страницы, варианты «Показывать по» (10, 20, 50, 100), смена. Значение запоминается по stateKey; сохранённое отличное от pageSize приходит в onPageSizeChange при монтировании */
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  /** номер страницы, число страниц и смена: пагинация встаёт в правый угол нижней панели вместе с «Показывать по» */
  page?: number;
  pages?: number;
  onPageChange?: (page: number) => void;
  /** шапка не уезжает при прокрутке страницы (по умолчанию да); false — только внутри таблицы с max-height */
  stickyHead?: boolean;
  /** отступ шапки сверху, px (закреплённая шапка приложения); по умолчанию --b24-sticky-top на <html> */
  stickyTop?: number | (() => number);
  onGridStateChange?: (state: GridState) => void;
  /** сохранение значения ячейки; бросить ошибку — текст покажется под полем, редактор останется открытым */
  onCellEdit?: (row: T, key: string, value: string) => void | Promise<void>;
  /** тон строки: ошибка, расхождение, совпадение */
  rowTone?: (row: T) => 'danger' | 'warning' | 'success' | 'info' | null | undefined;
  /** содержимое под строкой (детали записи); у строки появляется кнопка-шеврон. null — строку не раскрывать */
  renderExpanded?: (row: T) => ReactNode;
  /** контролируемый список раскрытых строк */
  expanded?: Array<string | number>;
  onExpandedChange?: (keys: Array<string | number>) => void;
}

export function DataTable<T>({
  columns, rows, rowKey, selectable, selected = [], onSelectionChange,
  sort: sortProp, onSortChange, onRowClick, loading, empty, footer, compact, striped, maxHeight, className,
  stateKey, initialGridState, resizable, reorderable, columnSettings, rowActions, groupActions, groupScope, total, onRowsEdit, pageSize, pageSizeOptions = [10, 20, 50, 100], onPageSizeChange, page, pages, onPageChange, stickyHead = true, stickyTop, onGridStateChange, onCellEdit,
  rowTone, renderExpanded, expanded: expandedProp, onExpandedChange,
}: DataTableProps<T>) {
  const [innerExpanded, setInnerExpanded] = useState<Array<string | number>>([]);
  const expandedKeys = expandedProp ?? innerExpanded;
  const toggleExpanded = (k: string | number) => {
    const next = expandedKeys.includes(k) ? expandedKeys.filter((x) => x !== k) : [...expandedKeys, k];
    if (expandedProp === undefined) setInnerExpanded(next);
    onExpandedChange?.(next);
  };
  const tableId = useRef(`b24-dt-${Math.random().toString(36).slice(2, 7)}`).current;
  const [innerSort, setInnerSort] = useState<SortState | null>(null);
  const sort = sortProp !== undefined ? sortProp : innerSort;
  const tableRef = useRef<HTMLTableElement>(null);
  const headRowRef = useRef<HTMLTableRowElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [wrapWidth, setWrapWidth] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setWrapWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWrapWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ── состояние столбцов ── */
  const colKeys = columns.map((c) => c.key);
  const defaultHidden = columns.filter((c) => c.hidden).map((c) => c.key);
  const defaultPinned = columns.filter((c) => c.pinned).map((c) => c.key);
  const [grid, setGrid] = useState<GridState>(() => normalizeGridState(colKeys, initialGridState ?? loadGridState(stateKey), defaultHidden, defaultPinned));
  const keysSig = colKeys.join('|');
  useEffect(() => { setGrid((g) => normalizeGridState(colKeys, g, defaultHidden, defaultPinned)); }, [keysSig]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridCb = useRef(onGridStateChange);
  gridCb.current = onGridStateChange;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    saveGridState(stateKey, grid);
    gridCb.current?.(grid);
  }, [grid, stateKey]);

  const byKey = new Map(columns.map((c) => [c.key, c]));
  const visible = grid.order.map((k) => byKey.get(k)).filter((c): c is Column<T> => !!c && !grid.hidden.includes(c.key));
  const hasWidths = Object.keys(grid.widths).length > 0;

  /* ── направляющая границы столбца ── */
  useEffect(() => {
    if (!resizable || !tableRef.current || !wrapRef.current) return;
    return enableColumnGuide(tableRef.current, wrapRef.current);
  }, [resizable]);

  /* ── шапка при прокрутке страницы ── */
  useEffect(() => {
    if (!stickyHead || !tableRef.current || !wrapRef.current) return;
    return enableStickyHead(wrapRef.current, tableRef.current, stickyTop);
  }, [stickyHead, stickyTop]);

  /* ── перетаскивание столбцов ── */
  useEffect(() => {
    if (!reorderable || !headRowRef.current) return;
    return enableColumnReorder(headRowRef.current, {
      onReorder: (key, beforeKey) => setGrid((g) => reorderWithPins(g, key, beforeKey)),
    });
  }, [reorderable]);

  /** фактические ширины служебных столбцов, снятые при «заморозке» */
  const [serviceW, setServiceW] = useState<{ corner?: number; menu?: number }>({});
  /** перед первым изменением ширины «замораживаем» точные текущие ширины (до 0.1px), включая служебные */
  const freeze = (): Record<string, number> => {
    if (hasWidths || !headRowRef.current) return grid.widths;
    const w: Record<string, number> = {};
    headRowRef.current.querySelectorAll<HTMLElement>('th[data-key]').forEach((th) => { w[th.dataset.key!] = round1(th.getBoundingClientRect().width); });
    const corner = cornerCol ? (headRowRef.current.cells[0] as HTMLElement) : null;
    const menu = rowActions ? headRowRef.current.querySelector<HTMLElement>('th.b24-table__cell-menu:not(.b24-datagrid__corner)') : null;
    setServiceW({ corner: corner ? round1(corner.getBoundingClientRect().width) : undefined, menu: menu ? round1(menu.getBoundingClientRect().width) : undefined });
    return w;
  };
  const onResizeStart = (e: React.PointerEvent, key: string) => {
    const th = (e.currentTarget as HTMLElement).closest('th') as HTMLElement;
    const base = freeze();
    setGrid((g) => ({ ...g, widths: base }));
    startColumnResize(e.nativeEvent, th, {
      onMove: (w) => setGrid((g) => ({ ...g, widths: { ...g.widths, [key]: w } })),
      onEnd: () => {},
    });
  };
  const onAutofit = (key: string) => {
    if (!tableRef.current) return;
    const base = freeze();
    const w = measureColumn(tableRef.current, key);
    setGrid((g) => ({ ...g, widths: { ...base, ...g.widths, [key]: w } }));
  };
  // как в Б24: ⚙ — в столбце ☰ (если есть меню строк), иначе — рядом с чекбоксом
  const gearInMenu = !!columnSettings && !!rowActions;
  // угол: чекбокс + ⚙ — 64px; только чекбокс — 44px; только ⚙ (без чекбоксов и меню строк) — как ☰, 36px
  const cornerW = serviceW.corner ?? (selectable ? (columnSettings && !gearInMenu ? SERVICE_WIDTH.corner : SERVICE_WIDTH.check) : SERVICE_WIDTH.menu);
  const menuW = serviceW.menu ?? SERVICE_WIDTH.menu;
  const serviceTotal = (selectable || (columnSettings && !rowActions) ? cornerW : 0) + (rowActions ? menuW : 0) + (renderExpanded ? 36 : 0);
  const layout = hasWidths ? layoutWidths(visible.map((c) => c.key), grid.widths, serviceTotal, wrapWidth) : null;
  const tableWidth = layout?.total;

  /* ── закреплённые столбцы: отступы по фактическим ширинам после каждой отрисовки ── */
  const pinnedVisible = grid.pinned.filter((k) => !grid.hidden.includes(k));
  useLayoutEffect(() => {
    if (!tableRef.current) return;
    applyStickyColumns(tableRef.current, pinnedVisible);
    tableRef.current.dispatchEvent(new Event('b24:grid-layout'));
  });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onScroll = () => el.classList.toggle('is-scrolled-x', el.scrollLeft > 0);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  /* ── массовое редактирование отмеченных строк ── */
  type BulkState = { keys: Array<string | number>; drafts: Record<string, Record<string, string>>; errors: RowsEditErrors; saving: boolean; message?: string };
  const [bulk, setBulk] = useState<BulkState | null>(null);
  const [scopeAll, setScopeAll] = useState(false);

  /* ── редактирование в ячейке ── */
  type EditState = { rowKey: string | number; colKey: string; draft: string; original: string; saving: boolean; error?: string };
  const [edit, setEdit] = useState<EditState | null>(null);
  const editCb = useRef(onCellEdit);
  editCb.current = onCellEdit;
  const originalOf = (row: T, c: Column<T>) => c.editable?.value?.(row) ?? String((row as Record<string, unknown>)[c.key] ?? '');
  const canEdit = (c: Column<T>) => !!c.editable && !!onCellEdit && !bulk;
  const startEdit = (row: T, c: Column<T>) => {
    if (!canEdit(c)) return;
    const original = originalOf(row, c);
    setEdit({ rowKey: rowKey(row), colKey: c.key, draft: original, original, saving: false });
  };
  const commitEdit = async (row: T, c: Column<T>, value: string, moveNext = false) => {
    if (!edit || edit.saving) return;
    const v = value.trim();
    const goNext = () => {
      if (!moveNext) return;
      const editableCols = visible.filter(canEdit);
      const next = editableCols[editableCols.indexOf(c) + 1];
      if (next) startEdit(row, next);
    };
    if (v === edit.original) { setEdit(null); goNext(); return; }
    if (c.editable!.type === 'number' && v !== '' && !Number.isFinite(Number(v.replace(/\s/g, '').replace(',', '.')))) {
      setEdit({ ...edit, draft: value, error: t('Введите число') });
      return;
    }
    setEdit({ ...edit, draft: value, saving: true, error: undefined });
    try {
      await editCb.current?.(row, c.key, v);
      setEdit(null);
      goNext();
    } catch (err) {
      setEdit((e) => (e ? { ...e, saving: false, error: typeof err === 'string' ? err : (err as Error)?.message ?? t('Не удалось сохранить') } : e));
    }
  };
  const renderEditor = (row: T, c: Column<T>) => {
    const e = edit!;
    const cfg = c.editable!;
    const onKey = (ev: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
      if (ev.key === 'Enter') { ev.preventDefault(); void commitEdit(row, c, (ev.target as HTMLInputElement).value); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); setEdit(null); }
      else if (ev.key === 'Tab') { ev.preventDefault(); void commitEdit(row, c, (ev.target as HTMLInputElement).value, true); }
    };
    let control: ReactNode;
    if (cfg.type === 'select') {
      control = (
        <select autoFocus className="b24-select b24-select--sm b24-cell-editor" value={e.draft} onKeyDown={onKey}
          onChange={(ev) => void commitEdit(row, c, ev.target.value)} onBlur={() => { if (!e.saving) setEdit(null); }}>
          {cfg.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    } else if (cfg.type === 'date') {
      control = <DatePicker size="sm" autoFocus className="b24-cell-editor" value={parseDate(e.draft)} onChange={(d) => void commitEdit(row, c, formatDate(d))} />;
    } else {
      control = (
        <input autoFocus className="b24-input b24-input--sm b24-cell-editor" value={e.draft} inputMode={cfg.type === 'number' ? 'decimal' : undefined}
          onChange={(ev) => setEdit({ ...e, draft: ev.target.value, error: undefined })}
          onKeyDown={onKey}
          onFocus={(ev) => ev.target.select()}
          onBlur={(ev) => { if (!e.saving) void commitEdit(row, c, ev.target.value); }} />
      );
    }
    return (
      <>
        {control}
        {e.error && <div className="b24-cell-error" role="alert">{e.error}</div>}
      </>
    );
  };

  /* ── сортировка ── */
  const sorted = useMemo(() => {
    if (!sort || onSortChange) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const get = col.sortValue ?? ((r: T) => (r as Record<string, unknown>)[col.key] as string | number);
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return [...rows].sort((a, b) => {
      const va = get(a), vb = get(b);
      const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : collator.compare(String(va ?? ''), String(vb ?? ''));
      return sort.dir === 'ascending' ? cmp : -cmp;
    });
  }, [rows, sort, columns, onSortChange]);

  const toggleSort = (key: string) => {
    const next: SortState = { key, dir: sort?.key === key && sort.dir === 'ascending' ? 'descending' : 'ascending' };
    if (onSortChange) onSortChange(next); else setInnerSort(next);
  };

  /* ── выделение ── */
  const keys = sorted.map(rowKey);
  const selectedSet = new Set(selected);
  const allChecked = keys.length > 0 && keys.every((k) => selectedSet.has(k));
  const someChecked = !allChecked && keys.some((k) => selectedSet.has(k));
  const toggleAll = () => { if (!bulk) onSelectionChange?.(allChecked ? [] : keys); };
  const toggleOne = (k: string | number) =>
    !bulk && onSelectionChange?.(selectedSet.has(k) ? selected.filter((x) => x !== k) : [...selected, k]);

  useEffect(() => { if (!selected.length) setScopeAll(false); }, [selected.length]);
  const bulkCols = visible.filter((c) => !!c.editable);
  const canBulk = !!onRowsEdit && bulkCols.length > 0;
  const bulkKeys = bulk ? new Set(bulk.keys) : null;
  const startBulk = () => {
    const rowsSel = sorted.filter((r) => selectedSet.has(rowKey(r)));
    if (!rowsSel.length) return;
    const drafts: Record<string, Record<string, string>> = {};
    rowsSel.forEach((r) => { drafts[String(rowKey(r))] = Object.fromEntries(bulkCols.map((c) => [c.key, originalOf(r, c)])); });
    setBulk({ keys: rowsSel.map(rowKey), drafts, errors: {}, saving: false });
  };
  const cancelBulk = () => { if (!bulk?.saving) setBulk(null); };
  const setDraft = (k: string | number, colKey: string, value: string) => setBulk((b) => {
    if (!b) return b;
    const errors = { ...b.errors };
    if (errors[String(k)]?.[colKey]) { errors[String(k)] = { ...errors[String(k)] }; delete errors[String(k)][colKey]; }
    return { ...b, drafts: { ...b.drafts, [String(k)]: { ...b.drafts[String(k)], [colKey]: value } }, errors, message: undefined };
  });
  const saveBulk = async () => {
    if (!bulk || bulk.saving || !onRowsEdit) return;
    const changes: Array<RowsEditChange<T>> = [];
    const errors: RowsEditErrors = {};
    for (const row of sorted) {
      const k = rowKey(row);
      if (!bulkKeys!.has(k)) continue;
      const values: Record<string, string> = {};
      for (const c of bulkCols) {
        const v = (bulk.drafts[String(k)]?.[c.key] ?? '').trim();
        if (v === originalOf(row, c)) continue;
        if (c.editable!.type === 'number' && v !== '' && !Number.isFinite(Number(v.replace(/\s/g, '').replace(',', '.')))) { (errors[String(k)] ??= {})[c.key] = t('Введите число'); continue; }
        values[c.key] = v;
      }
      if (Object.keys(values).length) changes.push({ row, key: k, values });
    }
    if (Object.keys(errors).length) { setBulk({ ...bulk, errors }); return; }
    if (!changes.length) { setBulk(null); return; }
    setBulk({ ...bulk, saving: true, errors: {}, message: undefined });
    try {
      const res = (await onRowsEdit(changes)) || {};
      const failed = Object.keys(res).filter((k) => res[k] && Object.keys(res[k]).length);
      if (!failed.length) { setBulk(null); return; }
      setBulk((b) => (b ? { ...b, keys: b.keys.filter((k) => failed.includes(String(k))), errors: Object.fromEntries(failed.map((k) => [k, res[k]])), saving: false } : b));
    } catch (err) {
      setBulk((b) => (b ? { ...b, saving: false, message: typeof err === 'string' ? err : (err as Error)?.message ?? t('Не удалось сохранить') } : b));
    }
  };
  const renderBulkEditor = (row: T, c: Column<T>) => {
    const k = rowKey(row);
    const cfg = c.editable!;
    const value = bulk!.drafts[String(k)]?.[c.key] ?? '';
    const error = bulk!.errors[String(k)]?.[c.key];
    let control: ReactNode;
    if (cfg.type === 'select') {
      control = (
        <select className="b24-select b24-select--sm b24-cell-editor" aria-label={String(typeof c.title === 'string' ? c.title : c.key)} value={value} onChange={(ev) => setDraft(k, c.key, ev.target.value)}>
          {cfg.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    } else if (cfg.type === 'date') {
      control = <DatePicker size="sm" className="b24-cell-editor" value={parseDate(value)} onChange={(d) => setDraft(k, c.key, formatDate(d))} />;
    } else {
      control = (
        <input className="b24-input b24-input--sm b24-cell-editor" data-bulk-input="" aria-label={String(typeof c.title === 'string' ? c.title : c.key)} value={value}
          inputMode={cfg.type === 'number' ? 'decimal' : undefined} onChange={(ev) => setDraft(k, c.key, ev.target.value)} />
      );
    }
    return <>{control}{error && <div className="b24-cell-error" role="alert">{error}</div>}</>;
  };
  const onBulkKey = (ev: React.KeyboardEvent) => {
    if (!bulk) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancelBulk(); }
    else if (ev.key === 'Enter' && (ev.target as HTMLElement).closest('[data-bulk-input]')) { ev.preventDefault(); void saveBulk(); }
  };

  const cornerCol = selectable || (columnSettings && !rowActions);
  const colSpan = visible.length + (cornerCol ? 1 : 0) + (rowActions ? 1 : 0) + (renderExpanded ? 1 : 0);
  const alignStyle = (c: Column<T>): CSSProperties | undefined => (c.align && c.align !== 'left' ? { textAlign: c.align } : undefined);

  const settingsMenu = columnSettings ? (
    <Dropdown
      placement="bottom-start"
      trigger={<button type="button" className="b24-table__settings" aria-label={t('Настройка столбцов')} title={t('Настройка столбцов')}><Icon name="settings" size={16} /></button>}
    >
      <div className="b24-grid-settings">
        <div className="b24-menu__title">{t('Столбцы')}</div>
        <div className="b24-grid-settings__list">
          {grid.order.map((k) => {
            const c = byKey.get(k);
            if (!c) return null;
            const on = !grid.hidden.includes(k);
            const onlyOne = on && grid.order.length - grid.hidden.length === 1;
            const label = c.label ?? (typeof c.title === 'string' ? c.title : k);
            const isPinned = grid.pinned.includes(k);
            return (
              <div key={k} className="b24-grid-settings__item">
                <Checkbox
                  label={label}
                  checked={on}
                  disabled={onlyOne}
                  onChange={(e) => setGrid((g) => ({ ...g, hidden: e.target.checked ? g.hidden.filter((x) => x !== k) : [...g.hidden, k] }))}
                />
                <button
                  type="button"
                  className={cx('b24-grid-settings__pin', isPinned && 'is-pinned')}
                  aria-pressed={isPinned}
                  aria-label={isPinned ? t('Открепить столбец «{label}»', { label: String(label) }) : t('Закрепить столбец «{label}»', { label: String(label) })}
                  title={isPinned ? t('Открепить') : t('Закрепить слева')}
                  onClick={() => setGrid((g) => togglePinned(g, k))}
                >
                  <Icon name="pin" size={14} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="b24-grid-settings__footer">
          <Button variant="link" size="sm" onClick={() => { clearGridState(stateKey); setServiceW({}); setGrid(normalizeGridState(colKeys, null, defaultHidden, defaultPinned)); }}>{t('Сбросить настройки')}</Button>
        </div>
      </div>
    </Dropdown>
  ) : null;

  /* ── действия с отмеченными: сразу или с уточнением в панели ── */
  const [pending, setPending] = useState<GroupAction<string | number> | null>(null);
  const [pvals, setPvals] = useState<Record<string, string | boolean | null>>({});
  const [pBusy, setPBusy] = useState(false);
  const [pError, setPError] = useState<string | null>(null);
  const toInner = (p: GroupActionParam): string | boolean | null => (p.defaultValue == null ? null : typeof p.defaultValue === 'boolean' ? p.defaultValue : String(p.defaultValue));
  const rawValues = (): GroupActionValues => Object.fromEntries(Object.entries(pvals).map(([k, v]) => [k, v === '' ? null : v]));
  const typedValues = (params: GroupActionParam[]): GroupActionValues => Object.fromEntries(params.map((p) => {
    const v = pvals[p.key];
    if (v == null || v === '') return [p.key, null];
    if (p.type === 'number') return [p.key, Number(String(v).replace(/\s/g, '').replace(',', '.'))];
    if (p.type === 'boolean') return [p.key, v === true || v === 'true'];
    return [p.key, v as string];
  }));
  const paramsOf = (a: GroupAction<string | number>, vals: GroupActionValues): GroupActionParam[] => (typeof a.params === 'function' ? a.params(vals) : a.params ?? []);
  const curParams = pending ? paramsOf(pending, rawValues()) : [];
  const sigs = useRef<Record<string, string>>({});
  useEffect(() => {
    if (!pending) { sigs.current = {}; return; }
    const next = { ...pvals };
    const nextSigs: Record<string, string> = {};
    let changed = false;
    for (const p of curParams) {
      const sig = p.type + JSON.stringify(p.options ?? null);
      nextSigs[p.key] = sig;
      if (!(p.key in next) || (sigs.current[p.key] !== undefined && sigs.current[p.key] !== sig)) { next[p.key] = toInner(p); changed = true; }
    }
    for (const k of Object.keys(next)) if (!(k in nextSigs)) { delete next[k]; changed = true; }
    sigs.current = nextSigs;
    if (changed) setPvals(next);
  });
  const paramOk = (p: GroupActionParam): boolean => {
    const v = pvals[p.key];
    const empty = v == null || v === '';
    if (empty) return !p.required;
    if (p.type === 'number') {
      const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
      return Number.isFinite(n) && (p.min == null || n >= p.min) && (p.max == null || n <= p.max);
    }
    return true;
  };
  const paramsValid = curParams.every(paramOk);

  const runGroup = async (a: GroupAction<string | number>, values: GroupActionValues = {}) => {
    const filterScope = scopeAll || !selected.length;
    if ((a.when ?? 'selected') === 'selected' && !selected.length) return;
    const n = scopeAll ? (total ?? '') : selected.length;
    if (a.confirm && !(await confirm(a.confirm.replace('{n}', String(n)).replace('{total}', String(total ?? '')), { danger: a.variant?.includes('danger'), okText: a.label }))) return;
    await a.onClick(filterScope ? [] : [...selected], { scope: filterScope ? 'filter' : 'selected', values });
  };
  const errText = (err: unknown) => (typeof err === 'string' ? err : (err as Error)?.message ?? t('Не удалось выполнить'));
  /** пункт панели: с params — открыть поля, без — выполнить сразу */
  const pick = (a: GroupAction<string | number>) => {
    setPError(null);
    if (a.params) {
      const init: Record<string, string | boolean | null> = {};
      paramsOf(a, {}).forEach((p) => { init[p.key] = toInner(p); });
      sigs.current = {};
      setPvals(init);
      setPending(a);
      return;
    }
    setPending(null);
    void runGroup(a).catch((err) => setPError(errText(err)));
  };
  const apply = async () => {
    if (!pending || pBusy || !paramsValid) return;
    setPError(null);
    setPBusy(true);
    try {
      await runGroup(pending, typedValues(curParams));
      setPending(null);
    } catch (err) {
      setPError(errText(err));
    } finally { setPBusy(false); }
  };
  const setParam = (key: string, v: string | boolean | null) => { setPError(null); setPvals((cur) => ({ ...cur, [key]: v })); };
  const renderParam = (p: GroupActionParam) => {
    const v = pvals[p.key] ?? null;
    const label = p.label ?? p.key;
    let control: ReactNode;
    if (p.type === 'select') {
      control = (
        <select className="b24-select b24-select--sm" aria-label={label} value={typeof v === 'string' ? v : ''} onChange={(e) => setParam(p.key, e.target.value || null)}>
          <option value="">{p.placeholder ?? '—'}</option>
          {p.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    } else if (p.type === 'tree') {
      control = (
        <Combobox size="sm" searchable aria-label={label} placeholder={p.placeholder ?? t('Не выбрано')} value={typeof v === 'string' ? v : null}
          options={(p.options ?? []).map((o) => ({ value: o.value, label: `${'— '.repeat(o.level ?? 0)}${o.label}` }))} onChange={(x) => setParam(p.key, (x as string | null) ?? null)} />
      );
    } else if (p.type === 'segmented' || p.type === 'boolean') {
      const opts = p.type === 'boolean' ? [{ value: 'true', label: t('Да') }, { value: 'false', label: t('Нет') }] : p.options ?? [];
      const cur = v === true ? 'true' : v === false ? 'false' : typeof v === 'string' ? v : '';
      const name = `${tableId}-${p.key}`;
      control = (
        <div className="b24-segmented" role="radiogroup" aria-label={label}>
          {opts.map((o) => (
            <label key={o.value}>
              <input type="radio" name={name} value={o.value} checked={cur === o.value} onChange={() => setParam(p.key, p.type === 'boolean' ? o.value === 'true' : o.value)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      );
    } else if (p.type === 'date') {
      control = <DatePicker size="sm" value={typeof v === 'string' ? parseDate(v) : null} placeholder={p.placeholder} onChange={(d) => setParam(p.key, d ? formatDate(d) : null)} />;
    } else {
      control = (
        <span className="b24-grid-actions__input">
          <input className={cx('b24-input b24-input--sm', !paramOk(p) && 'is-invalid')} aria-label={label} aria-invalid={!paramOk(p) || undefined} value={typeof v === 'string' ? v : ''}
            inputMode={p.type === 'number' ? 'decimal' : undefined} placeholder={p.placeholder} onChange={(e) => setParam(p.key, e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void apply(); } }} />
          {p.suffix && <span className="b24-grid-actions__suffix">{p.suffix}</span>}
        </span>
      );
    }
    return (
      <span key={p.key} className="b24-grid-actions__param">
        {p.label && p.type !== 'segmented' && <span className="b24-grid-actions__param-label">{p.label}</span>}
        {control}
      </span>
    );
  };

  /* ── размер страницы и пагинация ── */
  const sizeKey = stateKey ? `b24-pagesize:${stateKey}` : null;
  const sizeCb = useRef(onPageSizeChange);
  sizeCb.current = onPageSizeChange;
  useEffect(() => {
    if (!sizeKey || pageSize == null) return;
    const stored = Number(storageGet(sizeKey));
    if (stored && stored !== pageSize && pageSizeOptions.includes(stored)) sizeCb.current?.(stored);
  }, [sizeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeSize = (n: number) => { if (sizeKey) storageSet(sizeKey, String(n)); onPageSizeChange?.(n); };
  const hasSize = pageSize != null && !!onPageSizeChange;
  const hasPager = page != null && pages != null && !!onPageChange;
  const sizeOptions = pageSize != null && !pageSizeOptions.includes(pageSize) ? [...pageSizeOptions, pageSize].sort((x, y) => x - y) : pageSizeOptions;
  const actionVisible = (a: GroupAction<string | number>) => {
    const w = a.when ?? 'selected';
    return w === 'always' || (w === 'selected' ? selected.length > 0 : selected.length === 0 && !scopeAll);
  };
  const actionDisabled = (a: GroupAction<string | number>) => (typeof a.disabled === 'function' ? a.disabled({ selected: selected.length }) : !!a.disabled);
  const shownActions = (groupActions ?? []).filter(actionVisible);
  const barActions = shownActions.filter((a) => !a.menu);
  const menuActions = shownActions.filter((a) => a.menu);
  useEffect(() => { if (pending && !actionVisible(pending)) setPending(null); });
  const panelVisible = !!bulk || hasSize || hasPager || ((!!groupActions || canBulk) && (selected.length > 0 || shownActions.length > 0));
  const scopeLabel = typeof groupScope === 'object' ? groupScope.label : undefined;

  return (
    <>
    <div ref={wrapRef} className={cx('b24-table-wrap', className)} style={{ maxHeight, position: 'relative' }} onKeyDown={bulk ? onBulkKey : undefined}>
      <table
        ref={tableRef}
        className={cx('b24-table', 'b24-datagrid', hasWidths && 'b24-datagrid--fixed', compact && 'b24-table--compact', striped && 'b24-table--striped')}
        style={tableWidth ? { width: tableWidth } : undefined}
      >
        <colgroup>
          {cornerCol && <col style={{ width: hasWidths ? cornerW : undefined }} />}
          {rowActions && <col style={{ width: hasWidths ? menuW : undefined }} />}
          {renderExpanded && <col style={{ width: 36 }} />}
          {visible.map((c) => <col key={c.key} data-col={c.key} style={{ width: layout ? layout.widths[c.key] : c.width }} />)}
        </colgroup>
        <thead>
          <tr ref={headRowRef}>
            {cornerCol && (
              <th className={cx(selectable ? 'b24-table__cell-check' : 'b24-table__cell-menu', !gearInMenu && 'b24-datagrid__corner')} data-fixed="">
                <span className="b24-datagrid__corner-inner">
                  {selectable && <Checkbox aria-label={t('Выбрать все')} checked={allChecked} indeterminate={someChecked} onChange={toggleAll} />}
                  {!gearInMenu && settingsMenu}
                </span>
              </th>
            )}
            {rowActions && <th className="b24-table__cell-menu" data-fixed="">{gearInMenu && settingsMenu}</th>}
            {renderExpanded && <th className="b24-table__cell-expand" aria-label={t('Подробности')} />}
            {visible.map((c) => (
              <th
                key={c.key}
                data-key={c.key}
                data-col={c.key}
                style={alignStyle(c)}
                className={cx(c.numeric && 'b24-table__num', reorderable && 'b24-datagrid__draggable')}
                aria-sort={c.sortable ? (sort?.key === c.key ? sort.dir : 'none') : undefined}
                tabIndex={c.sortable ? 0 : undefined}
                onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                onKeyDown={c.sortable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSort(c.key); } } : undefined}
              >
                {c.title}
                {resizable && (
                  <span
                    className="b24-table__resizer"
                    aria-hidden="true"
                    title={t('Ширина столбца (двойной клик — по содержимому)')}
                    onPointerDown={(e) => onResizeStart(e, c.key)}
                    onDoubleClick={(e) => { e.stopPropagation(); onAutofit(c.key); }}
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && !rows.length ? (
            <tr><td colSpan={colSpan}><Loader /></td></tr>
          ) : !sorted.length ? (
            <tr><td colSpan={colSpan} style={{ borderBottom: 0 }}>{empty ?? <EmptyState title={t('Ничего не найдено')}>{t('Попробуйте изменить параметры фильтра')}</EmptyState>}</td></tr>
          ) : (
            sorted.map((row, i) => {
              const k = rowKey(row);
              const isSel = selectedSet.has(k);
              const menu = rowActions?.(row);
              const details = renderExpanded ? renderExpanded(row) : null;
              const isOpen = details != null && expandedKeys.includes(k);
              const detailsId = `${tableId}-${k}`;
              const tone = rowTone?.(row);
              return (
                <Fragment key={k}>
                <tr
                  className={tone ? `is-${tone}` : undefined}
                  aria-selected={selectable ? isSel : undefined}
                  onClick={onRowClick ? (e) => { if (!(e.target as HTMLElement).closest('a,button,input,select,label,.is-editing')) onRowClick(row); } : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {cornerCol && (
                    <td className={selectable ? 'b24-table__cell-check' : 'b24-table__cell-menu'}>
                      {selectable && <Checkbox aria-label={t('Выбрать строку')} checked={isSel} onChange={() => toggleOne(k)} />}
                    </td>
                  )}
                  {rowActions && (
                    <td className="b24-table__cell-menu">
                      {menu && menu.length > 0 && (
                        <Dropdown
                          placement="bottom-start"
                          items={menu}
                          trigger={<button type="button" className="b24-table__row-menu" aria-label={t('Действия со строкой')}><Icon name="menu" size={16} /></button>}
                        />
                      )}
                    </td>
                  )}
                  {renderExpanded && (
                    <td className="b24-table__cell-expand">
                      {details != null && (
                        <button type="button" className="b24-table__expander" aria-expanded={isOpen} aria-controls={detailsId} aria-label={isOpen ? t('Скрыть подробности') : t('Показать подробности')} onClick={() => toggleExpanded(k)} />
                      )}
                    </td>
                  )}
                  {visible.map((c) => {
                    const inBulk = !!bulkKeys?.has(k) && !!c.editable;
                    const isEditing = inBulk || (edit?.rowKey === k && edit.colKey === c.key);
                    const editableCell = canEdit(c);
                    const cellError = inBulk ? !!bulk!.errors[String(k)]?.[c.key] : !!edit?.error;
                    return (
                      <td
                        key={c.key}
                        data-col={c.key}
                        style={alignStyle(c)}
                        className={cx(c.numeric && 'b24-table__num', editableCell && 'b24-cell-editable', isEditing && 'is-editing', isEditing && (inBulk ? bulk!.saving : edit!.saving) && 'is-saving', isEditing && cellError && 'is-error')}
                        tabIndex={editableCell && !isEditing ? 0 : undefined}
                        title={editableCell && !isEditing ? t('Двойной клик или Enter — изменить') : undefined}
                        onDoubleClick={editableCell && !isEditing ? (ev) => { if ((ev.target as HTMLElement).closest('a,button,input,select,label')) return; ev.preventDefault(); startEdit(row, c); } : undefined}
                        onKeyDown={editableCell && !isEditing ? (ev) => { if ((ev.key === 'Enter' || ev.key === 'F2') && ev.target === ev.currentTarget) { ev.preventDefault(); startEdit(row, c); } } : undefined}
                      >
                        {inBulk ? renderBulkEditor(row, c) : isEditing ? renderEditor(row, c) : c.render ? c.render(row, i) : String((row as Record<string, unknown>)[c.key] ?? '')}
                      </td>
                    );
                  })}
                </tr>
                {isOpen && (
                  <tr className="b24-table__details" id={detailsId}>
                    <td colSpan={colSpan}>{details}</td>
                  </tr>
                )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
      {loading && rows.length > 0 && <div className="b24-loader-overlay"><span className="b24-spinner" /></div>}
      {footer && <div className="b24-table-footer">{footer}</div>}
    </div>
    {panelVisible && (
      <div className="b24-grid-actions" role="toolbar" aria-label={t('Действия с отмеченными')}>
        {bulk ? (
          <>
            <span className="b24-grid-actions__count">{t('Редактирование: {n}', { n: bulk.keys.length })}</span>
            <Button size="sm" variant="primary" loading={bulk.saving} onClick={() => void saveBulk()}>{t('Сохранить')}</Button>
            <Button size="sm" variant="secondary" disabled={bulk.saving} onClick={cancelBulk}>{t('Отмена')}</Button>
            {bulk.message && <span className="b24-grid-actions__error" role="alert">{bulk.message}</span>}
          </>
        ) : (
          <>
            {selected.length > 0 && <span className="b24-grid-actions__count">{scopeAll ? t('Выбраны все: {n}', { n: total ?? '' }) : total != null ? t('Отмечено: {n} из {m}', { n: selected.length, m: total }) : t('Отмечено: {n} из {m}', { n: selected.length, m: rows.length })}</span>}
            {canBulk && selected.length > 0 && <Button size="sm" variant="plain" icon="edit" disabled={scopeAll} title={scopeAll ? t('Редактирование доступно для отмеченных строк') : undefined} onClick={startBulk}>{t('Редактировать')}</Button>}
            {barActions.map((a) => (
              <Button key={a.id} size="sm" variant={a.variant ?? 'secondary'} icon={a.icon} disabled={actionDisabled(a)} title={a.hint} aria-pressed={pending?.id === a.id || undefined} onClick={() => pick(a)}>{a.label}</Button>
            ))}
            {menuActions.length > 0 && (
              <Dropdown
                placement="top-start"
                items={menuActions.map((a): MenuEntry => ({ label: a.label, icon: a.icon, danger: a.variant?.includes('danger'), disabled: actionDisabled(a), hint: a.hint, onClick: () => pick(a) }))}
                trigger={<Button size="sm" variant="secondary" iconRight="chevronDown">{pending?.menu ? pending.label : t('— Действия —')}</Button>}
              />
            )}
            {pending && (
              <span className="b24-grid-actions__params" role="group" aria-label={pending.label}>
                {curParams.map(renderParam)}
                <Button size="sm" variant="primary" loading={pBusy} disabled={!paramsValid} onClick={() => void apply()}>{pending.applyLabel ?? t('Применить')}</Button>
                <Button size="sm" variant="plain" iconOnly icon="close" aria-label={t('Отмена')} disabled={pBusy} onClick={() => { setPending(null); setPError(null); }} />
              </span>
            )}
            {pError && !pending && <span className="b24-grid-actions__error" role="alert">{pError}</span>}
            {pError && pending && <span className="b24-grid-actions__error" role="alert">{pError}</span>}
            {groupScope && selected.length > 0 && <Checkbox label={scopeLabel ?? t('Для всех')} checked={scopeAll} onChange={(e) => setScopeAll(e.target.checked)} />}
            {selected.length > 0 && <Button variant="link" size="sm" className={cx(!(hasSize || hasPager) && 'b24-grid-actions__clear')} onClick={() => onSelectionChange?.([])}>{t('Снять выделение')}</Button>}
            {selected.length === 0 && total != null && !shownActions.length && <span className="b24-grid-actions__count">{t('Всего: {n}', { n: total })}</span>}
          </>
        )}
        {(hasSize || hasPager) && !bulk && (
          <span className="b24-grid-actions__pager">
            {hasSize && (
              <label className="b24-grid-actions__size">
                <span>{t('Показывать по')}</span>
                <select className="b24-select b24-select--sm" value={pageSize} onChange={(e) => changeSize(Number(e.target.value))}>
                  {sizeOptions.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}
            {hasPager && <Pagination page={page!} pages={pages!} onChange={onPageChange!} />}
          </span>
        )}
      </div>
    )}
    </>
  );
}

export interface PaginationProps {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}
export function Pagination({ page, pages, onChange }: PaginationProps) {
  if (pages <= 1) return null;
  const list: Array<number | '…'> = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) list.push(p);
    else if (list[list.length - 1] !== '…') list.push('…');
  }
  return (
    <nav className="b24-pagination" aria-label={t('Страницы')}>
      <button type="button" className="b24-pagination__item" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t('Назад')}><Icon name="chevronLeft" size={16} /></button>
      {list.map((p, i) =>
        p === '…' ? <span key={`e${i}`} className="b24-pagination__item" aria-hidden>…</span> : (
          <button key={p} type="button" className="b24-pagination__item" aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}>{p}</button>
        ),
      )}
      <button type="button" className="b24-pagination__item" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label={t('Вперёд')}><Icon name="chevronRight" size={16} /></button>
    </nav>
  );
}
