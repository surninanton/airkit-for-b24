/* ── Жест перетаскивания ──────────────────────────────────────
 * Общая механика для канбана, порядка столбцов грида и сортируемого списка: pointerdown → ожидание →
 * порог сдвига (мышь, перо) или долгое касание (палец) → onStart → onMove → onEnd / onCancel (pointercancel, Esc, destroy).
 * Заодно: подавление click после перетаскивания, запрет прокрутки страницы на таче, снятие всех слушателей.
 * Дерево (tree.ts), планировщик (scheduler.ts) и порядок блоков (block-reorder.ts) работают через setPointerCapture
 * на своих элементах — у них своя механика.
 */
import { destroyable, type Destroyable } from './dom';

export interface DragStart { x: number; y: number; pointerType: string }

export interface DragGestureOptions<T> {
  /** где слушаем pointerdown */
  root: HTMLElement;
  /** что тянем по цели pointerdown; null — не наш жест (элемент управления, фиксированная строка) */
  target(e: PointerEvent): T | null;
  /** вызывается сразу после принятия цели (например, e.preventDefault() на ручке) */
  onDown?(ctx: T, e: PointerEvent): void;
  /** порог сдвига мышью/пером до начала, px (5) */
  threshold?: number | ((ctx: T, e: PointerEvent) => number);
  /**
   * Палец: задержка долгого касания, мс. 0 — начинать сразу (ручка с touch-action: none);
   * не задано — как мышью, по порогу. Сдвиг больше touchSlop до истечения задержки — это прокрутка, не жест.
   */
  touchDelay?: number | ((ctx: T, e: PointerEvent) => number | undefined);
  /** палец: сдвиг до истечения задержки, после которого жест отменяется, px (8) */
  touchSlop?: number;
  /** не давать странице прокручиваться пальцем, пока идёт жест (touchmove preventDefault) */
  lockTouchScroll?: boolean;
  /** глушить click на root сразу после перетаскивания (чтобы не открыть карточку, не отсортировать столбец) */
  suppressClick?: boolean;
  /** начало: координаты pointerdown и текущее событие (на таче по таймеру — событие pointerdown) */
  onStart(ctx: T, start: DragStart, e: PointerEvent): void;
  onMove(ctx: T, e: PointerEvent): void;
  /** отпустили */
  onEnd(ctx: T, e: PointerEvent): void;
  /** pointercancel, Esc или destroy */
  onCancel(ctx: T): void;
}

export interface DragGestureHandle extends Destroyable {
  /** идёт ли перетаскивание */
  active(): boolean;
  /** отменить текущий жест (как Esc) */
  cancel(): void;
}

export function dragGesture<T>(o: DragGestureOptions<T>): DragGestureHandle {
  let pending: { ctx: T; x: number; y: number; pointerId: number; type: string; down: PointerEvent; timer?: ReturnType<typeof setTimeout> } | null = null;
  let drag: { ctx: T; pointerId: number } | null = null;
  let suppress = false;
  const num = <A extends unknown[]>(v: number | ((...a: A) => number | undefined) | undefined, d: number, ...a: A) =>
    (typeof v === 'function' ? v(...a) : v) ?? d;

  const clearPending = () => { if (pending?.timer) clearTimeout(pending.timer); pending = null; };
  const start = (p: NonNullable<typeof pending>, e: PointerEvent) => {
    pending = null;
    drag = { ctx: p.ctx, pointerId: p.pointerId };
    if (o.lockTouchScroll) document.addEventListener('touchmove', onTouchMove, { passive: false });
    o.onStart(p.ctx, { x: p.x, y: p.y, pointerType: p.type }, e);
  };
  const stop = (cancel: boolean, e?: PointerEvent) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    document.removeEventListener('touchmove', onTouchMove);
    if (o.suppressClick) { suppress = true; setTimeout(() => { suppress = false; }, 0); }
    if (cancel || !e) o.onCancel(d.ctx); else o.onEnd(d.ctx, e);
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag) return;
    const ctx = o.target(e);
    if (ctx == null) return;
    o.onDown?.(ctx, e);
    clearPending();
    pending = { ctx, x: e.clientX, y: e.clientY, pointerId: e.pointerId, type: e.pointerType, down: e };
    if (e.pointerType !== 'touch') return;
    const delay = num(o.touchDelay, -1, ctx, e);
    if (delay < 0) return; // палец как мышь: по порогу
    if (delay === 0) { start(pending, e); return; }
    pending.timer = setTimeout(() => {
      if (!pending) return;
      navigator.vibrate?.(10);
      start(pending, pending.down);
    }, delay);
  };
  const onMove = (e: PointerEvent) => {
    if (drag) { if (e.pointerId === drag.pointerId) o.onMove(drag.ctx, e); return; }
    if (!pending || e.pointerId !== pending.pointerId) return;
    const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
    if (pending.timer) { if (dist > (o.touchSlop ?? 8)) clearPending(); return; } // ждём долгое касание: сдвиг — это прокрутка
    if (dist > num(o.threshold, 5, pending.ctx, pending.down)) { start(pending, e); if (drag) o.onMove((drag as { ctx: T }).ctx, e); }
  };
  const onUp = (e: PointerEvent) => {
    if (pending && e.pointerId === pending.pointerId) clearPending();
    if (drag && e.pointerId === drag.pointerId) stop(false, e);
  };
  const onCancel = (e: PointerEvent) => {
    if (pending && e.pointerId === pending.pointerId) clearPending();
    if (drag && e.pointerId === drag.pointerId) stop(true);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && drag) { e.stopPropagation(); stop(true); } };
  const onClick = (e: MouseEvent) => { if (suppress) { e.stopPropagation(); e.preventDefault(); suppress = false; } };
  const onTouchMove = (e: TouchEvent) => { if (drag && e.cancelable) e.preventDefault(); };

  o.root.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  document.addEventListener('keydown', onKey, true);
  if (o.suppressClick) o.root.addEventListener('click', onClick, true);

  const off = destroyable(() => {
    clearPending();
    stop(true);
    o.root.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    document.removeEventListener('keydown', onKey, true);
    o.root.removeEventListener('click', onClick, true);
  });
  return Object.assign(off, { active: () => !!drag, cancel: () => stop(true) });
}
