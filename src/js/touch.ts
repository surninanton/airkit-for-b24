/* ── Сенсорный экран: страж касаний ───────────────────────
 * Киоск и планшет: интерфейс написан под мышь, а палец при прокрутке даёт «ложные» нажатия.
 * installTouchGuard() вешает на document (capture) перехват click от касания и гасит его, если:
 *  - палец сдвинулся больше moveThreshold px между нажатием и отпусканием (прокрутка, начатая на кнопке или строке);
 *  - касание остановило инерционную прокрутку: за flingWindow мс до него прокручивалась область, которую только что листали пальцем.
 * Клавиатура и программный click() (detail 0, без pointerType) не трогаются. Мышь и перо — тоже.
 * На <html> ставится data-b24-pointer="touch" | "mouse" по последнему устройству ввода — для своих стилей.
 * init() ставит страж сам на устройствах с касанием; выключить: <html data-b24-touch-guard="off">.
 */
export interface TouchGuardOptions {
  /** сдвиг пальца, после которого отпускание — не нажатие (по умолчанию 10 px) */
  moveThreshold?: number;
  /** окно после последней прокрутки, в котором касание считается остановкой инерции (по умолчанию 150 мс) */
  flingWindow?: number;
  /** сколько после пролистывания пальцем прокрутка считается инерционной (по умолчанию 2500 мс) */
  panMemory?: number;
  /** вызывается при каждом погашенном click — для отладки и статистики */
  onSuppress?: (e: MouseEvent, reason: 'move' | 'fling') => void;
}

let installed: (() => void) | null = null;
let opts: TouchGuardOptions = {};

/** Ставит страж один раз на document; повторный вызов обновляет опции (onSuppress, пороги) и возвращает ту же функцию снятия. */
export function installTouchGuard(options: TouchGuardOptions = {}): () => void {
  opts = installed ? { ...opts, ...options } : { ...options };
  if (installed) return installed;
  const move = () => opts.moveThreshold ?? 10;
  const flingWindow = () => opts.flingWindow ?? 150;
  const panMemory = () => opts.panMemory ?? 2500;
  let id = -1; let sx = 0; let sy = 0;
  let suppress: 'move' | 'fling' | null = null;
  let suppressUntil = 0;
  let lastPanEnd = -1e9;
  let lastScrollAt = -1e9;
  const html = document.documentElement;
  const touchLike = (e: PointerEvent) => e.pointerType === 'touch' || e.pointerType === 'pen';

  const onDown = (e: PointerEvent) => {
    const t = touchLike(e) ? 'touch' : 'mouse';
    if (html.dataset.b24Pointer !== t) html.dataset.b24Pointer = t;
    if (t !== 'touch') { suppress = null; return; }
    id = e.pointerId; sx = e.clientX; sy = e.clientY;
    // касание сразу после прокрутки, которую запустил палец — остановка инерции, не нажатие
    suppress = performance.now() - lastScrollAt < flingWindow() ? 'fling' : null;
    suppressUntil = 0;
  };
  const onMove = (e: PointerEvent) => {
    // признак устройства — только по pointer-событиям: совместимые mousemove после касания его не сбивают
    if (e.pointerType === 'mouse' && html.dataset.b24Pointer !== 'mouse') html.dataset.b24Pointer = 'mouse';
    if (e.pointerId !== id || suppress === 'move') return;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > move()) suppress = 'move';
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    // pointercancel — браузер забрал жест под прокрутку: дальше поедет инерция
    if (e.type === 'pointercancel' || suppress === 'move') lastPanEnd = performance.now();
    if (suppress) suppressUntil = performance.now() + 700;
  };
  const onScroll = () => { const now = performance.now(); if (now - lastPanEnd < panMemory()) lastScrollAt = now; };
  const onClick = (e: MouseEvent) => {
    const reason = suppress;
    const fromTouch = (e as PointerEvent).pointerType ? (e as PointerEvent).pointerType === 'touch' || (e as PointerEvent).pointerType === 'pen' : e.detail > 0;
    if (!reason || !fromTouch || performance.now() > suppressUntil) { if (id === -1) suppress = null; return; }
    suppress = null;
    e.stopImmediatePropagation(); e.preventDefault();
    opts.onSuppress?.(e, reason);
  };
  document.addEventListener('pointerdown', onDown, true);
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('pointerup', onUp, true);
  document.addEventListener('pointercancel', onUp, true);
  document.addEventListener('scroll', onScroll, { capture: true, passive: true });
  document.addEventListener('click', onClick, true);
  html.dataset.b24Pointer ??= window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  installed = () => {
    document.removeEventListener('pointerdown', onDown, true);
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('pointerup', onUp, true);
    document.removeEventListener('pointercancel', onUp, true);
    document.removeEventListener('scroll', onScroll, true);
    document.removeEventListener('click', onClick, true);
    delete html.dataset.b24Pointer;
    installed = null; opts = {};
  };
  return installed;
}

/** Есть ли на устройстве касание: страж ставится только там */
export const hasTouch = (): boolean => (navigator.maxTouchPoints ?? 0) > 0 || window.matchMedia('(pointer: coarse)').matches;
