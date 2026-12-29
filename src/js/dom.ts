export type Content = string | Node | null | undefined;

/** Безопасный адрес для href из пользовательских данных: http(s), mailto, tel и относительные пути;
 *  javascript:, data: и прочие схемы — пустая строка (ссылка без адреса). */
export function safeHref(url: unknown): string {
  const s = String(url ?? '').trim();
  if (!s) return '';
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(s)?.[1]?.toLowerCase();
  if (!scheme) return s; // относительный путь, якорь, //host
  return ['http', 'https', 'mailto', 'tel'].includes(scheme) ? s : '';
}

/** Функция-отписка, у которой есть и destroy(): enable* и init* возвращают её, чтобы handle выглядел одинаково */
export type Destroyable = (() => void) & { destroy(): void };
export const destroyable = (fn: () => void): Destroyable => Object.assign(fn, { destroy: fn });

/** Отложенный вызов: fn выполняется через ms после последнего вызова; .cancel() — отменить ожидающий */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number): ((...args: A) => void) & { cancel(): void } {
  let timer = 0;
  const d = (...args: A) => { clearTimeout(timer); timer = window.setTimeout(() => fn(...args), ms); };
  d.cancel = () => clearTimeout(timer);
  return d;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | undefined> = {},
  ...children: Content[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    el.setAttribute(key === 'className' ? 'class' : key, value === true ? '' : value);
  }
  for (const child of children) append(el, child);
  return el;
}

/* Автоинициализация содержимого окон: auto.ts регистрирует init(), modal() и openSidePanel() вызывают её
 * для тела окна после вставки в документ — разметка data-b24-* из <template> оживает без ручного init(). */
let autoInit: ((root: ParentNode) => void) | null = null;
export const setAutoInit = (fn: (root: ParentNode) => void): void => { autoInit = fn; };
export const runAutoInit = (root: ParentNode): void => autoInit?.(root);
let autoDestroy: ((root: ParentNode) => void) | null = null;
export const setAutoDestroy = (fn: (root: ParentNode) => void): void => { autoDestroy = fn; };
/** Уничтожить компоненты, созданные авто-инициализацией внутри root (окно закрыли — слушатели и observers не должны остаться) */
export const runAutoDestroy = (root: ParentNode): void => autoDestroy?.(root);

/** Строки вставляются как текст; для готовой разметки передайте Node. */
export function append(parent: Element, content: Content): void {
  if (content == null) return;
  parent.append(typeof content === 'string' ? document.createTextNode(content) : content);
}

export function html(markup: string): DocumentFragment {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Удерживает Tab внутри контейнера; возвращает функцию снятия. */
export function trapFocus(container: HTMLElement): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  container.addEventListener('keydown', onKey);
  return () => container.removeEventListener('keydown', onKey);
}

export function focusFirst(container: HTMLElement): void {
  const target = container.querySelector<HTMLElement>('[autofocus]') ?? container.querySelector<HTMLElement>(FOCUSABLE);
  target?.focus({ preventScroll: true });
}

let lockCount = 0;
export function lockScroll(): () => void {
  lockCount++;
  document.body.classList.add('b24-scroll-lock');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (!lockCount) document.body.classList.remove('b24-scroll-lock');
  };
}

/** Ждёт окончания CSS-анимации закрытия (с таймаутом на случай reduced motion). */
export function animateOut(el: HTMLElement, className = 'is-closing', timeout = 400): Promise<void> {
  return new Promise((resolve) => {
    el.classList.add(className);
    const done = () => { clearTimeout(timer); resolve(); };
    const timer = setTimeout(done, timeout);
    el.addEventListener('animationend', (e) => { if (e.target === el) done(); }, { once: true });
  });
}

/** Стек открытых слоёв: Escape закрывает только верхний. */
const layers: Array<() => void> = [];
export function pushLayer(close: () => void): () => void {
  layers.push(close);
  return () => {
    const i = layers.lastIndexOf(close);
    if (i >= 0) layers.splice(i, 1);
  };
}
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    // Esc, который уже обработал компонент (e.preventDefault()), слой не закрывает
    if (e.key === 'Escape' && !e.defaultPrevented && layers.length) {
      e.preventDefault();
      layers[layers.length - 1]();
    }
  });
}

/* ── Позиционирование во фрейме портала ──────────────────
 * Фрейм растянут на всю высоту контента и своего скролла не имеет, поэтому fixed-элементы
 * (модалки, тосты) по центру/низу фрейма оказываются далеко от места, где пользователь кликнул.
 * Во фрейме (класс b24-in-frame на <html>) такие элементы привязываются к Y последнего клика.
 */
let lastPointerY: number | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (e) => { lastPointerY = e.pageY; }, true);
}

export const isInFrame = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('b24-in-frame');

/** Y (в координатах документа), рядом с которым показывать всплывающие элементы во фрейме. */
export function frameAnchorY(): number {
  if (lastPointerY != null) return lastPointerY;
  const active = document.activeElement;
  if (active && active !== document.body) return active.getBoundingClientRect().top + window.scrollY;
  return window.scrollY + 120;
}

/** Во фрейме: прижимает overlay к верху и сдвигает диалог к месту клика (с запасом сверху и снизу). */
export function anchorOverlayInFrame(overlay: HTMLElement, dialog: HTMLElement): void {
  if (!isInFrame()) return;
  overlay.classList.add('b24-overlay--anchored');
  const frameH = document.documentElement.clientHeight;
  const y = frameAnchorY() - 120;
  const top = Math.max(16, Math.min(y, frameH - dialog.offsetHeight - 16));
  overlay.style.setProperty('--b24-anchor-y', `${Math.round(top)}px`);
}

/* ── Слои: кто открыт позже — тот выше ────────────────────
 * Попапы (календарь, время, меню), модалки и слайдеры получают z-index по порядку открытия,
 * поэтому календарь внутри слайдера или модалка из попапа фильтра всегда видны поверх.
 * Тосты и тултипы — выше всех (--b24-z-toast / --b24-z-tooltip).
 */
let zCounter = 1200;   // выше панелей и окон чата (--b24-z-panel 1100) и правой панели мессенджера (1090): край меню не уходит под них
/** Показать пункт внутри его прокручиваемого контейнера (как scrollIntoView({ block: 'nearest' })), не трогая прокрутку страницы
 * и внешних контейнеров: список попапа добавляется в конец body и до placeNear лежит внизу документа — scrollIntoView
 * на длинной странице уводил её в самый низ. */
export function revealInScroller(scroller: HTMLElement, el: Element | null | undefined): void {
  if (!el) return;
  const s = scroller.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (r.top < s.top) scroller.scrollTop += r.top - s.top;
  else if (r.bottom > s.bottom) scroller.scrollTop += Math.min(r.bottom - s.bottom, r.top - s.top);
}

/** Пока открыт экран блокировки (createLockScreen), окна, меню и подтверждения встают над ним: иначе из onOtherUser
 * нельзя показать B24UI.confirm. Слой экрана — --b24-z-lock (ниже тостов), окна над ним — от --b24-z-lock + 1. */
let zLockCounter = 0;
export function bringToFront(el: HTMLElement | null | undefined): void {
  if (!el) return;
  zCounter += 1;
  const lock = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('.b24-lock:not(.is-closing)') : null;
  if (lock && !lock.contains(el)) {
    const base = parseInt(getComputedStyle(lock).zIndex, 10) || 90000;
    zLockCounter = Math.max(zLockCounter, base) + 1;
    el.style.zIndex = String(zLockCounter);
    el.dataset.b24Layer = String(zLockCounter);
    return;
  }
  el.style.zIndex = String(zCounter);
  el.dataset.b24Layer = String(zCounter);
}

/** Высота видимой области: минимум из innerHeight, visualViewport и clientHeight (масштаб, экранная клавиатура). */
export function viewportHeight(): number {
  const vv = typeof window !== 'undefined' ? window.visualViewport?.height : undefined;
  const ch = typeof document !== 'undefined' ? document.documentElement.clientHeight : 0;
  return Math.min(...[window.innerHeight, vv, ch].filter((v): v is number => typeof v === 'number' && v > 0));
}

/* ── Всплывашки: клик снаружи и место у якоря ────────────────
 * Один способ для меню, календаря, времени, фильтра, подсказки и плавающей панели.
 */

/** «Свои» узлы для onOutside: узел, селектор (через closest) или функция, отдающая узлы на момент клика (вложенные меню). */
export type OutsideTarget = Node | string | null | undefined | (() => Array<Node | null | undefined>);

/**
 * Закрытие по клику снаружи. Слушает pointerdown в фазе перехвата: stopPropagation на странице (ручки перетаскивания,
 * свои виджеты) не помешает, а на таче закрытие происходит при касании, не после отпускания. Возвращает функцию снятия.
 */
export function onOutside(targets: OutsideTarget[], handler: (e: PointerEvent) => void): () => void {
  const inside = (t: Node): boolean => targets.some((x) => {
    if (!x) return false;
    if (typeof x === 'string') return !!((t as Element).closest?.(x) ?? t.parentElement?.closest(x));
    if (typeof x === 'function') return x().some((n) => n?.contains(t));
    return x.contains(t);
  });
  // Всплывашки кита, открытые позже и поверх нас (список select, календарь, меню — в <body>, слой от bringToFront,
  // метка data-b24-layer), принадлежат нам: касание их пункта не должно закрывать наш попап (фильтр, меню оболочки).
  // Чужие z-index страницы не считаются — только слои кита.
  const ownLayer = (): number => {
    for (const x of targets) if (x instanceof HTMLElement) { const z = Number(x.dataset.b24Layer); if (z) return z; }
    return 0;
  };
  const aboveUs = (t: Node): boolean => {
    const z = ownLayer();
    if (!z) return false;
    const layer = (t instanceof Element ? t : t.parentElement)?.closest<HTMLElement>('[data-b24-layer]');
    return !!layer && Number(layer.dataset.b24Layer) > z;
  };
  const fn = (e: PointerEvent) => {
    const t = e.target as Node | null;
    if (!t || inside(t) || aboveUs(t)) return;
    handler(e);
  };
  document.addEventListener('pointerdown', fn, true);
  return () => document.removeEventListener('pointerdown', fn, true);
}

export interface PlaceNearOptions {
  /** снизу от якоря (по умолчанию), сверху или где больше места; если не помещается — переворот на другую сторону */
  side?: 'bottom' | 'top' | 'auto';
  /** выравнивание по горизонтали: левый край, правый край или по центру якоря */
  align?: 'start' | 'end' | 'center';
  /** зазор до якоря, px (6) */
  gap?: number;
  /** отступ от краёв окна, px (8) */
  margin?: number;
  /** элемент с position: fixed — без прибавления прокрутки (плавающая панель); иначе absolute в <body> */
  fixed?: boolean;
}
export interface Placement { top: number; left: number; side: 'bottom' | 'top' }

/**
 * Ставит el (уже в <body>, видимый, с размерами) у якоря: под ним или над ним, в пределах окна.
 * Высота окна — viewportHeight(): во фрейме портала и при экранной клавиатуре переворот вверх не даёт обрезаться.
 * Возвращает координаты окна (без прокрутки) и сторону — для стрелки подсказки.
 */
export function placeNear(anchor: Element, el: HTMLElement, o: PlaceNearOptions = {}): Placement {
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  const hgt = el.offsetHeight;
  const gap = o.gap ?? 6;
  const m = o.margin ?? 8;
  const vh = viewportHeight();
  const vw = document.documentElement.clientWidth;
  const below = vh - r.bottom - gap - m;
  const above = r.top - gap - m;
  let side: 'bottom' | 'top' = o.side === 'top' ? 'top' : 'bottom';
  if (o.side === 'auto') side = below >= hgt || below >= above ? 'bottom' : 'top';
  else if (side === 'bottom' && hgt > below && above >= hgt) side = 'top';
  else if (side === 'top' && hgt > above && below >= hgt) side = 'bottom';
  let top = side === 'bottom' ? r.bottom + gap : r.top - gap - hgt;
  top = Math.max(m, Math.min(top, vh - hgt - m));
  let left = o.align === 'end' ? r.right - w : o.align === 'center' ? r.left + r.width / 2 - w / 2 : r.left;
  left = Math.max(m, Math.min(left, vw - w - m));
  const dy = o.fixed ? 0 : window.scrollY;
  const dx = o.fixed ? 0 : window.scrollX;
  el.style.top = `${Math.round(top + dy)}px`;
  el.style.left = `${Math.round(left + dx)}px`;
  return { top, left, side };
}
