/**
 * Плавающая панель у кнопки: позиционирование в пределах окна, закрытие по клику мимо и Esc.
 * На ≤768px CSS (.b24-float--sheet) превращает её в нижний лист с затемнением.
 */
import { bringToFront, h, onOutside, placeNear, pushLayer } from './dom';

export interface FloatOptions {
  /** откуда открыть: сверху или снизу от кнопки (по умолчанию — где больше места) */
  placement?: 'top' | 'bottom';
  /** выровнять по краю кнопки: start — левый, end — правый */
  align?: 'start' | 'end';
  /** нижний лист на телефоне (по умолчанию да) */
  sheet?: boolean;
  onClose?: () => void;
}
export interface FloatHandle { element: HTMLElement; close(): void; reposition(): void }

export function showFloat(anchor: HTMLElement, panel: HTMLElement, options: FloatOptions = {}): FloatHandle {
  const sheet = options.sheet !== false;
  const wrap = h('div', { class: `b24-float b24-root${sheet ? ' b24-float--sheet' : ''}` }, panel);
  const backdrop = h('div', { class: 'b24-float-backdrop b24-root' });
  document.body.append(backdrop, wrap);
  bringToFront(backdrop);
  bringToFront(wrap);
  let closed = false;

  const reposition = () => { placeNear(anchor, wrap, { side: options.placement ?? 'auto', align: options.align, fixed: true }); };
  reposition();

  const onResize = () => reposition();
  const releaseLayer = pushLayer(() => { close(); anchor.focus?.({ preventScroll: true }); });
  let offOutside = () => {};
  // подписка после текущего клика: иначе открывающий клик тут же закроет панель
  const subscribe = setTimeout(() => { if (!closed) offOutside = onOutside([wrap, anchor], close); }, 0);
  window.addEventListener('resize', onResize);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(subscribe);
    releaseLayer();
    offOutside();
    window.removeEventListener('resize', onResize);
    wrap.remove();
    backdrop.remove();
    options.onClose?.();
  }
  backdrop.addEventListener('click', close);
  return { element: wrap, close, reposition };
}
