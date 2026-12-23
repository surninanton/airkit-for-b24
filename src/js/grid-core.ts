/**
 * Ядро грида (без привязки к фреймворку): состояние столбцов, сохранение,
 * изменение ширины и перетаскивание столбцов. DOM таблицы не меняет — сообщает о результате колбэками.
 */

export interface GridState {
  /** порядок ключей столбцов */
  order: string[];
  /** ширины, px */
  widths: Record<string, number>;
  /** скрытые столбцы */
  hidden: string[];
  /** закреплённые слева столбцы (всегда в начале order) */
  pinned: string[];
}

const PREFIX = 'b24-grid:';
export const MIN_COL_WIDTH = 60;
/** служебные столбцы: угол (чекбокс + ⚙), только чекбокс, меню ☰ */
export const SERVICE_WIDTH = { corner: 64, check: 44, menu: 36 } as const;
export const DEFAULT_COL_WIDTH = 150;
/** ширина с точностью до 0.1px — чтобы при переходе на фиксированную раскладку ничего не сдвигалось */
export const round1 = (v: number): number => Math.round(v * 10) / 10;

/**
 * Итоговые ширины для отрисовки: сохранённые ширины как есть, а если сумма меньше контейнера,
 * остаток получает последний видимый столбец. Благодаря этому граница любого другого столбца
 * при перетаскивании идёт ровно за курсором (браузер не «размазывает» остаток по всем столбцам).
 */
export function layoutWidths(visibleKeys: string[], widths: Record<string, number>, serviceTotal: number, containerWidth: number): { widths: Record<string, number>; total: number } {
  const out: Record<string, number> = {};
  let total = serviceTotal;
  // остаток меньше полупикселя не раздаём: это погрешность округления, а не свободное место
  for (const k of visibleKeys) { out[k] = widths[k] ?? DEFAULT_COL_WIDTH; total += out[k]; }
  const last = visibleKeys[visibleKeys.length - 1];
  if (last && containerWidth > 0 && containerWidth - total > 0.5) {
    out[last] += containerWidth - total;
    total = containerWidth;
  }
  return { widths: out, total };
}
export const MAX_AUTOFIT_WIDTH = 600;

import { storageGet, storageSet } from './storage';
import { destroyable, type Destroyable } from './dom';
import { dragGesture } from './drag';

export function loadGridState(key: string | undefined): Partial<GridState> | null {
  if (!key) return null;
  try {
    const raw = storageGet(PREFIX + key);
    return raw ? (JSON.parse(raw) as Partial<GridState>) : null;
  } catch {
    return null;
  }
}

export function saveGridState(key: string | undefined, state: GridState): void {
  if (!key) return;
  storageSet(PREFIX + key, JSON.stringify(state));
}

export function clearGridState(key: string | undefined): void {
  if (!key) return;
  storageSet(PREFIX + key, null);
}

/** Сводит сохранённое состояние с актуальным набором столбцов: новые — в конец, удалённые — выбрасываются. */
export function normalizeGridState(keys: string[], saved?: Partial<GridState> | null, defaultHidden: string[] = [], defaultPinned: string[] = []): GridState {
  const known = new Set(keys);
  const order = (saved?.order ?? []).filter((k) => known.has(k));
  for (const k of keys) if (!order.includes(k)) order.push(k);
  const widths: Record<string, number> = {};
  for (const [k, w] of Object.entries(saved?.widths ?? {})) if (known.has(k) && w > 0) widths[k] = round1(w);
  let hidden = (saved?.hidden ?? defaultHidden).filter((k) => known.has(k));
  if (hidden.length >= keys.length) hidden = hidden.slice(0, keys.length - 1); // хотя бы один столбец виден
  const pinned = (saved?.pinned ?? defaultPinned).filter((k) => known.has(k));
  return { order: pinFirst(order, pinned), widths, hidden, pinned };
}

/** Закреплённые столбцы — в начало, в их текущем порядке. */
export function pinFirst(order: string[], pinned: string[]): string[] {
  const set = new Set(pinned);
  return [...order.filter((k) => set.has(k)), ...order.filter((k) => !set.has(k))];
}

/** Закрепить / открепить столбец: закреплённый встаёт в конец группы закреплённых, откреплённый — сразу после неё. */
export function togglePinned(state: GridState, key: string): GridState {
  const isPinned = state.pinned.includes(key);
  const pinned = isPinned ? state.pinned.filter((k) => k !== key) : [...state.pinned, key];
  const rest = state.order.filter((k) => k !== key);
  const pinnedInOrder = rest.filter((k) => pinned.includes(k));
  const others = rest.filter((k) => !pinned.includes(k));
  const order = isPinned ? [...pinnedInOrder, key, ...others] : [...pinnedInOrder, key, ...others];
  return { ...state, pinned: order.filter((k) => pinned.includes(k)), order };
}

/**
 * Перестановка с учётом закрепления: брошенный перед закреплённым столбцом — закрепляется,
 * закреплённый, брошенный в незакреплённую часть, — открепляется.
 */
export function reorderWithPins(state: GridState, key: string, beforeKey: string | null): GridState {
  const order = moveColumn(state.order, key, beforeKey);
  const idx = order.indexOf(key);
  const next = order[idx + 1];
  const prev = order[idx - 1];
  let pinned = state.pinned.filter((k) => k !== key);
  if ((next && pinned.includes(next)) || (prev && pinned.includes(prev) && (!next || !pinned.includes(next)) && state.pinned.includes(key))) pinned = [...pinned, key];
  pinned = order.filter((k) => pinned.includes(k));
  return { ...state, order: pinFirst(order, pinned), pinned };
}

/**
 * Прилипание закреплённых столбцов при горизонтальной прокрутке (для vanilla и React).
 * Служебные ячейки в начале строки (чекбокс, ☰) прилипают вместе с закреплёнными.
 * Отступ left считается по фактическим ширинам заголовков.
 */
export function applyStickyColumns(table: HTMLTableElement, pinned: string[]): void {
  const headRow = table.tHead?.rows[0];
  if (!headRow) return;
  const cells = Array.from(headRow.cells);
  const set = new Set(pinned);
  const lefts: number[] = [];
  let left = 0;
  let lastSticky = -1;
  const anyPinned = pinned.length > 0;
  let leading = true;
  cells.forEach((c, i) => {
    const key = c.dataset.col;
    const service = !key;
    const sticky = anyPinned && ((service && leading) || (!!key && set.has(key)));
    if (key && !set.has(key)) leading = false;
    if (sticky && getComputedStyle(c).display !== 'none') {
      lefts[i] = left;
      left += c.getBoundingClientRect().width;
      lastSticky = i;
    } else {
      lefts[i] = -1;
    }
  });
  const rows = [headRow, ...Array.from(table.tBodies).flatMap((b) => Array.from(b.rows)), ...(table.tFoot ? Array.from(table.tFoot.rows) : [])];
  for (const row of rows) {
    const rc = Array.from(row.cells);
    if (rc.some((c) => c.colSpan > 1)) continue; // «пусто», загрузка, «Итого» на несколько столбцов — не прилипают
    rc.forEach((cell, i) => {
      const l = lefts[i] ?? -1;
      const on = l >= 0;
      cell.classList.toggle('b24-col-pinned', on);
      cell.classList.toggle('b24-col-pinned-last', on && i === lastSticky);
      cell.style.left = on ? `${l}px` : '';
    });
  }
}

/** Перенос ключа key перед beforeKey (null — в конец). */
export function moveColumn(order: string[], key: string, beforeKey: string | null): string[] {
  const next = order.filter((k) => k !== key);
  const i = beforeKey ? next.indexOf(beforeKey) : -1;
  next.splice(i < 0 ? next.length : i, 0, key);
  return next;
}

/* ── Изменение ширины ─────────────────────────────────── */

export interface ResizeOptions {
  min?: number;
  onMove: (width: number) => void;
  onEnd: (width: number) => void;
}

/** Запускается из pointerdown по ручке на правой границе заголовка. */
export function startColumnResize(e: PointerEvent, th: HTMLElement, opts: ResizeOptions): void {
  e.preventDefault();
  e.stopPropagation();
  const min = opts.min ?? MIN_COL_WIDTH;
  const startX = e.clientX;
  const startW = th.getBoundingClientRect().width;
  let width = startW;
  document.body.classList.add('b24-col-resizing');
  const move = (ev: PointerEvent) => {
    width = Math.max(min, round1(startW + ev.clientX - startX));
    opts.onMove(width);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    document.body.classList.remove('b24-col-resizing');
    opts.onEnd(width);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/** Ширина «по содержимому» (двойной клик по ручке): максимум по ячейкам столбца [data-col=key]. */
export function measureColumn(table: HTMLTableElement, key: string): number {
  let max = MIN_COL_WIDTH;
  const cells = table.querySelectorAll<HTMLElement>(`[data-col="${CSS.escape(key)}"]`);
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:-9999px;top:0';
  document.body.append(probe);
  cells.forEach((cell) => {
    if (cell.tagName === 'COL') return;
    const cs = getComputedStyle(cell);
    probe.style.font = cs.font;
    probe.innerHTML = cell.innerHTML;
    probe.querySelectorAll('.b24-table__resizer').forEach((r) => r.remove());
    const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    max = Math.max(max, Math.ceil(probe.getBoundingClientRect().width + pad + 2));
  });
  probe.remove();
  return Math.min(max, MAX_AUTOFIT_WIDTH);
}

/* ── Перетаскивание столбцов ──────────────────────────── */

export interface ReorderOptions {
  /** key — перетаскиваемый столбец, beforeKey — перед каким встать (null — в конец) */
  onReorder: (key: string, beforeKey: string | null) => void;
}

/** Окно пагинации «1 … p-1 p p+1 … N»: номера страниц и «…» между разрывами. Общее для vanilla-грида и React <Pagination>. */
export function pageWindow(page: number, pages: number, from = page, to = page): Array<number | '…'> {
  const out: Array<number | '…'> = [];
  const lo = Math.min(from, page);
  const hi = Math.max(to, page);
  for (let p = 1; p <= pages; p++) {
    // первая, последняя, соседи текущей и подгруженные «Показать ещё» (from…to, не больше пяти подряд)
    if (p === 1 || p === pages || Math.abs(p - page) <= 1 || (p >= lo && p <= hi && hi - lo <= 5)) out.push(p);
    else if (out[out.length - 1] !== '…') out.push('…');
  }
  return out;
}

const INTERACTIVE = 'a,button,input,select,textarea,label,.b24-table__resizer,[data-no-drag]';

/**
 * Заголовки th[data-key] (без data-fixed) можно перетаскивать мышью/пальцем.
 * Во время перетаскивания рисуются «призрак» заголовка и вертикальная линия места вставки.
 */
export function enableColumnReorder(headRow: HTMLTableRowElement, opts: ReorderOptions): Destroyable {
  let drag: { th: HTMLElement; key: string; ghost: HTMLElement; line: HTMLElement; offsetX: number; beforeKey: string | null | undefined } | null = null;

  const draggable = () => Array.from(headRow.querySelectorAll<HTMLElement>('th[data-key]:not([data-fixed])')).filter((th) => th.offsetParent !== null);

  function start(th: HTMLElement, x: number) {
    const r = th.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'b24-col-ghost';
    ghost.textContent = th.textContent?.trim() ?? '';
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    ghost.style.top = `${r.top}px`;
    ghost.style.left = `${r.left}px`;
    const table = th.closest('table')!;
    const tr = table.getBoundingClientRect();
    const wrap = table.closest<HTMLElement>('.b24-table-wrap')?.getBoundingClientRect() ?? tr;
    const line = document.createElement('div');
    line.className = 'b24-col-drop';
    line.style.top = `${Math.max(tr.top, wrap.top)}px`;
    line.style.height = `${Math.min(tr.bottom, wrap.bottom) - Math.max(tr.top, wrap.top)}px`;
    document.body.append(ghost, line);
    th.classList.add('is-dragging');
    document.body.classList.add('b24-col-reordering');
    drag = { th, key: th.dataset.key!, ghost, line, offsetX: x - r.left, beforeKey: undefined };
  }

  function locate(x: number) {
    if (!drag) return;
    drag.ghost.style.left = `${x - drag.offsetX}px`;
    const list = draggable();
    let before: HTMLElement | null = null;
    for (const th of list) {
      const r = th.getBoundingClientRect();
      if (x < r.left + r.width / 2) { before = th; break; }
    }
    const last = list[list.length - 1];
    const lineX = before ? before.getBoundingClientRect().left : last.getBoundingClientRect().right;
    drag.line.style.left = `${Math.round(lineX) - 1}px`;
    drag.beforeKey = before ? before.dataset.key! : null;
  }

  function finish(cancel: boolean) {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.ghost.remove();
    d.line.remove();
    d.th.classList.remove('is-dragging');
    document.body.classList.remove('b24-col-reordering');
    if (cancel || d.beforeKey === undefined || d.beforeKey === d.key) return;
    // уже на своём месте?
    const keys = draggable().map((th) => th.dataset.key!);
    const i = keys.indexOf(d.key);
    const nextKey = keys[i + 1] ?? null;
    if (d.beforeKey === nextKey) return;
    opts.onReorder(d.key, d.beforeKey);
  }

  // мышь, перо и палец — после сдвига на 5px; клик после перетаскивания не сортирует столбец
  const gesture = dragGesture<HTMLElement>({
    root: headRow,
    target(e) {
      const t = e.target as HTMLElement;
      const th = t.closest<HTMLElement>('th[data-key]:not([data-fixed])');
      return th && headRow.contains(th) && !t.closest(INTERACTIVE) ? th : null;
    },
    suppressClick: true,
    onStart(th, s) { start(th, s.x); },
    onMove(_, e) { locate(e.clientX); },
    onEnd() { finish(false); },
    onCancel() { finish(true); },
  });
  return destroyable(() => gesture.destroy());
}

/**
 * Направляющая как в гриде Битрикс24: пока курсор в заголовке, у столбца под курсором
 * граница тянется линией через всю высоту таблицы. Во время изменения ширины — подсвечена и идёт за границей.
 */
export function enableColumnGuide(table: HTMLTableElement, wrap: HTMLElement): Destroyable {
  const head = table.tHead;
  if (!head) return destroyable(() => {});
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  const line = document.createElement('div');
  line.className = 'b24-col-guide';
  line.hidden = true;
  wrap.append(line);
  let current: HTMLElement | null = null;
  let resizing = false;

  const place = (th: HTMLElement) => {
    const wr = wrap.getBoundingClientRect();
    const tr = th.getBoundingClientRect();
    const tb = table.getBoundingClientRect();
    line.style.left = `${tr.right - wr.left + wrap.scrollLeft - 1}px`;
    line.style.top = `${tb.top - wr.top + wrap.scrollTop}px`;
    line.style.height = `${tb.height}px`;
    line.hidden = false;
  };
  const hide = () => { if (!resizing) { line.hidden = true; current = null; } };

  const onOver = (e: MouseEvent) => {
    if (resizing) return;
    const th = (e.target as HTMLElement).closest<HTMLElement>('th[data-key]');
    if (!th || !head.contains(th)) return;
    current = th;
    line.classList.toggle('is-active', !!(e.target as HTMLElement).closest('.b24-table__resizer'));
    place(th);
  };
  const onDown = (e: PointerEvent) => {
    const rz = (e.target as HTMLElement).closest('.b24-table__resizer');
    if (!rz) return;
    current = rz.closest('th');
    resizing = true;
    line.classList.add('is-active');
    if (current) place(current);
    const move = () => { if (current) place(current); };
    // ширина меняется в обработчике ручки (vanilla — сразу, React — после отрисовки):
    // следим и за движением (подписка после обработчика ручки), и за размером самого столбца
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(move) : null;
    if (current) ro?.observe(current);
    const subscribe = setTimeout(() => window.addEventListener('pointermove', move), 0);
    const up = (ev: PointerEvent) => {
      resizing = false;
      clearTimeout(subscribe);
      ro?.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      line.classList.remove('is-active');
      const over = document.elementFromPoint(ev.clientX, ev.clientY);
      if (!over || !head.contains(over)) hide(); else if (current) place(current);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onScroll = () => { if (current && !line.hidden) place(current); };
  // React-грид сообщает об обновлении раскладки после каждой отрисовки
  const onLayout = () => { if (current && !line.hidden) place(current); };
  table.addEventListener('b24:grid-layout', onLayout);

  head.addEventListener('mouseover', onOver);
  head.addEventListener('mouseleave', hide);
  head.addEventListener('pointerdown', onDown, true); // перехват: ручка ширины останавливает всплытие
  wrap.addEventListener('scroll', onScroll, { passive: true });
  return destroyable(() => {
    head.removeEventListener('mouseover', onOver);
    head.removeEventListener('mouseleave', hide);
    head.removeEventListener('pointerdown', onDown, true);
    table.removeEventListener('b24:grid-layout', onLayout);
    wrap.removeEventListener('scroll', onScroll);
    line.remove();
  });
}

/**
 * Шапка таблицы видна при прокрутке СТРАНИЦЫ. `.b24-table-wrap` — контейнер прокрутки (из-за горизонтального скролла),
 * поэтому `position: sticky` у th липнет только к нему. Пока у обёртки нет собственной вертикальной прокрутки
 * (нет max-height), шапка сдвигается на `--b24-head-shift` — на сколько обёртка ушла выше `top`. Горизонтальная прокрутка сохраняется.
 * `top` — отступ сверху (px или функция), например высота закреплённой шапки приложения; по умолчанию CSS-переменная `--b24-sticky-top` на <html>, иначе низ закреплённой `.b24-shell__header`.
 */
const stickyHeads = new WeakMap<HTMLElement, Destroyable>();
const eachTh = (head: HTMLTableSectionElement, fn: (th: HTMLTableCellElement) => void) => {
  for (const row of Array.from(head.rows)) for (const th of Array.from(row.cells)) fn(th);
};
const setShift = (head: HTMLTableSectionElement, transform: string) => eachTh(head, (th) => { if (th.style.transform !== transform) th.style.transform = transform; });
/* Прокрутка идёт в композиторе, а сдвиг из JS приходит на кадр позже — при быстрой прокрутке шапка дрожала. Где есть scroll-driven
 * animations (Chrome 115+, Safari 26+), сдвиг задаёт CSS-анимация по таймлайну прокрутки документа: translateY растёт 1:1 с прокруткой
 * от момента, когда обёртка ушла под `top`, и до конца таблицы (animation-range в px). Композитор двигает шапку сам, без задержки;
 * JS только пересчитывает начало и предел при изменении раскладки. Без поддержки — прежний сдвиг по scroll + rAF. */
const scrollDriven = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: scroll()') && CSS.supports('animation-range: 0px 1px');
let headStyle: HTMLStyleElement | null = null;
const headRules = new Map<string, string>();
let headSeq = 0;
const setHeadRule = (name: string, css: string | null) => {
  if (css == null) { if (!headRules.delete(name)) return; } else { if (headRules.get(name) === css) return; headRules.set(name, css); }
  if (!headStyle) { headStyle = document.createElement('style'); headStyle.dataset.b24 = 'sticky-head'; document.head.append(headStyle); }
  headStyle.textContent = Array.from(headRules.values()).join('\n');
};
export function enableStickyHead(wrap: HTMLElement, table: HTMLTableElement, top?: number | (() => number)): Destroyable {
  stickyHeads.get(wrap)?.destroy(); // повторное включение на той же обёртке (авто + initGrid) — не дублируем слушатели
  let raf = 0;
  const name = `b24-head-${++headSeq}`;
  let anim: { start: number; limit: number } | null = null;
  const topPx = () => {
    if (typeof top === 'number') return top;
    if (typeof top === 'function') return top();
    const css = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--b24-sticky-top'));
    if (css) return css;
    // закреплённая шапка оболочки (.b24-shell__header) — шапка таблицы встаёт под ней
    const bar = document.querySelector<HTMLElement>('.b24-shell__header');
    if (bar && /sticky|fixed/.test(getComputedStyle(bar).position)) return Math.max(0, Math.round(bar.getBoundingClientRect().bottom));
    return 0;
  };
  const clearAnim = (head: HTMLTableSectionElement) => {
    if (!anim) return;
    anim = null;
    setHeadRule(name, null);
    eachTh(head, (th) => { th.style.animation = ''; th.style.removeProperty('animation-timeline'); th.style.removeProperty('animation-range'); });
  };
  const apply = () => {
    raf = 0;
    const head = table.tHead;
    if (!head || !wrap.isConnected) return;
    const ownScroll = wrap.scrollHeight > wrap.clientHeight + 1;
    const wrapTop = wrap.getBoundingClientRect().top;
    const limit = table.offsetHeight - head.offsetHeight - 1;
    const topNow = topPx();
    const shift = ownScroll ? 0 : Math.max(0, Math.min(Math.round(topNow - wrapTop), limit));
    wrap.style.setProperty('--b24-head-shift', `${shift}px`);
    wrap.classList.toggle('is-head-float', shift > 0);
    if (scrollDriven && !ownScroll && limit > 0) {
      // начало диапазона — положение обёртки в документе минус отступ сверху; переписываем правило только при смене раскладки
      const start = Math.max(0, Math.round(wrapTop + window.scrollY - topNow));
      if (!anim || Math.abs(anim.start - start) > 1 || anim.limit !== limit) {
        anim = { start, limit };
        setHeadRule(name, `@keyframes ${name}{from{transform:translateY(0)}to{transform:translateY(${limit}px)}}`);
        const range = `${start}px ${start + limit}px`;
        eachTh(head, (th) => {
          th.style.transform = '';
          th.style.animation = `${name} linear both`;   // сокращённая запись сбрасывает timeline/range — они ниже
          th.style.setProperty('animation-timeline', 'scroll(root block)');
          th.style.setProperty('animation-range', range);
        });
      }
      return;
    }
    clearAnim(head);
    // сдвиг — инлайном на каждой th: transform через var() Chromium применяет на кадр позже, шапка дёргалась бы при прокрутке
    setShift(head, shift > 0 ? `translateY(${shift}px)` : '');
  };
  watchShellScroll();
  wrap.classList.add('is-head-sticky');
  const schedule = () => { if (!raf) raf = requestAnimationFrame(apply); };
  window.addEventListener('scroll', schedule, { passive: true, capture: true });
  window.addEventListener('resize', schedule);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  ro?.observe(table);
  ro?.observe(document.body);   // раскладка выше таблицы изменилась — начало диапазона сдвинулось
  schedule();
  let done = false;
  const handle = destroyable(() => {
    if (done) return; // повторный destroy (авто-реестр после замены хэндла) не трогает чужие стили
    done = true;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('scroll', schedule, { capture: true } as EventListenerOptions);
    window.removeEventListener('resize', schedule);
    ro?.disconnect();
    wrap.style.removeProperty('--b24-head-shift');
    wrap.classList.remove('is-head-float', 'is-head-sticky');
    if (table.tHead) { clearAnim(table.tHead); setShift(table.tHead, ''); }
    if (stickyHeads.get(wrap) === handle) stickyHeads.delete(wrap);
  });
  stickyHeads.set(wrap, handle);
  return handle;
}

/** Шапка оболочки прозрачная только в верхней точке страницы: когда содержимое прокручено под неё, ставим `html.b24-scrolled`
 *  (CSS делает шапку плотной с размытием, чтобы белые карточки не просвечивали). Вызывается из init() и при создании таблицы. */
let shellWatch = false;
export function watchShellScroll(): void {
  if (shellWatch || typeof window === 'undefined') return;
  shellWatch = true;
  const root = document.documentElement;
  const sync = () => root.classList.toggle('b24-scrolled', window.scrollY > 4);
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}
